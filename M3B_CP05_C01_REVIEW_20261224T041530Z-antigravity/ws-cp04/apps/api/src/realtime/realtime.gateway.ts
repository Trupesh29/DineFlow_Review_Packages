import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayConnection,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { RealtimeInvalidationEventDto } from '@dineflow/contracts';
import { validateEnv } from '../config/env.js';
import { PrismaService } from '../database/prisma.service.js';
import { PERMISSIONS } from '../modules/auth/auth.constants.js';
import { AuthService } from '../modules/auth/auth.service.js';
import type { AuthenticatedStaffContext } from '../modules/auth/decorators/decorators.js';
import type { DispatchedOutboxEvent } from '../modules/outbox/outbox.dispatcher.js';
import { OutboxDispatcherService } from '../modules/outbox/outbox.dispatcher.js';
import {
  RealtimeRevocationService,
  type PendingHandshakeScope,
  type SocketClientData,
} from './realtime-revocation.service.js';
import {
  authenticateGuestSocket,
  authenticateStaffSocket,
  type AuthenticatedGuestSocketContext,
} from './socket-auth.js';

@Injectable()
@WebSocketGateway({
  path: '/socket.io',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnModuleInit, OnModuleDestroy {
  @WebSocketServer()
  private server!: Server;

  private pollTimer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(AuthService) private readonly authService: AuthService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OutboxDispatcherService) private readonly outboxDispatcher: OutboxDispatcherService,
    @Inject(RealtimeRevocationService) private readonly revocationService: RealtimeRevocationService,
  ) {}

  afterInit(server: Server): void {
    this.revocationService.bindServer(server);
  }

  onModuleInit(): void {
    this.outboxDispatcher.setTransport(async (ev) => {
      await this.dispatchOutboxEvent(ev);
    });
    this.pollTimer = setInterval(() => {
      this.revocationService.pruneExpiredSockets();
      if (!this.outboxDispatcher.isPollingPaused()) {
        void this.outboxDispatcher.dispatchPending().catch(() => undefined);
      }
    }, 250);
  }

  onModuleDestroy(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.outboxDispatcher.setTransport(null);
  }

  private isOriginAllowed(origin: string | undefined): boolean {
    const env = validateEnv(process.env);
    if (!origin) {
      return env.NODE_ENV !== 'production';
    }
    return env.CORS_ORIGINS.split(',')
      .map((s) => s.trim())
      .includes(origin);
  }

  async handleConnection(client: Socket): Promise<void> {
    const entry = this.revocationService.beginHandshake(client);
    let earlyDisconnected = client.disconnected;
    const onEarlyDisconnect = () => {
      earlyDisconnected = true;
    };
    client.once('disconnect', onEarlyDisconnect);

    try {
      const origin = client.handshake.headers.origin;
      if (!this.isOriginAllowed(origin) || earlyDisconnected || client.disconnected) {
        this.revocationService.abortHandshake(entry, null);
        return;
      }

      const cookieHeader = client.handshake.headers.cookie;
      const staff = await authenticateStaffSocket(this.authService, cookieHeader);
      if (staff) {
        const canAccessAll = staff.identity.permissions.includes(PERMISSIONS.KITCHEN_ALL_STATIONS);
        const scope: PendingHandshakeScope = {
          kind: 'staff',
          restaurantId: staff.identity.restaurantId,
          staffSessionId: staff.sessionId,
          userId: staff.identity.id,
          expiresAt: staff.expiresAt.getTime(),
          canAccessAllStations: canAccessAll,
        };

        if (earlyDisconnected || client.disconnected || !this.revocationService.bindHandshakeScope(entry, scope)) {
          this.revocationService.abortHandshake(entry, entry.aborted);
          return;
        }

        const staffAuthCheckPreJoin = await this.reverifyStaffSocket(staff);
        if (
          !staffAuthCheckPreJoin ||
          earlyDisconnected ||
          client.disconnected ||
          entry.aborted !== null ||
          this.revocationService.isScopeRevokedSince(scope, entry.startSeq)
        ) {
          this.revocationService.abortHandshake(
            entry,
            entry.aborted ??
              this.revocationService.isScopeRevokedSince(scope, entry.startSeq) ?? {
                event: 'staff.revoked',
                reason: 'session_revoked',
              },
          );
          return;
        }

        const rooms: string[] = [
          `restaurant:${staff.identity.restaurantId}:staff`,
          `staff:${staff.identity.id}`,
          ...staff.identity.roles.map((r) => `restaurant:${staff.identity.restaurantId}:role:${r}`),
          ...staffAuthCheckPreJoin.stationIds.map((id) => `station:${id}`),
        ];

        await this.joinClientRooms(client, rooms);

        const immediateFence = this.revocationService.isScopeRevokedSince(scope, entry.startSeq);
        if (earlyDisconnected || client.disconnected || entry.aborted !== null || immediateFence) {
          this.revocationService.abortHandshake(entry, entry.aborted ?? immediateFence);
          return;
        }

        const requiredNonStationRooms = [
          `restaurant:${staff.identity.restaurantId}:staff`,
          `staff:${staff.identity.id}`,
          ...staff.identity.roles.map((r) => `restaurant:${staff.identity.restaurantId}:role:${r}`),
        ];

        const MAX_STATION_RECONCILE_ATTEMPTS = 4;
        for (let attempt = 0; attempt < MAX_STATION_RECONCILE_ATTEMPTS; attempt += 1) {
          const stationSeqBefore = this.revocationService.getUserStationSeq(staff.identity.id);
          const staffAuthCheckPostJoin = await this.reverifyStaffSocket(staff);
          const postJoinFence = this.revocationService.isScopeRevokedSince(scope, entry.startSeq);
          if (
            !staffAuthCheckPostJoin ||
            earlyDisconnected ||
            client.disconnected ||
            entry.aborted !== null ||
            postJoinFence
          ) {
            this.revocationService.abortHandshake(
              entry,
              entry.aborted ?? postJoinFence ?? { event: 'staff.revoked', reason: 'session_revoked' },
            );
            return;
          }

          const memStationState = this.revocationService.getUserStationState(staff.identity.id);
          const stationSeqAfterRead = this.revocationService.getUserStationSeq(staff.identity.id);
          if (
            stationSeqAfterRead !== stationSeqBefore ||
            (memStationState !== null && memStationState.dbRevision > staffAuthCheckPostJoin.userVersion)
          ) {
            // Concurrent station assignment changed during authoritative DB read; re-read before committing.
            continue;
          }

          const expectedStationRooms = new Set(staffAuthCheckPostJoin.stationIds.map((id) => `station:${id}`));
          const removeStationRooms = Array.from(client.rooms).filter(
            (room) => room.startsWith('station:') && !expectedStationRooms.has(room),
          );
          const addRooms: string[] = [];
          for (const room of requiredNonStationRooms) {
            if (!client.rooms.has(room)) addRooms.push(room);
          }
          for (const room of expectedStationRooms) {
            if (!client.rooms.has(room)) addRooms.push(room);
          }

          if (addRooms.length > 0 || removeStationRooms.length > 0) {
            await this.reconcileClientStationRooms(client, addRooms, removeStationRooms);

            const postReconcileFence = this.revocationService.isScopeRevokedSince(scope, entry.startSeq);
            if (earlyDisconnected || client.disconnected || entry.aborted !== null || postReconcileFence) {
              this.revocationService.abortHandshake(entry, entry.aborted ?? postReconcileFence);
              return;
            }
            const stationSeqAfterReconcile = this.revocationService.getUserStationSeq(staff.identity.id);
            if (
              stationSeqAfterReconcile !== stationSeqBefore ||
              !this.revocationService.exactStationRoomsMatch(client, staffAuthCheckPostJoin.stationIds)
            ) {
              continue;
            }
          }

          const data: SocketClientData = {
            kind: 'staff',
            restaurantId: staff.identity.restaurantId,
            staffSessionId: staff.sessionId,
            userId: staff.identity.id,
            expiresAt: staffAuthCheckPostJoin.expiresAt.getTime(),
          };
          if (
            !this.revocationService.commitHandshake(entry, data, Date.now(), {
              userId: staff.identity.id,
              expectedStationSeq: stationSeqBefore,
              expectedStationIds: staffAuthCheckPostJoin.stationIds,
            })
          ) {
            return;
          }
          client.emit('df:ready', { kind: 'staff' });
          return;
        }

        // Bounded station reconciliation exhausted under rapid concurrent mutations: fail closed.
        this.revocationService.abortHandshake(entry, null);
        return;
      }

      const guest = await this.authenticateGuestHandshake(cookieHeader);
      if (guest) {
        const scope: PendingHandshakeScope = {
          kind: 'guest',
          restaurantId: guest.restaurantId,
          credentialId: guest.credentialId,
          sessionId: guest.sessionId,
          expiresAt: guest.expiresAt.getTime(),
        };

        if (earlyDisconnected || client.disconnected || !this.revocationService.bindHandshakeScope(entry, scope)) {
          this.revocationService.abortHandshake(entry, entry.aborted);
          return;
        }

        const guestCheckPreJoin = await this.reverifyGuestSocket(guest);
        const preJoinFence = this.revocationService.isScopeRevokedSince(scope, entry.startSeq);
        if (
          !guestCheckPreJoin ||
          earlyDisconnected ||
          client.disconnected ||
          entry.aborted !== null ||
          preJoinFence
        ) {
          this.revocationService.abortHandshake(
            entry,
            entry.aborted ?? preJoinFence ?? { event: 'guest.revoked', reason: 'revoked' },
          );
          return;
        }

        await this.joinClientRooms(client, guest.authorizedRooms);

        const immediateFence = this.revocationService.isScopeRevokedSince(scope, entry.startSeq);
        if (earlyDisconnected || client.disconnected || entry.aborted !== null || immediateFence) {
          this.revocationService.abortHandshake(entry, entry.aborted ?? immediateFence);
          return;
        }

        const guestCheckPostJoin = await this.reverifyGuestSocket(guest);
        const postJoinFence = this.revocationService.isScopeRevokedSince(scope, entry.startSeq);
        if (
          !guestCheckPostJoin ||
          earlyDisconnected ||
          client.disconnected ||
          entry.aborted !== null ||
          postJoinFence
        ) {
          this.revocationService.abortHandshake(
            entry,
            entry.aborted ?? postJoinFence ?? { event: 'guest.revoked', reason: 'revoked' },
          );
          return;
        }

        const data: SocketClientData = {
          kind: 'guest',
          restaurantId: guest.restaurantId,
          credentialId: guest.credentialId,
          sessionId: guest.sessionId,
          guestStatus: guestCheckPostJoin.status,
          expiresAt: guestCheckPostJoin.expiresAt.getTime(),
        };
        if (!this.revocationService.commitHandshake(entry, data)) {
          return;
        }
        client.emit('df:ready', { kind: 'guest' });
        return;
      }

      this.revocationService.abortHandshake(entry, null);
    } catch {
      this.revocationService.abortHandshake(entry, entry.aborted);
    } finally {
      client.off('disconnect', onEarlyDisconnect);
      this.revocationService.finishHandshake(client.id);
    }
  }

  protected async authenticateGuestHandshake(
    cookieHeader: string | undefined,
  ): Promise<AuthenticatedGuestSocketContext | null> {
    return authenticateGuestSocket(this.prisma, cookieHeader);
  }

  protected async joinClientRooms(client: Socket, rooms: string[]): Promise<void> {
    await client.join(rooms);
  }

  protected async reconcileClientStationRooms(
    client: Socket,
    addRooms: string[],
    removeRooms: string[],
  ): Promise<void> {
    for (const room of removeRooms) {
      await client.leave(room);
    }
    if (addRooms.length > 0) {
      await client.join(addRooms);
    }
  }

  protected async reverifyStaffSocket(
    staff: AuthenticatedStaffContext,
  ): Promise<{ expiresAt: Date; userVersion: number; stationIds: string[] } | null> {
    const now = new Date();
    const session = await this.prisma.staffSession.findUnique({
      where: { id: staff.sessionId },
      select: {
        revokedAt: true,
        expiresAt: true,
        user: {
          select: {
            active: true,
            version: true,
            restaurant: { select: { active: true } },
            stationAssignments: {
              select: { station: { select: { id: true, active: true } } },
            },
          },
        },
      },
    });
    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= now ||
      !session.user.active ||
      !session.user.restaurant.active
    ) {
      return null;
    }

    if (staff.identity.permissions.includes(PERMISSIONS.KITCHEN_ALL_STATIONS)) {
      const stations = await this.prisma.kitchenStation.findMany({
        where: { restaurantId: staff.identity.restaurantId, active: true },
        select: { id: true },
      });
      return {
        expiresAt: session.expiresAt,
        userVersion: session.user.version,
        stationIds: stations.map((s) => s.id),
      };
    }

    return {
      expiresAt: session.expiresAt,
      userVersion: session.user.version,
      stationIds: session.user.stationAssignments.filter((sa) => sa.station.active).map((sa) => sa.station.id),
    };
  }

  protected async reverifyGuestSocket(
    guest: AuthenticatedGuestSocketContext,
  ): Promise<{ status: 'PROVISIONAL' | 'APPROVED'; expiresAt: Date } | null> {
    const now = new Date();
    const cred = await this.prisma.guestCredential.findUnique({
      where: { id: guest.credentialId },
      select: {
        tokenHash: true,
        status: true,
        revokedAt: true,
        expiresAt: true,
        session: { select: { status: true } },
      },
    });
    if (
      !cred ||
      cred.revokedAt !== null ||
      cred.tokenHash !== guest.tokenHash ||
      cred.status !== guest.status ||
      (cred.status !== 'PROVISIONAL' && cred.status !== 'APPROVED') ||
      cred.expiresAt <= now ||
      cred.session.status === 'CLOSED'
    ) {
      return null;
    }
    return { status: cred.status, expiresAt: cred.expiresAt };
  }

  private resolveTargetRooms(ev: DispatchedOutboxEvent): string[] {
    const rooms: string[] = [];
    const sessionId = typeof ev.payload.sessionId === 'string' ? ev.payload.sessionId : null;
    const stationId = typeof ev.payload.stationId === 'string' ? ev.payload.stationId : null;
    const credentialId = typeof ev.payload.credentialId === 'string' ? ev.payload.credentialId : null;
    const stationIds = Array.isArray(ev.payload.stationIds)
      ? ev.payload.stationIds.filter((s): s is string => typeof s === 'string')
      : [];

    if (ev.eventType.startsWith('kitchen.task.')) {
      if (stationId) rooms.push(`station:${stationId}`);
      rooms.push(
        `restaurant:${ev.restaurantId}:role:WAITER`,
        `restaurant:${ev.restaurantId}:role:CASHIER`,
        `restaurant:${ev.restaurantId}:role:MANAGER`,
        `restaurant:${ev.restaurantId}:role:OWNER`,
      );
      if (sessionId) rooms.push(`guest:session:${sessionId}`);
      return rooms;
    }

    if (ev.eventType.startsWith('order.')) {
      rooms.push(
        `restaurant:${ev.restaurantId}:role:WAITER`,
        `restaurant:${ev.restaurantId}:role:CASHIER`,
        `restaurant:${ev.restaurantId}:role:MANAGER`,
        `restaurant:${ev.restaurantId}:role:OWNER`,
      );
      if (ev.eventType === 'order.accepted') {
        for (const sid of stationIds) {
          rooms.push(`station:${sid}`);
        }
      }
      if (sessionId) rooms.push(`guest:session:${sessionId}`);
      return rooms;
    }

    if (ev.eventType.startsWith('service.')) {
      rooms.push(
        `restaurant:${ev.restaurantId}:role:WAITER`,
        `restaurant:${ev.restaurantId}:role:MANAGER`,
        `restaurant:${ev.restaurantId}:role:OWNER`,
      );
      if (ev.payload.requestType === 'BILL') {
        rooms.push(`restaurant:${ev.restaurantId}:role:CASHIER`);
      }
      if (sessionId) rooms.push(`guest:session:${sessionId}`);
      return rooms;
    }

    if (ev.eventType.startsWith('bill.')) {
      rooms.push(
        `restaurant:${ev.restaurantId}:role:CASHIER`,
        `restaurant:${ev.restaurantId}:role:MANAGER`,
        `restaurant:${ev.restaurantId}:role:OWNER`,
        `restaurant:${ev.restaurantId}:role:WAITER`,
      );
      if (sessionId) rooms.push(`guest:session:${sessionId}`);
      return rooms;
    }

    if (ev.eventType.startsWith('session.')) {
      rooms.push(`restaurant:${ev.restaurantId}:staff`);
      if (sessionId) rooms.push(`guest:session:${sessionId}`);
      return rooms;
    }

    if (ev.eventType.startsWith('table.')) {
      rooms.push(`restaurant:${ev.restaurantId}:staff`);
      return rooms;
    }

    if (ev.eventType === 'guest.promotion.ready' || ev.eventType === 'guest.promotion_authorized') {
      const targetCredId = credentialId ?? ev.aggregateId;
      if (targetCredId) rooms.push(`guest:credential:${targetCredId}`);
      return rooms;
    }

    if (ev.eventType === 'guest.approved') {
      rooms.push(
        `restaurant:${ev.restaurantId}:role:WAITER`,
        `restaurant:${ev.restaurantId}:role:MANAGER`,
        `restaurant:${ev.restaurantId}:role:OWNER`,
      );
      if (credentialId) rooms.push(`guest:credential:${credentialId}`);
      if (sessionId) rooms.push(`guest:session:${sessionId}`);
      return rooms;
    }

    return rooms;
  }

  async dispatchOutboxEvent(ev: DispatchedOutboxEvent): Promise<void> {
    const rooms = this.resolveTargetRooms(ev);
    if (rooms.length === 0) return;

    const payload: RealtimeInvalidationEventDto = {
      eventId: ev.eventId,
      type: ev.eventType,
      occurredAt: new Date().toISOString(),
      resourceType: ev.aggregateType,
      resourceId: ev.aggregateId,
      version: ev.aggregateVersion,
      sessionId: typeof ev.payload.sessionId === 'string' ? ev.payload.sessionId : null,
      stationId: typeof ev.payload.stationId === 'string' ? ev.payload.stationId : null,
    };

    this.revocationService.emitToAuthorizedRooms(rooms, 'df:invalidation', payload);
  }
}

import { Injectable } from '@nestjs/common';
import type { Server, Socket } from 'socket.io';

export interface SocketClientData {
  kind: 'staff' | 'guest';
  restaurantId: string;
  staffSessionId?: string;
  userId?: string;
  credentialId?: string;
  sessionId?: string;
  guestStatus?: 'PROVISIONAL' | 'APPROVED';
  expiresAt: number;
  admitted?: boolean;
  revoked?: boolean;
  pending?: boolean;
}

export interface PendingHandshakeScope {
  kind: 'staff' | 'guest';
  restaurantId: string;
  staffSessionId?: string;
  userId?: string;
  credentialId?: string;
  sessionId?: string;
  expiresAt: number;
  canAccessAllStations?: boolean;
}

export interface RevocationNotice {
  event: 'staff.revoked' | 'guest.revoked';
  reason: string;
}

export interface PendingHandshakeEntry {
  socket: Socket;
  startSeq: number;
  scope: PendingHandshakeScope | null;
  aborted: RevocationNotice | null;
}

export interface FenceEntry {
  seq: number;
  reason: string;
  updatedAt: number;
}

export interface StationAssignmentState {
  seq: number;
  dbRevision: number;
  restaurantId: string;
  stationIds: string[];
  canAccessAll: boolean;
  updatedAt: number;
}

export interface StationCommitGuard {
  userId: string;
  expectedStationSeq: number;
  expectedStationIds: string[];
}

const FENCE_TTL_MS = 24 * 60 * 60 * 1000;
const FENCE_PRUNE_LIMIT = 5_000;

/**
 * Single-instance in-memory Socket.IO coordination and revocation service.
 *
 * Deployment boundary: assumes a single NestJS/Socket.IO process using the default
 * in-memory Socket.IO Adapter. Distributed/clustered deployments are explicitly
 * rejected at bindServer() because pending-handshake fences and room memberships
 * reside in single-process memory.
 */
@Injectable()
export class RealtimeRevocationService {
  private server: Server | null = null;
  private currentSeq = 0;
  private readonly pendingHandshakes = new Map<string, PendingHandshakeEntry>();
  private readonly staffSessionRevokedSeq = new Map<string, FenceEntry>();
  private readonly userRevokedSeq = new Map<string, FenceEntry>();
  private readonly guestCredentialRevokedSeq = new Map<string, FenceEntry>();
  private readonly guestSessionRevokedSeq = new Map<string, FenceEntry>();
  private readonly userStationStates = new Map<string, StationAssignmentState>();
  private readonly stationMutations = new Map<string, number>();
  private readonly stationDeactivations = new Map<string, number>();
  private readonly stationStatuses = new Map<string, { version: number; active: boolean }>();

  beginStaffStationMutation(userId: string): () => void {
    this.stationMutations.set(userId, (this.stationMutations.get(userId) ?? 0) + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const remaining = (this.stationMutations.get(userId) ?? 1) - 1;
      if (remaining > 0) this.stationMutations.set(userId, remaining);
      else this.stationMutations.delete(userId);
    };
  }

  beginStationDeactivation(stationId: string): () => void {
    this.stationDeactivations.set(stationId, (this.stationDeactivations.get(stationId) ?? 0) + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const remaining = (this.stationDeactivations.get(stationId) ?? 1) - 1;
      if (remaining > 0) this.stationDeactivations.set(stationId, remaining);
      else this.stationDeactivations.delete(stationId);
    };
  }

  recordStationActivation(stationId: string, version: number): void {
    const current = this.stationStatuses.get(stationId);
    if (!current || version > current.version) this.stationStatuses.set(stationId, { version, active: true });
  }

  bindServer(server: Server): void {
    const adapter = (server.of('/').adapter as { constructor?: { name?: string } } | undefined);
    const adapterName = adapter?.constructor?.name ?? 'unknown';
    if (adapterName !== 'Adapter') {
      throw new Error(
        `RealtimeRevocationService requires the single-instance in-memory Socket.IO Adapter (found "${adapterName}"). Cross-instance coordination requires distributed fencing and pub/sub.`,
      );
    }
    this.server = server;
  }

  getPendingHandshakeCount(): number {
    return this.pendingHandshakes.size;
  }

  getUserStationSeq(userId: string): number {
    return this.userStationStates.get(userId)?.seq ?? 0;
  }

  getUserStationState(userId: string): StationAssignmentState | null {
    return this.userStationStates.get(userId) ?? null;
  }

  exactStationRoomsMatch(socket: Socket, expectedStationIds: string[]): boolean {
    const expected = new Set(expectedStationIds.map((id) => `station:${id}`));
    let stationRoomCount = 0;
    for (const room of socket.rooms) {
      if (!room.startsWith('station:')) continue;
      if (!expected.has(room)) return false;
      stationRoomCount += 1;
    }
    return stationRoomCount === expected.size;
  }

  beginHandshake(socket: Socket): PendingHandshakeEntry {
    const entry: PendingHandshakeEntry = {
      socket,
      startSeq: this.currentSeq,
      scope: null,
      aborted: null,
    };
    this.pendingHandshakes.set(socket.id, entry);
    socket.data = { pending: true };
    return entry;
  }

  isScopeRevokedSince(scope: PendingHandshakeScope, startSeq: number, nowMs = Date.now()): RevocationNotice | null {
    if (scope.kind === 'staff') {
      if (scope.staffSessionId) {
        const sessionFence = this.staffSessionRevokedSeq.get(scope.staffSessionId);
        if (sessionFence && sessionFence.seq > startSeq) {
          return { event: 'staff.revoked', reason: sessionFence.reason };
        }
      }
      if (scope.userId) {
        const userFence = this.userRevokedSeq.get(scope.userId);
        if (userFence && userFence.seq > startSeq) {
          return { event: 'staff.revoked', reason: userFence.reason };
        }
      }
    } else {
      if (scope.credentialId) {
        const credFence = this.guestCredentialRevokedSeq.get(scope.credentialId);
        if (credFence && credFence.seq > startSeq) {
          return { event: 'guest.revoked', reason: credFence.reason };
        }
      }
      if (scope.sessionId) {
        const sessionFence = this.guestSessionRevokedSeq.get(scope.sessionId);
        if (sessionFence && sessionFence.seq > startSeq) {
          return { event: 'guest.revoked', reason: sessionFence.reason };
        }
      }
    }

    if (scope.expiresAt <= nowMs) {
      return {
        event: scope.kind === 'guest' ? 'guest.revoked' : 'staff.revoked',
        reason: 'expired',
      };
    }

    return null;
  }

  bindHandshakeScope(entry: PendingHandshakeEntry, scope: PendingHandshakeScope): boolean {
    if (entry.socket.disconnected || entry.aborted !== null) {
      return false;
    }
    const revoked = this.isScopeRevokedSince(scope, entry.startSeq);
    if (revoked) {
      entry.aborted = revoked;
      return false;
    }
    entry.scope = scope;
    return true;
  }

  abortHandshake(entry: PendingHandshakeEntry, notice?: RevocationNotice | null): void {
    this.pendingHandshakes.delete(entry.socket.id);
    const effectiveNotice = notice ?? entry.aborted;
    if (effectiveNotice) {
      entry.aborted = effectiveNotice;
      this.revokeSocket(entry.socket, effectiveNotice.event, effectiveNotice.reason);
      return;
    }
    this.severSocketWithoutNotice(entry.socket);
  }

  commitHandshake(
    entry: PendingHandshakeEntry,
    data: SocketClientData,
    nowMs = Date.now(),
    stationGuard?: StationCommitGuard,
  ): boolean {
    if (
      this.pendingHandshakes.get(entry.socket.id) !== entry ||
      entry.socket.disconnected ||
      entry.aborted !== null ||
      !entry.scope ||
      data.expiresAt <= nowMs
    ) {
      this.abortHandshake(entry, entry.aborted);
      return false;
    }

    const fenceNotice = this.isScopeRevokedSince(entry.scope, entry.startSeq, nowMs);
    if (fenceNotice) {
      this.abortHandshake(entry, fenceNotice);
      return false;
    }

    if (stationGuard) {
      if (
        this.stationMutations.has(stationGuard.userId) ||
        stationGuard.expectedStationIds.some((id) => this.stationDeactivations.has(id)) ||
        this.getUserStationSeq(stationGuard.userId) !== stationGuard.expectedStationSeq ||
        !this.exactStationRoomsMatch(entry.socket, stationGuard.expectedStationIds)
      ) {
        this.abortHandshake(entry, entry.aborted);
        return false;
      }
    }

    this.pendingHandshakes.delete(entry.socket.id);
    entry.socket.data = {
      ...data,
      admitted: true,
      pending: false,
      revoked: false,
    };
    return true;
  }

  finishHandshake(socketId: string): void {
    this.pendingHandshakes.delete(socketId);
  }

  private getSockets(): Socket[] {
    if (!this.server) return [];
    return Array.from(this.server.sockets.sockets.values());
  }

  private recordFence(map: Map<string, FenceEntry>, key: string, reason: string, nowMs = Date.now()): number {
    const seq = ++this.currentSeq;
    map.set(key, { seq, reason, updatedAt: nowMs });
    if (seq % 100 === 0 || map.size > FENCE_PRUNE_LIMIT) {
      this.pruneFenceMap(map, nowMs);
    }
    return seq;
  }

  private pruneFenceMap<T extends { updatedAt: number }>(map: Map<string, T>, nowMs: number): void {
    const cutoff = nowMs - FENCE_TTL_MS;
    for (const [k, entry] of map.entries()) {
      if (entry.updatedAt < cutoff) {
        map.delete(k);
      }
    }
  }

  private leaveNonSelfRooms(socket: Socket): void {
    for (const room of Array.from(socket.rooms)) {
      if (room !== socket.id) {
        void socket.leave(room);
      }
    }
  }

  private severSocketWithoutNotice(socket: Socket): void {
    socket.data = { revoked: true, admitted: false, pending: false };
    this.leaveNonSelfRooms(socket);
    socket.disconnect(true);
  }

  private revokeSocket(socket: Socket, event: 'staff.revoked' | 'guest.revoked', reason: string): void {
    // Immediately sever authorization boundary (clear identity, mark revoked & leave all protected rooms) before async disconnect.
    // The 20ms flush delay lets the notification frame drain over WS; authorization does not depend on it.
    const priorRevoked = Boolean((socket.data as { revoked?: boolean } | undefined)?.revoked);
    socket.data = { revoked: true, admitted: false, pending: false };
    this.leaveNonSelfRooms(socket);
    if (!priorRevoked) {
      socket.emit(event, { reason });
      const timer = setTimeout(() => socket.disconnect(true), 20);
      timer.unref?.();
    } else if (!socket.disconnected) {
      socket.disconnect(true);
    }
  }

  revokeStaffSession(staffSessionId: string): number {
    this.recordFence(this.staffSessionRevokedSeq, staffSessionId, 'session_revoked');
    const seen = new Set<string>();
    let count = 0;

    for (const entry of this.pendingHandshakes.values()) {
      if (entry.scope?.kind === 'staff' && entry.scope.staffSessionId === staffSessionId) {
        seen.add(entry.socket.id);
        entry.aborted ??= { event: 'staff.revoked', reason: 'session_revoked' };
        this.revokeSocket(entry.socket, 'staff.revoked', 'session_revoked');
        count += 1;
      }
    }

    for (const socket of this.getSockets()) {
      if (seen.has(socket.id)) continue;
      const data = socket.data as SocketClientData | undefined;
      if (data?.kind === 'staff' && data.staffSessionId === staffSessionId && !data.revoked) {
        this.revokeSocket(socket, 'staff.revoked', 'session_revoked');
        count += 1;
      }
    }
    return count;
  }

  revokeUserStaffSessions(userId: string, reason = 'user_sessions_revoked'): number {
    this.recordFence(this.userRevokedSeq, userId, reason);
    const seen = new Set<string>();
    let count = 0;

    for (const entry of this.pendingHandshakes.values()) {
      if (entry.scope?.kind === 'staff' && entry.scope.userId === userId) {
        seen.add(entry.socket.id);
        entry.aborted ??= { event: 'staff.revoked', reason };
        this.revokeSocket(entry.socket, 'staff.revoked', reason);
        count += 1;
      }
    }

    for (const socket of this.getSockets()) {
      if (seen.has(socket.id)) continue;
      const data = socket.data as SocketClientData | undefined;
      if (data?.kind === 'staff' && data.userId === userId && !data.revoked) {
        this.revokeSocket(socket, 'staff.revoked', reason);
        count += 1;
      }
    }
    return count;
  }

  async syncStaffStationAssignments(
    userId: string,
    restaurantId: string,
    allowedStationIds: string[],
    canAccessAll: boolean,
    dbRevision?: number,
  ): Promise<void> {
    const nowMs = Date.now();
    const existing = this.userStationStates.get(userId);
    if (
      typeof dbRevision === 'number' &&
      existing &&
      existing.dbRevision > 0 &&
      dbRevision <= existing.dbRevision
    ) {
      // Ignore delayed out-of-order notification from an earlier DB transaction.
      return;
    }

    const seq = ++this.currentSeq;
    const uniqueAllowed = [...new Set(allowedStationIds)].filter(
      (id) => this.stationStatuses.get(id)?.active !== false,
    );
    this.userStationStates.set(userId, {
      seq,
      dbRevision: typeof dbRevision === 'number' ? dbRevision : (existing?.dbRevision ?? 0),
      restaurantId,
      stationIds: uniqueAllowed,
      canAccessAll,
      updatedAt: nowMs,
    });
    if (seq % 100 === 0 || this.userStationStates.size > FENCE_PRUNE_LIMIT) {
      this.pruneFenceMap(this.userStationStates, nowMs);
    }

    const allowedSet = new Set(uniqueAllowed.map((id) => `station:${id}`));
    const applyStationRooms = async (socket: Socket) => {
      for (const room of Array.from(socket.rooms)) {
        if (
          room.startsWith('station:') &&
          (this.stationStatuses.get(room.slice(8))?.active === false || (!canAccessAll && !allowedSet.has(room)))
        ) {
          await socket.leave(room);
        }
      }
      for (const room of allowedSet) {
        if (this.stationStatuses.get(room.slice(8))?.active !== false && !socket.rooms.has(room)) {
          await socket.join(room);
        }
      }
    };

    const seen = new Set<string>();
    for (const entry of this.pendingHandshakes.values()) {
      if (
        entry.aborted === null &&
        entry.scope?.kind === 'staff' &&
        entry.scope.userId === userId &&
        entry.scope.restaurantId === restaurantId
      ) {
        seen.add(entry.socket.id);
        await applyStationRooms(entry.socket);
      }
    }

    for (const socket of this.getSockets()) {
      if (seen.has(socket.id)) continue;
      const data = socket.data as SocketClientData | undefined;
      if (
        data?.kind !== 'staff' ||
        data.userId !== userId ||
        data.restaurantId !== restaurantId ||
        data.admitted !== true ||
        data.revoked
      ) {
        continue;
      }
      await applyStationRooms(socket);
      socket.emit('staff.stations_updated', { stationIds: uniqueAllowed });
    }
  }

  async pruneInactiveStationRoom(restaurantId: string, stationId: string, version: number): Promise<void> {
    const current = this.stationStatuses.get(stationId);
    if (current && current.version >= version) return;
    this.stationStatuses.set(stationId, { version, active: false });
    const room = `station:${stationId}`;
    const nowMs = Date.now();
    for (const [uid, st] of this.userStationStates.entries()) {
      if (st.restaurantId === restaurantId && st.stationIds.includes(stationId)) {
        this.userStationStates.set(uid, {
          ...st,
          seq: ++this.currentSeq,
          stationIds: st.stationIds.filter((id) => id !== stationId),
          updatedAt: nowMs,
        });
      }
    }

    const seen = new Set<string>();
    for (const entry of this.pendingHandshakes.values()) {
      if (
        entry.aborted === null &&
        entry.scope?.kind === 'staff' &&
        entry.scope.restaurantId === restaurantId
      ) {
        seen.add(entry.socket.id);
        if (entry.socket.rooms.has(room)) {
          await entry.socket.leave(room);
        }
      }
    }

    for (const socket of this.getSockets()) {
      if (seen.has(socket.id)) continue;
      const data = socket.data as SocketClientData | undefined;
      if (data?.kind === 'staff' && data.restaurantId === restaurantId && !data.revoked && socket.rooms.has(room)) {
        await socket.leave(room);
      }
    }
  }

  revokeStationSockets(restaurantId: string, stationId: string): void {
    const room = `station:${stationId}`;
    for (const entry of this.pendingHandshakes.values()) {
      if (entry.scope?.kind === 'staff' && entry.scope.restaurantId === restaurantId) {
        this.revokeSocket(entry.socket, 'staff.revoked', 'station_sync_failed');
      }
    }
    for (const socket of this.getSockets()) {
      const data = socket.data as SocketClientData | undefined;
      if (data?.kind === 'staff' && data.restaurantId === restaurantId && socket.rooms.has(room)) {
        this.revokeSocket(socket, 'staff.revoked', 'station_sync_failed');
      }
    }
  }

  revokeGuestCredential(credentialId: string, reason = 'revoked'): number {
    this.recordFence(this.guestCredentialRevokedSeq, credentialId, reason);
    const seen = new Set<string>();
    let count = 0;

    for (const entry of this.pendingHandshakes.values()) {
      if (entry.scope?.kind === 'guest' && entry.scope.credentialId === credentialId) {
        seen.add(entry.socket.id);
        entry.aborted ??= { event: 'guest.revoked', reason };
        this.revokeSocket(entry.socket, 'guest.revoked', reason);
        count += 1;
      }
    }

    for (const socket of this.getSockets()) {
      if (seen.has(socket.id)) continue;
      const data = socket.data as SocketClientData | undefined;
      if (data?.kind === 'guest' && data.credentialId === credentialId && !data.revoked) {
        this.revokeSocket(socket, 'guest.revoked', reason);
        count += 1;
      }
    }
    return count;
  }

  revokeSessionGuests(sessionId: string, reason = 'session_closed'): number {
    this.recordFence(this.guestSessionRevokedSeq, sessionId, reason);
    const seen = new Set<string>();
    let count = 0;

    for (const entry of this.pendingHandshakes.values()) {
      if (entry.scope?.kind === 'guest' && entry.scope.sessionId === sessionId) {
        seen.add(entry.socket.id);
        entry.aborted ??= { event: 'guest.revoked', reason };
        this.revokeSocket(entry.socket, 'guest.revoked', reason);
        count += 1;
      }
    }

    for (const socket of this.getSockets()) {
      if (seen.has(socket.id)) continue;
      const data = socket.data as SocketClientData | undefined;
      if (data?.kind === 'guest' && data.sessionId === sessionId && !data.revoked) {
        this.revokeSocket(socket, 'guest.revoked', reason);
        count += 1;
      }
    }
    return count;
  }

  pruneExpiredSockets(nowMs = Date.now()): number {
    const seen = new Set<string>();
    let count = 0;

    for (const entry of this.pendingHandshakes.values()) {
      if (entry.scope && entry.scope.expiresAt <= nowMs) {
        seen.add(entry.socket.id);
        const event = entry.scope.kind === 'guest' ? 'guest.revoked' : 'staff.revoked';
        entry.aborted ??= { event, reason: 'expired' };
        this.revokeSocket(entry.socket, event, 'expired');
        count += 1;
      }
    }

    for (const socket of this.getSockets()) {
      if (seen.has(socket.id)) continue;
      const data = socket.data as SocketClientData | undefined;
      if (data && !data.revoked && typeof data.expiresAt === 'number' && data.expiresAt <= nowMs) {
        this.revokeSocket(socket, data.kind === 'guest' ? 'guest.revoked' : 'staff.revoked', 'expired');
        count += 1;
      }
    }
    return count;
  }

  emitToAuthorizedRooms(rooms: string[], eventName: string, payload: unknown): void {
    if (!this.server || rooms.length === 0) return;
    const nowMs = Date.now();
    this.pruneExpiredSockets(nowMs);
    const targetRoomSet = new Set(rooms);
    for (const socket of this.getSockets()) {
      if (socket.disconnected || this.pendingHandshakes.has(socket.id)) continue;
      const data = socket.data as SocketClientData | undefined;
      if (!data || data.revoked || data.admitted !== true || data.expiresAt <= nowMs) {
        continue;
      }
      if (data.kind === 'staff' && data.userId && this.stationMutations.has(data.userId)) continue;
      if (
        data.kind === 'staff' &&
        Array.from(socket.rooms).some((room) =>
          room.startsWith('station:') && targetRoomSet.has(room) && this.stationDeactivations.has(room.slice(8)),
        )
      ) continue;
      for (const room of socket.rooms) {
        if (targetRoomSet.has(room)) {
          socket.emit(eventName, payload);
          break;
        }
      }
    }
  }
}

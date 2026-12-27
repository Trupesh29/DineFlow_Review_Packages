import { createHash } from 'node:crypto';
import { GUEST_SESSION_COOKIE, parseCookieHeader, STAFF_SESSION_COOKIE } from '../modules/auth/auth.constants.js';
import type { AuthService } from '../modules/auth/auth.service.js';
import type { AuthenticatedStaffContext } from '../modules/auth/decorators/decorators.js';
import type { PrismaService } from '../database/prisma.service.js';

export interface AuthenticatedGuestSocketContext {
  credentialId: string;
  restaurantId: string;
  sessionId: string;
  status: 'PROVISIONAL' | 'APPROVED';
  tokenHash: string;
  expiresAt: Date;
  authorizedRooms: string[];
}

/**
 * Foundation helper for Socket.IO gateways (M2+).
 * Rejects unauthenticated, expired, or revoked staff connections before any room join.
 */
export async function authenticateStaffSocket(
  authService: AuthService,
  cookieHeader: string | undefined,
): Promise<AuthenticatedStaffContext | null> {
  const cookies = parseCookieHeader(cookieHeader);
  const rawToken = cookies[STAFF_SESSION_COOKIE];
  if (!rawToken) return null;
  return authService.validateSessionToken(rawToken);
}

/**
 * Authenticates guest Socket.IO connections from df_guest_session cookie only.
 * Server computes authorizedRooms: APPROVED gets session room; PROVISIONAL gets credential room only.
 */
export async function authenticateGuestSocket(
  prisma: PrismaService,
  cookieHeader: string | undefined,
): Promise<AuthenticatedGuestSocketContext | null> {
  const cookies = parseCookieHeader(cookieHeader);
  const rawToken = cookies[GUEST_SESSION_COOKIE];
  if (!rawToken) return null;

  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const cred = await prisma.guestCredential.findUnique({
    where: { tokenHash },
    include: { session: true },
  });
  if (!cred || cred.revokedAt || cred.status === 'REVOKED' || cred.status === 'EXPIRED') {
    return null;
  }
  if (cred.expiresAt <= new Date() || cred.session.status === 'CLOSED') {
    return null;
  }

  const authorizedRooms =
    cred.status === 'APPROVED'
      ? [`guest:session:${cred.sessionId}`]
      : [`guest:credential:${cred.id}`];

  return {
    credentialId: cred.id,
    restaurantId: cred.restaurantId,
    sessionId: cred.sessionId,
    status: cred.status,
    tokenHash,
    expiresAt: cred.expiresAt,
    authorizedRooms,
  };
}

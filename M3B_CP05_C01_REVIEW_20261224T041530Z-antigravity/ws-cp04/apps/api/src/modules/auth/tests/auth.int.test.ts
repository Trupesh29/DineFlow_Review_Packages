import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../../app.module.js';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { requestIdMiddleware } from '../../../common/middleware/request-id.middleware.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { runDemoSeed } from '../../../database/seed.js';
import { assertSafeIntegrationTestDatabase } from '../../../database/test-db-guard.js';
import { authenticateStaffSocket } from '../../../realtime/socket-auth.js';
import { AuthService } from '../auth.service.js';

function extractCookiePair(setCookies: string[], name: string): string {
  for (const c of setCookies) {
    const first = c.split(';')[0] ?? '';
    if (first.startsWith(`${name}=`)) return first;
  }
  return '';
}

function extractCookieValue(setCookies: string[], name: string): string {
  const pair = extractCookiePair(setCookies, name);
  return pair ? pair.slice(name.length + 1) : '';
}

describe('M1C Staff Auth, RBAC, Scope & Security (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;
  let baseUrl: string;
  const demoPass = 'DineFlowDemo!2026';

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL) {
      throw new Error('TEST_DATABASE_URL must be set to a run-owned disposable database');
    }
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.LOGIN_RATE_LIMIT_MAX = '10';
    process.env.LOGIN_IP_RATE_LIMIT_MAX = '15';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    const expressApp = app.getHttpAdapter().getInstance() as { set: (key: string, val: unknown) => void };
    expressApp.set('trust proxy', false);
    app.setGlobalPrefix('api/v1');
    app.use(requestIdMiddleware);
    app.useGlobalFilters(new GlobalHttpExceptionFilter());
    await app.listen(0, '127.0.0.1');

    const addr = app.getHttpServer().address();
    const port = typeof addr === 'string' ? 3000 : addr.port;
    baseUrl = `http://127.0.0.1:${port}`;
    prisma = moduleRef.get(PrismaService);
    authService = moduleRef.get(AuthService);

    await assertSafeIntegrationTestDatabase(prisma);

    const prevSeedEnabled = process.env.DEMO_SEED_ENABLED;
    process.env.DEMO_SEED_ENABLED = 'true';
    try {
      await runDemoSeed(prisma, demoPass);
      // Idempotency check: second seed must succeed without duplicating
      await runDemoSeed(prisma, demoPass);
    } finally {
      if (prevSeedEnabled === undefined) delete process.env.DEMO_SEED_ENABLED;
      else process.env.DEMO_SEED_ENABLED = prevSeedEnabled;
    }
  }, 180_000);

  beforeEach(() => {
    authService.resetRateLimiter();
  });

  afterAll(async () => {
    await app?.close();
  });

  async function loginAs(login: string, password = demoPass) {
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login, password }),
    });
    const cookies = res.headers.getSetCookie();
    const sessionCookie = extractCookiePair(cookies, 'df_staff_session');
    const csrfToken = extractCookieValue(cookies, 'df_csrf');
    const body = await res.json().catch(() => ({}));
    return { res, cookies, sessionCookie, csrfToken, body };
  }

  it('stores Argon2id password hashes and SHA-256 session hashes (never plaintext)', async () => {
    const waiter = await prisma.user.findFirstOrThrow({ where: { login: 'waiter@ramanam.demo' } });
    expect(waiter.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(waiter.passwordHash).not.toContain(demoPass);

    const { res, sessionCookie, body } = await loginAs('waiter@ramanam.demo');
    expect(res.status).toBe(200);
    expect(JSON.stringify(body)).not.toContain('passwordHash');
    expect(JSON.stringify(body)).not.toContain('tokenHash');

    const rawToken = sessionCookie.slice('df_staff_session='.length);
    const dbSession = await prisma.staffSession.findUnique({
      where: { tokenHash: authService.hashToken(rawToken) },
    });
    expect(dbSession).not.toBeNull();
    expect(dbSession!.tokenHash).not.toBe(rawToken);
  }, 20_000);

  it('rejects wrong password, unknown email, and disabled account with identical generic 401', async () => {
    const wrongPass = await loginAs('waiter@ramanam.demo', 'WrongPass!1');
    const unknown = await loginAs('nobody@ramanam.demo', demoPass);

    expect(wrongPass.res.status).toBe(401);
    expect(unknown.res.status).toBe(401);
    expect(wrongPass.body.error.message).toBe('Invalid email or password.');
    expect(unknown.body.error.message).toBe('Invalid email or password.');

    // Disable waiter temporarily
    const waiter = await prisma.user.findFirstOrThrow({ where: { login: 'waiter@ramanam.demo' } });
    await prisma.user.update({ where: { id: waiter.id }, data: { active: false } });
    const disabled = await loginAs('waiter@ramanam.demo', demoPass);
    expect(disabled.res.status).toBe(401);
    expect(disabled.body.error.message).toBe('Invalid email or password.');
    await prisma.user.update({ where: { id: waiter.id }, data: { active: true } });
  }, 20_000);

  it('prevents session fixation, supports logout, and rejects reuse/expired/revoked sessions', async () => {
    const s1 = await loginAs('waiter@ramanam.demo');
    const s2 = await loginAs('waiter@ramanam.demo');
    expect(s1.sessionCookie).not.toBe(s2.sessionCookie);

    // Missing cookie -> 401
    const noCookie = await fetch(`${baseUrl}/api/v1/auth/me`);
    expect(noCookie.status).toBe(401);

    // Invalid cookie -> 401
    const badCookie = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { cookie: 'df_staff_session=invalid_token_value_1234567890' },
    });
    expect(badCookie.status).toBe(401);

    // Logout -> 204, reuse -> 401
    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { cookie: s1.sessionCookie, 'x-csrf-token': s1.csrfToken },
    });
    expect(logoutRes.status).toBe(204);

    const afterLogout = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { cookie: s1.sessionCookie },
    });
    expect(afterLogout.status).toBe(401);

    // Expired session -> 401
    const raw2 = s2.sessionCookie.slice('df_staff_session='.length);
    await prisma.staffSession.update({
      where: { tokenHash: authService.hashToken(raw2) },
      data: { expiresAt: new Date(Date.now() - 10_000) },
    });
    const expiredRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { cookie: s2.sessionCookie },
    });
    expect(expiredRes.status).toBe(401);
  }, 30_000);

  it('enforces CSRF token and Origin validation on mutating requests', async () => {
    const s = await loginAs('cashier@ramanam.demo');

    // Missing CSRF -> 403
    const noCsrf = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { cookie: s.sessionCookie },
    });
    expect(noCsrf.status).toBe(403);

    // Wrong CSRF -> 403
    const badCsrf = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { cookie: s.sessionCookie, 'x-csrf-token': 'wrong-csrf' },
    });
    expect(badCsrf.status).toBe(403);

    // Untrusted Origin -> 403
    const badOrigin = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { cookie: s.sessionCookie, 'x-csrf-token': s.csrfToken, origin: 'https://evil.example' },
    });
    expect(badOrigin.status).toBe(403);
  }, 20_000);

  it('enforces RBAC, kitchen station scope, session revocation, and Socket.IO auth', async () => {
    const waiter = await loginAs('waiter@ramanam.demo');
    const kitchen = await loginAs('kitchen@ramanam.demo');
    const cashier = await loginAs('cashier@ramanam.demo');
    const owner = await loginAs('owner@ramanam.demo');

    const dosaStation = await prisma.kitchenStation.findFirstOrThrow({ where: { name: 'Dosa' } });
    const beverages = await prisma.kitchenStation.findFirstOrThrow({ where: { name: 'Beverages' } });
    await prisma.kitchenStaffAssignment.deleteMany({
      where: { userId: kitchen.body.user.id, stationId: beverages.id },
    });

    // Waiter permitted waiter, denied cashier/owner
    expect((await fetch(`${baseUrl}/api/v1/ops/workspace/waiter`, { headers: { cookie: waiter.sessionCookie } })).status).toBe(200);
    expect((await fetch(`${baseUrl}/api/v1/ops/workspace/cashier`, { headers: { cookie: waiter.sessionCookie } })).status).toBe(403);
    expect((await fetch(`${baseUrl}/api/v1/ops/workspace/owner`, { headers: { cookie: waiter.sessionCookie } })).status).toBe(403);

    // Kitchen permitted assigned Dosa, denied unassigned Beverages
    expect((await fetch(`${baseUrl}/api/v1/ops/workspace/kitchen/stations/${dosaStation.id}`, { headers: { cookie: kitchen.sessionCookie } })).status).toBe(200);
    expect((await fetch(`${baseUrl}/api/v1/ops/workspace/kitchen/stations/${beverages.id}`, { headers: { cookie: kitchen.sessionCookie } })).status).toBe(403);

    // Cashier permitted cashier, denied waiter/owner
    expect((await fetch(`${baseUrl}/api/v1/ops/workspace/cashier`, { headers: { cookie: cashier.sessionCookie } })).status).toBe(200);
    expect((await fetch(`${baseUrl}/api/v1/ops/workspace/waiter`, { headers: { cookie: cashier.sessionCookie } })).status).toBe(403);

    // Owner permitted owner and all stations
    expect((await fetch(`${baseUrl}/api/v1/ops/workspace/owner`, { headers: { cookie: owner.sessionCookie } })).status).toBe(200);
    expect((await fetch(`${baseUrl}/api/v1/ops/workspace/kitchen/stations/${beverages.id}`, { headers: { cookie: owner.sessionCookie } })).status).toBe(200);

    // Socket.IO auth helper
    expect(await authenticateStaffSocket(authService, undefined)).toBeNull();
    const sockAuth = await authenticateStaffSocket(authService, waiter.sessionCookie);
    expect(sockAuth?.identity.login).toBe('waiter@ramanam.demo');

    // Revoke waiter sessions -> HTTP and Socket both fail
    await authService.revokeUserSessions(waiter.body.user.id, 'role_change');
    expect((await fetch(`${baseUrl}/api/v1/auth/me`, { headers: { cookie: waiter.sessionCookie } })).status).toBe(401);
    expect(await authenticateStaffSocket(authService, waiter.sessionCookie)).toBeNull();
  }, 30_000);

  it('rate limits repeated failed logins with 429', async () => {
    for (let i = 0; i < 10; i++) {
      const r = await loginAs('waiter@ramanam.demo', 'bad-password');
      expect(r.res.status).toBe(401);
    }
    const blocked = await loginAs('waiter@ramanam.demo', 'bad-password');
    expect(blocked.res.status).toBe(429);
  }, 60_000);

  it('refuses to run demo seed in production', async () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSeed = process.env.DEMO_SEED_ENABLED;
    process.env.NODE_ENV = 'production';
    process.env.DEMO_SEED_ENABLED = 'true';
    try {
      await expect(runDemoSeed(prisma, demoPass)).rejects.toThrow(/NODE_ENV=production/);
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevSeed === undefined) delete process.env.DEMO_SEED_ENABLED;
      else process.env.DEMO_SEED_ENABLED = prevSeed;
    }
  });

  it('sets Cache-Control: no-store on auth endpoints and rejects untrusted login origin', async () => {
    const badLoginOrigin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://evil.example',
      },
      body: JSON.stringify({ login: 'waiter@ramanam.demo', password: demoPass }),
    });
    expect(badLoginOrigin.status).toBe(403);

    const s = await loginAs('waiter@ramanam.demo');
    expect(s.res.status).toBe(200);
    expect(s.res.headers.get('cache-control')).toContain('no-store');

    const meRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { cookie: s.sessionCookie },
    });
    expect(meRes.status).toBe(200);
    expect(meRes.headers.get('cache-control')).toContain('no-store');

    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { cookie: s.sessionCookie, 'x-csrf-token': s.csrfToken },
    });
    expect(logoutRes.status).toBe(204);
    expect(logoutRes.headers.get('cache-control')).toContain('no-store');
  }, 20_000);

  it('rejects session-bound CSRF token from a different session', async () => {
    const sessionA = await loginAs('waiter@ramanam.demo');
    const sessionB = await loginAs('cashier@ramanam.demo');

    const mismatched = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: {
        cookie: sessionB.sessionCookie,
        'x-csrf-token': sessionA.csrfToken,
      },
    });
    expect(mismatched.status).toBe(403);
  }, 30_000);

  it('rejects cross-restaurant station access and ignores client-supplied role/restaurant headers', async () => {
    const otherRestaurant = await prisma.restaurant.upsert({
      where: { slug: 'other-bistro' },
      update: {},
      create: {
        name: 'Other Bistro',
        slug: 'other-bistro',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        active: true,
      },
    });
    const otherStation = await prisma.kitchenStation.upsert({
      where: { restaurantId_name: { restaurantId: otherRestaurant.id, name: 'Grill' } },
      update: {},
      create: { restaurantId: otherRestaurant.id, name: 'Grill', active: true },
    });

    const waiter = await loginAs('waiter@ramanam.demo');
    const forged = await fetch(`${baseUrl}/api/v1/ops/workspace/owner`, {
      headers: {
        cookie: waiter.sessionCookie,
        'x-role': 'OWNER',
        'x-restaurant-id': otherRestaurant.id,
      },
    });
    expect(forged.status).toBe(403);

    const owner = await loginAs('owner@ramanam.demo');
    const crossTenant = await fetch(`${baseUrl}/api/v1/ops/workspace/kitchen/stations/${otherStation.id}`, {
      headers: {
        cookie: owner.sessionCookie,
        'x-restaurant-id': otherRestaurant.id,
      },
    });
    expect(crossTenant.status).toBe(404);
  }, 30_000);

  it('issues Secure cookies when NODE_ENV=production', async () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const s = await loginAs('waiter@ramanam.demo');
      expect(s.res.status).toBe(200);
      const setCookies = s.res.headers.getSetCookie();
      expect(setCookies.some((c) => c.startsWith('df_staff_session=') && c.includes('Secure') && c.includes('HttpOnly'))).toBe(
        true,
      );
      expect(setCookies.some((c) => c.startsWith('df_csrf=') && c.includes('Secure'))).toBe(true);
    } finally {
      process.env.NODE_ENV = prev;
    }
  }, 20_000);

  it('enforces database uniqueness and foreign-key constraints on users and staff_sessions', async () => {
    const ramanam = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'ramanam' } });
    await expect(
      prisma.user.create({
        data: {
          restaurantId: ramanam.id,
          login: 'waiter@ramanam.demo',
          name: 'Duplicate Waiter',
          passwordHash: 'invalid',
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.staffSession.create({
        data: {
          userId: '00000000-0000-0000-0000-000000000000',
          restaurantId: ramanam.id,
          tokenHash: 'orphan-hash',
          csrfTokenHash: 'orphan-csrf',
          expiresAt: new Date(Date.now() + 60_000),
        },
      }),
    ).rejects.toThrow();
  });

  it('throttles rotating login identifiers from one IP and ignores spoofed X-Forwarded-For', async () => {
    // 14 distinct logins (with spoofed X-Forwarded-For headers) + 1 valid login = 15 attempts allowed by IP cap
    for (let i = 0; i < 14; i++) {
      const r = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': `203.0.113.${i + 10}`,
        },
        body: JSON.stringify({ login: `rotated-${i}@ramanam.demo`, password: 'bad-password' }),
      });
      expect(r.status).toBe(401);
    }

    // Valid login on attempt 15 succeeds and must NOT reset the IP-wide bucket
    const ok = await loginAs('waiter@ramanam.demo');
    expect(ok.res.status).toBe(200);

    // Attempt 16 with a new username + spoofed X-Forwarded-For hits 429 RATE_LIMITED
    const blocked = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': '198.51.100.99',
      },
      body: JSON.stringify({ login: 'rotated-final@ramanam.demo', password: 'bad-password' }),
    });
    expect(blocked.status).toBe(429);
    const body = (await blocked.json()) as { error: { code: string } };
    expect(body.error.code).toBe('RATE_LIMITED');
  }, 60_000);
});

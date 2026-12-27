import 'reflect-metadata';
import { Controller, ForbiddenException, Get } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryModule, DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { AppModule } from '../../../app.module.js';
import { parseTrustProxySetting } from '../../../config/env.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { assertSafeDemoSeedTarget, runDemoSeed } from '../../../database/seed.js';
import { resolveHomeRoute } from '../auth.constants.js';
import { AuthService } from '../auth.service.js';
import {
  AUTHENTICATED_ONLY_KEY,
  IS_PUBLIC_KEY,
  REQUIRED_PERMISSIONS_KEY,
} from '../decorators/decorators.js';
import { isAllowedOrigin, PermissionsGuard, resolveRouteAuthorizationPolicy, StaffAuthGuard } from '../guards/auth.guards.js';
import { LoginRateLimiter } from '../security/login-rate-limiter.js';

describe('M1C Auth & Security (unit)', () => {
  it('hashes and verifies passwords with Argon2id', async () => {
    const svc = new AuthService({} as never);
    const hash = await svc.hashPassword('DineFlowDemo!2026');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await svc.verifyPassword(hash, 'DineFlowDemo!2026')).toBe(true);
    expect(await svc.verifyPassword(hash, 'wrong-pass')).toBe(false);
  }, 20_000);

  it('hashes opaque tokens deterministically via SHA-256 without storing plaintext', () => {
    const svc = new AuthService({} as never);
    const raw = 'opaque-random-token-123';
    const digest = svc.hashToken(raw);
    expect(digest).toHaveLength(64);
    expect(digest).not.toContain(raw);
  });

  it('rate limiter enforces max attempts and resets after window', () => {
    const limiter = new LoginRateLimiter(3, 60_000);
    const t0 = 1_000_000;
    expect(limiter.checkAndRecord('127.0.0.1:a@b.c', t0).allowed).toBe(true);
    expect(limiter.checkAndRecord('127.0.0.1:a@b.c', t0 + 10).allowed).toBe(true);
    expect(limiter.checkAndRecord('127.0.0.1:a@b.c', t0 + 20).allowed).toBe(true);
    const blocked = limiter.checkAndRecord('127.0.0.1:a@b.c', t0 + 30);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(limiter.checkAndRecord('127.0.0.1:a@b.c', t0 + 61_000).allowed).toBe(true);
  });

  it('validates allowed origins strictly', () => {
    const allowed = 'http://127.0.0.1:8080,http://127.0.0.1:5174';
    expect(isAllowedOrigin('http://127.0.0.1:8080', allowed)).toBe(true);
    expect(isAllowedOrigin('https://evil.example', allowed)).toBe(false);
    expect(isAllowedOrigin(undefined, allowed)).toBe(true);
  });

  it('resolves authoritative home route by role', () => {
    expect(resolveHomeRoute(['WAITER'])).toBe('/waiter');
    expect(resolveHomeRoute(['KITCHEN'])).toBe('/kitchen');
    expect(resolveHomeRoute(['CASHIER'])).toBe('/cashier');
    expect(resolveHomeRoute(['MANAGER'])).toBe('/owner');
    expect(resolveHomeRoute(['OWNER'])).toBe('/owner');
  });

  it('bounds LoginRateLimiter storage via maxEntries and evicts expired entries', () => {
    const limiter = new LoginRateLimiter(5, 1_000, 3);
    expect(limiter.checkAndRecord('ip1:a', 100).allowed).toBe(true);
    expect(limiter.checkAndRecord('ip2:b', 200).allowed).toBe(true);
    expect(limiter.checkAndRecord('ip3:c', 300).allowed).toBe(true);
    expect(limiter.size()).toBe(3);

    // At t=1200, ip1:a is expired (>1000ms) and evicted on next record
    expect(limiter.checkAndRecord('ip4:d', 1200).allowed).toBe(true);
    expect(limiter.size()).toBeLessThanOrEqual(3);

    // Active entries never exceed maxEntries even under username rotation
    expect(limiter.checkAndRecord('ip5:e', 1250).allowed).toBe(true);
    expect(limiter.size()).toBeLessThanOrEqual(3);
  });

  it('validates restricted TRUST_PROXY settings and rejects unsafe broad proxy trust', () => {
    expect(parseTrustProxySetting('false')).toBe(false);
    expect(parseTrustProxySetting('loopback')).toBe('loopback');
    expect(parseTrustProxySetting('192.168.65.254')).toBe('192.168.65.254');
    expect(parseTrustProxySetting('172.28.0.0/24')).toBe('172.28.0.0/24');
    expect(parseTrustProxySetting('127.0.0.1, 172.28.0.2')).toEqual(['127.0.0.1', '172.28.0.2']);

    expect(() => parseTrustProxySetting('true')).toThrow(/Unsafe TRUST_PROXY/);
    expect(() => parseTrustProxySetting('*')).toThrow(/Unsafe TRUST_PROXY/);
    expect(() => parseTrustProxySetting('uniquelocal')).toThrow(/Unsafe TRUST_PROXY/);
    expect(() => parseTrustProxySetting('0.0.0.0/0')).toThrow(/Invalid or overly broad/);
    expect(() => parseTrustProxySetting('10.0.0.0/8')).toThrow(/Invalid or overly broad/);
    expect(() => parseTrustProxySetting('not-an-ip')).toThrow(/Invalid TRUST_PROXY/);
  });

  it('validates demo seed enablement, hosts, targets, connected DB identity, and password policy', async () => {
    expect(() => assertSafeDemoSeedTarget('postgresql://u:p@127.0.0.1:5434/dineflow_dev')).not.toThrow();
    expect(() => assertSafeDemoSeedTarget('postgresql://u:p@127.0.0.1:5435/dineflow_test')).not.toThrow();
    expect(() => assertSafeDemoSeedTarget('postgresql://u:p@127.0.0.1:5435/dineflow_m1d_verify')).not.toThrow();
    expect(() => assertSafeDemoSeedTarget('postgresql://u:p@127.0.0.1:5435/dineflow_verify_run01')).not.toThrow();
    expect(() => assertSafeDemoSeedTarget('postgresql://u:p@prod.db:5432/dineflow_dev')).toThrow(/non-local host/);
    expect(() => assertSafeDemoSeedTarget('postgresql://u:p@127.0.0.1:5435/dineflow_prod')).toThrow(
      /unapproved database target/,
    );

    const prevEnabled = process.env.DEMO_SEED_ENABLED;
    const prevDbUrl = process.env.DATABASE_URL;
    try {
      delete process.env.DEMO_SEED_ENABLED;
      await expect(runDemoSeed({} as never, 'ValidDemoPass1!')).rejects.toThrow(/DEMO_SEED_ENABLED=true/);

      process.env.DEMO_SEED_ENABLED = 'true';
      await expect(runDemoSeed({} as never, '')).rejects.toThrow(/DEMO_STAFF_PASSWORD/);
      await expect(runDemoSeed({} as never, 'short')).rejects.toThrow(/DEMO_STAFF_PASSWORD/);

      delete process.env.DATABASE_URL;
      await expect(runDemoSeed({} as never, 'ValidDemoPass1!')).rejects.toThrow(/DATABASE_URL/);

      process.env.DATABASE_URL = 'postgresql://u:p@127.0.0.1:5435/dineflow_test';
      const mismatchedPrisma = { $queryRaw: async () => [{ db: 'dineflow_prod' }] } as never;
      await expect(runDemoSeed(mismatchedPrisma, 'ValidDemoPass1!')).rejects.toThrow(
        /does not match approved target/,
      );
    } finally {
      if (prevEnabled === undefined) delete process.env.DEMO_SEED_ENABLED;
      else process.env.DEMO_SEED_ENABLED = prevEnabled;
      if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = prevDbUrl;
    }
  });

  it('fails closed at capacity so flooding keys cannot evict active throttle buckets', () => {
    const limiter = new LoginRateLimiter(2, 60_000, 2);
    expect(limiter.checkAndRecord('ip1:a', 100).allowed).toBe(true);
    expect(limiter.checkAndRecord('ip1:a', 101).allowed).toBe(true);
    expect(limiter.checkAndRecord('ip1:a', 102).allowed).toBe(false);

    expect(limiter.checkAndRecord('ip2:b', 103).allowed).toBe(true);
    expect(limiter.checkAndRecord('ip2:b', 104).allowed).toBe(true);
    expect(limiter.checkAndRecord('ip2:b', 105).allowed).toBe(false);

    expect(limiter.checkAndRecord('ip3:c', 106).allowed).toBe(false);
    expect(limiter.size()).toBe(2);
    expect(limiter.checkAndRecord('ip1:a', 107).allowed).toBe(false);
  });

  it('rejects unclassified, conflicting, and empty-permission authorization declarations in both guards', async () => {
    const reflector = new Reflector();
    const permGuard = new PermissionsGuard(reflector);
    const authGuard = new StaffAuthGuard(reflector, {} as never);

    class DummyController {
      unclassified() {}
      authenticatedOnly() {}
      publicAndPerms() {}
      publicAndAuthOnly() {}
      authOnlyAndPerms() {}
      emptyPerms() {}
    }
    Reflect.defineMetadata(AUTHENTICATED_ONLY_KEY, true, DummyController.prototype.authenticatedOnly);
    Reflect.defineMetadata(IS_PUBLIC_KEY, true, DummyController.prototype.publicAndPerms);
    Reflect.defineMetadata(REQUIRED_PERMISSIONS_KEY, ['orders:confirm'], DummyController.prototype.publicAndPerms);
    Reflect.defineMetadata(IS_PUBLIC_KEY, true, DummyController.prototype.publicAndAuthOnly);
    Reflect.defineMetadata(AUTHENTICATED_ONLY_KEY, true, DummyController.prototype.publicAndAuthOnly);
    Reflect.defineMetadata(AUTHENTICATED_ONLY_KEY, true, DummyController.prototype.authOnlyAndPerms);
    Reflect.defineMetadata(REQUIRED_PERMISSIONS_KEY, ['orders:confirm'], DummyController.prototype.authOnlyAndPerms);
    Reflect.defineMetadata(REQUIRED_PERMISSIONS_KEY, [], DummyController.prototype.emptyPerms);

    const makeCtx = (handler: (...args: unknown[]) => unknown) =>
      ({
        getHandler: () => handler,
        getClass: () => DummyController,
        switchToHttp: () => ({
          getRequest: () => ({ method: 'GET', headers: {}, staffAuth: { identity: { permissions: ['orders:confirm'] } } }),
        }),
      }) as never;

    expect(() => permGuard.canActivate(makeCtx(DummyController.prototype.unclassified))).toThrow(ForbiddenException);
    expect(() => permGuard.canActivate(makeCtx(DummyController.prototype.publicAndPerms))).toThrow(ForbiddenException);
    await expect(authGuard.canActivate(makeCtx(DummyController.prototype.publicAndPerms))).rejects.toThrow(
      ForbiddenException,
    );
    expect(() => permGuard.canActivate(makeCtx(DummyController.prototype.publicAndAuthOnly))).toThrow(ForbiddenException);
    expect(() => permGuard.canActivate(makeCtx(DummyController.prototype.authOnlyAndPerms))).toThrow(ForbiddenException);
    expect(() => permGuard.canActivate(makeCtx(DummyController.prototype.emptyPerms))).toThrow(ForbiddenException);
    expect(permGuard.canActivate(makeCtx(DummyController.prototype.authenticatedOnly))).toBe(true);
  });

  it('auto-discovers all registered NestJS controllers and enforces unambiguous authorization policies', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, DiscoveryModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    const discovery = moduleRef.get(DiscoveryService);
    const scanner = moduleRef.get(MetadataScanner);
    const reflector = moduleRef.get(Reflector);

    const controllers = discovery.getControllers();
    expect(controllers.length).toBeGreaterThanOrEqual(3);

    let inspectedRoutes = 0;
    for (const wrapper of controllers) {
      const instance = wrapper.instance as Record<string, unknown> | undefined;
      const metatype = wrapper.metatype;
      if (!instance || !metatype) continue;
      const proto = Object.getPrototypeOf(instance) as Record<string, unknown>;
      for (const methodName of scanner.getAllMethodNames(proto)) {
        const handler = proto[methodName];
        if (typeof handler !== 'function') continue;
        if (Reflect.getMetadata(METHOD_METADATA, handler) === undefined) continue;
        inspectedRoutes += 1;
        const policy = resolveRouteAuthorizationPolicy(reflector, handler, metatype);
        expect(policy.valid, `${metatype.name}.${methodName} invalid policy`).toBe(true);
      }
    }
    expect(inspectedRoutes).toBeGreaterThanOrEqual(9);

    // Verify a newly registered unclassified controller cannot escape automatic discovery
    @Controller('unregistered-test')
    class UnclassifiedController {
      @Get('leak')
      leak() {
        return 'ok';
      }
    }
    const testMod = await Test.createTestingModule({
      imports: [DiscoveryModule],
      controllers: [UnclassifiedController],
    }).compile();
    const testDiscovery = testMod.get(DiscoveryService);
    const testScanner = testMod.get(MetadataScanner);
    const testReflector = testMod.get(Reflector);
    const [w] = testDiscovery.getControllers();
    const h = (Object.getPrototypeOf(w!.instance) as Record<string, unknown>)['leak'] as object;
    expect(testScanner.getAllMethodNames(Object.getPrototypeOf(w!.instance))).toContain('leak');
    expect(resolveRouteAuthorizationPolicy(testReflector, h, w!.metatype!).valid).toBe(false);
  }, 30_000);
});

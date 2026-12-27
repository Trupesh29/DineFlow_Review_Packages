import { isIP } from 'node:net';
import { z } from 'zod';

const BROAD_TRUST_PROXY_KEYWORDS = new Set(['true', 'all', '*', 'uniquelocal', 'linklocal']);

export function parseTrustProxySetting(raw: string): false | string | string[] {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'false') return false;
  if (trimmed === 'loopback') return 'loopback';
  if (BROAD_TRUST_PROXY_KEYWORDS.has(trimmed.toLowerCase())) {
    throw new Error(`Unsafe TRUST_PROXY value "${trimmed}": unrestricted proxy trust is forbidden`);
  }

  const peers = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (peers.length === 0) return false;

  for (const peer of peers) {
    if (peer.toLowerCase() === 'loopback') continue;
    if (BROAD_TRUST_PROXY_KEYWORDS.has(peer.toLowerCase())) {
      throw new Error(`Unsafe TRUST_PROXY entry "${peer}"`);
    }
    if (peer.includes('/')) {
      const [ip, prefixStr] = peer.split('/');
      const family = isIP(ip ?? '');
      const prefix = Number(prefixStr);
      if (family === 4 && Number.isInteger(prefix) && prefix >= 16 && prefix <= 32) continue;
      if (family === 6 && Number.isInteger(prefix) && prefix >= 48 && prefix <= 128) continue;
      throw new Error(`Invalid or overly broad TRUST_PROXY CIDR "${peer}" (IPv4 >= /16, IPv6 >= /48 required)`);
    }
    if (isIP(peer) === 0) {
      throw new Error(`Invalid TRUST_PROXY IP/CIDR entry "${peer}"`);
    }
  }
  return peers.length === 1 ? peers[0]! : peers;
}

export interface GuestAddress {
  baseUrl: string;
  /** Printed codes carry a "test only" mark until the owner declares the address permanent. */
  testOnly: boolean;
}

/**
 * The public address of the guest site, used in every table QR code. Returns null when none is configured:
 * nothing may guess one. Messages never repeat the value, which could hold credentials.
 */
export function parseGuestAddress(env: {
  [key: string]: unknown;
  GUEST_PUBLIC_BASE_URL?: string;
  GUEST_PUBLIC_ADDRESS_PERMANENT?: string;
  NODE_ENV?: string;
}): GuestAddress | null {
  const raw = env.GUEST_PUBLIC_BASE_URL?.trim() ?? '';
  const flag = env.GUEST_PUBLIC_ADDRESS_PERMANENT?.trim() || 'false';
  if (flag !== 'true' && flag !== 'false') throw new Error('GUEST_PUBLIC_ADDRESS_PERMANENT must be true or false');
  const permanent = flag === 'true';
  if (!raw) {
    if (permanent) throw new Error('GUEST_PUBLIC_ADDRESS_PERMANENT needs GUEST_PUBLIC_BASE_URL');
    return null;
  }
  if (!/^https?:\/\//i.test(raw) || !URL.canParse(raw)) {
    throw new Error('GUEST_PUBLIC_BASE_URL must be a full address such as https://guest.example.com');
  }
  const url = new URL(raw);
  if (url.username || url.password || raw.includes('?') || raw.includes('#')) {
    throw new Error('GUEST_PUBLIC_BASE_URL must not contain credentials, a query or a fragment');
  }
  if (/[^/]/.test(url.pathname)) {
    throw new Error('GUEST_PUBLIC_BASE_URL must not contain a path: the guest site is served from the root');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const loopback = host === 'localhost' || host === '::1' || /^127\./.test(host);
  if (url.protocol !== 'https:' && !(loopback && env.NODE_ENV !== 'production')) {
    throw new Error('GUEST_PUBLIC_BASE_URL must use https: ordering does not work on phones over http');
  }
  if (permanent && (loopback || isIP(host) !== 0 || !host.includes('.') || host.endsWith('.local'))) {
    throw new Error('GUEST_PUBLIC_ADDRESS_PERMANENT needs a public domain name, not a local name or IP address');
  }
  return { baseUrl: url.origin, testOnly: !permanent };
}

/** How often guests may press Start Ordering in a minute, per network address and per table. */
const claimLimitsSchema = z.object({
  GUEST_CLAIMS_PER_MINUTE_PER_IP: z.coerce.number().int().min(1).max(1000).default(40),
  GUEST_CLAIMS_PER_MINUTE_PER_TABLE: z.coerce.number().int().min(1).max(1000).default(10),
});
export const guestClaimLimits = (raw: NodeJS.ProcessEnv = process.env) => claimLimitsSchema.parse(raw);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .refine((v) => v.startsWith('postgresql://') || v.startsWith('postgres://'), {
      message: 'DATABASE_URL must be a postgresql:// connection string',
    }),
  CORS_ORIGINS: z
    .string()
    .default('http://127.0.0.1:5175,http://127.0.0.1:5174,http://localhost:5175,http://localhost:5174,http://127.0.0.1:8080'),
  // Proposed configurable default: 8 hours (28800s).
  STAFF_SESSION_TTL_SECONDS: z.coerce.number().int().min(60).max(86400).default(28800),
  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(3).max(100).default(10),
  LOGIN_IP_RATE_LIMIT_MAX: z.coerce.number().int().min(5).max(500).default(30),
  LOGIN_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(10).max(3600).default(60),
  TRUST_PROXY: z
    .string()
    .default('false')
    .refine(
      (v) => {
        try {
          parseTrustProxySetting(v);
          return true;
        } catch {
          return false;
        }
      },
      { message: 'TRUST_PROXY must be false, loopback, or comma-separated explicit IPs/narrow CIDRs' },
    ),
  ...claimLimitsSchema.shape,
  GUEST_PUBLIC_BASE_URL: z.string().optional(),
  GUEST_PUBLIC_ADDRESS_PERMANENT: z.string().optional(),
}).superRefine((env, ctx) => {
  try {
    parseGuestAddress(env);
  } catch (err) {
    ctx.addIssue({ code: 'custom', path: ['GUEST_PUBLIC_BASE_URL'], message: (err as Error).message });
  }
});

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(raw: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const summary = parsed.error.issues.map((i) => `${i.path.join('.') || 'env'}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${summary}`);
  }
  return parsed.data;
}

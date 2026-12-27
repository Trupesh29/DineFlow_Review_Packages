/** M3-U-QR-06: the guest address in every table QR code. */
import { describe, expect, it } from 'vitest';
import { parseGuestAddress, validateEnv } from './env.js';

const parse = (GUEST_PUBLIC_BASE_URL?: string, GUEST_PUBLIC_ADDRESS_PERMANENT?: string, NODE_ENV?: string) =>
  parseGuestAddress({ GUEST_PUBLIC_BASE_URL, GUEST_PUBLIC_ADDRESS_PERMANENT, NODE_ENV });

describe('guest address', () => {
  it('is absent, not guessed, when nothing is configured', () => {
    for (const empty of [undefined, '', '   ']) expect(parse(empty)).toBeNull();
  });

  it('keeps only the site origin and marks it as a test address by default', () => {
    for (const same of ['https://guest.example.com', ' https://guest.example.com/ ', 'https://GUEST.example.com//', 'https://guest.example.com:443']) {
      expect(parse(same)).toEqual({ baseUrl: 'https://guest.example.com', testOnly: true });
    }
    expect(parse('https://guest.example.com:8443')?.baseUrl).toBe('https://guest.example.com:8443');
    expect(parse('https://guest.example.com', 'true')).toEqual({ baseUrl: 'https://guest.example.com', testOnly: false });
  });

  it('allows http only on this computer and never in production', () => {
    for (const local of ['http://127.0.0.1:8080', 'http://localhost:8080', 'http://[::1]:8080']) {
      expect(parse(local)).toEqual({ baseUrl: local, testOnly: true });
      expect(() => parse(local, undefined, 'production')).toThrow(/https/);
    }
    for (const plain of ['http://guest.example.com', 'http://192.168.1.20:8080', 'http://localhost.example.com', 'http://128.0.0.1']) {
      expect(() => parse(plain)).toThrow(/https/);
    }
  });

  it.each([
    'guest.example.com', '/guest', '//guest.example.com', 'ftp://guest.example.com', 'javascript:alert(1)', 'https://', 'https:guest.example.com',
    'https://user:secret@guest.example.com', 'https://guest.example.com?table=1', 'https://guest.example.com/?', 'https://guest.example.com#top',
    'https://guest.example.com/dineflow',
  ])('refuses %s without repeating it', (bad) => {
    let message = '';
    try {
      parse(bad);
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toMatch(/^GUEST_PUBLIC_BASE_URL must/);
    expect(message).not.toContain('secret');
  });

  it('calls only a public domain name permanent', () => {
    for (const local of ['https://192.168.1.20', 'https://[fd00::1]', 'http://127.0.0.1:8080', 'https://localhost', 'https://restaurant', 'https://pos.local']) {
      expect(() => parse(local, 'true')).toThrow(/public domain name/);
    }
    expect(() => parse(undefined, 'true')).toThrow(/needs GUEST_PUBLIC_BASE_URL/);
    expect(() => parse('https://guest.example.com', 'yes')).toThrow(/true or false/);
  });

  it('stops the API from starting with a wrong address', () => {
    const DATABASE_URL = 'postgresql://unused:unused@127.0.0.1:1/unused';
    expect(() => validateEnv({ DATABASE_URL, GUEST_PUBLIC_BASE_URL: 'http://guest.example.com' })).toThrow(/GUEST_PUBLIC_BASE_URL.*https/);
    expect(validateEnv({ DATABASE_URL }).PORT).toBe(3000);
  });
});

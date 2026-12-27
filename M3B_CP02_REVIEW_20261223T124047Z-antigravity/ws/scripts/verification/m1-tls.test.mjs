import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { after, before, describe, test } from 'node:test';
import {
  generateVerificationTls,
  OPENSSL_ENV_VAR,
  parseOpensslVersion,
  resolveOpenssl,
  validateVerificationTls,
} from './m1-tls.mjs';

const work = mkdtempSync(path.join(os.tmpdir(), 'df-m1-tls-test-'));
let openssl;

function opensslPinFor(certPath) {
  const pub = execFileSync(openssl.path, ['x509', '-in', certPath, '-pubkey', '-noout'], { encoding: 'utf8' });
  const der = execFileSync(openssl.path, ['pkey', '-pubin', '-outform', 'der'], { input: pub });
  return createHash('sha256').update(der).digest('base64');
}

function makeCert(name, { san = 'subjectAltName=IP:127.0.0.1,DNS:localhost', days = '1', bits = '2048' } = {}) {
  const dir = mkdtempSync(path.join(work, `${name}-`));
  const certPath = path.join(dir, 'cert.pem');
  const keyPath = path.join(dir, 'key.pem');
  execFileSync(openssl.path, [
    'req', '-x509', '-newkey', `rsa:${bits}`, '-nodes', '-keyout', keyPath, '-out', certPath,
    '-days', days, '-subj', '/CN=127.0.0.1', '-addext', san,
  ], { stdio: 'pipe' });
  return { certPath, keyPath, certPem: readFileSync(certPath), keyPem: readFileSync(keyPath), pin: opensslPinFor(certPath) };
}

before(() => {
  openssl = resolveOpenssl();
});
after(() => {
  rmSync(work, { recursive: true, force: true });
});

describe('M1 offline TLS: OpenSSL resolution (fail closed)', () => {
  test('resolves a real OpenSSL >= 3 with provenance', () => {
    assert.ok(openssl.version.major >= 3);
    assert.match(openssl.sha256, /^[0-9a-f]{64}$/);
    assert.ok(['env', 'path', 'git-for-windows'].includes(openssl.source));
  });

  test('missing OpenSSL everywhere throws', () => {
    assert.throws(
      () => resolveOpenssl({ env: { PATH: '' }, platform: 'linux', exists: () => false }),
      /OpenSSL >= 3 is required/,
    );
  });

  test('an explicit override that does not exist throws and never falls back', () => {
    assert.throws(
      () => resolveOpenssl({ env: { [OPENSSL_ENV_VAR]: path.join(work, 'nope', 'openssl.exe'), PATH: process.env.PATH } }),
      /points to a missing file/,
    );
  });

  test('OpenSSL major version below 3 throws', () => {
    assert.throws(
      () => resolveOpenssl({ env: { [OPENSSL_ENV_VAR]: openssl.path }, exec: () => 'OpenSSL 1.1.1w  11 Sep 2023' }),
      /too old/,
    );
  });

  test('a non-OpenSSL toolkit (LibreSSL) throws', () => {
    assert.throws(
      () => resolveOpenssl({ env: { [OPENSSL_ENV_VAR]: openssl.path }, exec: () => 'LibreSSL 3.3.6' }),
      /Unsupported TLS toolkit/,
    );
  });

  test('an OpenSSL binary that cannot execute throws', () => {
    assert.throws(
      () => resolveOpenssl({ env: { [OPENSSL_ENV_VAR]: openssl.path }, exec: () => { throw new Error('spawn EACCES'); } }),
      /could not be executed/,
    );
  });

  test('version parser', () => {
    assert.deepEqual(parseOpensslVersion('OpenSSL 3.5.5 27 Jan 2026 (Library: OpenSSL 3.5.5 27 Jan 2026)'), { major: 3, minor: 5, patch: 5 });
    assert.equal(parseOpensslVersion('LibreSSL 3.3.6'), null);
  });
});

describe('M1 offline TLS: generation and independent validation', () => {
  test('happy path: valid self-signed cert, matching key, SAN, <=24h, cross-checked pin', () => {
    const dir = mkdtempSync(path.join(work, 'gen-'));
    const out = generateVerificationTls(dir, { openssl });
    assert.equal(out.spkiPin, opensslPinFor(out.certPath));
    assert.equal(out.provenance.pinCrossChecked, true);
    assert.ok(out.provenance.rsaBits >= 2048);
    assert.equal(out.provenance.opensslPath, openssl.path);
    const hours = (Date.parse(out.provenance.certValidTo) - Date.parse(out.provenance.certValidFrom)) / 3.6e6;
    assert.ok(hours <= 24);
  });

  test('the private key never appears in provenance', () => {
    const dir = mkdtempSync(path.join(work, 'gen-secret-'));
    const out = generateVerificationTls(dir, { openssl });
    const keyPem = readFileSync(out.keyPath, 'utf8');
    const keyBody = keyPem.split(/\r?\n/).filter((l) => l && !l.startsWith('-----')).join('');
    const serialized = JSON.stringify(out.provenance);
    assert.ok(!serialized.includes('PRIVATE KEY'));
    assert.ok(!serialized.includes(keyBody.slice(0, 64)));
    assert.ok(!Object.keys(out.provenance).some((k) => /key(pem|path)?$/i.test(k) && k !== 'opensslPath'));
  });

  test('wrong SAN is rejected', () => {
    const c = makeCert('san', { san: 'subjectAltName=DNS:example.com' });
    assert.throws(() => validateVerificationTls({ certPem: c.certPem, keyPem: c.keyPem, opensslPin: c.pin }), /SAN does not cover/);
  });

  test('missing localhost SAN is rejected', () => {
    const c = makeCert('san-ip-only', { san: 'subjectAltName=IP:127.0.0.1' });
    assert.throws(() => validateVerificationTls({ certPem: c.certPem, keyPem: c.keyPem, opensslPin: c.pin }), /DNS localhost/);
  });

  test('key mismatch is rejected', () => {
    const a = makeCert('key-a');
    const b = makeCert('key-b');
    assert.throws(() => validateVerificationTls({ certPem: a.certPem, keyPem: b.keyPem, opensslPin: a.pin }), /does not match/);
  });

  test('validity longer than 24h is rejected', () => {
    const c = makeCert('long', { days: '2' });
    assert.throws(() => validateVerificationTls({ certPem: c.certPem, keyPem: c.keyPem, opensslPin: c.pin }), /exceeds 24h/);
  });

  test('RSA key below 2048 bits is rejected', () => {
    const c = makeCert('weak', { bits: '1024' });
    assert.throws(() => validateVerificationTls({ certPem: c.certPem, keyPem: c.keyPem, opensslPin: c.pin }), />= 2048 bits/);
  });

  test('expired (not currently valid) certificate is rejected', () => {
    const c = makeCert('expired');
    assert.throws(
      () => validateVerificationTls({ certPem: c.certPem, keyPem: c.keyPem, opensslPin: c.pin, now: Date.now() + 2 * 24 * 3.6e6 }),
      /not currently valid/,
    );
  });

  test('pin mismatch is rejected', () => {
    const c = makeCert('pin');
    const other = makeCert('pin-other');
    assert.throws(() => validateVerificationTls({ certPem: c.certPem, keyPem: c.keyPem, opensslPin: other.pin }), /pin mismatch/);
    assert.throws(() => validateVerificationTls({ certPem: c.certPem, keyPem: c.keyPem, opensslPin: '' }), /pin mismatch/);
  });

  test('a corrupted certificate is rejected', () => {
    const c = makeCert('corrupt');
    const lines = String(c.certPem).split(/\r?\n/);
    const i = lines.findIndex((l) => l.startsWith('-----END')) - 2; // a full base64 line inside the signature
    const ch = lines[i][10];
    lines[i] = lines[i].slice(0, 10) + (ch === 'A' ? 'B' : 'A') + lines[i].slice(11);
    const bad = Buffer.from(lines.join('\n'));
    assert.notDeepEqual(bad, c.certPem);
    assert.throws(() => validateVerificationTls({ certPem: bad, keyPem: c.keyPem, opensslPin: c.pin }));
  });

  test('generation fails closed when OpenSSL generation errors', () => {
    const dir = mkdtempSync(path.join(work, 'gen-fail-'));
    assert.throws(() => generateVerificationTls(dir, { openssl, exec: () => { throw new Error('req failed'); } }), /req failed/);
  });
});

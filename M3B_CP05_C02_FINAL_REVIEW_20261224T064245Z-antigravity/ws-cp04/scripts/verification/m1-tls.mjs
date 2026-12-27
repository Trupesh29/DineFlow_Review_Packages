// Offline, fail-closed TLS material for the M1 HTTPS verification stage.
//
// Generates a disposable self-signed certificate with the host OpenSSL (>= 3) instead of downloading
// OpenSSL into a container on every run, then validates the result independently with Node's
// X509Certificate. The SPKI pin is computed twice (OpenSSL-extracted DER and Node-extracted DER) and
// must match. No step falls back to a weaker path: any failure throws.
import { execFileSync } from 'node:child_process';
import { createHash, createPrivateKey, X509Certificate } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

export const OPENSSL_ENV_VAR = 'DINEFLOW_VERIFY_OPENSSL';
export const MIN_OPENSSL_MAJOR = 3;
export const TLS_SUBJECT = '/CN=127.0.0.1';
export const TLS_SAN = 'subjectAltName=IP:127.0.0.1,DNS:localhost';
export const TLS_DAYS = 1;
export const MIN_RSA_BITS = 2048;
export const MAX_VALIDITY_MS = 24 * 60 * 60 * 1000;
const CLOCK_SKEW_MS = 5 * 60 * 1000;

const defaultDeps = {
  exec: (file, args, opts = {}) => execFileSync(file, args, { stdio: 'pipe', windowsHide: true, ...opts }),
  exists: existsSync,
  readFile: readFileSync,
  env: process.env,
  platform: process.platform,
  now: () => Date.now(),
};

function findOnPath(name, deps) {
  const exts = deps.platform === 'win32' ? ['.exe', ''] : [''];
  const dirs = String(deps.env.PATH ?? deps.env.Path ?? '').split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = path.join(dir, `${name}${ext}`);
      if (deps.exists(candidate)) return candidate;
    }
  }
  return null;
}

function windowsGitCandidates(deps) {
  if (deps.platform !== 'win32') return [];
  const roots = [deps.env.ProgramFiles, deps.env['ProgramFiles(x86)'], 'C:\\Program Files'].filter(Boolean);
  const out = [];
  for (const root of [...new Set(roots)]) {
    out.push(path.join(root, 'Git', 'usr', 'bin', 'openssl.exe'), path.join(root, 'Git', 'mingw64', 'bin', 'openssl.exe'));
  }
  return out;
}

export function parseOpensslVersion(text) {
  const m = /^OpenSSL\s+(\d+)\.(\d+)\.(\d+)/.exec(String(text).trim());
  if (!m) return null;
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]) };
}

/**
 * Resolve the OpenSSL binary: explicit override, then PATH, then the Git for Windows locations.
 * An explicit override that is unusable is an error (no silent fallback).
 */
export function resolveOpenssl(overrides = {}) {
  const deps = { ...defaultDeps, ...overrides };
  const override = deps.env[OPENSSL_ENV_VAR];
  let candidates;
  let source;
  if (override) {
    if (!deps.exists(override)) throw new Error(`${OPENSSL_ENV_VAR} points to a missing file: ${override}`);
    candidates = [override];
    source = 'env';
  } else {
    const onPath = findOnPath('openssl', deps);
    candidates = [...(onPath ? [onPath] : []), ...windowsGitCandidates(deps).filter((c) => deps.exists(c))];
    source = onPath ? 'path' : 'git-for-windows';
  }
  if (candidates.length === 0) {
    throw new Error(
      `OpenSSL >= ${MIN_OPENSSL_MAJOR} is required for the M1 HTTPS stage and was not found. ` +
        `Install it (Git for Windows ships one) or set ${OPENSSL_ENV_VAR} to its absolute path.`,
    );
  }
  const binary = candidates[0];
  let versionText;
  try {
    versionText = String(deps.exec(binary, ['version'], { encoding: 'utf8' })).trim();
  } catch (err) {
    throw new Error(`OpenSSL at ${binary} could not be executed: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
  }
  const version = parseOpensslVersion(versionText);
  if (!version) throw new Error(`Unsupported TLS toolkit at ${binary}: "${versionText}" (OpenSSL >= ${MIN_OPENSSL_MAJOR} required)`);
  if (version.major < MIN_OPENSSL_MAJOR) {
    throw new Error(`OpenSSL ${version.major}.${version.minor}.${version.patch} at ${binary} is too old (>= ${MIN_OPENSSL_MAJOR} required)`);
  }
  const sha256 = createHash('sha256').update(deps.readFile(binary)).digest('hex');
  return { path: binary, source, versionText, version, sha256 };
}

/** Independent Node validation. Throws on any deviation; returns the Node-computed SPKI pin. */
export function validateVerificationTls({ certPem, keyPem, opensslPin, now = Date.now() }) {
  let cert;
  let key;
  try {
    cert = new X509Certificate(certPem);
  } catch (err) {
    throw new Error(`TLS certificate does not parse: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
  }
  try {
    key = createPrivateKey(keyPem);
  } catch (err) {
    throw new Error('TLS private key does not parse', { cause: err });
  }
  const pub = cert.publicKey;
  if (pub.asymmetricKeyType !== 'rsa') throw new Error(`TLS key type must be RSA, got ${pub.asymmetricKeyType}`);
  const bits = pub.asymmetricKeyDetails?.modulusLength ?? 0;
  if (bits < MIN_RSA_BITS) throw new Error(`TLS RSA key must be >= ${MIN_RSA_BITS} bits, got ${bits}`);
  if (!cert.checkIssued(cert) || !cert.verify(pub)) throw new Error('TLS certificate is not a valid self-signed certificate');
  if (!cert.checkPrivateKey(key)) throw new Error('TLS private key does not match the certificate');
  if (cert.checkIP('127.0.0.1') !== '127.0.0.1') throw new Error('TLS certificate SAN does not cover IP 127.0.0.1');
  if (cert.checkHost('localhost') !== 'localhost') throw new Error('TLS certificate SAN does not cover DNS localhost');
  const from = Date.parse(cert.validFrom);
  const to = Date.parse(cert.validTo);
  if (!Number.isFinite(from) || !Number.isFinite(to)) throw new Error('TLS certificate validity window is unreadable');
  if (to - from > MAX_VALIDITY_MS) throw new Error(`TLS certificate validity exceeds 24h (${Math.round((to - from) / 3.6e6)}h)`);
  if (now + CLOCK_SKEW_MS < from || now >= to) throw new Error('TLS certificate is not currently valid');
  const nodePin = createHash('sha256').update(pub.export({ type: 'spki', format: 'der' })).digest('base64');
  if (!opensslPin || nodePin !== opensslPin) throw new Error('TLS SPKI pin mismatch between OpenSSL and Node computations');
  return { spkiPin: nodePin, fingerprint256: cert.fingerprint256, validFrom: cert.validFrom, validTo: cert.validTo, rsaBits: bits };
}

/**
 * Generate cert.pem and key.pem in tlsDir with the host OpenSSL, validate them independently,
 * and return the SPKI pin plus non-secret provenance. The private key never leaves tlsDir.
 */
export function generateVerificationTls(tlsDir, overrides = {}) {
  const deps = { ...defaultDeps, ...overrides };
  const openssl = overrides.openssl ?? resolveOpenssl(deps);
  const certPath = path.join(tlsDir, 'cert.pem');
  const keyPath = path.join(tlsDir, 'key.pem');
  deps.exec(openssl.path, [
    'req', '-x509', '-newkey', `rsa:${MIN_RSA_BITS}`, '-nodes',
    '-keyout', keyPath, '-out', certPath,
    '-days', String(TLS_DAYS), '-subj', TLS_SUBJECT, '-addext', TLS_SAN,
  ]);
  const pubPem = deps.exec(openssl.path, ['x509', '-in', certPath, '-pubkey', '-noout'], { encoding: 'utf8' });
  const spkiDer = deps.exec(openssl.path, ['pkey', '-pubin', '-outform', 'der'], { input: pubPem });
  const opensslPin = createHash('sha256').update(spkiDer).digest('base64');
  const checked = validateVerificationTls({
    certPem: deps.readFile(certPath),
    keyPem: deps.readFile(keyPath),
    opensslPin,
    now: deps.now(),
  });
  return {
    certPath,
    keyPath,
    spkiPin: checked.spkiPin,
    provenance: {
      generator: 'host-openssl',
      opensslPath: openssl.path,
      opensslSource: openssl.source,
      opensslVersion: openssl.versionText,
      opensslSha256: openssl.sha256,
      certFingerprint256: checked.fingerprint256,
      certValidFrom: checked.validFrom,
      certValidTo: checked.validTo,
      rsaBits: checked.rsaBits,
      spkiPin: checked.spkiPin,
      pinCrossChecked: true,
    },
  };
}

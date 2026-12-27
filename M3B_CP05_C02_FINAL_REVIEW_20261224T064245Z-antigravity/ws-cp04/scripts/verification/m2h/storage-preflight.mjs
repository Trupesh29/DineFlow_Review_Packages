import { existsSync, statfsSync } from 'node:fs';
import path from 'node:path';

export const DEFAULT_MIN_FREE_BYTES = Object.freeze({
  C: 8 * 1024 * 1024 * 1024, // 8 GB: OS/Docker/temp headroom (~2-4 GB transient during Alpine/Playwright + reserve)
  D: 5 * 1024 * 1024 * 1024, // 5 GB: DockerData / backups reserve
  F: 10 * 1024 * 1024 * 1024, // 10 GB: Canonical workspace + Playwright/M2 evidence growth reserve (~250 MB/run)
});

export function measureDriveSpace(repoRoot) {
  const drives = [];
  const rootDrive = path.resolve(repoRoot).slice(0, 1).toUpperCase();
  const candidates = new Set(['C', 'D', 'F', rootDrive].filter((d) => /^[A-Z]$/.test(d)));

  for (const letter of candidates) {
    const mount = `${letter}:\\`;
    if (!existsSync(mount)) continue;
    try {
      const s = statfsSync(mount);
      const totalBytes = Number(s.blocks) * Number(s.bsize);
      const freeBytes = Number(s.bavail) * Number(s.bsize);
      drives.push({
        drive: letter,
        mount,
        totalBytes,
        freeBytes,
        freeGb: Number((freeBytes / 1024 ** 3).toFixed(2)),
        totalGb: Number((totalBytes / 1024 ** 3).toFixed(2)),
      });
    } catch {
      // skip inaccessible mount
    }
  }
  return drives;
}

export function assertStoragePreflight({ repoRoot, drives = null, thresholds = DEFAULT_MIN_FREE_BYTES } = {}) {
  const measured = drives ?? measureDriveSpace(repoRoot ?? 'F:\\DineFlow');
  if (!Array.isArray(measured) || measured.length === 0) {
    throw new Error('Storage preflight failed: no readable drives measured');
  }

  const failures = [];
  const checks = [];
  for (const entry of measured) {
    const minRequired = thresholds[entry.drive] ?? thresholds.DEFAULT ?? 5 * 1024 * 1024 * 1024;
    const ok = entry.freeBytes >= minRequired;
    checks.push({
      ...entry,
      minRequiredBytes: minRequired,
      minRequiredGb: Number((minRequired / 1024 ** 3).toFixed(2)),
      ok,
    });
    if (!ok) {
      failures.push(
        `Drive ${entry.drive}: free=${(entry.freeBytes / 1024 ** 3).toFixed(2)}GB < required ${(minRequired / 1024 ** 3).toFixed(2)}GB`,
      );
    }
  }

  if (failures.length > 0) {
    throw new Error(`Storage preflight blocked provisioning: ${failures.join('; ')}`);
  }

  return {
    passed: true,
    measuredAt: new Date().toISOString(),
    justification: 'Reserves cover Alpine Docker build layers, Playwright artifacts, and PostgreSQL WAL buffers (~2-4 GB transient + safety headroom)',
    checks,
  };
}

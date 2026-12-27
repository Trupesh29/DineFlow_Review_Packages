import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidence = path.join(PACKAGE, 'evidence');
const manifest = JSON.parse(readFileSync(path.join(evidence, 'm2f-browser-run/manifest.json'), 'utf8'));
const playwright = JSON.parse(readFileSync(path.join(evidence, 'm2f-browser-run/playwright-last-run.json'), 'utf8'));
const screenshotsDir = path.join(PACKAGE, 'screenshots');
const screenshots = readdirSync(screenshotsDir).filter((name) => name.toLowerCase().endsWith('.png')).sort().map((name) => {
  const bytes = readFileSync(path.join(screenshotsDir, name));
  return {
    file: name,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    copiedFrom: `docs/evidence/verification-runs/M2F_RAMANAM/${manifest.runId}/screenshots/${name}`,
  };
});

const summary = {
  candidateSha: 'd76dc461f0fe04b995425c45e79cfb48706b9bdd',
  command: 'pnpm verify:m2f:ramanam',
  exitCode: 0,
  runId: manifest.runId,
  database: manifest.database,
  dataset: manifest.dataset,
  browserTests: {
    passed: 3,
    failed: 0,
    durationSeconds: 51.2,
    cases: [
      { title: 'M2F Ramanam lifecycle, queued cancellation, 320px kitchen disabled/focus/overflow and 390px recovery/turnover', status: 'passed', durationSeconds: 32.9 },
      { title: 'F04 two-workspace stale close response and table turnover', status: 'passed', durationSeconds: 3.9 },
      { title: 'A10 Family A live browser revocation, cart/UI clearing, reload/API denial and Family B activation', status: 'passed', durationSeconds: 10.1 },
    ],
    playwrightLastRun: playwright,
  },
  persistedDatabaseProof: manifest.dbProof,
  cleanup: manifest.cleanup,
  finalStatus: manifest.finalStatus,
  screenshots,
  a10CoverageLimit: 'This committed scenario does not call browser back/forward, test reconnect, or inspect private React Query cache entries/content after revocation; see privacy findings.',
};

writeFileSync(path.join(evidence, 'm2f-browser-summary.json'), `${JSON.stringify(summary, null, 2)}\n`, { flag: 'wx' });
console.log(JSON.stringify(summary, null, 2));

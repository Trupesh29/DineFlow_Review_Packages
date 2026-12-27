/** M3-G-RES-02: each kind of bad evidence makes the gate fail, and for that reason alone. */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath, URL } from 'node:url';
import { REQUIRED, SUITES } from './m3b-registry.mjs';

const GATE = fileURLToPath(new URL('./verify-m3b.mjs', import.meta.url));

function gate(fault) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'dineflow-m3b-control-'));
  try {
    const run = spawnSync(process.execPath, [GATE, `--plant=${fault}`, '--out', dir], { encoding: 'utf8', timeout: 60_000 });
    const report = JSON.parse(readFileSync(path.join(dir, 'gate.json'), 'utf8'));
    const networks = execFileSync('docker', ['network', 'ls', '--format', '{{.Name}}'], { encoding: 'utf8' });
    assert.ok(!networks.includes(report.runId.toLowerCase()), 'the control leaves nothing behind');
    assert.deepEqual(report.cleanup.cleaned.networks, [`dineflow-m3b-gate-${report.runId.toLowerCase()}`], 'its own resource was cleaned up');
    return { exit: run.status, out: run.stdout, report, problems: report.problems.filter((p) => p.kind !== 'NOT_PROVEN') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('passes when everything is in order', () => {
  const { exit, out, report } = gate('none');
  assert.deepEqual([exit, report.passed, report.problems, report.totals.passed], [0, true, [], 3]);
  assert.match(out, /M3B GATE PASSED/);
});

const FAULTS = {
  missing: ['MISSING', /ran 2 of 3 registered checks/],
  skipped: ['SKIPPED', /planted check 2 \(skipped\)/],
  failed: ['FAILED', /planted check 2$/],
  duplicate: ['DUPLICATE', /planted check 1$/],
  incomplete: ['INCOMPLETE', /left no result/],
  'stale-run': ['STALE', /belongs to run 20260101T000000Z-00000000/],
  'stale-source': ['STALE', /made with other source code/],
  leftover: ['LEFTOVER', /^network dineflow-m3b-gate-.*-forgotten$/],
};
/** What the fault also has to cause, because the same check is missed twice. */
const ALSO = { missing: [/^PLANT-01: found 0 of 1 checks "planted check 3"/], duplicate: [/ran 4 checks, 3 are registered/, /^PLANT-01: found 2 of 1 checks "planted check 1"/] };
for (const [fault, [kind, detail]] of Object.entries(FAULTS)) {
  test(`fails on a ${fault} fault, and names it`, () => {
    const { exit, out, report, problems } = gate(fault);
    assert.deepEqual([exit, report.passed], [1, false]);
    assert.equal(problems[0].kind, kind);
    assert.match(problems[0].detail, detail);
    const also = ALSO[fault] ?? [];
    assert.equal(problems.length, 1 + also.length, JSON.stringify(problems));
    also.forEach((expected, i) => assert.match(problems[i + 1].detail, expected));
    assert.match(out, new RegExp(`${kind}: .*[\\s\\S]*M3B GATE FAILED`));
  });
}

test('the registry holds exactly the frozen M3B tests, each bound to a registered file', () => {
  const FROZEN = `M3-T01 M3-T03 M3-S03 M3-S04 M3-S05 M3-I-QR-01 M3-I-QR-02 M3-I-QR-03 M3-I-QR-04 M3-E-QR-05 M3-U-QR-06 M3-E-QR-07 M3-E-QR-08
    M3-I-ACC-01 M3-I-ACC-02 M3-I-ACC-03 M3-I-ACC-04 M3-I-ACC-05 M3-I-ACC-06 M3-I-ACC-07 M3-I-ACC-08 M3-I-ACC-09 M3-E-ACC-10 M3-I-ACC-11
    M3-E-POS-06 M3-U-POS-07 M3-I-SYNC-03 M3-I-MIG-04 M3-G-DEP-01 M3-G-RES-01 M3-G-RES-02`.split(/\s+/);
  assert.equal(FROZEN.length, 31);
  assert.deepEqual(Object.keys(REQUIRED).sort(), [...FROZEN].sort());
  for (const [id, bindings] of Object.entries(REQUIRED)) {
    assert.ok(bindings.length, id);
    for (const b of bindings) {
      assert.ok(b.checks > 0, id);
      assert.ok(SUITES.find((s) => s.id === b.suite)?.files[b.file] >= b.checks, `${id}: ${b.file}`);
    }
  }
});

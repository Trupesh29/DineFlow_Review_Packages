import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { getM2gConfig, loginOpsActor, queryTestDbRaw } from './actors/actor-harness.ts';
import { runT1StandardQr, type M2gActorPool } from './scenarios/scenarios.ts';

const mode = process.env.M2G_RELIABILITY_MODE ?? '';
const durationMs = Number(process.env.M2G_RELIABILITY_DURATION_MS ?? 0);
test.skip(!['A', 'B_PRE', 'B_T1', 'C'].includes(mode), 'Only the owned extended F-H01 diagnostic runner may invoke this test');

test('six-role proxied Kitchen reliability diagnostic', async ({ browser }) => {
  if (!Number.isInteger(durationMs) || durationMs < 30_000 || durationMs > 900_000) {
    throw new Error('Diagnostic duration outside the bounded 30–900 second range');
  }
  test.setTimeout(durationMs + 180_000);
  const cfg = getM2gConfig();
  const diagnostics = { pageErrors: [] as string[], consoleErrors: [] as string[],
    expectedConsoleErrors: [] as string[], http5xx: [] as string[] };
  const output: Record<string, unknown> = {
    mode, durationMs, startedAt: new Date().toISOString(), samples: [],
    stationIsolation: {}, t1: null, failure: null,
  };
  const actors = await Promise.all([
    loginOpsActor(browser, cfg, { label: `${mode}-Owner`, email: 'owner@ramanam.demo', targetPath: '/ops/owner', diagnostics }),
    loginOpsActor(browser, cfg, { label: `${mode}-Manager`, email: 'manager@ramanam.demo', targetPath: '/ops/owner', diagnostics }),
    loginOpsActor(browser, cfg, { label: `${mode}-Waiter`, email: 'waiter@ramanam.demo', targetPath: '/ops/waiter', diagnostics }),
    loginOpsActor(browser, cfg, { label: `${mode}-Cashier`, email: 'cashier@ramanam.demo', targetPath: '/ops/cashier', diagnostics }),
    loginOpsActor(browser, cfg, { label: `${mode}-KitchenMain`, email: 'kitchen@ramanam.demo', targetPath: '/ops/kitchen', diagnostics }),
    loginOpsActor(browser, cfg, { label: `${mode}-KitchenDosa`, email: 'kitchen-dosa@ramanam.demo', targetPath: '/ops/kitchen', diagnostics }),
  ]);
  const [owner, manager, waiter, cashier, kitchenPrimary, kitchenDosa] = actors;
  const pool: M2gActorPool = {
    browser, cfg, ownerPage: owner.page, managerPage: manager.page, waiterPage: waiter.page,
    cashierPage: cashier.page, kitchenPrimaryPage: kitchenPrimary.page,
    kitchenDosaPage: kitchenDosa.page, diagnostics,
  };
  const stationId = (name: string) => queryTestDbRaw(cfg.verifyDb,
    `SELECT id FROM kitchen_stations WHERE name = '${name}' LIMIT 1`);
  const beverages = stationId('Beverages');
  const dosa = stationId('Dosa');
  const poll = async (page: typeof kitchenPrimary.page, id: string) => page.evaluate(async (station) => {
    const started = performance.now();
    const response = await fetch(`/api/v1/kitchen/stations/${station}/tasks`, { credentials: 'include' });
    return { status: response.status, requestId: response.headers.get('x-request-id'),
      elapsedMs: Math.round(performance.now() - started) };
  }, id);
  try {
    if (mode !== 'B_PRE') output.t1 = await runT1StandardQr(pool);
    const isolation = await Promise.all([poll(kitchenDosa.page, beverages), poll(kitchenPrimary.page, dosa)]);
    expect(isolation.map((item) => item.status), 'cross-station reads stay forbidden').toEqual([403, 403]);
    output.stationIsolation = { dosaToBeverages: isolation[0].status, mainToDosa: isolation[1].status };

    const started = Date.now();
    let iteration = 0;
    let resumed = false;
    while (Date.now() - started < durationMs) {
      const elapsed = Date.now() - started;
      if (mode === 'C' && !resumed && elapsed >= 135_000) {
        await Promise.all([kitchenPrimary.page.reload(), kitchenDosa.page.reload()]);
        resumed = true;
        output.resumedAt = new Date().toISOString();
      }
      const idle = mode === 'C' && elapsed >= 90_000 && elapsed < 135_000;
      if (!idle) {
        const [main, secondary] = await Promise.all([
          poll(kitchenPrimary.page, beverages), poll(kitchenDosa.page, dosa),
        ]);
        (output.samples as unknown[]).push({ time: new Date().toISOString(), elapsedMs: elapsed,
          main, secondary });
        expect([200, 304], 'primary Kitchen scoped read').toContain(main.status);
        expect([200, 304], 'Dosa Kitchen scoped read').toContain(secondary.status);
      }
      if (iteration % 8 === 0) {
        await Promise.all([owner.page.reload(), cashier.page.reload()]);
      }
      expect(diagnostics.http5xx, 'zero unexpected browser-path HTTP 5xx').toEqual([]);
      expect(diagnostics.pageErrors, 'zero uncaught browser errors').toEqual([]);
      iteration++;
      await new Promise((resolve) => setTimeout(resolve, 15_000));
    }
    output.iterations = iteration;
    output.status = 'PASS';
  } catch (err) {
    output.status = 'FAIL';
    output.failure = err instanceof Error ? err.message.slice(0, 500) : String(err).slice(0, 500);
    throw err;
  } finally {
    output.finishedAt = new Date().toISOString();
    output.http5xx = diagnostics.http5xx;
    output.pageErrors = diagnostics.pageErrors;
    output.consoleErrors = diagnostics.consoleErrors.map((s) => s.slice(0, 200));
    writeFileSync(path.join(cfg.reportDir, 'reliability-diagnostic.json'), JSON.stringify(output, null, 2) + '\n');
    await Promise.all(actors.map((actor) => actor.context.close()));
  }
});

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { getM2gConfig, loginOpsActor } from './actors/actor-harness.ts';
import type { ScenarioReport } from './assertions/invariants.ts';
import { M2G_SCENARIO_RUNNERS, type M2gActorPool } from './scenarios/scenarios.ts';

const SELECTED = (process.env.M2G_SCENARIO || 'T1')
  .split(',')
  .map((s) => s.trim().toUpperCase())
  .filter(Boolean);

test.describe('M2G Ramanam — Independent Operational Scenarios', () => {
  test.setTimeout(240_000);
  test.use({ actionTimeout: 20_000 });

  for (const id of SELECTED) {
    const runner = M2G_SCENARIO_RUNNERS[id];
    if (!runner) {
      throw new Error(`Unsupported M2G_SCENARIO="${id}". Valid keys: ${Object.keys(M2G_SCENARIO_RUNNERS).join(', ')}`);
    }

    test(`Scenario ${id}`, async ({ browser }) => {
      const cfg = getM2gConfig();
      const diagnostics = { pageErrors: [], consoleErrors: [], expectedConsoleErrors: [], http5xx: [] };

      const [owner, manager, waiter, cashier, kitchenPrimary, kitchenDosa] = await Promise.all([
        loginOpsActor(browser, cfg, { label: `${id}-Owner`, email: 'owner@ramanam.demo', targetPath: '/ops/owner', diagnostics }),
        loginOpsActor(browser, cfg, { label: `${id}-Manager`, email: 'manager@ramanam.demo', targetPath: '/ops/owner', diagnostics }),
        loginOpsActor(browser, cfg, { label: `${id}-Waiter`, email: 'waiter@ramanam.demo', targetPath: '/ops/waiter', diagnostics }),
        loginOpsActor(browser, cfg, { label: `${id}-Cashier`, email: 'cashier@ramanam.demo', targetPath: '/ops/cashier', diagnostics }),
        loginOpsActor(browser, cfg, { label: `${id}-KitchenMain`, email: 'kitchen@ramanam.demo', targetPath: '/ops/kitchen', diagnostics }),
        loginOpsActor(browser, cfg, { label: `${id}-KitchenDosa`, email: 'kitchen-dosa@ramanam.demo', targetPath: '/ops/kitchen', diagnostics }),
      ]);

      const pool: M2gActorPool = {
        browser,
        cfg,
        ownerPage: owner.page,
        managerPage: manager.page,
        waiterPage: waiter.page,
        cashierPage: cashier.page,
        kitchenPrimaryPage: kitchenPrimary.page,
        kitchenDosaPage: kitchenDosa.page,
        diagnostics,
      };

      let report: ScenarioReport | null = null;
      try {
        report = await runner(pool);
        expect(diagnostics.pageErrors, 'Zero uncaught page errors allowed').toEqual([]);
        expect(diagnostics.http5xx, 'Zero HTTP 5xx allowed').toEqual([]);
      } finally {
        if (process.env.M2G_REPORT_DIR && report) {
          writeFileSync(
            path.join(process.env.M2G_REPORT_DIR, `scenario-${id}.json`),
            JSON.stringify(report, null, 2),
            'utf8',
          );
        }
        await Promise.all([
          owner.context.close(),
          manager.context.close(),
          waiter.context.close(),
          cashier.context.close(),
          kitchenPrimary.context.close(),
          kitchenDosa.context.close(),
        ]);
      }
    });
  }
});

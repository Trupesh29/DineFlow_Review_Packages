import { expect, test } from '@playwright/test';

test('Guest creates record -> Socket.IO -> Operations refetches -> reload & reconnect persist', async ({ browser }) => {
  const guestCtx = await browser.newContext();
  const opsCtx = await browser.newContext();
  const guestPage = await guestCtx.newPage();
  const opsPage = await opsCtx.newPage();

  opsPage.on('console', (m) => { if (m.type() === 'error') console.log('[OPS ERR]', m.text()); });
  guestPage.on('console', (m) => { if (m.type() === 'error') console.log('[GUEST ERR]', m.text()); });

  const label = `DineFlow test ${Date.now()}`;
  const missedLabel = `Reconnect test ${Date.now()}`;

  await opsPage.goto('http://127.0.0.1:5174/ops/');
  await expect(opsPage.getByTestId('socket-status')).toHaveText('connected', { timeout: 10000 });

  await guestPage.goto('http://127.0.0.1:5175/guest/');
  await guestPage.getByLabel('Test record label').fill(label);
  await guestPage.getByRole('button', { name: 'Create record' }).click();

  await expect(opsPage.getByText(label)).toBeVisible({ timeout: 10000 });
  await expect(opsPage.getByTestId('live-event')).toContainText('Live update received');

  // Refresh both apps and verify persistence from PostgreSQL
  await opsPage.reload();
  await guestPage.reload();
  await expect(opsPage.getByText(label)).toBeVisible();
  await expect(guestPage.getByText(label)).toBeVisible();

  // Disconnect Operations, create record in Guest, Reconnect Operations -> recovers missed update
  await opsPage.getByRole('button', { name: 'Simulate disconnect' }).click();
  await expect(opsPage.getByTestId('socket-status')).toHaveText('disconnected');

  await guestPage.getByLabel('Test record label').fill(missedLabel);
  await guestPage.getByRole('button', { name: 'Create record' }).click();
  await expect(guestPage.getByText(missedLabel)).toBeVisible();

  await opsPage.getByRole('button', { name: 'Reconnect' }).click();
  await expect(opsPage.getByTestId('socket-status')).toHaveText('connected', { timeout: 10000 });
  await expect(opsPage.getByText(missedLabel)).toBeVisible({ timeout: 10000 });

  const shotDir = process.env.DINEFLOW_SCREENSHOT_DIR ?? 'docs/screenshots';
  await guestPage.screenshot({ path: `${shotDir}/m1a-guest-e2e.png`, fullPage: true });
  await opsPage.screenshot({ path: `${shotDir}/m1a-ops-e2e.png`, fullPage: true });

  await guestCtx.close();
  await opsCtx.close();
});

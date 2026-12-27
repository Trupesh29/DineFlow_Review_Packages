import { expect, test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
test('Table version after closure and refresh', async ({page}) => {
  const observations: unknown[]=[];
  const base=process.env.BASE_URL!;
  try {
    await page.goto(base+'/ops/login',{waitUntil:'domcontentloaded'});
    await page.getByLabel('Email').fill('waiter@ramanam.demo');
    await page.getByRole('textbox',{name:'Password'}).fill(process.env.DEMO_STAFF_PASSWORD!);
    await page.getByRole('button',{name:'Sign in'}).click();
    await expect(page).toHaveURL(/\/ops\/waiter/);
    await page.getByRole('button',{name:/T1/}).first().click();
    await page.getByRole('button',{name:'Activate table'}).click();
    await expect(page.getByText(/Table T1 activated/)).toBeVisible();
    await page.getByLabel('Confirm guests have departed the table').check();
    await page.getByRole('button',{name:/Close session & move to CLEANING/i}).click();
    await expect(page.getByText(/Table T1 session closed/i)).toBeVisible();
    await page.getByRole('button',{name:/T1 CLEANING/i}).click();
    const actual=async() => (await (await page.request.get(base+'/api/v1/staff/floor')).json()).tables.find((t:{tableNumber:string})=>t.tableNumber==='T1').version;
    for (let attempt=0;attempt<2;attempt++) {
      if (attempt) {
        const refresh=page.waitForResponse((r)=>r.request().method()==='GET' && r.url().endsWith('/staff/floor'));
        await page.getByRole('button',{name:'Refresh'}).click();
        const response=await refresh;
        const body=await response.json();
        observations.push({refreshStatus:response.status(),version:body.tables.find((t:{tableNumber:string})=>t.tableNumber==='T1').version});
        await page.waitForTimeout(500);
      }
      const version=await actual();
      const clean=page.waitForResponse((r)=>r.request().method()==='POST' && r.url().includes('/mark-clean'));
      await page.getByRole('button',{name:/Mark table clean/i}).click();
      const response=await clean;
      observations.push({attempt,actualVersion:version,sentVersion:response.request().postDataJSON().expectedVersion,
        status:response.status(),response:await response.json()});
      if (response.ok()) break;
    }
  } finally {
    writeFileSync(path.join(process.env.M2F_SHOT_DIR!,'../clean-version.json'),JSON.stringify(observations,null,2)+'\n');
  }
});

import { expect, test, type Page } from '@playwright/test';
import {
  attachPageErrorListeners,
  setFilterInput,
  setFilterOperation,
  type GridRequestBody,
  type GridResponseBody,
} from './helpers';

const route = '/#/infinite-remote-customers';

async function scrollDown(page: Page) {
  await page.locator('.dx-datagrid-rowsview').hover();
  await page.mouse.wheel(0, 10000);
}

test('native infinite scrolling loads sequential batches from FastAPI without totalCount', async ({
  page,
}) => {
  attachPageErrorListeners(page);
  const loads: Array<{ options: GridRequestBody['loadOptions']; result: GridResponseBody }> = [];
  page.on('response', async (response) => {
    if (!response.url().endsWith('/api/customers/grid') || response.request().method() !== 'POST')
      return;
    const payload = response.request().postDataJSON() as GridRequestBody;
    loads.push({ options: payload.loadOptions, result: await response.json() });
  });
  await page.goto(route);
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 500');
  await expect(page.locator('.dx-datagrid-pager')).not.toBeVisible();
  for (let batch = 1; batch <= 10; batch++) {
    await expect
      .poll(() => loads.some((load) => load.options.skip === (batch - 1) * 50))
      .toBe(true);
    await scrollDown(page);
  }
  await expect.poll(() => loads.some((load) => load.result.data.at(-1)?.id === 500)).toBe(true);
  const rows = loads.flatMap((load) => load.result.data.map((record) => record.id));
  expect(new Set(rows).size).toBe(500);
  expect(rows.slice(0, 500)).toEqual(Array.from({ length: 500 }, (_, index) => index + 1));
  for (const load of loads) {
    expect(load.options.take).toBe(50);
    expect(load.options.requireTotalCount).not.toBe(true);
    expect(load.result).not.toHaveProperty('totalCount');
    if (load.options.totalSummary) expect(load.result.summary?.[0]).toBe(500);
  }
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 500');
  // An exact multiple can require one empty request to establish the end.
  await scrollDown(page);
  await page.waitForTimeout(250);
  const settled = loads.length;
  await scrollDown(page);
  await page.waitForTimeout(250);
  expect(loads).toHaveLength(settled);
  expect(loads.length).toBeLessThanOrEqual(11);
  const reset = page.waitForResponse(
    (response) => response.request().postDataJSON()?.loadOptions?.sort?.[0]?.selector === 'name'
  );
  await page.getByRole('columnheader', { name: 'Column Name', exact: true }).click();
  const sorted = await reset;
  expect(sorted.status()).toBe(200);
  expect(sorted.request().postDataJSON().loadOptions.skip).toBe(0);
});

test('filtering after scrolling restarts at zero and recalculates full-result summaries', async ({
  page,
}) => {
  attachPageErrorListeners(page);
  await page.goto(route);
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 500');
  const next = page.waitForResponse(
    (response) => response.request().postDataJSON()?.loadOptions?.skip === 50
  );
  await scrollDown(page);
  await next;
  await setFilterOperation(page, 'ID', 'Less than or equal');
  const { body } = await setFilterInput(page, 'ID', '75');
  expect(body.loadOptions.skip).toBe(0);
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 75');
  const last = page.waitForResponse(
    (response) => response.request().postDataJSON()?.loadOptions?.skip === 50
  );
  await scrollDown(page);
  const response = await last;
  const result = (await response.json()) as GridResponseBody;
  expect(result.data.map((record) => record.id)).toEqual(
    Array.from({ length: 25 }, (_, i) => i + 51)
  );
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 75');
});

test('native multi-column sorting restarts the infinite result set', async ({ page }) => {
  attachPageErrorListeners(page);
  await page.goto(route);
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 500');
  await scrollDown(page);
  const sorted = page.waitForResponse((response) => {
    const options = response.request().postDataJSON()?.loadOptions;
    return options?.skip === 0 && options?.sort?.[0]?.selector === 'country';
  });
  await page.getByRole('columnheader', { name: 'Column Country', exact: true }).click();
  await sorted;
  const multi = page.waitForResponse(
    (response) => response.request().postDataJSON()?.loadOptions?.sort?.length === 2
  );
  await page
    .getByRole('columnheader', { name: 'Column Name', exact: true })
    .click({ modifiers: ['Shift'] });
  const response = await multi;
  const options = response.request().postDataJSON().loadOptions;
  expect(options.skip).toBe(0);
  expect(options.sort).toEqual([
    { selector: 'country', desc: false },
    { selector: 'name', desc: false },
  ]);
  const result = (await response.json()) as GridResponseBody;
  expect(result.data).toHaveLength(options.take);
  expect(result.data.slice(0, 50).every((record) => record.country === 'Australia')).toBe(true);
});

test('empty and short filtered result sets finish without repeated loading', async ({ page }) => {
  attachPageErrorListeners(page);
  const calls: number[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/customers/grid'))
      calls.push(request.postDataJSON().loadOptions.skip ?? 0);
  });
  await page.goto(route);
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 500');
  await setFilterInput(page, 'ID', '501');
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 0');
  await expect(page.locator('.dx-datagrid-nodata')).toBeVisible();
  await setFilterInput(page, 'ID', '1');
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 1');
  const count = calls.length;
  await scrollDown(page);
  await page.waitForTimeout(250);
  expect(calls).toHaveLength(count);
});

test('a failed next batch keeps previous rows and can recover through Reload results', async ({
  page,
}) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  await page.goto(route);
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 500');
  let failed = false;
  let recover = false;
  await page.route('**/api/customers/grid', async (route) => {
    if (!recover && route.request().postDataJSON().loadOptions.skip === 50) {
      failed = true;
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Deliberate next-batch failure' }),
      });
    } else await route.continue();
  });
  await scrollDown(page);
  await expect(page.locator('.app-error-alert')).toContainText('Deliberate next-batch failure');
  expect(failed).toBe(true);
  await expect(page.locator('.dx-datagrid-rowsview .dx-data-row').first()).toBeVisible();
  const recoveredBatch = page.waitForResponse(async (response) => {
    if (!response.url().endsWith('/api/customers/grid') || !response.ok()) return false;
    const result = (await response.json()) as GridResponseBody;
    return result.data.some((record) => record.id === 100);
  });
  await page.getByRole('button', { name: 'Reload results' }).click();
  recover = true;
  await expect(page.locator('.app-error-alert')).toHaveCount(0);
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 500');
  await scrollDown(page);
  await recoveredBatch;
});

test('column layout survives remount without restoring old scrolling or query state', async ({
  page,
}) => {
  attachPageErrorListeners(page);
  await page.goto(route);
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 500');
  await page.locator('.dx-datagrid-column-chooser-button').click();
  await page
    .locator('.dx-treeview-node')
    .filter({ hasText: /^City$/ })
    .getByRole('checkbox')
    .click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('columnheader', { name: 'Column City', exact: true })).toHaveCount(0);
  await page.waitForTimeout(400);
  const nextBatch = page.waitForResponse(
    (response) => response.request().postDataJSON()?.loadOptions?.skip === 50
  );
  await scrollDown(page);
  await nextBatch;
  const first = page.waitForRequest((request) => request.url().endsWith('/api/customers/grid'));
  await page.reload();
  expect((await first).postDataJSON().loadOptions.skip).toBe(0);
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 500');
  await expect(page.getByRole('columnheader', { name: 'Column City', exact: true })).toHaveCount(0);
});

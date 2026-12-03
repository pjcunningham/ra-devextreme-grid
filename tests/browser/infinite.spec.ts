import { expect, test, type Page } from '@playwright/test';

const fixture = '/tests/browser/fixtures/infinite.html';

async function bottom(page: Page) {
  await page.evaluate(() => {
    const scrollable = window.infiniteProbe.grid().getScrollable();
    scrollable.scrollTo({ top: scrollable.scrollHeight() });
  });
}

async function loadedCount(page: Page) {
  await page.locator('.dx-datagrid.dx-gridbase-container').waitFor();
  return page.evaluate(() => window.infiniteProbe.grid().getDataSource().items().length);
}

for (const mode of ['', '&native', '&partial']) {
  test(`loads to the final page, preserves selection and scroll position (${mode || 'simulated'})`, async ({
    page,
  }) => {
    await page.goto(`${fixture}?count=35${mode}#/items`);
    await expect.poll(() => loadedCount(page)).toBe(10);
    await page.evaluate(() => window.infiniteProbe.grid().selectRows([1], false));
    await bottom(page);
    await expect.poll(() => loadedCount(page)).toBe(20);
    await expect(page.getByTestId('selected')).toHaveText('1');
    expect(
      await page.evaluate(() => window.infiniteProbe.grid().getScrollable().scrollTop())
    ).toBeGreaterThan(0);
    await bottom(page);
    await expect.poll(() => loadedCount(page)).toBe(30);
    await bottom(page);
    await expect.poll(() => loadedCount(page)).toBe(35);
    await bottom(page);
    // Allow scroll and layout events to settle and prove the last page does not loop.
    await page.waitForTimeout(250);
    expect(
      await page.evaluate(() => window.infiniteProbe.calls.map((call) => call.pagination?.page))
    ).toEqual([1, 2, 3, 4]);
    await page.evaluate(() => window.infiniteProbe.grid().selectAll());
    await expect
      .poll(async () => (await page.getByTestId('selected').textContent())?.split(',').length)
      .toBe(35);
  });
}

test('fills a short viewport automatically and stops for a short dataset', async ({ page }) => {
  await page.goto(`${fixture}?count=9&perPage=3#/items`);
  await expect.poll(() => loadedCount(page)).toBe(9);
  expect(
    await page.evaluate(() => window.infiniteProbe.calls.map((call) => call.pagination?.page))
  ).toEqual([1, 2, 3]);
});

test('sort and filter changes restart at the first page and scroll to the top', async ({
  page,
}) => {
  await page.goto(`${fixture}#/items`);
  await expect.poll(() => loadedCount(page)).toBe(10);
  await bottom(page);
  await expect.poll(() => loadedCount(page)).toBe(20);
  await page.getByRole('button', { name: 'Reverse sort' }).click();
  await expect
    .poll(() => page.evaluate(() => window.infiniteProbe.grid().getDataSource().items()[0]?.id))
    .toBe(95);
  await expect
    .poll(() => page.evaluate(() => window.infiniteProbe.grid().getScrollable().scrollTop()))
    .toBeCloseTo(0);
  await bottom(page);
  await expect.poll(() => loadedCount(page)).toBe(20);
  await page.getByRole('button', { name: 'Filter to five' }).click();
  await expect.poll(() => loadedCount(page)).toBe(5);
  await expect
    .poll(() => page.evaluate(() => window.infiniteProbe.grid().getScrollable().scrollTop()))
    .toBeCloseTo(0);
  expect(await page.evaluate(() => window.infiniteProbe.calls.at(-1)?.pagination?.page)).toBe(1);
});

test('keeps existing records after a failure and retries only on request', async ({ page }) => {
  await page.goto(`${fixture}#/items`);
  await expect.poll(() => loadedCount(page)).toBe(10);
  await page.evaluate(() => {
    window.infiniteProbe.failNext = true;
  });
  await bottom(page);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Could not load more records.' })
  ).toBeVisible();
  await expect.poll(() => loadedCount(page)).toBe(10);
  await bottom(page);
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.infiniteProbe.calls.length)).toBe(2);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.poll(() => loadedCount(page)).toBe(20);
  await expect(page.getByText('Could not load more records.')).toHaveCount(0);
  expect(
    await page.evaluate(() => window.infiniteProbe.calls.map((call) => call.pagination?.page))
  ).toEqual([1, 2, 2]);
});

test('row navigation still opens the React-Admin edit route', async ({ page }) => {
  await page.goto(`${fixture}#/items`);
  await page.getByText('Record 001', { exact: true }).click();
  await expect(page.getByText('Record editor')).toBeVisible();
  await expect(page).toHaveURL(/#\/items\/1$/);
});

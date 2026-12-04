import { expect, test } from '@playwright/test';
import { attachPageErrorListeners, waitForGridRequest } from './helpers';

test('production build uses the same origin for the grid API', async ({ page, request }) => {
  attachPageErrorListeners(page);
  const { request: gridRequest, body } = await waitForGridRequest(page, async () => {
    await page.goto('/');
  });

  expect(gridRequest.url()).toBe('http://127.0.0.1:4174/api/customers/grid');
  expect(body.loadOptions.take).toBe(10);
  await expect(page.getByRole('heading', { name: 'ra-devextreme-grid live demo' })).toBeVisible();
  await expect(page.locator('.dx-datagrid-rowsview .dx-data-row:visible')).toHaveCount(10);
  await expect(page.getByRole('link', { name: 'Source code' })).toHaveAttribute(
    'href',
    'https://github.com/pjcunningham/ra-devextreme-grid/tree/main/examples/remote-fastapi'
  );
  await expect(page.getByRole('link', { name: 'Sponsors' })).toHaveAttribute(
    'href',
    'https://github.com/sponsors/pjcunningham'
  );

  const health = await request.get('/api/health');
  expect(await health.json()).toEqual({ status: 'ok' });
  const spaFallback = await request.get('/production-smoke-route');
  expect(await spaFallback.text()).toContain('<div id="root"></div>');
});

test('production remote infinite page uses the same-origin API without total counts', async ({
  page,
}) => {
  attachPageErrorListeners(page);
  const first = page.waitForResponse((response) => response.url().endsWith('/api/customers/grid'));
  await page.goto('/#/infinite-remote-customers');
  const response = await first;
  expect(response.url()).toBe('http://127.0.0.1:4174/api/customers/grid');
  expect(response.request().postDataJSON().loadOptions).toMatchObject({
    skip: 0,
    take: 50,
    requireTotalCount: false,
  });
  const result = await response.json();
  expect(result.data).toHaveLength(50);
  expect(result).not.toHaveProperty('totalCount');
  await expect(page.locator('.dx-datagrid-total-footer')).toContainText('Customers: 100');
  const next = page.waitForResponse(
    (response) => response.request().postDataJSON()?.loadOptions?.skip === 50
  );
  await page.locator('.dx-datagrid-rowsview').hover();
  await page.mouse.wheel(0, 10000);
  expect((await (await next).json()).data.map((record: { id: number }) => record.id)).toEqual(
    Array.from({ length: 50 }, (_, index) => index + 51)
  );
});

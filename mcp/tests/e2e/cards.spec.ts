import AxeBuilder from '@axe-core/playwright';
import type { Client } from '@modelcontextprotocol/client';
import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { connect } from './mcp-client';

let client: Client;
let cards: string;
let host: string;
test.beforeAll(async ({}, info) => {
  client = await connect(info.project.use.baseURL!);
  const { contents } = await client.readResource({ uri: 'ui://oregonsmbdirectory/cards.html' });
  cards = 'text' in contents[0] ? contents[0].text : '';
  const bundle = await build({ entryPoints: ['tests/e2e/host.ts'], bundle: true, write: false, format: 'iife', target: 'es2022' });
  host = bundle.outputFiles[0].text;
});
test.afterAll(() => client.close());

const BEND_PLUMBERS = { city: 'Bend', query: 'plumber' };
const THREE = ['corvallis/construction-home-services/valley-roof-care', 'bend/construction-home-services/deschutes-plumbing-company', 'salem/retail-shopping/furniture-gallery-nw'];

async function show(page: Page, name: string, args: Record<string, unknown>, theme: 'light' | 'dark' = 'light', change?: (r: any) => void) {
  await page.exposeFunction('callTool', (params: Parameters<Client['callTool']>[0]) => client.callTool(params));
  await page.route('https://assistant.test/', (route) => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><html lang="en"><title>host</title><meta name="viewport" content="width=device-width"><style>body{margin:0}iframe{width:100%;height:1400px;border:0}</style><body>',
  }));
  await page.goto('https://assistant.test/');
  await page.addScriptTag({ content: host });
  const result = await client.callTool({ name, arguments: args });
  change?.(result);
  await page.evaluate(([html, a, r, t]) => window.show(html, a, r, t), [cards, args, result, theme] as const);
  return page.frameLocator('iframe');
}

async function expectClean(page: Page, frame: ReturnType<Page['frameLocator']>) {
  const { violations } = await new AxeBuilder({ page }).include('iframe').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].target} ${v.nodes[0].failureSummary}`)).toEqual([]);
  expect(await frame.locator('html').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
}

test('shows results, compares in place and goes back', async ({ page }) => {
  const frame = await show(page, 'find_businesses', BEND_PLUMBERS);
  await expect(frame.locator('.card')).toHaveCount(5);
  const picks = frame.getByRole('button', { name: /^Compare / });
  await picks.nth(0).click();
  await picks.nth(1).click();
  await frame.getByRole('button', { name: 'Compare 2 businesses' }).click();
  await expect(frame.locator('.compare thead th')).toHaveCount(2);
  await frame.getByRole('button', { name: 'Back to results' }).click();
  await expect(frame.locator('.card')).toHaveCount(5);
});

test('opens links through the assistant, and shows the number if it will not dial', async ({ page }) => {
  const frame = await show(page, 'get_business', { id: THREE[1] });
  await frame.getByRole('link', { name: 'Deschutes Plumbing Company', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.opened)).toEqual([`https://oregonsmbdirectory.com/city/${THREE[1]}/`]);
  await frame.getByRole('link', { name: /^Call/ }).click();
  await expect(frame.locator('.fallback')).toHaveText(/^Dial \(541\) \d{3}-\d{4}$/);
});

test('empty result', async ({ page }) => {
  const frame = await show(page, 'find_businesses', { query: 'zeppelin repair', city: 'Bend' });
  await expect(frame.locator('h2')).toHaveText('No listings matched under Bend.');
});

test('listing text is never treated as HTML, and only web links become links', async ({ page }) => {
  const frame = await show(page, 'find_businesses', BEND_PLUMBERS, 'light', (r) => {
    r.structuredContent.results[0].name = '<img src=x onerror="document.title=1">';
    r.structuredContent.results[0].profileUrl = 'javascript:alert(1)';
  });
  await expect(frame.locator('.card').first()).toContainText('<img src=x');
  await expect(frame.locator('img')).toHaveCount(0);
  await expect(frame.locator('a[href^="javascript"]')).toHaveCount(0);
});

for (const theme of ['light', 'dark'] as const) {
  test(`accessible and no sideways scrolling, ${theme}`, async ({ page }) => {
    const frame = await show(page, 'find_businesses', BEND_PLUMBERS, theme);
    await expect(frame.locator('.card')).toHaveCount(5);
    await expect(frame.locator('html')).toHaveAttribute('data-theme', theme);
    await expectClean(page, frame);
  });
  test(`comparison of three, accessible and no sideways scrolling, ${theme}`, async ({ page }) => {
    const frame = await show(page, 'compare_businesses', { ids: THREE }, theme);
    await expect(frame.locator('.compare thead th')).toHaveCount(3);
    await expectClean(page, frame);
  });
}

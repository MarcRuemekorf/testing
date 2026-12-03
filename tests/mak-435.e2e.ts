import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

const WEBSITE = 'https://qa.makkelijk.nl';
// A level 3 content page: one crumb per URL part gives Home / Energie / <page>.
const LEVEL_3 = '/energie/vast-variabel-dynamisch/';
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

type Browser = WebFixtures['browser'];

// The breadcrumb items a visitor sees, each with its accessible label and link.
const visibleCrumbs = (browser: Browser) => browser.evaluate(() => {
  const nav = document.querySelector('nav[aria-label="Kruimelpad"]');
  if (!nav) return null;
  return [...nav.querySelectorAll('a, [aria-current="page"]')]
    .filter(e => { const s = getComputedStyle(e); const b = e.getBoundingClientRect(); return b.width > 0 && s.visibility !== 'hidden' && s.display !== 'none'; })
    .map(e => ({ text: (e.textContent ?? '').trim(), label: e.getAttribute('aria-label'), href: e.getAttribute('href'), current: e.getAttribute('aria-current') }));
});

const breadcrumbList = (browser: Browser) => browser.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')]
  .map(s => { try { return JSON.parse(s.textContent ?? ''); } catch { return null; } })
  .find(d => d?.['@type'] === 'BreadcrumbList') ?? null);

// Decided in /prepare: level 3 pages are tested against the AC (03-12-2026). The
// 'Kruimelpad verbergen' checkbox (admin, 2FA) and the Figma comparison stay manual.
describe('MAK-435 Admin CMS: breadcrumbs on content pages, built from the URL', { tags: ['MAK-435', 'topic-marketing-site'], session: 'qa-access' }, () => {
  test('MAK-435-TC01: the homepage has no breadcrumb and no BreadcrumbList', { tags: ['AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await app.open(`${WEBSITE}/`);
    await expect(screen.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    await expect(screen.getByRole('navigation', 'Kruimelpad')).toHaveCount(0);
    expect(await breadcrumbList(browser), 'BreadcrumbList on the homepage').toBeNull();
  });

  test('MAK-435-TC02: category pages show \'Home / <page>\' under the hero, Home links to /', { tags: ['AC1', 'AC2', 'AC3', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(DESKTOP);
    for (const [path, name] of [['/mobiel/', 'Mobiel'], ['/energie/', 'Energie'], ['/verzekeringen/', 'Verzekeringen']]) {
      await app.open(`${WEBSITE}${path}`);
      await expect(screen.getByRole('navigation', 'Kruimelpad'), `breadcrumb on ${path}`).toBeVisible();
      const crumbs = await visibleCrumbs(browser);
      expect(crumbs?.map(c => c.text), `crumbs on ${path}`).toEqual(['Home', name]);
      expect(crumbs?.[0].href, 'Home link').toBe('/');
      expect(crumbs?.[1].current, 'current page').toBe('page');
      const underHero = await browser.evaluate(() => document.querySelector('nav[aria-label="Kruimelpad"]')!.getBoundingClientRect().top >= document.querySelector('main h1')!.getBoundingClientRect().bottom);
      expect(underHero, `breadcrumb under the hero on ${path}`).toBe(true);
    }
  });

  test('MAK-435-TC03: a level 3 page has one crumb per URL part: Home / Energie / <page>', { tags: ['AC3', 'priority-low'] }, async ({ app, browser }) => {
    await browser.setViewport(DESKTOP);
    await app.open(`${WEBSITE}${LEVEL_3}`);
    const crumbs = await visibleCrumbs(browser);
    expect(crumbs?.length, 'number of crumbs').toBe(3);
    expect(crumbs?.slice(0, 2).map(c => [c.text, c.href]), 'Home and Energie').toEqual([['Home', '/'], ['Energie', '/energie/']]);
    expect(crumbs?.[2].current, 'current page').toBe('page');
  });

  test('MAK-435-TC04: phone 390 on a level 3 page: the short version, \'…\' with the real label as its accessible name, then the current page', { tags: ['AC4', 'priority-low'] }, async ({ app, browser }) => {
    await browser.setViewport(PHONE);
    await app.open(`${WEBSITE}${LEVEL_3}`);
    const crumbs = await visibleCrumbs(browser);
    expect(crumbs?.map(c => c.text), 'visible crumbs at 390 px').toHaveLength(2);
    expect(crumbs?.[0].text, 'first crumb').toBe('…');
    expect(crumbs?.[0].label, 'accessible name of the first crumb').toBeTruthy();
    expect(crumbs?.[1].current, 'second crumb is the current page').toBe('page');
  });

  test('MAK-435-TC05: content pages have a BreadcrumbList JSON-LD with absolute URLs matching the crumbs', { tags: ['AC5', 'priority-low'] }, async ({ app, browser }) => {
    await browser.setViewport(DESKTOP);
    for (const path of ['/energie/', LEVEL_3]) {
      await app.open(`${WEBSITE}${path}`);
      const list = await breadcrumbList(browser);
      const crumbs = await visibleCrumbs(browser);
      const items = (list?.itemListElement ?? []) as { name: string; item: string }[];
      expect(items.map(i => i.name), `BreadcrumbList names on ${path}`).toEqual(crumbs?.map(c => c.text));
      for (const item of items) expect(item.item, `absolute URL of '${item.name}'`).toMatch(/^https:\/\/qa\.makkelijk\.nl\//);
      expect(items.at(-1)?.item, 'last item is this page').toBe(`${WEBSITE}${path}`);
    }
  });
});

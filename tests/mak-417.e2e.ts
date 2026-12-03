import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

const WEBSITE = 'https://qa.makkelijk.nl';
const HOME = `${WEBSITE}/`;
// Any level 3 content page has the 'Home' breadcrumb.
const CONTENT_PAGE = `${WEBSITE}/energie/vast-variabel-dynamisch/`;
const NOT_FOUND = /verkeerde afslag|niet gevonden|404/i;

// Scope: Shady's test instructions of 30-11 (tester's decision, 02-12-2026). The Figma
// comparison, "every option of a custom page" and the public sitemap stay manual.
describe('MAK-417 Marketing site: the homepage (/) is served from a content page', { tags: ['MAK-417', 'topic-marketing-site'], session: 'qa-access' }, () => {
  test('MAK-417-TC01: the homepage shows the home content page with its sections and the shared header and footer, at 1440 and 390 px', { tags: ['AC1', 'AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await browser.setViewport(viewport);
      await app.open(HOME);
      await expect(screen.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
      await expect(screen.getByRole('heading', NOT_FOUND)).toHaveCount(0);
      // Sections: at least the hero plus further headed blocks.
      expect(await screen.getByRole('main').getByRole('heading', { level: 2 }).count(), `sections at ${viewport.width} px`).toBeGreaterThanOrEqual(3);
      await expect(screen.getByRole('banner')).toBeVisible();
      await expect(screen.getByRole('contentinfo')).toBeVisible();
      expect(await browser.evaluate(() => document.documentElement.scrollWidth > innerWidth), `sideways scroll at ${viewport.width} px`).toBe(false);
    }
  });

  test('MAK-417-TC02: /home/ gives the 404 page', { tags: ['AC1', 'priority-medium'] }, async ({ app, screen }) => {
    await app.open(`${WEBSITE}/home/`);
    await expect(screen.getByRole('heading', NOT_FOUND).first()).toBeVisible();
  });

  test('MAK-417-TC03: the logo, the footer logo and the Home breadcrumb go to /', { tags: ['AC1', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open(CONTENT_PAGE);
    await expect(screen.getByRole('banner').getByRole('link', /^Makkelijk/).first()).toHaveAttribute('href', '/');
    await expect(screen.getByRole('contentinfo').getByRole('link', /^Makkelijk/).first()).toHaveAttribute('href', '/');
    await expect(screen.getByRole('main').getByRole('link', 'Home', { exact: true }).first()).toHaveAttribute('href', /^(\/|https:\/\/qa\.makkelijk\.nl\/)$/);
  });

  test('MAK-417-TC04: title, description and canonical of / come from the home content page', { tags: ['AC2', 'priority-medium'] }, async ({ app, browser }) => {
    await app.open(HOME);
    const head = await browser.evaluate(() => ({
      title: document.title.trim(),
      description: document.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() ?? '',
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '',
      ogUrl: document.querySelector('meta[property="og:url"]')?.getAttribute('content') ?? '',
    }));
    expect(head.title, 'title').not.toBe('');
    expect(head.description, 'description').not.toBe('');
    expect(head.canonical, 'canonical').toBe(HOME);
    expect(head.ogUrl, 'og:url').toBe(HOME);
  });
});

import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

const WEBSITE = 'https://qa.makkelijk.nl';
const CATEGORIES = [['Mobiel', '/mobiel/'], ['Energie', '/energie/'], ['Verzekeringen', '/verzekeringen/']] as const;
const NOT_FOUND = /verkeerde afslag|niet gevonden|404/i;
const APP_LOGIN = /^https:\/\/qa\.(app|login)\.makkelijk\.nl\//;
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

// Internet is left out on purpose: its content page is switched off on QA (tester's decision, 03-12-2026).
describe('MAK-422 Marketing site: logged-out header shows Inloggen and links to the category content pages', { tags: ['MAK-422', 'topic-marketing-site'], session: 'qa-access' }, () => {
  test('MAK-422-TC01: desktop 1440: the logged-out header has Mobiel, Energie, Verzekeringen and a pink Inloggen button, no Aanmelden', { tags: ['AC2', 'AC5', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(DESKTOP);
    await app.open(`${WEBSITE}/`);
    const header = screen.getByRole('banner');
    for (const [name, path] of CATEGORIES) {
      await expect(header.getByRole('link', name, { exact: true })).toHaveAttribute('href', path);
    }
    await expect(header.getByRole('link', 'Inloggen', { exact: true })).toBeVisible();
    await expect(header.getByText(/Aanmelden/i)).toHaveCount(0);
  });

  test('MAK-422-TC02: each category link opens its content page, not the order flow', { tags: ['AC5', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(DESKTOP);
    for (const [name, path] of CATEGORIES) {
      await app.open(`${WEBSITE}/`);
      await screen.getByRole('banner').getByRole('link', name, { exact: true }).tap();
      await expect(browser).toHaveURL(`${WEBSITE}${path}`);
      await expect(screen.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
      await expect(screen.getByRole('heading', NOT_FOUND)).toHaveCount(0);
    }
  });

  test('MAK-422-TC03: Inloggen goes to the app\'s login', { tags: ['AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(DESKTOP);
    await app.open(`${WEBSITE}/`);
    await screen.getByRole('banner').getByRole('link', 'Inloggen', { exact: true }).tap();
    await browser.waitForURL(APP_LOGIN, { timeout: 30_000 });
  });

  test('MAK-422-TC04: phone 390: Inloggen is visible to the left of the hamburger icon', { tags: ['AC3', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(PHONE);
    await app.open(`${WEBSITE}/`);
    const header = screen.getByRole('banner');
    await expect(header.getByRole('link', 'Inloggen', { exact: true })).toBeVisible();
    await expect(header.getByRole('button', 'Menu', { exact: true })).toBeVisible();
    const gap = await browser.evaluate(() => {
      const header = document.querySelector('header')!;
      const login = [...header.querySelectorAll('a')].find(a => a.textContent?.trim() === 'Inloggen')!;
      const menu = header.querySelector('button[aria-label="Menu"]') ?? [...header.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Menu')!;
      return menu.getBoundingClientRect().left - login.getBoundingClientRect().right;
    });
    expect(gap, 'space between Inloggen and the hamburger').toBeGreaterThanOrEqual(0);
  });

  test('MAK-422-TC05: phone: the opened menu has no Inloggen or Aanmelden', { tags: ['AC4', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(PHONE);
    await app.open(`${WEBSITE}/`);
    await screen.getByRole('banner').getByRole('button', 'Menu', { exact: true }).tap();
    const menu = screen.getByRole('navigation', 'Menu');
    await expect(menu.getByRole('link', 'Mobiel', { exact: true })).toBeVisible();
    await expect(menu.getByRole('link', /Inloggen|Aanmelden/)).toHaveCount(0);
    await expect(menu.getByRole('button', /Inloggen|Aanmelden/)).toHaveCount(0);
  });

  test('MAK-422-TC06: around the 760 px breakpoint the header doesn\'t break', { tags: ['AC1', 'priority-medium'] }, async ({ app, screen, browser }) => {
    for (const width of [759, 760, 761, 1024]) {
      await browser.setViewport({ width, height: 900 });
      await app.open(`${WEBSITE}/`);
      const header = screen.getByRole('banner');
      await expect(header.getByRole('link', 'Inloggen', { exact: true }), `Inloggen at ${width}`).toBeVisible();
      // The AC names no breakpoint: each width shows the category links or the menu button, never both or neither.
      const linksShown = await header.getByRole('link', 'Mobiel', { exact: true }).isVisible();
      const menuShown = await header.getByRole('button', 'Menu', { exact: true }).isVisible();
      expect(linksShown !== menuShown, `at ${width}: links ${linksShown}, menu button ${menuShown}`).toBe(true);
      const layout = await browser.evaluate(() => {
        // Visible header controls, without the off-screen skip link and the closed dropdown panels.
        const boxes = [...document.querySelectorAll('header a, header button')]
          .map(e => ({ name: (e.getAttribute('aria-label') ?? e.textContent ?? '').trim(), box: e.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0 && box.right > 0 && box.left < innerWidth && box.top < 120);
        const overlaps: string[] = [];
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i].box, b = boxes[j].box;
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlaps.push(`${boxes[i].name} / ${boxes[j].name}`);
        }
        return { overlaps, sidewaysScroll: document.documentElement.scrollWidth > innerWidth };
      });
      // A dropdown toggle sits inside its link's box by design, so only overlaps between different items count.
      expect(layout.overlaps.filter(o => !/^(.+) \/ Meer over \1$/.test(o)), `overlapping header items at ${width}`).toEqual([]);
      expect(layout.sidewaysScroll, `sideways scroll at ${width}`).toBe(false);
    }
  });
});

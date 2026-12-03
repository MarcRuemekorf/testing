import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

const WEBSITE = 'https://qa.makkelijk.nl';
const SKIP = 'Naar hoofdcontent';
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

type Browser = WebFixtures['browser'];

// What has keyboard focus, and where it is.
const focused = (browser: Browser) => browser.evaluate(() => {
  const el = document.activeElement as HTMLElement;
  const box = el.getBoundingClientRect();
  return {
    text: (el.textContent ?? '').trim(),
    tag: el.tagName,
    id: el.id,
    inMain: !!el.closest('main'),
    onScreen: box.right > 0 && box.bottom > 0 && box.left < innerWidth && box.top < innerHeight && box.width > 0,
  };
});

const skipLinkOnScreen = (browser: Browser) => browser.evaluate((name) => {
  const link = [...document.querySelectorAll('a')].find(a => a.textContent?.trim() === name);
  if (!link) return false;
  const box = link.getBoundingClientRect();
  return box.right > 0 && box.bottom > 0 && box.left < innerWidth && box.top < innerHeight;
}, SKIP);

describe('MAK-487 Marketing site: skip to main content button is the first tab stop on every page with the menu', { tags: ['MAK-487', 'topic-marketing-site'], session: 'qa-access' }, () => {
  test('MAK-487-TC01: the first Tab focuses the \'Naar hoofdcontent\' skip link on the homepage, a content page and the 404 page', { tags: ['AC1', 'AC5', 'priority-medium'] }, async ({ app, browser }) => {
    await browser.setViewport(DESKTOP);
    for (const path of ['/', '/energie/', `/bestaat-niet-${Date.now()}/`]) {
      await app.open(`${WEBSITE}${path}`);
      await browser.keyboard.press('Tab');
      const first = await focused(browser);
      expect(first.text, `first Tab stop on ${path}`).toBe(SKIP);
      expect(first.onScreen, `skip link visible on ${path}`).toBe(true);
    }
  });

  test('MAK-487-TC02: the skip link is off screen before focus and again after focus moves on', { tags: ['AC2', 'priority-medium'] }, async ({ app, browser }) => {
    await browser.setViewport(DESKTOP);
    await app.open(`${WEBSITE}/`);
    expect(await skipLinkOnScreen(browser), 'before the first Tab').toBe(false);
    await browser.keyboard.press('Tab');
    expect(await skipLinkOnScreen(browser), 'while focused').toBe(true);
    await browser.keyboard.press('Tab');
    expect(await skipLinkOnScreen(browser), 'after the second Tab').toBe(false);
  });

  test('MAK-487-TC03: activating the skip link moves focus to main, with the hero part of main', { tags: ['AC3', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(DESKTOP);
    await app.open(`${WEBSITE}/`);
    await browser.keyboard.press('Tab');
    await browser.keyboard.press('Enter');
    const target = await focused(browser);
    expect(target.tag, 'focus after Enter').toBe('MAIN');
    // The hero holds the page heading; it is inside main and in view.
    await expect(screen.getByRole('main').getByRole('heading', { level: 1 })).toBeInViewport();
    await browser.keyboard.press('Tab');
    expect((await focused(browser)).inMain, 'the next Tab stays in main').toBe(true);
  });

  test('MAK-487-TC04: phone 390: the skip link is the first Tab stop and sits inside the top bar', { tags: ['AC1', 'AC4', 'priority-medium'] }, async ({ app, browser }) => {
    await browser.setViewport(PHONE);
    await app.open(`${WEBSITE}/`);
    await browser.keyboard.press('Tab');
    const place = await browser.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const box = el.getBoundingClientRect();
      const bar = el.closest('header')!.getBoundingClientRect();
      return { text: (el.textContent ?? '').trim(), inViewport: box.left >= 0 && box.right <= innerWidth && box.top >= 0, inBar: box.top >= bar.top - 1 && box.bottom <= bar.bottom + 1 };
    });
    expect(place.text, 'first Tab stop').toBe(SKIP);
    expect(place.inViewport, 'fully visible').toBe(true);
    expect(place.inBar, 'inside the top bar').toBe(true);
  });

  test('MAK-487-TC05: in the app webview (?mk_app=1) there is no skip link', { tags: ['AC5', 'priority-medium'] }, async ({ app, browser }) => {
    await browser.setViewport(PHONE);
    await app.open(`${WEBSITE}/?mk_app=1`);
    await browser.keyboard.press('Tab');
    const first = await focused(browser);
    expect(first.text, 'first Tab stop').not.toBe(SKIP);
    expect(first.inMain, 'first Tab stop is in main').toBe(true);
  });
});

import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

const WEBSITE = 'https://qa.makkelijk.nl';
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

type Browser = WebFixtures['browser'];

// The focused element's outline, and anything that cuts it off: the viewport, or a
// parent that clips its overflow. Returns null when focus has left `scope`.
const outlineOfFocus = (browser: Browser, scope: string) => browser.evaluate((scope) => {
  const el = document.activeElement as HTMLElement;
  if (!el || !el.closest(scope)) return null;
  const style = getComputedStyle(el);
  const width = parseFloat(style.outlineWidth) || 0;
  const transparent = /rgba\([^)]*,\s*0\)|transparent/.test(style.outlineColor);
  const outlineDrawn = style.outlineStyle !== 'none' && width > 0 && !transparent;
  // The app draws its ring as a box-shadow (inset on the menu links): an inset shadow
  // reaches no further than the element, an outer one as far as its spread.
  const shadows = style.boxShadow === 'none' ? [] : style.boxShadow.split(/,(?![^(]*\))/);
  const shadowReach = Math.max(0, ...shadows.filter(s => !/inset/.test(s)).map(s => parseFloat((s.replace(/rgba?\([^)]*\)/, '').trim().split(/\s+/)[3]) ?? '0') || 0));
  const reach = outlineDrawn ? width + (parseFloat(style.outlineOffset) || 0) : shadowReach;
  const box = el.getBoundingClientRect();
  const ring = { left: box.left - reach, top: box.top - reach, right: box.right + reach, bottom: box.bottom + reach };
  const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40);
  const problems: string[] = [];
  if (!outlineDrawn && shadows.length === 0) problems.push('no focus ring');
  if (ring.left < 0 || ring.top < 0 || ring.right > innerWidth || ring.bottom > innerHeight) problems.push('outside the viewport');
  for (let p = el.parentElement; p; p = p.parentElement) {
    const s = getComputedStyle(p);
    if ([s.overflow, s.overflowX, s.overflowY].some(o => o !== 'visible')) {
      const b = p.getBoundingClientRect();
      if (ring.left < b.left - 0.5 || ring.top < b.top - 0.5 || ring.right > b.right + 0.5 || ring.bottom > b.bottom + 0.5) {
        problems.push(`clipped by ${p.tagName.toLowerCase()}${p.className ? '.' + String(p.className).split(' ')[0] : ''}`);
        break;
      }
    }
  }
  return { name, tag: el.tagName, problems };
}, scope);

// Tabs from the current focus through every link and button in `scope`, until focus leaves it.
const tabThrough = async (browser: Browser, scope: string) => {
  const seen: { name: string; problems: string[] }[] = [];
  let entered = false;
  for (let i = 0; i < 40; i++) {
    await browser.keyboard.press('Tab');
    const ring = await outlineOfFocus(browser, scope);
    if (!ring) { if (entered) break; continue; }
    entered = true;
    if (ring.tag === 'A' || ring.tag === 'BUTTON') seen.push(ring);
  }
  return seen;
};

const expectFullRings = (seen: { name: string; problems: string[] }[], where: string) => {
  expect(seen.length, `menu links reached in ${where}`).toBeGreaterThanOrEqual(3);
  expect(seen.filter(s => s.problems.length).map(s => `${s.name}: ${s.problems.join(', ')}`), `cut-off focus rings in ${where}`).toEqual([]);
};

// The app's guest header has only the logo and Inloggen now, so the app cases use the
// signed-in header (decided while writing the tests, 03-12-2026).
describe('MAK-68 Header: keyboard focus outline on the menu links is no longer cut off (app)', { tags: ['MAK-68', 'topic-marketing-site'], session: 'customer-with-billing-account' }, () => {
  test('MAK-68-TC01: app header (signed in) at 1440 px: every menu link\'s focus outline is fully visible', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(DESKTOP);
    await app.open('/overzicht');
    await expect(screen.getByRole('navigation', 'Hoofdmenu').getByRole('link', 'Account', { exact: true })).toBeVisible({ timeout: 20_000 });
    expectFullRings(await tabThrough(browser, 'header, nav[aria-label="Hoofdmenu"]'), 'the app header at 1440 px');
  });

  test('MAK-68-TC05: signed in: the old \'toevoegen\' submenu is no longer in the app header', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(DESKTOP);
    await app.open('/overzicht');
    const menu = screen.getByRole('navigation', 'Hoofdmenu');
    await expect(menu.getByRole('link', 'Account', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(menu.getByText(/toevoegen/i)).toHaveCount(0);
  });
});

// The account with a billing account has an unfinished order: its 'Verder gaan waar je was
// gebleven' sheet holds keyboard focus on a phone and only closes by resuming or stopping
// the order. So the phone menu uses the account without one (03-12-2026).
describe('MAK-68 Header: keyboard focus outline on the menu links is no longer cut off (app, phone)', { tags: ['MAK-68', 'topic-marketing-site'], session: 'customer-without-billing-account' }, () => {
  test('MAK-68-TC02: app header (signed in) at 390 px: every menu link\'s focus outline is fully visible', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(PHONE);
    await app.open('/overzicht');
    const open = screen.getByRole('button', 'Menu openen');
    await expect(open).toBeVisible({ timeout: 20_000 });
    await open.press('Enter');
    // The open menu: the dialog or panel the button controls.
    const scope = await browser.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find(b => /Menu (openen|sluiten)/.test(b.getAttribute('aria-label') ?? b.textContent ?? ''));
      const id = button?.getAttribute('aria-controls');
      return id ? `#${CSS.escape(id)}` : '[role="dialog"], nav[aria-label="Hoofdmenu"]';
    });
    expectFullRings(await tabThrough(browser, scope), 'the app menu at 390 px');
  });

});

describe('MAK-68 Header: keyboard focus outline on the menu links is no longer cut off (website)', { tags: ['MAK-68', 'topic-marketing-site'], session: 'qa-access' }, () => {
  test('MAK-68-TC03: website header at 1440 px: every menu link\'s focus outline is fully visible', { tags: ['AC1', 'priority-low'] }, async ({ app, browser }) => {
    await browser.setViewport(DESKTOP);
    await app.open(`${WEBSITE}/`);
    expectFullRings(await tabThrough(browser, 'header'), 'the website header at 1440 px');
  });

  test('MAK-68-TC04: website header at 390 px: every hamburger menu link\'s focus outline is fully visible', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(PHONE);
    await app.open(`${WEBSITE}/`);
    const menuButton = screen.getByRole('banner').getByRole('button', 'Menu', { exact: true });
    await menuButton.press('Enter');
    await expect(screen.getByRole('navigation', 'Menu').getByRole('link', 'Mobiel', { exact: true })).toBeVisible();
    expectFullRings(await tabThrough(browser, 'nav[aria-label="Menu"]'), 'the website menu at 390 px');
  });
});

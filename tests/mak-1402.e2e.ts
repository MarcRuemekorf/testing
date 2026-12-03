import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

type Browser = WebFixtures['browser'];
const STARTS = ['/bestellen/mobiel', '/bestellen/energie', '/bestellen/verzekeringen'];

// The start card: the block around the page heading that holds the buttons.
const card = (browser: Browser) => browser.evaluate(() => {
  let el = document.querySelector('main h1') as HTMLElement;
  while (el.parentElement && el.parentElement.tagName !== 'MAIN' && !el.parentElement.querySelector('button')) el = el.parentElement;
  el = el.parentElement ?? el;
  const b = el.getBoundingClientRect();
  return { width: Math.round(b.width), centre: Math.round(b.left + b.width / 2 - innerWidth / 2), bg: getComputedStyle(el).backgroundColor };
});

// The ticket asks for a dark card and a cashback line; Shady's hand-off of 27-11 says both were
// superseded (Figma v2 light card, MAK-1507). These cases follow the hand-off's steps for QA; the
// way to record it is the tester's call at /report.
describe('MAK-1402 Bestellen (web): Energie and Verzekeringen start on the same card as Mobiel', { tags: ['MAK-1402', 'topic-app-ui'], session: 'qa-access' }, () => {
  test('MAK-1402-TC01: desktop: the Energie start screen uses the same card as Mobiel, with Makker saying \'Laagste prijsgarantie\'', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/bestellen/mobiel');
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByText(/€\s?19,50/).first()).toBeVisible();
    const mobiel = await card(browser);
    await app.open('/bestellen/energie');
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByText('Laagste prijsgarantie').first()).toBeVisible();
    await expect(screen.getByRole('button', 'Alle details')).toBeVisible();
    await expect(screen.getByRole('button', 'Bestellen')).toBeVisible();
    const energie = await card(browser);
    expect(energie, 'Energie card like Mobiel (width, centred, colour)').toEqual(mobiel);
  });

  test('MAK-1402-TC02: desktop: the Verzekeringen start screen uses the same card layout', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/bestellen/mobiel');
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    const mobiel = await card(browser);
    await app.open('/bestellen/verzekeringen');
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    for (const name of ['Woonverzekering', 'Autoverzekering', 'Rechtsbijstand']) await expect(screen.getByRole('button', name)).toBeVisible();
    expect(await card(browser), 'Verzekeringen card like Mobiel (width, centred, colour)').toEqual(mobiel);
  });

  test('MAK-1402-TC03: Energie mentions the cashback as \'Eenmalig, verrekend met je eerste factuur\'', { tags: ['AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/bestellen/energie');
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByText('Eenmalig, verrekend met je eerste factuur')).toBeVisible();
  });

  test('MAK-1402-TC04: phones keep their start screens; the heading is readable', { tags: ['AC3', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    for (const path of STARTS) {
      await app.open(path);
      await expect(screen.getByRole('heading', { level: 1 }), path).toBeInViewport({ timeout: 20_000 });
      expect(await browser.evaluate(() => document.documentElement.scrollWidth > innerWidth), `sideways scroll on ${path}`).toBe(false);
    }
  });
});

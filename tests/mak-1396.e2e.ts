import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

type Fixtures = Pick<WebFixtures, 'app' | 'screen' | 'browser'>;

// The current page of Tips & Voordeel: the dots are plain buttons; the current one is the darker one.
const currentTip = ({ browser }: Pick<Fixtures, 'browser'>) => browser.evaluate(() => {
  const dots = [...document.querySelectorAll('button[aria-label^="Tip "]')].map(d => getComputedStyle((d.firstElementChild ?? d) as Element).backgroundColor);
  const counts = dots.reduce((m, c) => m.set(c, (m.get(c) ?? 0) + 1), new Map<string, number>());
  const odd = dots.findIndex(c => counts.get(c) === 1);
  return { index: dots.length === 2 ? (dots[0] === 'rgb(79, 15, 169)' ? 0 : 1) : odd, pages: dots.length };
});

const pause = ({ browser }: Pick<Fixtures, 'browser'>, ms: number) => browser.evaluate((ms) => new Promise(r => setTimeout(r, ms)), ms);

// Samples the current page every second; returns every page seen.
const pagesSeenFor = async ({ browser }: Pick<Fixtures, 'browser'>, ms: number) => {
  const seen = new Set<number>();
  for (let t = 0; t < ms; t += 1000) { seen.add((await currentTip({ browser })).index); await pause({ browser }, 1000); }
  return [...seen];
};

const openOverzicht = async ({ app, screen }: Pick<Fixtures, 'app' | 'screen'>) => {
  await app.open('/overzicht');
  await expect(screen.getByRole('button', 'Tip 1')).toBeVisible({ timeout: 20_000 });
  // The 'Wil je updates ontvangen?' dialog blocks the page for this account; Sluiten closes it.
  const updates = screen.getByRole('dialog').filter({ hasText: 'Wil je updates ontvangen?' });
  try { await expect(updates).toBeVisible({ timeout: 5_000 }); await updates.getByRole('button', 'Sluiten').tap(); } catch { /* not shown */ }
};

describe('MAK-1396 Overzicht: Tips & Voordeel moves to the next page by itself', { tags: ['MAK-1396', 'topic-app-ui'], session: 'customer-with-billing-account' }, () => {
  test('MAK-1396-TC01: untouched, Tips & Voordeel moves to the next page about every 6 seconds and starts over after the last', { tags: ['AC1', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await openOverzicht({ app, screen });
    const { index: first, pages } = await currentTip({ browser });
    expect(pages, 'pages in the slider').toBeGreaterThanOrEqual(2);
    await expect.poll(async () => (await currentTip({ browser })).index, { timeout: 9_000, message: 'moved on within about 6 s' }).not.toBe(first);
    // After the last page it starts over: within a full round it is back on the first page.
    await expect.poll(async () => (await currentTip({ browser })).index, { timeout: pages * 7_000 + 2_000, message: 'started over' }).toBe(first);
  });

  test('MAK-1396-TC02: it holds still while the pointer is over it and while it has keyboard focus', { tags: ['AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await openOverzicht({ app, screen });
    await screen.getByRole('button', 'Ontdek al onze producten').hover();
    expect(await pagesSeenFor({ browser }, 10_000), 'pages seen while hovered').toHaveLength(1);
    await browser.mouse.move(5, 5);
    await screen.getByRole('button', 'Tip 1').focus();
    expect(await pagesSeenFor({ browser }, 10_000), 'pages seen while focused').toHaveLength(1);
  });

  test('MAK-1396-TC03: with reduced motion it holds still', { tags: ['AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await browser.emulateMedia({ reducedMotion: 'reduce' });
    await openOverzicht({ app, screen });
    await browser.mouse.move(5, 5);
    expect(await pagesSeenFor({ browser }, 10_000), 'pages seen with reduced motion').toHaveLength(1);
  });

  test('MAK-1396-TC05: the dots still work and show the current page', { tags: ['AC3', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await openOverzicht({ app, screen });
    const { index } = await currentTip({ browser });
    const other = index === 0 ? 2 : 1;
    await screen.getByRole('button', `Tip ${other}`).tap();
    await expect.poll(async () => (await currentTip({ browser })).index).toBe(other - 1);
  });
});

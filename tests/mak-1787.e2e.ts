import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect, type TestFixtures } from 'e2e';

// The account with a billing account has energy orders that haven't started; staging has
// no running energy contract (Shady's test instructions of 30-11), so TC05 is manual.
const ENERGY = '00000000-0000-0000-0000-000000000015';
const PAGES = {
  'Documenten en voorwaarden': `/account/mijn-producten/energie/documenten?id=${ENERGY}`,
  Privacyverklaring: '/account/privacyverklaring',
  Betaalgegevens: '/account/betaalmethode',
};
const TARIEVEN = `/account/mijn-producten/energie/tarieven?id=${ENERGY}`;
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

type Fixtures = Pick<TestFixtures & WebFixtures, 'app' | 'screen' | 'browser'>;

// The content column: the outermost box around the page heading that is at most 500 px wide.
const measure = ({ browser }: Pick<Fixtures, 'browser'>) => browser.evaluate(() => {
  let column = document.querySelector('main h1') as HTMLElement;
  while (column.parentElement && column.parentElement.getBoundingClientRect().width <= 500.5) column = column.parentElement;
  const box = column.getBoundingClientRect();
  return {
    width: Math.round(box.width),
    left: Math.round(box.left),
    right: Math.round(innerWidth - box.right),
    sidewaysScroll: document.documentElement.scrollWidth > innerWidth,
  };
});

const openPage = async ({ app, screen }: Fixtures, path: string, heading: string) => {
  await app.open(path);
  await expect(screen.getByRole('main').getByRole('heading', heading, { exact: true }).first()).toBeVisible({ timeout: 20_000 });
};

describe('MAK-1787 Mijn omgeving: Overview pages should be aligned (single 500px centered block); Terms page returns 404', { tags: ['MAK-1787', 'topic-account'], session: 'customer-with-billing-account' }, () => {
  test('MAK-1787-TC01: Documenten en voorwaarden, Privacyverklaring and Betaalgegevens are one centred 500 px block at 1440 px', { tags: ['priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(DESKTOP);
    for (const [heading, path] of Object.entries(PAGES)) {
      await openPage({ app, screen, browser }, path, heading);
      const column = await measure({ browser });
      expect(column.width, `${heading}: column width`).toBe(500);
      expect(Math.abs(column.left - column.right), `${heading}: left ${column.left} vs right ${column.right}`).toBeLessThanOrEqual(1);
    }
  });

  test('MAK-1787-TC02: at 390 px the same pages fill the screen with equal margins and no sideways scroll', { tags: ['priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport(PHONE);
    for (const [heading, path] of Object.entries(PAGES)) {
      await openPage({ app, screen, browser }, path, heading);
      const column = await measure({ browser });
      expect(Math.abs(column.left - column.right), `${heading}: left ${column.left} vs right ${column.right}`).toBeLessThanOrEqual(1);
      expect(column.left, `${heading}: margin`).toBeLessThanOrEqual(24);
      expect(column.sidewaysScroll, `${heading}: sideways scroll`).toBe(false);
    }
  });

  test('MAK-1787-TC03: Tarieven without a running contract shows the "nog niet" message in the same centred block', { tags: ['priority-medium'] }, async ({ app, screen, browser }) => {
    for (const viewport of [DESKTOP, PHONE]) {
      await browser.setViewport(viewport);
      await openPage({ app, screen, browser }, TARIEVEN, 'Tarieven');
      await expect(screen.getByRole('heading', /nog niet/i)).toBeVisible();
      const column = await measure({ browser });
      if (viewport === DESKTOP) expect(column.width, 'Tarieven: column width').toBe(500);
      expect(Math.abs(column.left - column.right), `Tarieven at ${viewport.width}: left ${column.left} vs right ${column.right}`).toBeLessThanOrEqual(1);
      expect(column.sidewaysScroll, `Tarieven at ${viewport.width}: sideways scroll`).toBe(false);
    }
  });

  test('MAK-1787-TC04: Voorwaarden opens without a 404', { tags: ['priority-medium'] }, async ({ app, screen }) => {
    await app.open('/account/voorwaarden');
    await expect(screen.getByRole('heading', 'Voorwaarden', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByRole('heading', /verkeerde afslag/i)).toHaveCount(0);
  });
});

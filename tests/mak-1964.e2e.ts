import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

type Fixtures = Pick<WebFixtures, 'app' | 'screen' | 'browser'>;

const titleMakker = async ({ app, screen, browser }: Fixtures, path: string, width: number) => {
  await browser.setViewport({ width, height: 844 });
  await app.open(path);
  await expect(screen.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
  const button = screen.getByRole('button', 'Vraag Makker');
  await expect(button, `'Vraag Makker' on ${path} at ${width} px`).toBeVisible();
  await expect(button, `on screen on ${path} at ${width} px`).toBeInViewport();
  expect(await browser.evaluate(() => document.documentElement.scrollWidth > innerWidth), `sideways scroll on ${path} at ${width} px`).toBe(false);
};

// Phone widths use the account without a billing account (no resume sheet over the page).
describe('MAK-1964 Makker: no Makker button on /account at mobile width', { tags: ['MAK-1964', 'topic-app-ui'], session: 'customer-without-billing-account' }, () => {
  test('MAK-1964-TC01: /account at 375 and 390 px shows \'Vraag Makker\' next to the title, on screen, without sideways scroll', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    for (const width of [375, 390]) await titleMakker({ app, screen, browser }, '/account', width);
  });

  test('MAK-1964-TC02: the account subpages have it too (Mijn gegevens, Mijn producten, Communicatievoorkeuren at 390 and 414 px)', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    for (const path of ['/account/mijn-gegevens', '/account/mijn-producten', '/account/updates']) {
      for (const width of [390, 414]) await titleMakker({ app, screen, browser }, path, width);
    }
  });

  test('MAK-1964-TC03: pressing it opens Makker', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await titleMakker({ app, screen, browser }, '/account', 390);
    await screen.getByRole('button', 'Vraag Makker').tap();
    await expect(browser).toHaveURL(/\/makker(\?|$)/);
  });
});

describe('MAK-1964 Makker on /account on desktop', { tags: ['MAK-1964', 'topic-app-ui'], session: 'customer-with-billing-account' }, () => {
  test('MAK-1964-TC04: desktop keeps the floating button and has none next to the title', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/account');
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByRole('button', 'Vraag het Makker')).toBeVisible();
    await expect(screen.getByRole('button', 'Vraag Makker', { exact: true })).toBeHidden();
  });
});

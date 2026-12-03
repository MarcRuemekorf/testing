import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

type Fixtures = Pick<WebFixtures, 'app' | 'screen' | 'browser'>;

// Six weeks ahead: inside the window an energy contract can start.
const startDate = () => {
  const d = new Date(Date.now() + 42 * 24 * 3600 * 1000);
  return [d.getDate(), d.getMonth() + 1].map(n => String(n).padStart(2, '0')).join('-') + `-${d.getFullYear()}`;
};

// The steps of saahith's test instructions of 01-12: test address, Overstappen, Stroom en gas, usage, a start date.
const reachContractStep = async ({ app, screen }: Fixtures) => {
  await app.open('/bestellen/energie');
  await screen.getByRole('button', 'Bestellen').tap();
  await expect(screen.getByRole('heading', 'Op welk adres wil je energie?')).toBeVisible({ timeout: 20_000 });
  await screen.getByPlaceholder('1234AB').fill('3531BC');
  await screen.getByPlaceholder('1').fill('50');
  await screen.getByRole('button', 'Verder').tap();
  await screen.getByRole('radio', 'Overstappen').tap();
  await screen.getByRole('button', 'Verder').tap();
  await screen.getByRole('radio', 'Stroom en gas').tap();
  await screen.getByRole('button', 'Verder').tap();
  await expect(screen.getByRole('heading', 'Welke apparatuur heb je op je adres?')).toBeVisible();
  await screen.getByRole('button', 'Verder').tap();
  await expect(screen.getByRole('heading', 'Wat is je jaarverbruik?')).toBeVisible();
  const usage = screen.getByRole('main').getByRole('textbox');
  await usage.nth(0).fill('2500');
  await usage.nth(1).fill('1000');
  await usage.nth(2).fill('1200');
  await screen.getByRole('button', 'Verder').tap();
  await screen.getByPlaceholder('DD-MM-JJJJ').fill(startDate());
  await screen.getByRole('button', 'Verder').tap();
  await expect(screen.getByRole('heading', /Kies je contract/)).toBeVisible({ timeout: 30_000 });
};

describe('MAK-2293 Energy order flow: the 1 and 3 year fixed cards use the lines of the Energie content page', { tags: ['MAK-2293', 'topic-app-ui'], session: 'qa-access' }, () => {
  test('MAK-2293-TC01: the 1 and 3 year fixed cards list the lines of the Energie content page', { tags: ['AC1', 'AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await reachContractStep({ app, screen, browser });
    for (const line of [
      'Je tarief staat 1 jaar lang vast', 'Na een jaar weer vrij om te kiezen', 'Ideaal als je flexibel wilt blijven',
      'Je tarief staat 3 jaar lang vast', 'Geen zorgen over stijgende prijzen', 'Ideaal als je langer zekerheid wilt',
    ]) {
      await expect(screen.getByText(line, { exact: true }).first(), line).toBeVisible();
    }
    await expect(screen.getByText(/Rust en eenvoud/)).toHaveCount(0);
  });

  test('MAK-2293-TC02: the Dynamisch card is still there', { tags: ['AC3', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await reachContractStep({ app, screen, browser });
    await expect(screen.getByRole('main').getByText(/^Dynamisch/).first()).toBeVisible();
  });
});

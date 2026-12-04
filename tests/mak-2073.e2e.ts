import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

const ACTIVE = '/mobiel/00000000-0000-0000-0000-00000000003f';
const AMOUNT = /€\s?\d+(,\d{2})?/;

describe('MAK-2073 Mobiel Mijn omgeving: Mijn abonnement shows this month\'s out-of-bundle total on the Buitenbundelkosten menu item', { tags: ['MAK-2073', 'topic-mijn-omgeving'], session: 'customer-with-billing-account' }, () => {
  test('MAK-2073-TC01: the Buitenbundelkosten menu item shows this month\'s total, equal to \'Totale kosten\' on its screen', { tags: ['AC1', 'AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open(ACTIVE);
    const item = screen.getByRole('main').getByRole('link', /^Buitenbundelkosten/);
    await expect(item).toBeVisible({ timeout: 20_000 });
    // The amount loads after the menu itself.
    const readAmount = () => browser.evaluate((re) => [...document.querySelectorAll('main a')].map(a => (a as HTMLElement).innerText).find(n => /^Buitenbundelkosten/.test(n.trim()))?.match(new RegExp(re))?.[0].replace(/\s/g, '') ?? null, AMOUNT.source);
    await expect.poll(readAmount, { timeout: 10_000, message: 'amount on the menu item' }).not.toBeNull();
    const menuAmount = await readAmount();
    await item.tap();
    await expect(screen.getByText('Totale kosten')).toBeVisible({ timeout: 20_000 });
    const total = await browser.evaluate(() => (document.querySelector('main') as HTMLElement).innerText.match(/Totale kosten\s*(€\s?\d+(,\d{2})?)/)?.[1].replace(/\s/g, ''));
    expect(total, 'Totale kosten').toBe(menuAmount);
  });

  test('MAK-2073-TC02: tapping the menu item opens Buitenbundelkosten for the same subscription', { tags: ['AC3', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open(ACTIVE);
    await screen.getByRole('main').getByRole('link', /^Buitenbundelkosten/).tap();
    await expect(browser).toHaveURL(new RegExp(`${ACTIVE}/buitenbundelkosten`));
    await expect(screen.getByRole('heading', 'Buitenbundelkosten')).toBeVisible();
  });

  test('MAK-2073-TC03: Verbruik shows no out-of-bundle cost line', { tags: ['AC4', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open(`${ACTIVE}/verbruik`);
    await expect(screen.getByRole('heading', 'Mijn verbruik')).toBeVisible({ timeout: 20_000 });
    const text = await browser.evaluate(() => (document.querySelector('main') as HTMLElement).innerText);
    expect(text, 'no cost amounts on Verbruik').not.toMatch(AMOUNT);
    expect(text, 'no cost line on Verbruik').not.toMatch(/buitenbundel|kosten/i);
  });
});

import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

const PHONE_NUMBER = /085 799 6262/;
// Opening hours: a time range such as 9:00 - 17:00, or a day range with times.
const HOURS = /\d{1,2}[:.]\d{2}\s*(-|–|tot)\s*\d{1,2}[:.]\d{2}/;

// Retest of the Blocked row of 01-12-2026, per Shady's test instructions of 30-11.
describe('MAK-1647 Account > Verhuizen: only refer to customer service (phone number and opening hours) for launch', { tags: ['MAK-1647', 'topic-app-ui'], session: 'customer-with-billing-account' }, () => {
  test('MAK-1647-TC01: Verhuizing doorgeven shows only a customer-service text with phone number and opening hours, no form', { tags: ['AC1', 'AC3', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/account');
    await expect(screen.getByRole('heading', 'Account', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByRole('main').getByRole('link', /Verhuizing doorgeven|Verhuizen/), 'Verhuizing doorgeven on Account').toBeVisible();
    await screen.getByRole('main').getByRole('link', /Verhuizing doorgeven|Verhuizen/).tap();
    await expect(browser).toHaveURL(/\/account\/verhuizen/);
    const main = screen.getByRole('main');
    await expect(main.getByText(/klantenservice/i).first()).toBeVisible();
    await expect(main.getByText(PHONE_NUMBER).first()).toBeVisible();
    await expect(main.getByText(HOURS).first()).toBeVisible();
    await expect(main.getByRole('textbox')).toHaveCount(0);
  });

  test('MAK-1647-TC02: the phone number and hours are the same as on the Service tab', { tags: ['AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/account/service');
    await expect(screen.getByRole('link', PHONE_NUMBER)).toBeVisible({ timeout: 20_000 });
    const serviceHours = await browser.evaluate((re) => document.querySelector('main')!.innerText.match(new RegExp(re))?.[0] ?? null, HOURS.source);
    await app.open('/account/verhuizen');
    await expect(browser, '/account/verhuizen opens its own page').toHaveURL(/\/account\/verhuizen/);
    await expect(screen.getByRole('main').getByText(PHONE_NUMBER).first()).toBeVisible();
    if (serviceHours) await expect(screen.getByRole('main').getByText(serviceHours, { exact: false }).first()).toBeVisible();
  });
});

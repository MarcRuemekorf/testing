import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// The Service page's 'Bel ons' block reads "085 799 6262 · ma t/m za, 16.00 - 20.00 uur".
const BEL_ONS = /^Bel ons op /;
const PHONE = /0\d{2} \d{3} \d{4}/;

describe('MAK-1647 Account > Verhuizen: only refer to customer service (phone number and opening hours) for launch', { tags: ['MAK-1647', 'topic-a3'], session: 'customer-with-billing-account' }, () => {
  test('MAK-1647-TC01: Verhuizen shows only the customer-service text, phone number and opening hours', { tags: ['AC1', 'AC4', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await app.open('/account/verhuizen');

    await expect(browser).toHaveURL(/\/account\/verhuizen(\?|$)/);
    const main = screen.getByRole('main');
    await expect(main.getByText(/klantenservice/i)).toBeVisible();
    await expect(main.getByText(PHONE)).toBeVisible();
    await expect(main.getByText(/uur/)).toBeVisible();
    await expect(main.getByRole('textbox')).toHaveCount(0);
  });

  test('MAK-1647-TC02: phone number and opening hours equal those in the Service tab\'s \'Bel ons\' block', { tags: ['AC2', 'priority-medium'] }, async ({ app, screen }) => {
    await app.open('/account/service');
    const belOns = (await screen.getByRole('link', BEL_ONS).getByText(/uur$/).textContent()) ?? '';
    const phone = belOns.match(PHONE)?.[0] ?? '';
    const hours = belOns.split('·')[1]?.trim() ?? '';
    expect(phone).not.toBe('');
    expect(hours).not.toBe('');

    await app.open('/account/verhuizen');

    await expect(screen.getByRole('main').getByText(phone)).toBeVisible();
    await expect(screen.getByRole('main').getByText(hours)).toBeVisible();
  });

  test('MAK-1647-TC03: the moving flow cannot be reached', { tags: ['AC3', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await app.open('/account');
    await expect(screen.getByRole('heading', 'Account')).toBeVisible();
    await expect(screen.getByRole('main').getByRole('link', /verhuiz/i)).toHaveCount(0);

    await app.open('/account/verhuizen');

    await expect(browser).toHaveURL(/\/account\/verhuizen(\?|$)/);
    await expect(screen.getByRole('main').getByText(/klantenservice/i)).toBeVisible();
    await expect(screen.getByRole('main').getByRole('textbox')).toHaveCount(0);
  });
});

import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// The account's address is in its Mijn gegevens; the order flows should start with its postcode.
const POSTCODE = '5012CH';

describe('MAK-352 Bestelstraat: postcode is prefilled for logged-in customers in every flow that asks for it', { tags: ['MAK-352', 'topic-mijn-omgeving'], session: 'customer-with-billing-account' }, () => {
  test('MAK-352-TC01: Energie: the postcode is prefilled for the signed-in customer', { tags: ['AC1', 'AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/bestellen/energie');
    await screen.getByRole('button', 'Bestellen').tap();
    await expect(screen.getByRole('heading', 'Op welk adres wil je energie?')).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByPlaceholder('1234AB')).toHaveValue(POSTCODE);
  });

  // MAK-352-TC02 (Verzekeringen) is manual: this account's unfinished Woonverzekering order takes
  // over the flow, so a prefill can't be told apart from the old order's answers.

  test('MAK-352-TC03: Internet: the postcode is prefilled', { tags: ['AC1', 'AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/bestellen/internet');
    await screen.getByRole('button', 'Aan de slag').tap();
    await expect(screen.getByPlaceholder('1234AB')).toHaveValue(POSTCODE, { timeout: 20_000 });
  });
});

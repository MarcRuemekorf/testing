import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// Since MAK-147 /bestellen/verzekeringen lists the insurances; the start page with the bar is
// the Woonverzekering one.
const START = '/bestellen/verzekeringen/woonverzekering';

describe('MAK-1415 Verzekeringen start page: Alle details and Aan de slag instead of Vraag het Makker', { tags: ['MAK-1415', 'topic-app-ui'], session: 'customer-without-billing-account' }, () => {
  test('MAK-1415-TC01: phone: the Verzekeringen start page bar has Alle details and Aan de slag, no \'Vraag het Makker\'', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open('/bestellen/verzekeringen');
    await screen.getByRole('button', 'Woonverzekering').tap();
    await expect(browser).toHaveURL(new RegExp(`${START}(\\?|$)`));
    await expect(screen.getByRole('button', 'Alle details')).toBeVisible();
    await expect(screen.getByRole('button', 'Aan de slag')).toBeVisible();
    await expect(screen.getByRole('button', 'Vraag het Makker')).toBeHidden();
  });

  test('MAK-1415-TC02: Alle details opens the home insurance information', { tags: ['AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open(START);
    await screen.getByRole('button', 'Alle details').tap();
    await expect(screen.getByRole('dialog').filter({ hasText: /woon|inboedel|opstal/i }).or(screen.getByRole('heading', /woonverzekering/i).last())).toBeVisible();
  });

  test('MAK-1415-TC03: Aan de slag starts the woonverzekering order', { tags: ['AC3', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open(START);
    await screen.getByRole('button', 'Aan de slag').tap();
    await expect(browser).toHaveURL(new RegExp(`${START}/.+`));
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

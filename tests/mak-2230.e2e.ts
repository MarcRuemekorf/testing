import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// TC02 (FIQAS holds the new initials) and TC03 (a new order is not rejected) are
// manual: FIQAS is a backend system, and the order is placed by hand.
describe('MAK-2230 Update customer details at FIQAS', { tags: ['MAK-2230', 'topic-account'], session: 'customer-with-billing-account' }, () => {
  // Changes the initials of a test account and restores them (decided in /prepare).
  test('MAK-2230-TC01: (proposed) changing the initials in Mijn gegevens saves, and the new initials are shown', { tags: ['priority-high'] }, async ({ app, screen, browser }) => {
    await app.open('/account/mijn-gegevens');
    const initials = screen.getByRole('textbox', 'Voorletters');
    // The form fills in after the page loads: read the initials only once they are there.
    await expect(initials).not.toHaveValue('');
    const original = await initials.inputValue();
    const changed = original === 'E.T.' ? 'T.E.' : 'E.T.';

    try {
      await initials.fill(changed);
      await screen.getByRole('button', 'Opslaan').tap();
      await expect(screen.getByRole('button', 'Opslaan')).toBeDisabled();
      await browser.reload();

      await expect(screen.getByRole('textbox', 'Voorletters')).toHaveValue(changed);
    } finally {
      await app.open('/account/mijn-gegevens');
      const field = screen.getByRole('textbox', 'Voorletters');
      await expect(field).not.toHaveValue('');
      if ((await field.inputValue()) !== original) {
        await field.fill(original);
        await screen.getByRole('button', 'Opslaan').tap();
        await expect(screen.getByRole('button', 'Opslaan')).toBeDisabled();
      }
    }
  });
});

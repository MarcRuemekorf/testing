import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// TC02 (no IBAN) is manual: an IBAN can't be removed from a billing account on QA.
describe('MAK-312 Account Mijn gegevens: without a billing account, show a message instead of a form that cannot save', { tags: ['MAK-312', 'topic-a3'] }, () => {
  test('MAK-312-TC01: without a billing account, Mijn gegevens shows a message instead of the form', { tags: ['AC1', 'priority-medium'], session: 'customer-without-billing-account' }, async ({ app, screen }) => {
    await app.open('/account/gegevens');
    await expect(screen.getByRole('heading', 'Mijn gegevens')).toBeVisible();

    // The AC quotes the message in lower case; compared ignoring case (decided in /refine).
    await expect(screen.getByRole('heading', /^je hebt nog geen actief product/i)).toBeVisible();
    await expect(screen.getByRole('main').getByRole('textbox')).toHaveCount(0);
  });
});

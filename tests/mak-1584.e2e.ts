import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

type Screen = WebFixtures['screen'];
const PRICE = /V\.a\.\s*€\s?\d/;

const closeUpdatesDialog = async (screen: Screen) => {
  const updates = screen.getByRole('dialog').filter({ hasText: 'Wil je updates ontvangen?' });
  try { await expect(updates).toBeVisible({ timeout: 5_000 }); await updates.getByRole('button', 'Sluiten').tap(); } catch { /* not shown */ }
};

// A customer who already has a home insurance sees 'Extra woning' instead of the
// Woonverzekering card, so this uses the account without one.
describe('MAK-1584 Verzekeringen: the "V.a." price on the Woonverzekering card is there right away, without a loader', { tags: ['MAK-1584', 'topic-app-ui'], session: 'customer-without-billing-account' }, () => {
  test('MAK-1584-TC01: via the Overzicht, the Woonverzekering card\'s \'V.a.\' price shows at once, without a loader', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/overzicht');
    // The Overzicht lists the products under 'Product toevoegen'; Verzekeringen is one of them.
    await expect(screen.getByRole('heading', 'Product toevoegen')).toBeVisible({ timeout: 20_000 });
    await closeUpdatesDialog(screen);
    await screen.getByRole('link', /^Verzekeringen/).tap();
    await expect(screen.getByRole('button', 'Woonverzekering')).toBeVisible();
    // At once: no loader in between, the price is there within a moment of the page.
    await expect(screen.getByText(PRICE).first()).toBeVisible({ timeout: 1_000 });
    await expect(screen.getByRole('progressbar')).toHaveCount(0);
  });

  test('MAK-1584-TC02: the same via Toevoegen', { tags: ['AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/toevoegen');
    // /toevoegen redirects to the Overzicht, with the same 'Product toevoegen' list.
    await expect(screen.getByRole('heading', 'Product toevoegen')).toBeVisible({ timeout: 20_000 });
    await closeUpdatesDialog(screen);
    await screen.getByRole('link', /^Verzekeringen/).tap();
    await expect(screen.getByRole('button', 'Woonverzekering')).toBeVisible();
    await expect(screen.getByText(PRICE).first()).toBeVisible({ timeout: 1_000 });
  });
});

import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

type Screen = WebFixtures['screen'];
const NOT_FOUND = /verkeerde afslag|niet gevonden|404/i;

const closeUpdatesDialog = async (screen: Screen) => {
  const updates = screen.getByRole('dialog').filter({ hasText: 'Wil je updates ontvangen?' });
  try { await expect(updates).toBeVisible({ timeout: 5_000 }); await updates.getByRole('button', 'Sluiten').tap(); } catch { /* not shown */ }
};

// Service in the desktop navigation is noted, not failed: open question between MAK-372 and
// this ticket (tester's decision, 03-12-2026).
describe('MAK-1378 Navigation: no Toevoegen tab; adding a product starts from the Overzicht', { tags: ['MAK-1378', 'topic-app-ui'], session: 'customer-with-billing-account' }, () => {
  test('MAK-1378-TC01: desktop navigation: Overzicht and Account, no Toevoegen', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/overzicht');
    const nav = screen.getByRole('navigation', 'Hoofdmenu');
    await expect(nav.getByRole('link', 'Overzicht', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(nav.getByRole('link', 'Account', { exact: true })).toBeVisible();
    await expect(nav.getByText(/Toevoegen/i)).toHaveCount(0);
  });

  test('MAK-1378-TC03: /toevoegen keeps working for existing links', { tags: ['AC3', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/toevoegen');
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByRole('heading', NOT_FOUND)).toHaveCount(0);
    // An existing link still reaches a way to add a product.
    await expect(screen.getByText(/Product toevoegen|Kies je product/).first()).toBeVisible();
  });

  test('MAK-1378-TC04: Product toevoegen on the Overzicht opens Kies je product', { tags: ['AC1', 'AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/overzicht');
    await expect(screen.getByRole('heading', 'Product toevoegen')).toBeVisible({ timeout: 20_000 });
    await closeUpdatesDialog(screen);
    await screen.getByRole('button', 'Ontdek al onze producten').tap();
    await expect(screen.getByRole('dialog').filter({ hasText: /Kies je product/ })).toBeVisible();
  });
});

describe('MAK-1378 Navigation on a phone', { tags: ['MAK-1378', 'topic-app-ui'], session: 'customer-without-billing-account' }, () => {
  test('MAK-1378-TC02: phone bottom bar: Overzicht, Facturen, Account, no Toevoegen', { tags: ['AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open('/overzicht');
    await screen.getByRole('button', 'Menu openen').tap();
    for (const name of ['Overzicht', 'Facturen', 'Account']) {
      await expect(screen.getByRole('link', name, { exact: true }).first(), name).toBeVisible();
    }
    await expect(screen.getByRole('link', /Toevoegen/i)).toHaveCount(0);
  });
});

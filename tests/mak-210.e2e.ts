import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// Never pay: the order stops at Controle (Shady: costs nothing as long as you do not pay).
describe('MAK-210 Mobiel bestelstraat: existing customers can no longer reach /gegevens by URL during a new order', { tags: ['MAK-210', 'topic-mijn-omgeving'], session: 'customer-with-billing-account' }, () => {
  test('MAK-210-TC01: an existing customer who opens /bestellen/mobiel/gegevens during a new order lands on Controle without the form', { tags: ['AC1', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/bestellen/mobiel');
    await screen.getByRole('button', 'Bestellen').tap();
    await screen.getByRole('radio', 'Nieuw nummer').tap();
    await screen.getByRole('button', 'Verder').tap();
    await screen.getByRole('radio', /^eSIM/).tap();
    await screen.getByRole('button', 'Verder').tap();
    await expect(browser).toHaveURL(/\/bestellen\/mobiel\/controle/, { timeout: 20_000 });
    await app.open('/bestellen/mobiel/gegevens');
    await expect(browser).toHaveURL(/\/bestellen\/mobiel\/controle/, { timeout: 20_000 });
    await expect(screen.getByRole('heading', 'Alles op een rijtje.')).toBeVisible();
    await expect(screen.getByPlaceholder('Bijv. 04-04-1980')).toHaveCount(0);
  });
});

describe('MAK-210 a new customer still gets Jouw gegevens', { tags: ['MAK-210', 'topic-mijn-omgeving'], session: 'customer-without-billing-account' }, () => {
  test('MAK-210-TC02: a new customer still sees Jouw gegevens with its title bar and back button', { tags: ['AC1', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/bestellen/mobiel');
    await screen.getByRole('button', 'Bestellen').tap();
    await screen.getByRole('radio', 'Nieuw nummer').tap();
    await screen.getByRole('button', 'Verder').tap();
    await screen.getByRole('radio', /^eSIM/).tap();
    await screen.getByRole('button', 'Verder').tap();
    await expect(browser).toHaveURL(/\/bestellen\/mobiel\/overzicht/, { timeout: 20_000 });
    await screen.getByRole('button', 'Verder').tap();
    await expect(browser).toHaveURL(/\/bestellen\/mobiel\/gegevens/, { timeout: 20_000 });
    await expect(screen.getByPlaceholder('Bijv. 04-04-1980')).toBeVisible();
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(screen.getByRole('button', 'Terug').first()).toBeVisible();
  });
});

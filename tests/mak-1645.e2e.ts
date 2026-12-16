import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// The account's active mobile subscription (a running number transfer is announced on it).
const ACTIVE = '/mobiel/00000000-0000-0000-0000-00000000003f';
const DATE = String.raw`\d{2}-\d{2}-\d{4}`;

describe('MAK-1645 Mobiel Mijn abonnement: the subscription card shows all details itself', { tags: ['MAK-1645', 'topic-mijn-omgeving'], session: 'customer-with-billing-account' }, () => {
  test('MAK-1645-TC01: the Mobiel subscription card shows the details itself: whose number, contract number and type, customer number', { tags: ['AC1', 'AC2', 'AC3', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open(ACTIVE);
    const main = screen.getByRole('main');
    await expect(main.getByText(/Contractnummer\s*M\d+/).first()).toBeVisible({ timeout: 20_000 });
    await expect(main.getByText(/Contracttype\s*(Privé|Zakelijk)/).first()).toBeVisible();
    await expect(main.getByText(/Klantnummer\s*C\d+/).first()).toBeVisible();
    await expect(main.getByText('Dit nummer is van').first()).toBeVisible();
    await expect(main.getByRole('link', /Alle details/)).toHaveCount(0);
  });

  test('MAK-1645-TC02: the card shows \'Besteld op\' before activation or \'Actief sinds … om …\' once active', { tags: ['AC4', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open(ACTIVE);
    await expect(screen.getByRole('main').getByText(/Contractnummer/).first()).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByRole('main').getByText(new RegExp(`Actief sinds ${DATE} om \\d{2}:\\d{2}|Besteld op ${DATE}`)).first()).toBeVisible();
  });

  test('MAK-1645-TC03: what\'s included is one line with the plan\'s bundles', { tags: ['AC5', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open(ACTIVE);
    await expect(screen.getByRole('main').getByText(/\d+\s?GB data|onbeperkt/i).first()).toBeVisible({ timeout: 20_000 });
  });

  test('MAK-1645-TC04: the number status: new number or porting number with its date', { tags: ['AC6', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open(ACTIVE);
    // The card fills in stages; read it once the subscription details and the plan are in.
    await expect(screen.getByRole('main').getByText(/Contracttype/).first()).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByRole('main').getByText(/GB data per maand/).first()).toBeVisible();
    await expect(screen.getByRole('main').getByText(/Je nummer (\S+ )?wordt overgezet|Je nummer volgt|nieuw nummer/i).first()).toBeVisible();
    const text = await browser.evaluate(() => (document.querySelector('main') as HTMLElement).innerText);
    if (/overgezet|overzetten|nummerbehoud/i.test(text)) {
      // A number transfer is announced: the card says which number moves and on which day.
      // The order and activation dates are no transfer date, so leave them out.
      const transfer = text.replace(new RegExp(`(Besteld op|Actief sinds) ${DATE}`, 'g'), '');
      expect(transfer, 'porting number and planned date').toMatch(new RegExp(`(06-?\\d{8}).*${DATE}|${DATE}.*(06-?\\d{8})`, 's'));
      expect(transfer, 'a planned transfer date near the transfer notice').toMatch(new RegExp(`overgezet[\\s\\S]{0,160}${DATE}|${DATE}[\\s\\S]{0,160}overgezet`, 'i'));
    } else {
      expect(text).toMatch(/nieuw nummer|06-\d{8}/i);
    }
  });

  test('MAK-1645-TC05: the links stay in the page\'s list, and an old details link opens the subscription', { tags: ['AC7', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open(ACTIVE);
    const main = screen.getByRole('main');
    for (const name of ['Documenten en voorwaarden', 'Naar facturen', /Abonnement (annuleren|opzeggen)/]) await expect(main.getByText(name).first(), String(name)).toBeVisible({ timeout: 20_000 });
    await app.open(`${ACTIVE}/details`);
    await expect(screen.getByRole('heading', /verkeerde afslag/i)).toHaveCount(0);
    await expect(screen.getByRole('main').getByText(/Contractnummer/).first()).toBeVisible({ timeout: 20_000 });
  });

  test('MAK-1645-TC06: the same at 390 and 1440 px on web', { tags: ['AC8', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open(ACTIVE);
    for (const t of [/Contractnummer\s*M\d+/, /Klantnummer\s*C\d+/, 'Dit nummer is van']) await expect(screen.getByRole('main').getByText(t).first(), String(t)).toBeVisible({ timeout: 20_000 });
  });
});

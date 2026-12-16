import { describe, test } from '@e2e-dev/web';
import { expect, credentials } from 'e2e';

const LOGIN_SCREEN = /^https:\/\/qa\.login\.makkelijk\.nl\/inloggen/;
// The app may add ?uitnodiging=... to the address.
const OVERVIEW = /^https:\/\/qa\.app\.makkelijk\.nl\/overzicht(\?|$)/;
const EXCHANGE = /\/v1\/impersonation\/exchange/;
const INVALID_LINK = 'Deze link werkt niet meer';
const ADMIN = 'https://qa.admin.makkelijk.nl';
// The old Filament admin, where the old token link is made.
const FILAMENT = 'https://qa.api.makkelijk.nl/beheer';
const ORDER = 'https://qa.app.makkelijk.nl/bestellen/verzekeringen/woonverzekering';
// A test address on QA.
const POSTCODE = '5012CH';
const HOUSE_NUMBER = '1';

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// TC03, TC05 and TC06 (the staff link opens the overview; a used or an expired link shows
// the notice) are manual: every login-as-customer link asks for a fresh 2FA code.
describe('MAK-2019 Web login: the normal login return is sent to the staff login-as-customer exchange so continuing an order after signup can fail', { tags: ['MAK-2019', 'topic-account'] }, () => {
  test('MAK-2019-TC01: a normal web login makes no call to /v1/impersonation/exchange', { tags: ['AC1', 'priority-high'], session: 'qa-access' }, async ({ app, screen, browser }) => {
    const user = credentials.user('customer-without-billing-account');
    let exchangeCalls = 0;
    await browser.route(EXCHANGE, async (route) => {
      exchangeCalls += 1;
      await route.continue();
    });

    await app.open('/overzicht');
    await browser.waitForURL(LOGIN_SCREEN, { timeout: 30_000 });
    await screen.getByRole('link', 'Doorgaan met e-mail').tap();
    await screen.getByRole('textbox', 'E-mail').fill(user.username);
    await screen.getByRole('textbox', 'Wachtwoord').fill(user.password);
    await screen.getByRole('button', 'Aan de slag').tap();
    await browser.waitForURL(OVERVIEW, { timeout: 30_000 });

    await expect(screen.getByRole('navigation', 'Hoofdmenu').getByRole('button', 'Uitloggen')).toBeVisible();
    await expect(screen.getByRole('heading', INVALID_LINK)).toHaveCount(0);
    await expect(browser).not.toHaveURL(/inloggen=ongeldig/);
    expect(exchangeCalls).toBe(0);
  });

  // Creates a throwaway account and stops at the step after it: no order is placed.
  test('MAK-2019-TC02: a guest who signs up from the Woonverzekering offer screen continues to the next step', { tags: ['AC2', 'priority-high'], session: 'qa-access' }, async ({ app, screen, browser }) => {
    const stamp = Date.now();
    const password = `Tc02!${stamp}aB`;
    await app.open(ORDER);
    await screen.getByRole('button', 'Aan de slag').tap();
    await screen.getByRole('textbox', 'Postcode').fill(POSTCODE);
    await screen.getByRole('textbox', 'Nummer').fill(HOUSE_NUMBER);
    await screen.getByRole('radio', 'Gehuurd').tap();
    await screen.getByRole('button', 'Verder').tap();
    await screen.getByRole('textbox', 'Wat is je geboortedatum?').fill('01-01-1990');
    await screen.getByRole('radio', 'Man').tap();
    await screen.getByRole('button', 'Verder').tap();
    await screen.getByRole('radio', 'Alleen').tap();
    await screen.getByRole('button', 'Verder').tap();
    await screen.getByRole('button', 'Ja, klopt').tap();
    await screen.getByRole('button', 'Verder').tap();
    await expect(screen.getByRole('heading', 'Je verzekering.')).toBeVisible();

    await screen.getByRole('button', 'Verder en account aanmaken').tap();
    await screen.getByRole('link', 'Doorgaan met e-mail').tap();
    await screen.getByRole('textbox', 'Voornaam').fill('Test');
    await screen.getByRole('textbox', 'Achternaam').fill('Gebruiker');
    await screen.getByRole('textbox', 'E-mail').fill(`mak2019-${stamp}@example.com`);
    await screen.getByRole('textbox', 'Wachtwoord').fill(password);
    await screen.getByRole('textbox', 'Bevestig wachtwoord').fill(password);
    await screen.getByRole('button', 'Aan de slag').tap();
    await browser.waitForURL(/\/woonverzekering\/gegevens(\?|$)/, { timeout: 30_000 });
    await screen.getByRole('textbox', 'Telefoonnummer').fill('0612345678');
    await screen.getByRole('textbox', 'Voorletters').fill('T.');
    await screen.getByRole('button', 'Verder').tap();

    await expect(browser).toHaveURL(/\/woonverzekering\/slotvragen(\?|$)/);
    await expect(screen.getByRole('heading', 'Nog een laatste check.')).toBeVisible();
  });


  test('MAK-2019-TC04: an unknown staff link shows the invalid-link notice', { tags: ['AC3', 'priority-high'], session: 'qa-access' }, async ({ app, screen }) => {
    await app.open('/authorized?impersonation_code=e2e-unknown-code');

    await expect(screen.getByRole('heading', INVALID_LINK)).toBeVisible();
  });

  // The old Filament admin asks no 2FA code for its link (in Dutch, as the test browser's
  // locale is nl). Filament finds a customer by
  // customer number, which the new admin shows on the customer's page.
  test('MAK-2019-TC07: the old Filament token link keeps working', { tags: ['AC4', 'priority-high'], session: 'admin' }, async ({ app, screen, browser }) => {
    const customer = credentials.user('customer-with-billing-account');
    await app.open(`${ADMIN}/klanten`);
    await screen.getByRole('searchbox', 'Zoek op naam, e-mail, klantnummer, postcode of telefoon').fill(customer.username);
    await screen.getByRole('region', /^Klanten/).getByRole('row', new RegExp(escapeRegExp(customer.username))).getByRole('link').tap();
    const customerNumber = ((await screen.getByRole('main').getByText(/^C\d{9}$/).textContent()) ?? '').trim();
    expect(customerNumber).toMatch(/^C\d{9}$/);

    await app.open(`${FILAMENT}/customers`);
    await screen.getByRole('main').getByRole('searchbox').fill(customerNumber);
    await screen.getByRole('link', customerNumber).tap();
    await screen.getByRole('button', 'Inloggen als klant').tap();
    await browser.waitForURL(OVERVIEW, { timeout: 30_000 });
    await app.open('/account/inloggen');

    await expect(screen.getByRole('link', `E-mail, ${customer.username}`)).toBeVisible();
  });
});

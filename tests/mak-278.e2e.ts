import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

const LOGIN = 'https://qa.login.makkelijk.nl';
const RUNNING_CONTRACTS = 'Je hebt nog lopende contracten en daarom kun je je account (nog) niet verwijderen. Heb je een klacht? Neem dan contact op met onze klantenservice.';
const DELETE_EXPLANATION = 'Als je je account verwijdert kun je niet meer inloggen op de app of via de website. Je bent altijd welkom om weer terug te komen!';

// TC02 (the block matches the Figma design) is manual.
describe('MAK-278 Account: users without a billing account can delete their account from Inloggegevens', { tags: ['MAK-278', 'topic-a3'] }, () => {
  test('MAK-278-TC01: Inloggegevens shows the \'Je account verwijderen\' block', { tags: ['AC1', 'priority-high'], session: 'customer-without-billing-account' }, async ({ app, screen }) => {
    await app.open('/account/inloggegevens');

    await expect(screen.getByRole('heading', 'Je account verwijderen')).toBeVisible();
  });

  test('MAK-278-TC03: an account with a billing account sees the running-contracts text and no delete button', { tags: ['AC2', 'priority-high'], session: 'customer-with-billing-account' }, async ({ app, screen }) => {
    await app.open('/account/inloggegevens');
    await expect(screen.getByRole('heading', 'Je account verwijderen')).toBeVisible();

    await expect(screen.getByText(/^Je hebt nog lopende contracten/)).toHaveText(RUNNING_CONTRACTS);
    await expect(screen.getByRole('button', 'Account verwijderen')).toHaveCount(0);
  });

  test('MAK-278-TC04: an account without a billing account sees \'Account verwijderen\' and the explanation', { tags: ['AC3', 'priority-high'], session: 'customer-without-billing-account' }, async ({ app, screen }) => {
    await app.open('/account/inloggegevens');
    await expect(screen.getByRole('heading', 'Je account verwijderen')).toBeVisible();

    await expect(screen.getByRole('button', 'Account verwijderen')).toBeVisible();
    await expect(screen.getByText(/^Als je je account verwijdert/)).toHaveText(DELETE_EXPLANATION);
  });

  test('MAK-278-TC05: \'Account verwijderen\' opens the \'Weet je het zeker\' bottom sheet', { tags: ['AC4', 'priority-high'], session: 'customer-without-billing-account' }, async ({ app, screen }) => {
    await app.open('/account/inloggegevens');

    await screen.getByRole('button', 'Account verwijderen').tap();

    const confirm = screen.getByRole('dialog', 'Weet je het zeker?');
    await expect(confirm).toBeVisible();
    await expect(confirm.getByRole('button', 'Verwijderen')).toBeVisible();
    await expect(screen.getByRole('link', /^E-mail, /)).toBeVisible();
  });

  // Creates a throwaway account on every run, since deleting it is the behaviour under test.
  test('MAK-278-TC06: \'Verwijderen\' deletes the account, logs out and lands on the start screen', { tags: ['AC5', 'priority-high'], session: 'qa-access' }, async ({ app, screen, browser }) => {
    const stamp = Date.now();
    const email = `mak278-${stamp}@example.com`;
    const password = `Tc06!${stamp}aB`;
    // Start in the app, which begins the OAuth flow, so the redirect back after sign-up is accepted.
    await app.open('/overzicht');
    await browser.waitForURL(/^https:\/\/qa\.login\.makkelijk\.nl\/inloggen/, { timeout: 30_000 });
    await screen.getByRole('link', 'Ik heb nog geen account').tap();
    await screen.getByRole('link', 'Doorgaan met e-mail').tap();
    await screen.getByRole('textbox', 'Naam').fill('Test Gebruiker');
    await screen.getByRole('textbox', 'E-mail').fill(email);
    await screen.getByRole('textbox', 'Wachtwoord').fill(password);
    await screen.getByRole('textbox', 'Bevestig wachtwoord').fill(password);
    await screen.getByRole('button', 'Aan de slag').tap();
    await browser.waitForURL(/^https:\/\/qa\.app\.makkelijk\.nl\/overzicht(\?|$)/, { timeout: 30_000 });
    await app.open('/account/inloggegevens');
    await expect(screen.getByRole('link', `E-mail, ${email}`)).toBeVisible();

    await screen.getByRole('button', 'Account verwijderen').tap();
    await screen.getByRole('dialog', 'Weet je het zeker?').getByRole('button', 'Verwijderen').tap();
    // Off the app means logged out; the landing page is checked below.
    await browser.waitForURL(/^https:\/\/qa\.(login\.)?makkelijk\.nl\//, { timeout: 30_000 });
    const landing = await browser.url();
    await app.open(`${LOGIN}/inloggen/e-mail`);
    await screen.getByRole('textbox', 'E-mail').fill(email);
    await screen.getByRole('textbox', 'Wachtwoord').fill(password);
    await screen.getByRole('button', 'Aan de slag').tap();

    // AC5: the start screen is makkelijk.nl/, on QA https://qa.makkelijk.nl/ (decided in /refine).
    expect.soft(landing).toMatch(/^https:\/\/qa\.makkelijk\.nl\/(\?|$)/);
    await expect(screen.getByText('Deze combinatie van e-mailadres en wachtwoord is niet geldig.')).toBeVisible();
  });
});

import { describe, test } from '@e2e-dev/web';
import { expect, credentials } from 'e2e';

const LOGIN_SCREEN = /^https:\/\/qa\.login\.makkelijk\.nl\/inloggen/;
// The app may add ?uitnodiging=... to the address.
const OVERVIEW = /^https:\/\/qa\.app\.makkelijk\.nl\/overzicht(\?|$)/;
// AC1: the same neutral message as changing the login e-mail (MAK-95).
const SENT = 'We hebben je ter verificatie een e-mail gestuurd.';
const CREATED = /Je inlog met e-mailadres en wachtwoord is aangemaakt/;

// TC02 (a free address, needing a fresh social account) and TC03 (the e-mail on the
// current address) are manual.
describe('MAK-1642 Account: adding an e-mail and password login with an address already in use no longer says the login was created', { tags: ['MAK-1642', 'topic-account'] }, () => {
  // Needs the tester: run headed, and sign in with the separate Google test account
  // (never a work account) when the Google screen opens, twice (sign-in, then confirm):
  //   npx e2e run tests/qa.setup.e2e.ts tests/mak-1642.e2e.ts --headed --workers 1
  // Normal runs leave it out with --grep-invert manual-signin.
  test('MAK-1642-TC01: adding an e-mail login with an address in use shows the neutral message', { tags: ['AC1', 'AC3', 'priority-medium', 'manual-signin'], session: 'qa-access', timeout: 720_000 }, async ({ app, screen, browser }) => {
    const inUse = credentials.user('customer-with-billing-account').username;
    const password = `Tc01!${Date.now()}aB`;
    await app.open('/overzicht');
    await browser.waitForURL(LOGIN_SCREEN, { timeout: 30_000 });
    // Google signs in in a popup. e2e opens popups in the background, so bring it to the
    // front for the tester, wait until the sign-in closes it, then for the app's overview.
    const google = await browser.waitForPopup(() => screen.getByRole('button', 'Doorgaan met Google').tap());
    await expect.poll(() => google.isClosed(), { timeout: 300_000 }).toBe(true);
    await browser.waitForURL(OVERVIEW, { timeout: 60_000 });

    await app.open('/account/inloggen');
    await expect(screen.getByRole('heading', 'E-mail en wachtwoord toevoegen')).toBeVisible();
    await screen.getByRole('button', 'Nu instellen').tap();
    await screen.getByRole('textbox', 'E-mail').fill(inUse);
    await screen.getByRole('textbox', 'Wachtwoord').fill(password);
    await screen.getByRole('textbox', 'Herhaal wachtwoord').fill(password);
    await screen.getByRole('button', 'Verder').tap();
    // The app asks to confirm with a sign-in method already on the account: Google again.
    const confirm = await browser.waitForPopup(() => screen.getByRole('button', 'Bevestig met Google').tap());
    await expect.poll(() => confirm.isClosed(), { timeout: 300_000 }).toBe(true);

    await expect(screen.getByText(SENT)).toBeVisible();
    await expect(screen.getByText(CREATED)).toHaveCount(0);
  });
});

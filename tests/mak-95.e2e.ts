import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect, credentials, type TestFixtures } from 'e2e';

const LOGIN_SCREEN = /^https:\/\/qa\.login\.makkelijk\.nl\/inloggen/;
// The app may add ?uitnodiging=... to the address.
const OVERVIEW = /^https:\/\/qa\.app\.makkelijk\.nl\/overzicht(\?|$)/;
// The message for an address in use and a free one alike. The tester chose this text
// over AC2's 'We hebben je ter verificatie een e-mail gestuurd.' (decision 08-12-2026).
const SENT = 'Bevestig je nieuwe e-mailadres via de link in je e-mail.';

type Fixtures = Pick<TestFixtures & WebFixtures, 'app' | 'screen' | 'browser'>;

// Each case changes the login e-mail of a throwaway account, so a block that fails
// cannot break a shared test account (decided in /prepare).
const signUp = async ({ app, screen, browser }: Fixtures, tag: string) => {
  const stamp = Date.now();
  const email = `mak95-${tag}-${stamp}@example.com`;
  const password = `Tc01!${stamp}aB`;
  await app.open('/overzicht');
  await browser.waitForURL(LOGIN_SCREEN, { timeout: 30_000 });
  await screen.getByRole('link', 'Ik heb nog geen account').tap();
  await screen.getByRole('link', 'Doorgaan met e-mail').tap();
  await screen.getByRole('textbox', 'Naam').fill('Test Gebruiker');
  await screen.getByRole('textbox', 'E-mail').fill(email);
  await screen.getByRole('textbox', 'Wachtwoord').fill(password);
  await screen.getByRole('textbox', 'Bevestig wachtwoord').fill(password);
  await screen.getByRole('button', 'Aan de slag').tap();
  await browser.waitForURL(OVERVIEW, { timeout: 30_000 });
  return { email, password };
};

const changeLoginEmail = async ({ app, screen }: Fixtures, password: string, newEmail: string) => {
  await app.open('/account/inloggen');
  await screen.getByRole('main').getByRole('link', /^E-mail, /).tap();
  await screen.getByRole('textbox', 'Nieuw e-mailadres').fill(newEmail);
  await screen.getByRole('button', 'Verder').tap();
  await screen.getByRole('textbox', 'Huidig wachtwoord').fill(password);
  await screen.getByRole('button', 'Bevestig met je wachtwoord').tap();
};

// TC03 (the two HubSpot e-mails) is manual: the throwaway accounts receive no mail.
describe('MAK-95 Account: changing the login e-mail to one already in use is blocked without saying it exists', { tags: ['MAK-95', 'topic-account'], session: 'qa-access' }, () => {
  test('MAK-95-TC01: changing the login e-mail to an address already in use shows the neutral message and keeps the login unchanged', { tags: ['AC1', 'AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    const { email, password } = await signUp({ app, screen, browser }, 'inuse');
    const inUse = credentials.user('customer-with-billing-account').username;

    await changeLoginEmail({ app, screen, browser }, password, inUse);

    // Soft, so a different message is recorded and the login is still checked below.
    await expect.soft(screen.getByRole('main').getByRole('status')).toHaveText(SENT);
    await expect(screen.getByText(/al in gebruik|bestaat al|already/i)).toHaveCount(0);
    await app.open('/account/inloggen');
    await expect(screen.getByRole('link', `E-mail, ${email}`)).toBeVisible();
  });

  test('MAK-95-TC02: changing the login e-mail to a free address follows the normal flow with the same message', { tags: ['AC1', 'AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    const { password } = await signUp({ app, screen, browser }, 'free');

    await changeLoginEmail({ app, screen, browser }, password, `mak95-new-${Date.now()}@example.com`);

    await expect(screen.getByRole('main').getByRole('status')).toHaveText(SENT);
  });
});

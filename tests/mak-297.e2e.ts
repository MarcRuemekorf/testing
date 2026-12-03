import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect, type TestFixtures } from 'e2e';

const LOGIN_SCREEN = /^https:\/\/qa\.login\.makkelijk\.nl\/inloggen/;
// The app may add ?uitnodiging=... to the address.
const OVERVIEW = /^https:\/\/qa\.app\.makkelijk\.nl\/overzicht(\?|$)/;
const WRONG_PASSWORD = 'Verkeerd wachtwoord ingevoerd';
const WRONG_LOGIN = 'Deze combinatie van e-mailadres en wachtwoord is niet geldig.';
// The confirmation copy changes over time; any confirmation that a mail was sent will do.
const EMAIL_SENT = /e-mail/i;
const TOO_MANY = /te veel|too many|probeer het (later|straks)|even geduld/i;
// Above the production limit of 5; below the per-account login limit of 10 per minute.
const ATTEMPTS = 6;

type Fixtures = Pick<TestFixtures & WebFixtures, 'app' | 'screen' | 'browser'>;

// Every case uses its own throwaway account, so the attempts never lock a shared test account.
const signUp = async ({ app, screen, browser }: Fixtures, tag: string) => {
  const stamp = Date.now();
  const email = `mak297-${tag}-${stamp}@example.com`;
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
  return { email, password, stamp };
};

describe('MAK-297 Infra: login rate limit is 5 on production and 500 elsewhere', { tags: ['MAK-297', 'topic-marketing-site'], session: 'qa-access' }, () => {
  test('MAK-297-TC01: 6 wrong current passwords in a row give the normal error, never \'too many attempts\'', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    const { stamp } = await signUp({ app, screen, browser }, 'pw');
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      await app.open('/account/wachtwoord');
      const main = screen.getByRole('main');
      await main.getByRole('textbox', 'Wachtwoord', { exact: true }).fill(`Fout!${attempt}xyzAB`);
      await main.getByRole('textbox', 'Nieuw wachtwoord').fill(`Nw!${stamp}xyZ`);
      await main.getByRole('textbox', 'Herhaal wachtwoord').fill(`Nw!${stamp}xyZ`);
      await main.getByRole('button', 'Opslaan').tap();
      await expect(screen.getByRole('alert').filter({ hasText: /\S/ }).first(), `attempt ${attempt}`).toHaveText(WRONG_PASSWORD);
      await expect(screen.getByText(TOO_MANY), `attempt ${attempt}`).toHaveCount(0);
    }
  });

  test('MAK-297-TC02: changing the e-mail address 6 times in a row is never blocked', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    const { password, stamp } = await signUp({ app, screen, browser }, 'mail');
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      await app.open('/account/inloggen');
      await screen.getByRole('main').getByRole('link', /^E-mail, /).tap();
      await screen.getByRole('textbox', 'Nieuw e-mailadres').fill(`mak297-new${attempt}-${stamp}@example.com`);
      await screen.getByRole('button', 'Verder').tap();
      await screen.getByRole('textbox', 'Huidig wachtwoord').fill(password);
      await screen.getByRole('button', 'Bevestig met je wachtwoord').tap();
      await expect(screen.getByRole('main').getByRole('status'), `attempt ${attempt}`).toHaveText(EMAIL_SENT);
      await expect(screen.getByText(TOO_MANY), `attempt ${attempt}`).toHaveCount(0);
    }
  });

  test('MAK-297-TC03: 6 wrong logins in a row give the normal error, never \'too many attempts\'', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    const { email } = await signUp({ app, screen, browser }, 'login');
    // Logging out ends this throwaway account's session, which is what this case needs.
    await screen.getByRole('navigation', 'Hoofdmenu').getByRole('button', 'Uitloggen').tap();
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      await app.open('/overzicht');
      await browser.waitForURL(LOGIN_SCREEN, { timeout: 30_000 });
      await screen.getByRole('link', 'Doorgaan met e-mail').tap();
      await screen.getByRole('textbox', 'E-mail').fill(email);
      await screen.getByRole('textbox', 'Wachtwoord').fill(`Fout!${attempt}xyzAB`);
      await screen.getByRole('button', 'Aan de slag').tap();
      await expect(screen.getByText(WRONG_LOGIN), `attempt ${attempt}`).toBeVisible();
      await expect(screen.getByText(TOO_MANY), `attempt ${attempt}`).toHaveCount(0);
    }
  });
});

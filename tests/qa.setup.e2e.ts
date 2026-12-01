import { readFileSync } from 'node:fs';
import { test, type WebFixtures } from '@e2e-dev/web';
import { expect, credentials, type TestFixtures } from 'e2e';

const LOGIN_SCREEN = /^https:\/\/qa\.login\.makkelijk\.nl\/inloggen/;
// The app may add ?uitnodiging=... to the address.
const OVERVIEW = /^https:\/\/qa\.app\.makkelijk\.nl\/overzicht(\?|$)/;
const WEBSITE = 'https://qa.makkelijk.nl/';

type Fixtures = Pick<TestFixtures & WebFixtures, 'app' | 'screen' | 'browser'>;

interface QaAccess {
  cookies: { name: string; value: string; domain: string; path: string; expires: number; httpOnly: boolean; secure: boolean; sameSite: 'Strict' | 'Lax' | 'None' }[];
}

// QA sits behind Cloudflare Access, and the website behind an invitation gate.
// `npm run qa-access` keeps a signed-in browser profile and exports what opens
// both to .qa-access/state.json; each setup loads it, so runs stay headless.
const passQaAccess = async ({ app, screen, browser }: Fixtures) => {
  let access: QaAccess;
  try {
    access = JSON.parse(readFileSync('.qa-access/state.json', 'utf8'));
  } catch {
    throw new Error('No QA access saved. Run `npm run qa-access` first.');
  }
  await browser.setCookies(access.cookies.map(({ name, value, domain, path, expires, httpOnly, secure, sameSite }) => ({
    name, value, domain, path, httpOnly, secure, sameSite, ...(expires > 0 ? { expires: Math.floor(expires) } : {}),
  })));
  await app.open(WEBSITE);

  // A Cloudflare redirect or the invitation gate means the saved access has expired.
  await expect(browser, 'QA access expired: run `npm run qa-access`').toHaveURL(/^https:\/\/qa\.makkelijk\.nl\//);
  await expect(screen.getByRole('contentinfo'), 'Invitation gate shown: run `npm run qa-access`').toBeVisible();

  // A fresh browser gets the cookie banner, which blocks clicks. Declining it on the
  // website also declines it in the app (Usercentrics shares the choice across domains).
  const banner = screen.getByRole('dialog', 'Privacy-instellingen');
  await banner.getByRole('button', 'Weigeren').tap();
  await expect(banner).toBeHidden();
};

// Each account signs in in its own setup, so no account has to log out (which
// would end the saved session on the server). Sign-in starts in the app, as a
// user's does: the app starts the OAuth flow, so the login host's redirect back is accepted.
const signIn = async ({ app, screen, browser }: Fixtures, name: string) => {
  const user = credentials.user(name);
  await passQaAccess({ app, screen, browser });
  await app.open('/overzicht');
  await browser.waitForURL(LOGIN_SCREEN, { timeout: 30_000 });
  await screen.getByRole('link', 'Doorgaan met e-mail').tap();
  await screen.getByRole('textbox', 'E-mail').fill(user.username);
  await screen.getByRole('textbox', 'Wachtwoord').fill(user.password);
  await screen.getByRole('button', 'Aan de slag').tap();
  await browser.waitForURL(OVERVIEW, { timeout: 30_000 });
  await expect(screen.getByRole('navigation', 'Hoofdmenu').getByRole('button', 'Uitloggen')).toBeVisible();
};

test.setup('open QA without an account', { sessions: ['qa-access'] }, async ({ app, screen, browser, session }) => {
  await passQaAccess({ app, screen, browser });
  await session.save('qa-access');
});

test.setup('sign in the account without a billing account', { sessions: ['customer-without-billing-account'] }, async ({ app, screen, browser, session }) => {
  await signIn({ app, screen, browser }, 'customer-without-billing-account');
  await session.save('customer-without-billing-account');
});

test.setup('sign in the account with a billing account', { sessions: ['customer-with-billing-account'] }, async ({ app, screen, browser, session }) => {
  await signIn({ app, screen, browser }, 'customer-with-billing-account');
  await session.save('customer-with-billing-account');
});

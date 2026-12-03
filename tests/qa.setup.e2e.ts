import { readFileSync } from 'node:fs';
import { test, type WebFixtures } from '@e2e-dev/web';
import { expect, credentials, type TestFixtures } from 'e2e';

const LOGIN_SCREEN = /^https:\/\/qa\.login\.makkelijk\.nl\/inloggen/;
// The app may add ?uitnodiging=... to the address.
const OVERVIEW = /^https:\/\/qa\.app\.makkelijk\.nl\/overzicht(\?|$)/;
const WEBSITE = 'https://qa.makkelijk.nl/';
// A page of the app that needs no sign-in.
const APP_PUBLIC_PAGE = 'https://qa.app.makkelijk.nl/bestellen/verzekeringen/woonverzekering';
const ADMIN_OVERVIEW = 'https://qa.admin.makkelijk.nl/overzicht';
// Signed out, the admin redirects to its login screen.
const ADMIN_LOGIN = /^https:\/\/qa\.admin\.makkelijk\.nl\/inloggen/;

type Fixtures = Pick<TestFixtures & WebFixtures, 'app' | 'screen' | 'browser'>;

type SavedCookie = { name: string; value: string; domain: string; path: string; expires: number; httpOnly: boolean; secure: boolean; sameSite: 'Strict' | 'Lax' | 'None' };

interface QaAccess {
  cookies: SavedCookie[];
  // The admin's own login (2FA), kept apart so only the admin setup loads it.
  admin?: { cookies: SavedCookie[] };
}

const toCookies = (saved: SavedCookie[]) => saved.map(({ name, value, domain, path, expires, httpOnly, secure, sameSite }) => ({
  name, value, domain, path, httpOnly, secure, sameSite, ...(expires > 0 ? { expires: Math.floor(expires) } : {}),
}));

// QA sits behind Cloudflare Access, and the website behind an invitation gate.
// `npm run qa-access` keeps a signed-in browser profile and exports what opens
// both to .qa-access/state.json; each setup loads it, so runs stay headless.
const readQaAccess = (): QaAccess => {
  try {
    return JSON.parse(readFileSync('.qa-access/state.json', 'utf8'));
  } catch {
    throw new Error('No QA access saved. Run `npm run qa-access` first.');
  }
};

const declineCookieBanner = async (screen: Fixtures['screen']) => {
  const banner = screen.getByRole('dialog', 'Privacy-instellingen');
  try {
    await expect(banner).toBeVisible({ timeout: 10_000 });
  } catch {
    return;
  }
  await banner.getByRole('button', 'Weigeren').tap();
  await expect(banner).toBeHidden();
};

const passQaAccess = async ({ app, screen, browser }: Fixtures) => {
  const access = readQaAccess();
  await browser.setCookies(toCookies(access.cookies));
  await app.open(WEBSITE);

  // A Cloudflare redirect or the invitation gate means the saved access has expired.
  await expect(browser, 'QA access expired: run `npm run qa-access`').toHaveURL(/^https:\/\/qa\.makkelijk\.nl\//);
  await expect(screen.getByRole('contentinfo'), 'Invitation gate shown: run `npm run qa-access`').toBeVisible();

  // A fresh browser gets the cookie banner, which blocks clicks. Where it shows varies on QA
  // (website, app, or both), so decline it on both when it shows.
  await declineCookieBanner(screen);
  await app.open(APP_PUBLIC_PAGE);
  await declineCookieBanner(screen);
};

// Only the Cloudflare login, without the website's own cookies: the invitation gate
// shows. Tests on this session may look at the gate but never enter a code.
test.setup('open QA without the invitation', { sessions: ['cloudflare-only'] }, async ({ app, screen, browser, session }) => {
  const cloudflare = readQaAccess().cookies.filter(({ name }) => name.startsWith('CF_'));
  await browser.setCookies(toCookies(cloudflare));
  await app.open(WEBSITE);
  await expect(browser, 'QA access expired: run `npm run qa-access`').toHaveURL(/^https:\/\/qa\.makkelijk\.nl\//);
  await declineCookieBanner(screen);
  await session.save('cloudflare-only');
});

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

// The admin needs 2FA, so the tester signs in by hand in `npm run qa-access`;
// this setup only loads that saved admin session.
test.setup('open the admin with the saved admin session', { sessions: ['admin'] }, async ({ app, screen, browser, session }) => {
  await passQaAccess({ app, screen, browser });
  const admin = readQaAccess().admin?.cookies ?? [];
  if (admin.length === 0) throw new Error('No admin session saved. Run `npm run qa-access` and sign in to the admin.');
  await browser.setCookies(toCookies(admin));
  await app.open(ADMIN_OVERVIEW);
  await expect(screen.getByRole('navigation', 'Menu'), 'Admin session expired: run `npm run qa-access`').toBeVisible();
  await expect(browser).not.toHaveURL(ADMIN_LOGIN);
  await session.save('admin');
});

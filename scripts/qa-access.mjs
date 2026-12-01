// Keeps one Chromium profile signed in to Cloudflare Access for the QA hosts and
// to the admin, and exports their cookies for the e2e setup (tests/qa.setup.e2e.ts).
//
//   npm run qa-access
//
// The profile lives in .qa-access/profile and survives between runs. While its
// Cloudflare session is valid, this runs headless and only refreshes the export.
// When it has expired (or the website asks for the invitation code again, or the
// admin session ended), a window opens: the tester signs in to Cloudflare, enters
// the invitation code and signs in to the admin with 2FA, by hand. Nothing here
// types any of them.
//
// .qa-access/state.json holds a Cloudflare session token and an admin session:
// local, git-ignored, readable only by the tester.
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const DIR = '.qa-access';
const PROFILE = `${DIR}/profile`;
const STATE = `${DIR}/state.json`;
const APP = 'https://qa.app.makkelijk.nl/';
const LOGIN = 'https://qa.login.makkelijk.nl/inloggen';
const WEBSITE = 'https://qa.makkelijk.nl/';
const ADMIN = 'https://qa.admin.makkelijk.nl/';
const ADMIN_HOST = 'qa.admin.makkelijk.nl';
// The admin keeps its login in the API's session cookies, not on its own host.
const API_HOST = 'qa.api.makkelijk.nl';
const MANUAL_TIMEOUT = 10 * 60_000;

const onCloudflare = (url) => new URL(url).hostname.endsWith('.cloudflareaccess.com');
// Signed out, the admin redirects to its login screen.
const onAdminLogin = (url) => new URL(url).hostname === ADMIN_HOST && new URL(url).pathname.startsWith('/inloggen');

const launch = (headless) =>
  chromium.launchPersistentContext(PROFILE, { channel: 'chromium', headless, viewport: null });

// The website shows the 'Doe je mee?' invitation gate instead of its footer until a code is entered.
async function websiteOpen(page, timeout) {
  await page.goto(WEBSITE);
  const footer = page.getByRole('contentinfo');
  const gate = page.getByText('Doe je mee?');
  await footer.or(gate).first().waitFor({ timeout: 30_000 });
  if (await footer.isVisible()) return true;
  if (!timeout) return false;
  await footer.waitFor({ timeout });
  return true;
}

async function hasAccess(page) {
  for (const url of [APP, LOGIN]) {
    await page.goto(url);
    if (onCloudflare(page.url())) return false;
  }
  return websiteOpen(page, 0);
}

// The admin redirects to its login screen client-side, after the page has loaded.
async function adminSignedIn(page) {
  await page.goto(ADMIN);
  await page.waitForLoadState('networkidle').catch(() => {});
  return !onCloudflare(page.url()) && !onAdminLogin(page.url());
}

mkdirSync(DIR, { recursive: true });
let context = await launch(true);
let page = context.pages()[0] ?? (await context.newPage());

const access = await hasAccess(page);
const admin = access && (await adminSignedIn(page));
if (!access || !admin) {
  await context.close();
  context = await launch(false);
  page = context.pages()[0] ?? (await context.newPage());
  console.log('A Chromium window opened. In it:');
  if (!access) {
    console.log('  1. Sign in to Cloudflare Access with your e-mail and the code you receive.');
    console.log('  2. On the website, enter the invitation code (and choose on the cookie banner).');
  }
  console.log(`  ${access ? 1 : 3}. In the admin, sign in with your e-mail, password and 2FA.`);
  if (!access) {
    await page.goto(APP);
    await page.waitForURL((url) => !onCloudflare(url.href), { timeout: MANUAL_TIMEOUT });
    await page.goto(LOGIN);
    if (onCloudflare(page.url())) await page.waitForURL((url) => !onCloudflare(url.href), { timeout: MANUAL_TIMEOUT });
    await websiteOpen(page, MANUAL_TIMEOUT);
  }
  // Let the client-side redirect to the login screen happen before waiting for the tester.
  await page.goto(ADMIN);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForURL((url) => !onCloudflare(url.href) && !onAdminLogin(url.href), { timeout: MANUAL_TIMEOUT });
  await page.waitForLoadState('networkidle').catch(() => {});
}

// What opens QA: the Cloudflare cookies and the website's own (the invitation).
// No customer sessions: the setup signs the test accounts in itself.
// The admin session is kept apart, so only the admin setup loads it.
const { cookies, origins } = await context.storageState();
await context.close();
// The invitation unlocks through makkelijk_unlock_staging on .makkelijk.nl.
const kept = cookies.filter((c) => c.name.startsWith('CF_') || ['qa.makkelijk.nl', '.makkelijk.nl'].includes(c.domain));
const adminCookies = cookies.filter((c) => c.domain === API_HOST);
const adminStorage = origins.find((o) => o.origin === `https://${ADMIN_HOST}`)?.localStorage ?? [];
writeFileSync(STATE, JSON.stringify({ savedAt: new Date().toISOString(), cookies: kept, admin: { cookies: adminCookies, localStorage: adminStorage } }, null, 2));
chmodSync(STATE, 0o600);

const auth = kept.filter((c) => c.name === 'CF_Authorization' && c.expires > 0);
const until = auth.length ? new Date(Math.min(...auth.map((c) => c.expires)) * 1000).toLocaleString('nl-NL') : 'end of browser session';
console.log(`QA access saved to ${STATE}: ${kept.length} cookies, admin session: ${adminCookies.length} cookies.`);
console.log(`Cloudflare access valid until: ${until}`);
const adminSession = adminCookies.find((c) => c.name === 'makkelijk-session');
console.log(`Admin session valid until: ${adminSession?.expires > 0 ? new Date(adminSession.expires * 1000).toLocaleString('nl-NL') : 'not signed in'}`);

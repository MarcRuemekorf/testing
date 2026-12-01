// Keeps one Chromium profile signed in to Cloudflare Access for the QA hosts, and
// exports its access cookies for the e2e setup (tests/qa.setup.e2e.ts).
//
//   npm run qa-access
//
// The profile lives in .qa-access/profile and survives between runs. While its
// Cloudflare session is valid, this runs headless and only refreshes the export.
// When it has expired (or the website asks for the invitation code again), a
// window opens: the tester signs in to Cloudflare and enters the invitation code
// by hand. Nothing here types either of them.
//
// .qa-access/state.json holds a Cloudflare session token: local and git-ignored.
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const DIR = '.qa-access';
const PROFILE = `${DIR}/profile`;
const STATE = `${DIR}/state.json`;
const APP = 'https://qa.app.makkelijk.nl/';
const LOGIN = 'https://qa.login.makkelijk.nl/inloggen';
const WEBSITE = 'https://qa.makkelijk.nl/';
const MANUAL_TIMEOUT = 10 * 60_000;

const onCloudflare = (url) => new URL(url).hostname.endsWith('.cloudflareaccess.com');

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

mkdirSync(DIR, { recursive: true });
let context = await launch(true);
let page = context.pages()[0] ?? (await context.newPage());

if (!(await hasAccess(page))) {
  await context.close();
  context = await launch(false);
  page = context.pages()[0] ?? (await context.newPage());
  console.log('A Chromium window opened. In it:');
  console.log('  1. Sign in to Cloudflare Access with your e-mail and the code you receive.');
  console.log('  2. On the website, enter the invitation code (and choose on the cookie banner).');
  await page.goto(APP);
  await page.waitForURL((url) => !onCloudflare(url.href), { timeout: MANUAL_TIMEOUT });
  await page.goto(LOGIN);
  if (onCloudflare(page.url())) await page.waitForURL((url) => !onCloudflare(url.href), { timeout: MANUAL_TIMEOUT });
  await websiteOpen(page, MANUAL_TIMEOUT);
}

// Only what opens QA: the Cloudflare cookies and the website's own (the invitation).
// No account sessions: the setup signs the test accounts in itself.
const { cookies } = await context.storageState();
await context.close();
// The invitation unlocks through makkelijk_unlock_staging on .makkelijk.nl.
const kept = cookies.filter((c) => c.name.startsWith('CF_') || ['qa.makkelijk.nl', '.makkelijk.nl'].includes(c.domain));
writeFileSync(STATE, JSON.stringify({ savedAt: new Date().toISOString(), cookies: kept }, null, 2));
chmodSync(STATE, 0o600);

const auth = kept.filter((c) => c.name === 'CF_Authorization' && c.expires > 0);
const until = auth.length ? new Date(Math.min(...auth.map((c) => c.expires)) * 1000).toLocaleString('nl-NL') : 'end of browser session';
console.log(`QA access saved to ${STATE}: ${kept.length} cookies.`);
console.log(`Cloudflare access valid until: ${until}`);

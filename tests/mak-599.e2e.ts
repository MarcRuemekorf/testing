import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

const LOGIN_SCREEN = /^https:\/\/qa\.login\.makkelijk\.nl\/inloggen/;
const GOOGLE = /^https:\/\/accounts\.google\.com\//;
// What the plan expects the app to send to Google. The redirect URI is decided (the Firebase
// handler); the client ID is an open question in cases.json, since the app was seen sending
// another client on 11-12-2026.
const REDIRECT_URI = 'https://mak-web-qa-auth.firebaseapp.com/__/auth/handler';
const CLIENT_ID = '431645290834-9ajbla3e4vufkgmhg6bmm3ijffopn9dh.apps.googleusercontent.com';

// TC03 (signing in with a Google test account) and TC05 (who owns the Google Cloud
// project) are manual (decided in /prepare).
describe('MAK-599 Auth: social login works on staging', { tags: ['MAK-599', 'topic-mijn-omgeving'], session: 'qa-access' }, () => {
  test('MAK-599-TC01: the Google button opens Google\'s sign-in for the staging client without a client or redirect URI error', { tags: ['AC1', 'AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await app.open('/overzicht');
    await browser.waitForURL(LOGIN_SCREEN, { timeout: 30_000 });

    // Google signs in in a popup, through the QA Firebase handler; waitForPopup makes it the
    // active tab. Stop once it reaches Google, before choosing an account.
    const google = await browser.waitForPopup(() => screen.getByRole('button', 'Doorgaan met Google').tap());
    await expect.poll(() => google.url(), { timeout: 30_000 }).toMatch(GOOGLE);
    const sent = new URL(await google.url()).searchParams;

    // Google shows a rejected client or redirect URI on its own error page.
    await expect(browser).not.toHaveURL(/\/signin\/oauth\/error|\/o\/oauth2\/.*error/);
    await expect(screen.getByText(/redirect_uri_mismatch|invalid_client|invalid_request|Toegang geblokkeerd|Access blocked/i)).toHaveCount(0);
    expect(sent.get('redirect_uri')).toBe(REDIRECT_URI);
    expect(sent.get('client_id')).toBe(CLIENT_ID);
  });
});

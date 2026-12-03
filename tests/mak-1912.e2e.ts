import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

const LOGIN_SCREEN = /^https:\/\/qa\.login\.makkelijk\.nl\/inloggen/;

// TC01, TC02 and TC04 to TC07 are manual: they need Facebook test users, the native
// builds, or the production TestFlight build (decided in /prepare).
describe('MAK-1912 Facebook login in the app (QA + production) on Makkelijk\'s own Meta app', { tags: ['MAK-1912', 'topic-account'], session: 'qa-access' }, () => {
  test('MAK-1912-TC03: web: closing the Facebook popup without signing in returns to the login screen without an error', { tags: ['AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await app.open('/overzicht');
    await browser.waitForURL(LOGIN_SCREEN, { timeout: 30_000 });

    // Facebook signs in in a popup; close it the way a customer cancels.
    const facebook = await browser.waitForPopup(() => screen.getByRole('button', 'Doorgaan met Facebook').tap());
    await facebook.close();

    // The sign-in buttons stay disabled while a sign-in runs; enabled again means the
    // app has handled the cancel, so an error would show by now.
    await expect(screen.getByRole('button', 'Doorgaan met Facebook')).toBeEnabled({ timeout: 15_000 });
    await expect(browser).toHaveURL(LOGIN_SCREEN);
    await expect(screen.getByRole('alert')).toHaveCount(0);
    await expect(screen.getByText(/fout|mislukt|niet gelukt|error|probeer het (later )?opnieuw/i)).toHaveCount(0);
  });
});

import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect, type TestFixtures } from 'e2e';

const LOGIN_SCREEN = /^https:\/\/qa\.login\.makkelijk\.nl\/inloggen/;
const OVERVIEW = /^https:\/\/qa\.app\.makkelijk\.nl\/overzicht(\?|$)/;
type Fixtures = Pick<TestFixtures & WebFixtures, 'app' | 'screen' | 'browser'>;

describe('MAK-372 Account: navigation renamed to Account, dropdown menu replaced by a single Uitloggen button', { tags: ['MAK-372', 'topic-app-ui'], session: 'customer-with-billing-account' }, () => {
  test('MAK-372-TC01: desktop: no dropdown menu top right, a single Uitloggen button', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/overzicht');
    const nav = screen.getByRole('navigation', 'Hoofdmenu');
    await expect(nav.getByRole('button', 'Uitloggen')).toHaveCount(1);
    // A dropdown menu is a button that opens a popup or expands.
    const dropdowns = await browser.evaluate(() => [...document.querySelectorAll('header button, nav[aria-label="Hoofdmenu"] button')]
      .filter(b => b.getBoundingClientRect().width > 0 && (b.hasAttribute('aria-haspopup') || b.hasAttribute('aria-expanded'))).map(b => b.getAttribute('aria-label') ?? b.textContent));
    expect(dropdowns, 'dropdown buttons in the header').toEqual([]);
  });

  test('MAK-372-TC03: the Account page is titled Account, not Mijn account', { tags: ['AC3', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/account');
    await expect(screen.getByRole('heading', { level: 1 })).toHaveText('Account', { timeout: 20_000 });
    await expect(screen.getByText(/Mijn account/)).toHaveCount(0);
  });

  test('MAK-372-TC04: Facturen, not Mijn facturen', { tags: ['AC4', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/account');
    await expect(screen.getByRole('main').getByRole('link', 'Facturen', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByText(/Mijn facturen/)).toHaveCount(0);
  });
});

describe('MAK-372 Account navigation on a phone', { tags: ['MAK-372', 'topic-app-ui'], session: 'customer-without-billing-account' }, () => {
  test('MAK-372-TC02: the navigation says Account, not Gegevens, on desktop and in the phone bar', { tags: ['AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/overzicht');
    const nav = screen.getByRole('navigation', 'Hoofdmenu');
    await expect(nav.getByRole('link', 'Account', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(nav.getByRole('link', /Gegevens/)).toHaveCount(0);
    await browser.setViewport({ width: 390, height: 844 });
    await app.open('/overzicht');
    await screen.getByRole('button', 'Menu openen').tap();
    await expect(screen.getByRole('link', 'Account', { exact: true }).first()).toBeVisible();
    await expect(screen.getByRole('link', /^Gegevens$/)).toHaveCount(0);
    await expect(screen.getByRole('link', /Mijn facturen/)).toHaveCount(0);
  });
});

// Logging out ends the session on the server, so this case uses its own throwaway account.
const signUp = async ({ app, screen, browser }: Fixtures) => {
  const stamp = Date.now();
  const password = `Tc01!${stamp}aB`;
  await app.open('/overzicht');
  await browser.waitForURL(LOGIN_SCREEN, { timeout: 30_000 });
  await screen.getByRole('link', 'Ik heb nog geen account').tap();
  await screen.getByRole('link', 'Doorgaan met e-mail').tap();
  await screen.getByRole('textbox', 'Naam').fill('Test Gebruiker');
  await screen.getByRole('textbox', 'E-mail').fill(`mak372-${stamp}@example.com`);
  await screen.getByRole('textbox', 'Wachtwoord').fill(password);
  await screen.getByRole('textbox', 'Bevestig wachtwoord').fill(password);
  await screen.getByRole('button', 'Aan de slag').tap();
  await browser.waitForURL(OVERVIEW, { timeout: 30_000 });
};

describe('MAK-372 Uitloggen', { tags: ['MAK-372', 'topic-app-ui'], session: 'qa-access' }, () => {
  test('MAK-372-TC05: Uitloggen logs out in one click', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await signUp({ app, screen, browser });
    await screen.getByRole('navigation', 'Hoofdmenu').getByRole('button', 'Uitloggen').tap();
    await browser.waitForURL(LOGIN_SCREEN, { timeout: 30_000 });
  });
});

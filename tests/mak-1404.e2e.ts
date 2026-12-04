import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

type Fixtures = Pick<WebFixtures, 'app' | 'screen' | 'browser'>;
const BIRTH_DATE = 'Bijv. 04-04-1980';
const UNDER_18 = 'Bestellen is alleen mogelijk als je 18 jaar of ouder bent.';
const thisYear = new Date().getFullYear();

// The Mobiel order's Jouw gegevens step asks the birth date of a new customer. Nothing is ordered.
const reachDetailsStep = async ({ app, screen }: Pick<Fixtures, 'app' | 'screen'>) => {
  await app.open('/bestellen/mobiel');
  await screen.getByRole('button', 'Bestellen').tap();
  await screen.getByRole('radio', 'Nieuw nummer').tap();
  await screen.getByRole('button', 'Verder').tap();
  await screen.getByRole('radio', /^eSIM/).tap();
  await screen.getByRole('button', 'Verder').tap();
  await screen.getByRole('button', 'Verder').tap();
  await expect(screen.getByPlaceholder(BIRTH_DATE)).toBeVisible({ timeout: 20_000 });
};

describe('MAK-1404 Bestellen: Geboortedatum can be typed or picked from a calendar', { tags: ['MAK-1404', 'topic-mijn-omgeving'], session: 'customer-without-billing-account' }, () => {
  test('MAK-1404-TC01: the birth date field takes a typed date (dd-mm-jjjj)', { tags: ['AC1', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await reachDetailsStep({ app, screen });
    await screen.getByPlaceholder(BIRTH_DATE).fill('15-06-1985');
    await expect(screen.getByPlaceholder(BIRTH_DATE)).toHaveValue('15-06-1985');
    await screen.getByRole('button', 'Verder').tap();
    await expect(screen.getByText(UNDER_18)).toHaveCount(0);
    // The other fields are still empty and get their own errors; the birth date field gets none.
    await expect(screen.getByPlaceholder(BIRTH_DATE)).not.toHaveAttribute('aria-invalid', 'true');
    await expect(screen.getByText(/geboortedatum.*(ongeldig|klopt niet)|geldige (geboorte)?datum/i)).toHaveCount(0);
  });

  test('MAK-1404-TC02: \'Kies een datum\' opens a calendar sheet at 30 years back when empty, or at the typed date', { tags: ['AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await reachDetailsStep({ app, screen });
    await screen.getByRole('button', 'Kies een datum').tap();
    const sheet = screen.getByRole('dialog').filter({ hasText: 'Geboortedatum' });
    await expect(sheet).toBeVisible();
    // Empty field: the calendar opens 30 years back.
    await expect(sheet.getByRole('button', String(thisYear - 30)), `${thisYear - 30} in view`).toBeInViewport();
    await browser.keyboard.press('Escape');
    await screen.getByPlaceholder(BIRTH_DATE).fill('15-06-1985');
    await screen.getByRole('button', 'Kies een datum').tap();
    await expect(sheet.getByRole('button', '1985')).toBeVisible();
    await expect(sheet.getByRole('button', /^juni$/i)).toBeVisible();
  });

  test('MAK-1404-TC03: the calendar offers adult dates only, and a picked date fills the field', { tags: ['AC3', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await reachDetailsStep({ app, screen });
    await screen.getByRole('button', 'Kies een datum').tap();
    const sheet = screen.getByRole('dialog').filter({ hasText: 'Geboortedatum' });
    await expect(sheet.getByRole('button', String(thisYear - 18))).toBeVisible();
    await expect(sheet.getByRole('button', String(thisYear - 17)), 'no year under 18').toHaveCount(0);
    await browser.keyboard.press('Escape');
    await screen.getByPlaceholder(BIRTH_DATE).fill('15-06-1985');
    await screen.getByRole('button', 'Kies een datum').tap();
    await sheet.getByRole('button', '20', { exact: true }).last().tap();
    await expect(screen.getByPlaceholder(BIRTH_DATE)).toHaveValue('20-06-1985');
  });

  test('MAK-1404-TC04: validation is the same for typed and picked dates', { tags: ['AC4', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await reachDetailsStep({ app, screen });
    // A typed date under 18 gets the same adult rule the calendar enforces.
    await screen.getByPlaceholder(BIRTH_DATE).fill(`01-01-${thisYear - 10}`);
    await screen.getByRole('button', 'Verder').tap();
    await expect(screen.getByText(UNDER_18)).toBeVisible();
  });
});

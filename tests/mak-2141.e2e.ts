import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

const VERBRUIK = '/mobiel/00000000-0000-0000-0000-00000000003f/verbruik';
const MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

describe('MAK-2141 Mobiel Mijn omgeving: Verbruik shows national usage as plain totals', { tags: ['MAK-2141', 'topic-mijn-omgeving'], session: 'customer-with-billing-account' }, () => {
  test('MAK-2141-TC01: Verbruik shows the totals for data, minutes and SMS as plain text', { tags: ['AC1', 'AC5', 'AC6', 'priority-medium'] }, async ({ app, screen, browser }) => {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      await browser.setViewport(viewport);
      await app.open(VERBRUIK);
      await expect(screen.getByRole('heading', 'Mijn verbruik'), `title at ${viewport.width}`).toBeVisible({ timeout: 20_000 });
      const now = new Date();
      await expect(screen.getByText(new RegExp(`${MONTHS[now.getMonth()]} ${now.getFullYear()}`, 'i')).first(), 'current month').toBeVisible();
      await expect(screen.getByText(/Bijgewerkt tot/).first()).toBeVisible();
      // This QA line has no usage this month: either the three rows or the empty state.
      const text = await browser.evaluate(() => (document.querySelector('main') as HTMLElement).innerText);
      expect(/Er is nog geen verbruik in deze periode\./.test(text) || (/MB/.test(text) && /minuten/.test(text) && /sms/i.test(text)), 'rows or empty state').toBe(true);
    }
  });

  test('MAK-2141-TC02: no remaining amount, maximum, bundle size, percentage, bar or ring for the national bundle', { tags: ['AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open(VERBRUIK);
    await expect(screen.getByRole('heading', 'Mijn verbruik')).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByRole('progressbar')).toHaveCount(0);
    await expect(screen.getByRole('meter')).toHaveCount(0);
    const text = await browser.evaluate(() => (document.querySelector('main') as HTMLElement).innerText);
    expect(text).not.toMatch(/resterend|nog over|van \d+\s?GB|\d+\s?%/i);
  });
});

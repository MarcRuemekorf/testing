import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

const APP_HOURS = 'ma t/m vr, 16.00 - 20.00 uur';
const SITE_HOURS = /maandag t\/m vrijdag van 16\.00 tot 20\.00 uur/i;
const SATURDAY = /\bza\b|zaterdag|ma t\/m za/i;

const bodyText = (browser: { evaluate: <T>(fn: () => T) => Promise<T> }) => browser.evaluate(() => document.body.innerText);

describe('MAK-2284 Customer service hours: show Mon–Fri 16.00–20.00 everywhere (no more Saturday)', { tags: ['MAK-2284', 'topic-mijn-omgeving'], session: 'customer-with-billing-account' }, () => {
  test('MAK-2284-TC01: the app\'s Service tab shows 085 799 6262 · ma t/m vr, 16.00 - 20.00 uur', { tags: ['AC2', 'AC5', 'priority-medium'] }, async ({ app, screen, browser }) => {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await browser.setViewport(viewport);
      await app.open('/account/service');
      await expect(screen.getByText(APP_HOURS, { exact: false }).first(), `hours at ${viewport.width} px`).toBeVisible({ timeout: 20_000 });
      expect(await bodyText(browser), `no Saturday at ${viewport.width} px`).not.toMatch(SATURDAY);
    }
  });
});

describe('MAK-2284 Customer service hours on the website', { tags: ['MAK-2284', 'topic-mijn-omgeving'], session: 'qa-access' }, () => {
  test('MAK-2284-TC03: the website\'s service page says maandag t/m vrijdag van 16.00 tot 20.00 uur, never Saturday', { tags: ['AC2', 'priority-medium'] }, async ({ app, browser }) => {
    await app.open('https://qa.makkelijk.nl/service/');
    const text = await bodyText(browser);
    // The intro, 'Spreek je liever een collega?' and the line next to the number.
    expect(text.match(new RegExp(SITE_HOURS.source, 'gi'))?.length ?? 0, 'places with the hours').toBeGreaterThanOrEqual(3);
    expect(text, 'no Saturday').not.toMatch(SATURDAY);
  });
});

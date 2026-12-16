import { readFileSync } from 'node:fs';
import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { extractText } from 'unpdf';

const WEBSITE = 'https://qa.makkelijk.nl/';
const LOGIN = 'https://qa.login.makkelijk.nl';
const TERMS_PDF = /^https:\/\/qa\.api\.makkelijk\.nl\/storage\/terms_documents\/[^/]+\.pdf$/;
const TERMS_VERSION = 'Gebruiksvoorwaarden | Makkelijk NL B.V. | Versie 1.0';
const ON_WEBSITE = /^https:\/\/qa\.makkelijk\.nl\//;
const TEST_EMAIL = 'mak-1783@example.test';
const TEST_NAME = 'Test Gebruiker';

describe('MAK-1783 Temporarily replace Terms link with new Gebruiksvoorwaarden (PDF) in footer, login and account creation', { tags: ['MAK-1783', 'topic-a3'], session: 'qa-access' }, () => {
  test('MAK-1783-TC01: the Gebruiksvoorwaarden PDF is served from the same place as the other hosted terms', { tags: ['AC1', 'priority-high'] }, async ({ app, screen, request }) => {
    await app.open(WEBSITE);
    const href = await screen.getByRole('contentinfo').getByRole('link', 'Voorwaarden').getAttribute('href');

    const response = await request.get(href ?? '');
    const { text } = await extractText(new Uint8Array(await response.body()), { mergePages: true });

    expect(response.headers['content-type']).toContain('application/pdf');
    expect(text).toContain(TERMS_VERSION);
    expect(response.url).toMatch(TERMS_PDF);
  });

  // The headless test browser saves a PDF instead of showing it, so the new tab never
  // gets a page e2e can list (decided in /test): the tab is checked by target="_blank"
  // and the website staying open, the PDF by its download.
  test('MAK-1783-TC02: footer \'Voorwaarden\' opens the PDF on desktop', { tags: ['AC2', 'priority-high'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1280, height: 800 });
    await app.open(WEBSITE);
    const link = screen.getByRole('contentinfo').getByRole('link', 'Voorwaarden');
    await expect(link).toHaveAttribute('target', '_blank');

    const pdf = await browser.waitForDownload(() => link.click());
    const { text } = await extractText(new Uint8Array(readFileSync(pdf.absolutePath)), { mergePages: true });

    expect(pdf.suggestedFilename).toMatch(/\.pdf$/);
    expect(text).toContain(TERMS_VERSION);
    await expect(browser).toHaveURL(ON_WEBSITE);
  });

  test('MAK-1783-TC03: footer \'Voorwaarden\' opens the PDF at phone width', { tags: ['AC2', 'priority-high'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open(WEBSITE);
    const link = screen.getByRole('contentinfo').getByRole('link', 'Voorwaarden');
    await link.scrollIntoView();
    await expect(link).toHaveAttribute('target', '_blank');

    const pdf = await browser.waitForDownload(() => link.click());
    const { text } = await extractText(new Uint8Array(readFileSync(pdf.absolutePath)), { mergePages: true });

    expect(pdf.suggestedFilename).toMatch(/\.pdf$/);
    expect(text).toContain(TERMS_VERSION);
    await expect(browser).toHaveURL(ON_WEBSITE);
  });

  // The fields are on the e-mail form; the 'gebruikersvoorwaarden' link must be there too (AC3).
  // As in TC02, the new tab is checked by target="_blank" and the PDF by its download.
  test('MAK-1783-TC05: login screen: the link opens the PDF in a new tab and entered data is kept', { tags: ['AC3', 'priority-high'] }, async ({ app, screen, browser }) => {
    await app.open(`${LOGIN}/inloggen/e-mail`);
    await screen.getByRole('textbox', 'E-mail').fill(TEST_EMAIL);
    const terms = screen.getByRole('link', 'gebruikersvoorwaarden');
    await expect(terms).toHaveAttribute('target', '_blank');

    const pdf = await browser.waitForDownload(() => terms.click());
    const { text } = await extractText(new Uint8Array(readFileSync(pdf.absolutePath)), { mergePages: true });

    expect(pdf.suggestedFilename).toMatch(/\.pdf$/);
    expect(text).toContain(TERMS_VERSION);
    await expect(screen.getByRole('textbox', 'E-mail')).toHaveValue(TEST_EMAIL);
  });

  test('MAK-1783-TC06: create-account screen: the link opens the PDF in a new tab, data is kept, and the flow is unchanged', { tags: ['AC4', 'priority-high'] }, async ({ app, screen, browser }) => {
    await app.open(`${LOGIN}/inloggen`);
    await screen.getByRole('link', 'Ik heb nog geen account').tap();
    await expect(screen.getByRole('checkbox')).toHaveCount(0);
    await screen.getByRole('link', 'Doorgaan met e-mail').tap();
    await screen.getByRole('textbox', 'Naam').fill(TEST_NAME);
    await screen.getByRole('textbox', 'E-mail').fill(TEST_EMAIL);
    const terms = screen.getByRole('link', 'gebruikersvoorwaarden');
    await expect(terms).toHaveAttribute('target', '_blank');

    const pdf = await browser.waitForDownload(() => terms.click());
    const { text } = await extractText(new Uint8Array(readFileSync(pdf.absolutePath)), { mergePages: true });

    expect(pdf.suggestedFilename).toMatch(/\.pdf$/);
    expect(text).toContain(TERMS_VERSION);
    await expect(screen.getByRole('textbox', 'Naam')).toHaveValue(TEST_NAME);
    await expect(screen.getByRole('textbox', 'E-mail')).toHaveValue(TEST_EMAIL);
    await expect(screen.getByRole('checkbox')).toHaveCount(0);
  });

  test('MAK-1783-TC08: the footer, login and create-account links use the same URL', { tags: ['AC6', 'priority-high'] }, async ({ app, screen }) => {
    await app.open(WEBSITE);
    const footer = await screen.getByRole('contentinfo').getByRole('link', 'Voorwaarden').getAttribute('href');
    await app.open(`${LOGIN}/inloggen`);
    const login = await screen.getByRole('link', 'gebruikersvoorwaarden').getAttribute('href');
    await app.open(`${LOGIN}/account-aanmaken`);
    const createAccount = await screen.getByRole('link', 'gebruikersvoorwaarden').getAttribute('href');

    expect(footer).toBeTruthy();
    expect(login).toBe(footer);
    expect(createAccount).toBe(footer);
  });
});

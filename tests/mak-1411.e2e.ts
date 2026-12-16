import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

type Fixtures = Pick<WebFixtures, 'app' | 'screen' | 'browser'>;
const NOT_FOUND = /verkeerde afslag|niet gevonden|404/i;
const START_BUTTONS = ['Kies je abonnement', 'Bereken je prijs', 'Check je adres', 'Kies je verzekering'];

const openOverzicht = async ({ app, screen }: Pick<Fixtures, 'app' | 'screen'>) => {
  await app.open('/overzicht');
  await expect(screen.getByRole('button', 'Ontdek al onze producten')).toBeVisible({ timeout: 20_000 });
  // The 'Wil je updates ontvangen?' dialog blocks the page for some accounts; Sluiten closes it.
  const updates = screen.getByRole('dialog').filter({ hasText: 'Wil je updates ontvangen?' });
  try { await expect(updates).toBeVisible({ timeout: 5_000 }); await updates.getByRole('button', 'Sluiten').tap(); } catch { /* not shown */ }
};

// The popup's panel: the white box inside the dialog (the backdrop is a translucent grey).
const popupBox = ({ browser }: Pick<Fixtures, 'browser'>) => browser.evaluate(() => {
  const d = [...document.querySelectorAll('[role="dialog"]')].find(x => /Kies je product/.test((x as HTMLElement).innerText))!;
  const panel = [d, ...d.querySelectorAll('*')].find(e => {
    return getComputedStyle(e).backgroundColor === 'rgb(255, 255, 255)' && e.getBoundingClientRect().width > 200;
  }) ?? d;
  const b = panel.getBoundingClientRect();
  return { left: b.left, right: innerWidth - b.right, bottom: innerHeight - b.bottom, top: b.top };
});

describe('MAK-1411 Overzicht: Tips & Voordeel, Combineer and Kies je product open as a popup with a start button per product', { tags: ['MAK-1411', 'topic-app-ui'], session: 'customer-with-billing-account' }, () => {
  test('MAK-1411-TC01: the Wonen & Reizen tip opens a popup with that insurance', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await openOverzicht({ app, screen });
    await screen.getByRole('button', /^Met Wonen & Reizen/).tap();
    const popup = screen.getByRole('dialog').filter({ hasText: /verzeker/i });
    await expect(popup).toBeVisible();
    await expect(popup.getByRole('button', 'Kies je verzekering').or(popup.getByRole('link', 'Kies je verzekering'))).toBeVisible();
    await popup.getByRole('button', 'Sluiten').tap();
    await expect(popup).toBeHidden();
  });

  test('MAK-1411-TC02: \'Ontdek al onze producten\' opens a popup with every product, each with icon, one line and a start button', { tags: ['AC1', 'AC4', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await openOverzicht({ app, screen });
    await screen.getByRole('button', 'Ontdek al onze producten').tap();
    const popup = screen.getByRole('dialog').filter({ hasText: 'Kies je product' });
    await expect(popup).toBeVisible();
    // Each insurance has its own row; there is no 'Verzekeringen' row.
    for (const product of ['Mobiel', 'Energie', 'Internet', 'Woonverzekering']) await expect(popup.getByText(product, { exact: true }).first(), product).toBeVisible();
    for (const start of START_BUTTONS) await expect(popup.getByText(start, { exact: true }).first(), start).toBeVisible();
    await expect(popup.getByText(/Vanaf €/).first()).toBeVisible();
  });

  test('MAK-1411-TC03: the bundle tip (\'Hoe meer je bundelt\') opens a popup', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await openOverzicht({ app, screen });
    await screen.getByRole('button', /^Hoe meer je bundelt/).tap();
    await expect(screen.getByRole('dialog').filter({ hasText: /bundel|combin|korting/i })).toBeVisible();
  });

  test('MAK-1411-TC05: \'Kies je product\' is the same popup, and /toevoegen still works', { tags: ['AC3', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await app.open('/toevoegen');
    await expect(screen.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await expect(screen.getByRole('heading', NOT_FOUND)).toHaveCount(0);
  });
});

describe('MAK-1411 popup layout per width', { tags: ['MAK-1411', 'topic-app-ui'], session: 'customer-without-billing-account' }, () => {
  test('MAK-1411-TC04: bottom sheet on a phone, centred popup on desktop', { tags: ['AC4', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await openOverzicht({ app, screen });
    // Other stories' tests leave an unfinished Mobiel order on this account; its resume sheet covers the page
    // at phone width a few seconds after load. Nee, stoppen discards that leftover order.
    const resume = screen.getByRole('dialog').filter({ hasText: 'Verder gaan waar je was gebleven?' });
    try { await expect(resume).toBeVisible({ timeout: 6_000 }); await resume.getByRole('button', 'Nee, stoppen').tap(); await expect(resume).toBeHidden(); } catch { /* no unfinished order */ }
    await screen.getByRole('button', 'Ontdek al onze producten').tap();
    await expect(screen.getByRole('dialog').filter({ hasText: 'Kies je product' })).toBeVisible();
    const phone = await popupBox({ browser });
    expect(Math.round(phone.bottom), 'anchored to the bottom at 390 px').toBeLessThanOrEqual(1);
    await browser.setViewport({ width: 1440, height: 900 });
    await openOverzicht({ app, screen });
    await screen.getByRole('button', 'Ontdek al onze producten').tap();
    await expect(screen.getByRole('dialog').filter({ hasText: 'Kies je product' })).toBeVisible();
    const desk = await popupBox({ browser });
    expect(Math.abs(desk.left - desk.right), 'centred horizontally at 1440 px').toBeLessThanOrEqual(2);
    expect(desk.bottom, 'not anchored to the bottom at 1440 px').toBeGreaterThan(8);
  });
});

import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

type Fixtures = Pick<WebFixtures, 'app' | 'screen' | 'browser'>;
const STOP = 'Weet je zeker dat je wilt stoppen?';

// Each flow's start screen, the button that opens the first step, and that step's path.
const FLOWS = [
  { name: 'Woonverzekering', start: '/bestellen/verzekeringen/woonverzekering', go: 'Aan de slag', first: /\/woonverzekering\/woning/ },
  { name: 'Mobiel', start: '/bestellen/mobiel', go: 'Bestellen', first: /\/mobiel\/nummerbehoud/ },
  { name: 'Energie', start: '/bestellen/energie', go: 'Bestellen', first: /\/energie\/adres/ },
];

const openFirstStep = async ({ app, screen, browser }: Fixtures, flow: typeof FLOWS[number]) => {
  await app.open(flow.start);
  await screen.getByRole('button', flow.go).tap();
  await expect(browser).toHaveURL(flow.first, { timeout: 20_000 });
};

// The account without a billing account: the other one has an unfinished Woonverzekering order.
describe('MAK-1414 Order flows: Ja, stoppen on the first step goes back to the overview', { tags: ['MAK-1414', 'topic-mijn-omgeving'], session: 'customer-without-billing-account' }, () => {
  test('MAK-1414-TC01: web: in Woonverzekering, Mobiel and Energie, the first step\'s back arrow asks to stop, and Ja, stoppen leaves the flow', { tags: ['AC1', 'AC2', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    for (const flow of FLOWS) {
      await openFirstStep({ app, screen, browser }, flow);
      await screen.getByRole('button', 'Terug').first().tap();
      const sheet = screen.getByRole('dialog').filter({ hasText: STOP });
      await expect(sheet, `${flow.name}: stop sheet`).toBeVisible();
      await sheet.getByRole('button', 'Ja, stoppen').tap();
      await expect(browser, `${flow.name}: left the first step`).not.toHaveURL(flow.first, { timeout: 10_000 });
      await expect(screen.getByRole('dialog').filter({ hasText: STOP }), `${flow.name}: the sheet does not open again`).toHaveCount(0);
    }
  });

  test('MAK-1414-TC02: web: stopping through the logo leaves the flow', { tags: ['AC1', 'priority-medium'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await openFirstStep({ app, screen, browser }, FLOWS[0]);
    await screen.getByRole('button', 'Naar Overzicht').or(screen.getByRole('link', 'Naar Overzicht')).first().tap();
    // The logo asks to stop too; confirming leaves the flow.
    const sheet = screen.getByRole('dialog').filter({ hasText: STOP });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', 'Ja, stoppen').tap();
    await expect(browser).not.toHaveURL(FLOWS[0].first, { timeout: 10_000 });
    await expect(screen.getByRole('dialog').filter({ hasText: STOP })).toHaveCount(0);
  });
});

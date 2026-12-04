import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

const SUBSCRIPTIONS = ['/mobiel/00000000-0000-0000-0000-00000000003f', '/mobiel/00000000-0000-0000-0000-000000000116'];
// Internal product codes look like 'MAKKELIJK NL 4GB 1D RN' or 'MAKKELIJK NL VSMS 350MIN 1M RN'.
const CODE = /MAKKELIJK NL|\b\d+(GB|MIN)\b|\b(1D|1M) RN\b|\bVSMS\b|\bnull\b/;

describe('MAK-1859 Mijn omgeving: Mobile subscription page shows technical product codes', { tags: ['MAK-1859', 'topic-mijn-omgeving'], session: 'customer-with-billing-account' }, () => {
  test('MAK-1859-TC01: the mobile subscription pages show readable package lines, no product codes', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    for (const path of SUBSCRIPTIONS) {
      await app.open(path);
      await expect(screen.getByRole('heading', 'Mijn abonnement')).toBeVisible({ timeout: 20_000 });
      await expect(screen.getByRole('main').getByText(/Klantnummer/).first()).toBeVisible();
      const text = await browser.evaluate(() => (document.querySelector('main') as HTMLElement).innerText);
      expect(text, `no product codes on ${path}`).not.toMatch(CODE);
    }
    await app.open(SUBSCRIPTIONS[0]);
    await expect(screen.getByRole('main').getByText(/\d+ GB data per maand/).first(), 'a readable package line').toBeVisible({ timeout: 20_000 });
  });
});

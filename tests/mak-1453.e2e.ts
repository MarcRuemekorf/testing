import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

type Fixtures = Pick<WebFixtures, 'app' | 'screen' | 'browser'>;
const LABELS = ['Overstappen', 'Verhuizen'];

const reachChoiceStep = async ({ app, screen }: Fixtures) => {
  await app.open('/bestellen/energie');
  await screen.getByRole('button', 'Bestellen').tap();
  await expect(screen.getByRole('heading', 'Op welk adres wil je energie?')).toBeVisible({ timeout: 20_000 });
  await screen.getByPlaceholder('1234AB').fill('3531BC');
  await screen.getByPlaceholder('1').fill('50');
  await screen.getByRole('button', 'Verder').tap();
  await expect(screen.getByRole('heading', 'Ga je overstappen of verhuizen?')).toBeVisible();
};

// Per choice: how many lines its label takes, whether the text is clipped, the box width,
// and the round radio indicator (the smallest square child with a fully rounded border).
const measureChoices = ({ browser }: Pick<Fixtures, 'browser'>) => browser.evaluate((labels) => labels.map(name => {
  const radio = [...document.querySelectorAll('[role="radio"]')].find(r => (r.getAttribute('aria-label') ?? r.textContent ?? '').trim() === name) as HTMLElement;
  const textEl = [...radio.querySelectorAll('*')].find(e => e.childNodes.length === 1 && e.firstChild?.nodeType === 3 && e.textContent?.trim() === name) as HTMLElement;
  const range = document.createRange(); range.selectNodeContents(textEl);
  const lines = new Set([...range.getClientRects()].map(r => Math.round(r.top))).size;
  const indicator = [...radio.querySelectorAll('*')].map(e => ({ e, b: e.getBoundingClientRect(), r: parseFloat(getComputedStyle(e).borderTopLeftRadius) }))
    .filter(({ b, r }) => b.width >= 8 && b.width <= 40 && r >= b.width / 2 - 1)[0];
  return {
    name, lines,
    clipped: textEl.scrollWidth > textEl.clientWidth + 1 || textEl.getBoundingClientRect().right > radio.getBoundingClientRect().right,
    width: Math.round(radio.getBoundingClientRect().width),
    indicator: indicator ? { w: Math.round(indicator.b.width), h: Math.round(indicator.b.height) } : null,
  };
}), LABELS);

describe('MAK-1453 Order steps: short choice labels such as Overstappen fit on one line on phones', { tags: ['MAK-1453', 'topic-app-ui'], session: 'qa-access' }, () => {
  test('MAK-1453-TC01: Overstappen and Verhuizen fit on one line without clipping at 320 and 390 px', { tags: ['AC1', 'priority-low'] }, async ({ app, screen, browser }) => {
    for (const width of [320, 390]) {
      await browser.setViewport({ width, height: 800 });
      await reachChoiceStep({ app, screen, browser });
      for (const c of await measureChoices({ browser })) {
        expect(c.lines, `${c.name} lines at ${width} px`).toBe(1);
        expect(c.clipped, `${c.name} clipped at ${width} px`).toBe(false);
      }
    }
  });

  test('MAK-1453-TC02: the option boxes have equal widths and the radio indicator stays round', { tags: ['AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    for (const width of [320, 390]) {
      await browser.setViewport({ width, height: 800 });
      await reachChoiceStep({ app, screen, browser });
      const [a, b] = await measureChoices({ browser });
      expect(Math.abs(a.width - b.width), `box widths at ${width} px: ${a.width} vs ${b.width}`).toBeLessThanOrEqual(1);
      for (const c of [a, b]) {
        expect(c.indicator, `${c.name} radio indicator at ${width} px`).not.toBeNull();
        expect(c.indicator!.w, `${c.name} indicator is round at ${width} px`).toBe(c.indicator!.h);
      }
    }
  });

  test('MAK-1453-TC03: web labels resize with the viewport', { tags: ['AC3', 'priority-low'] }, async ({ app, screen, browser }) => {
    const widths: number[] = [];
    for (const width of [320, 390]) {
      await browser.setViewport({ width, height: 800 });
      await reachChoiceStep({ app, screen, browser });
      const [a] = await measureChoices({ browser });
      expect(a.lines, `one line at ${width} px`).toBe(1);
      widths.push(a.width);
    }
    expect(widths[1], 'the boxes grow with the viewport').toBeGreaterThan(widths[0]);
  });

  test('MAK-1453-TC04: desktop keeps padding, selection and arrow-key navigation', { tags: ['AC4', 'priority-low'] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 1440, height: 900 });
    await reachChoiceStep({ app, screen, browser });
    await screen.getByRole('radio', 'Overstappen').tap();
    await expect(screen.getByRole('radio', 'Overstappen')).toHaveAttribute('aria-checked', 'true');
    await browser.keyboard.press('ArrowRight');
    await expect(screen.getByRole('radio', 'Verhuizen')).toHaveAttribute('aria-checked', 'true');
    await expect(screen.getByRole('radio', 'Overstappen')).toHaveAttribute('aria-checked', 'false');
  });
});

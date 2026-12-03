import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

type Browser = WebFixtures['browser'];
const FLOWS = ['/bestellen/mobiel', '/bestellen/energie', '/bestellen/verzekeringen', '/bestellen/internet'];

// What is drawn behind the order card: the page background, and any large decorative
// image or shape (the Makker figure was a large light blue M shape).
const backdrop = (browser: Browser) => browser.evaluate(() => {
  const main = document.querySelector('main')!;
  const shapes = [...document.querySelectorAll('svg, img')].filter(e => {
    const b = e.getBoundingClientRect();
    return b.width > innerWidth * 0.5 && b.height > innerHeight * 0.5 && !e.closest('main [role="dialog"]');
  }).map(e => `${e.tagName.toLowerCase()} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
  const s = getComputedStyle(main);
  return { colour: s.backgroundColor, image: s.backgroundImage, shapes };
});

const LIGHT_BLUE = 'rgb(164, 181, 255)';

const checkFlows = async ({ app, screen, browser }: Pick<WebFixtures, 'app' | 'screen' | 'browser'>, width: number) => {
  await browser.setViewport({ width, height: width > 500 ? 900 : 844 });
  for (const path of FLOWS) {
    await app.open(path);
    await expect(screen.getByRole('heading', { level: 1 }), path).toBeVisible({ timeout: 20_000 });
    const b = await backdrop(browser);
    expect(b.colour, `background colour on ${path} at ${width} px`).toBe(LIGHT_BLUE);
    expect(b.image, `background image on ${path} at ${width} px`).toBe('none');
    expect(b.shapes, `large shapes behind the card on ${path} at ${width} px`).toEqual([]);
  }
};

describe('MAK-1726 Bestelstraat: no Makker figure behind the order flows, solid light blue background', { tags: ['MAK-1726', 'topic-app-ui'], session: 'qa-access' }, () => {
  test('MAK-1726-TC01: no Makker figure behind the order flows, and a solid light blue background, on desktop', { tags: ['AC1', 'AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await checkFlows({ app, screen, browser }, 1440);
  });

  test('MAK-1726-TC02: the same on a phone', { tags: ['AC1', 'AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await checkFlows({ app, screen, browser }, 390);
  });
});

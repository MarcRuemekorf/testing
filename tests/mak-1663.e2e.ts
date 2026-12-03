import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect } from 'e2e';

const WEBSITE = 'https://qa.makkelijk.nl';
// The 'Makker helpt.' block with the guest question field.
const MAKKER_PAGE = `${WEBSITE}/mobiel/`;
const QUESTION = 'Stel Makker een vraag';
const DUTCH_EMPTY = /^(Typ|Vul) eerst /;

type Screen = WebFixtures['screen'];

// The guest field only shows when the API's public-makker availability says enabled.
const guestField = async (screen: Screen) => {
  const field = screen.getByRole('textbox', QUESTION);
  await expect(field, 'Guest Makker field not shown: qa.api /v1/public-makker/availability refuses the website (environment)').toBeVisible({ timeout: 15_000 });
  return field;
};

describe('MAK-1663 Website: an empty question to Makker shows our own message instead of the browser bubble', { tags: ['MAK-1663', 'topic-marketing-site'], session: 'qa-access' }, () => {
  test('MAK-1663-TC01: an empty send in \'Makker helpt.\' shows our own Dutch message, not the browser bubble', { tags: ['AC1', 'AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await app.open(MAKKER_PAGE);
    const field = await guestField(screen);
    await field.press('Enter');
    expect(await browser.evaluate(() => (document.querySelector('form.makker-input') as HTMLFormElement).noValidate), 'native validation off').toBe(true);
    await expect(screen.getByRole('alert').filter({ hasText: DUTCH_EMPTY })).toBeVisible();
  });

  test('MAK-1663-TC02: the message is linked to the field and goes away as soon as the visitor types', { tags: ['AC2', 'priority-low'] }, async ({ app, screen }) => {
    await app.open(MAKKER_PAGE);
    const field = await guestField(screen);
    await field.press('Enter');
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAttribute('aria-describedby', 'makker-empty');
    await field.pressSequentially('W');
    await expect(screen.getByRole('alert').filter({ hasText: DUTCH_EMPTY })).toHaveCount(0);
    await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  });

  test('MAK-1663-TC04: a filled-in question still goes to Makker', { tags: ['AC3', 'priority-low'] }, async ({ app, screen }) => {
    await app.open(MAKKER_PAGE);
    const field = await guestField(screen);
    await field.fill('Wat kost een abonnement?');
    await field.press('Enter');
    await expect(screen.getByRole('alert').filter({ hasText: DUTCH_EMPTY })).toHaveCount(0);
    await expect(screen.getByText('Makker is nu niet bereikbaar. Je kunt hieronder verder.')).toHaveCount(0);
  });
});

// The invitation gate shows without the website's own cookies. Only the empty press: never a code.
describe('MAK-1663 Website: the invitation gate\'s code field', { tags: ['MAK-1663', 'topic-marketing-site'], session: 'cloudflare-only' }, () => {
  test('MAK-1663-TC03: the preview-code field of the invitation gate, pressed empty, shows our own Dutch message', { tags: ['AC1', 'AC2', 'priority-low'] }, async ({ app, screen, browser }) => {
    await app.open(`${WEBSITE}/`);
    await expect(screen.getByRole('heading', 'Doe je mee?')).toBeVisible();
    await screen.getByRole('button', 'Inloggen').tap();
    expect(await browser.evaluate(() => (document.querySelector('#gate-form') as HTMLFormElement).noValidate), 'native validation off').toBe(true);
    await expect(screen.getByRole('alert').filter({ hasText: DUTCH_EMPTY })).toBeVisible();
    const code = screen.getByRole('textbox', 'Voer hier je code in');
    await expect(code).toHaveAttribute('aria-invalid', 'true');
    await expect(code).toHaveAttribute('aria-describedby', 'gate-empty');
  });
});

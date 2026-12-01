import { describe, test, type WebFixtures } from '@e2e-dev/web';
import { expect, type TestFixtures } from 'e2e';

// The AC's heading reads 'Ben je tevreden ben je over de Makkelijk app?' (as written in
// the source); a corrected heading is accepted too (decided in /prepare).
const FIRST_HEADING = /^(Ben|Hoe) je tevreden (ben je )?over de Makkelijk app\?$/;
const SECOND_HEADING = 'Wil je iets met ons delen?';
// The AC's text has 'of een gewoon een compliment'; the corrected 'of gewoon een' is accepted too.
const SECOND_TEXT = /^Foutje gezien, een suggestie om de app te verbeteren of (een )?gewoon een compliment\? Laat het ons weten!/;
const FEEDBACK = /\/v1\/user\/feedback/;
const MESSAGE = 'E2E test, please ignore';

type Fixtures = Pick<TestFixtures & WebFixtures, 'app' | 'screen' | 'browser'>;

const openFeedback = async ({ app, screen }: Fixtures) => {
  await app.open('/account');
  await screen.getByRole('main').getByRole('link', 'Feedback').tap();
};

const toMessageSheet = async (fixtures: Fixtures) => {
  await openFeedback(fixtures);
  await fixtures.screen.getByRole('radio', '4 van 5 sterren').tap();
  await fixtures.screen.getByRole('button', 'Volgende').tap();
  await expect(fixtures.screen.getByRole('heading', SECOND_HEADING)).toBeVisible();
};

// Counts the requests that change feedback (anything but reading it).
const countFeedbackWrites = async ({ browser }: Fixtures) => {
  const writes: string[] = [];
  await browser.route(FEEDBACK, async (route) => {
    if (route.request.method !== 'GET') writes.push(route.request.method);
    await route.continue();
  });
  return writes;
};

describe('MAK-213 Account: Feedback bottom sheet with a star rating and a message readable in the admin', { tags: ['MAK-213', 'topic-account'] }, () => {
  describe('in the app', { session: 'customer-without-billing-account' }, () => {
    test('MAK-213-TC01: Feedback in Account opens a bottom sheet', { tags: ['AC1', 'priority-medium'] }, async ({ app, screen, browser }) => {
      await openFeedback({ app, screen, browser });

      // AC1 asks for a bottom sheet: a dialog over the Account page.
      await expect(screen.getByRole('dialog')).toBeVisible();
    });

    test('MAK-213-TC02: the first sheet shows its heading and 5 empty stars, no half stars', { tags: ['AC2', 'AC3', 'priority-medium'] }, async ({ app, screen, browser }) => {
      await openFeedback({ app, screen, browser });

      await expect(screen.getByRole('heading', FIRST_HEADING)).toBeVisible();
      const stars = screen.getByRole('radio');
      await expect(stars).toHaveCount(5);
      for (const n of [1, 2, 3, 4, 5]) {
        await expect(screen.getByRole('radio', `${n} van 5 sterren`)).toHaveAttribute('aria-checked', 'false');
      }
    });

    test('MAK-213-TC03: tapping a star also fills all the stars to its left', { tags: ['AC4', 'priority-medium'] }, async ({ app, screen, browser }) => {
      await openFeedback({ app, screen, browser });

      await screen.getByRole('radio', '3 van 5 sterren').tap();

      // Filled and empty stars share a colour; they differ in the icon's shape.
      const shapes = await browser.evaluate(() =>
        [...document.querySelectorAll('[role=radiogroup] [role=radio]')].map((star) =>
          [...star.querySelectorAll('path')].map((path) => `${path.getAttribute('d')}|${path.getAttribute('fill')}|${getComputedStyle(path).opacity}`).join(';'),
        ),
      );
      expect(shapes).toHaveLength(5);
      expect(shapes[0]).toBe(shapes[2]);
      expect(shapes[1]).toBe(shapes[2]);
      expect(shapes[3]).not.toBe(shapes[2]);
      expect(shapes[4]).toBe(shapes[3]);
    });

    test('MAK-213-TC04: Volgende is disabled until a star is tapped, then sends the score and shows the second sheet', { tags: ['AC5', 'priority-medium'] }, async ({ app, screen, browser }) => {
      await openFeedback({ app, screen, browser });
      await expect(screen.getByRole('button', 'Volgende')).toBeDisabled();

      await screen.getByRole('radio', '5 van 5 sterren').tap();
      const sent = browser.waitForResponse({ method: 'POST', url: FEEDBACK });
      await screen.getByRole('button', 'Volgende').tap();

      expect((await sent).status).toBeLessThan(300);
      await expect(screen.getByRole('heading', SECOND_HEADING)).toBeVisible();
    });

    test('MAK-213-TC05: Annuleren on the first sheet closes it', { tags: ['AC6', 'priority-medium'] }, async ({ app, screen, browser }) => {
      await openFeedback({ app, screen, browser });

      await screen.getByRole('button', 'Annuleren').tap();

      await expect(screen.getByRole('heading', FIRST_HEADING)).toHaveCount(0);
      await expect(screen.getByRole('radiogroup')).toHaveCount(0);
    });

    test('MAK-213-TC06: the second sheet shows its heading and intro text', { tags: ['AC7', 'AC8', 'priority-medium'] }, async ({ app, screen, browser }) => {
      await toMessageSheet({ app, screen, browser });

      await expect(screen.getByRole('heading', SECOND_HEADING)).toBeVisible();
      await expect(screen.getByText(SECOND_TEXT)).toBeVisible();
    });

    test('MAK-213-TC07: the message field is required', { tags: ['AC9', 'priority-medium'] }, async ({ app, screen, browser }) => {
      await toMessageSheet({ app, screen, browser });
      const writes = await countFeedbackWrites({ app, screen, browser });
      await expect(screen.getByRole('textbox', 'Mijn toelichting')).toHaveValue('');

      await screen.getByRole('button', 'Verzend').tap();

      await expect(screen.getByRole('heading', SECOND_HEADING)).toBeVisible();
      expect(writes).toEqual([]);
    });

    test('MAK-213-TC08: Verzend sends the feedback', { tags: ['AC10', 'priority-medium'] }, async ({ app, screen, browser }) => {
      await toMessageSheet({ app, screen, browser });
      const writes = await countFeedbackWrites({ app, screen, browser });

      await screen.getByRole('textbox', 'Mijn toelichting').fill(MESSAGE);
      await screen.getByRole('button', 'Verzend').tap();

      await expect(screen.getByRole('heading', SECOND_HEADING)).toHaveCount(0);
      expect(writes.length).toBeGreaterThan(0);
    });

    test('MAK-213-TC09: Annuleren on the second sheet goes back to the first', { tags: ['AC11', 'priority-medium'] }, async ({ app, screen, browser }) => {
      await toMessageSheet({ app, screen, browser });

      await screen.getByRole('button', 'Annuleren').tap();

      await expect(screen.getByRole('heading', FIRST_HEADING)).toBeVisible();
      await expect(screen.getByRole('radio')).toHaveCount(5);
    });
  });

  // The tester's admin role is technisch beheerder, above klantbeheer: this shows the
  // feedback reaches the admin, not that a klantbeheer user sees it (decided in /prepare).
  test('MAK-213-TC10: the admin shows the feedback: stars, text and the user who gave it', { tags: ['AC12', 'priority-medium'], session: 'admin' }, async ({ app, screen }) => {
    await app.open('https://qa.admin.makkelijk.nl/feedback');
    await screen.getByRole('searchbox', /^Zoek in tekst/).fill(MESSAGE);

    const row = screen.getByRole('region', 'Feedback').getByRole('row', new RegExp(MESSAGE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    await expect(row).not.toHaveCount(0);
    await expect(row.getByRole('cell', /^\d van 5$/)).not.toHaveCount(0);
    await expect(row.getByRole('cell', new RegExp(MESSAGE))).not.toHaveCount(0);
    await expect(row.getByRole('link')).not.toHaveCount(0);
  });
});

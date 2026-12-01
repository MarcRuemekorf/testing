# QA environment notes (Makkelijk)

What the QA environment does that a test has to handle, and how this
project handles it. Read before writing or debugging a test. Add a note
whenever a run finds something new.

Keep this file free of data: no account names, passwords, invitation
codes, tokens, or cookie values. Those live in `.env.e2e` and
`.qa-access/`, both git-ignored.

## Hosts

| Host | What |
| --- | --- |
| `qa.makkelijk.nl` | the website (footer, order flows) |
| `qa.app.makkelijk.nl` | the app (`APP_URL`): overview, Account |
| `qa.login.makkelijk.nl` | login and create-account screens (`/inloggen`, `/inloggen/e-mail`, `/account-aanmaken`, `/account-aanmaken/e-mail`) |
| `qa.admin.makkelijk.nl` | the admin; staff sign in with 2FA, by hand |
| `qa.api.makkelijk.nl` | the API, public (no Cloudflare); terms PDFs under `/storage/terms_documents/` |

## Access: Cloudflare and the invitation gate

- The website, app and login hosts sit behind **Cloudflare Access** (e-mail
  plus a one-time code). There is no service token.
- The website also has an **invitation gate** ("Doe je mee?") that hides the
  site, footer included, until a code is entered. `?uitnodiging=` in the URL
  does not pass it. Entering the code sets a cookie on `.makkelijk.nl`.
- `npm run qa-access` keeps a Chromium profile (`.qa-access/profile`) signed
  in to both, and exports only the Cloudflare cookies and the website's own
  cookies to `.qa-access/state.json`. Headless while the Cloudflare session
  is valid (about a day); otherwise it opens a window for the tester. It
  never types the Cloudflare code or the invitation code itself.
- `tests/qa.setup.e2e.ts` loads that file with `browser.setCookies`, so runs
  are headless. A setup failure saying "run `npm run qa-access`" means the
  access expired.
- Never enter an access or invitation code from a test or a walk: that is
  for the tester to do.

## Cookie banner (Usercentrics)

- A fresh browser gets the "Privacy-instellingen" dialog. It intercepts
  clicks (`#usercentrics-cmp-ui intercepts pointer events`).
- Where it shows changes while QA is worked on: on the website at once, in
  the app before or after sign-in, or on only one of them (01-12-2026 the
  website stopped showing it while the app still did).
- Declining it ("Weigeren") is remembered across the domains it shows on.
  The setup declines it on the website and on a public app page, each only
  when it shows, so every saved session starts without it. Copying its
  localStorage is not enough.

## Signing in

- Sign-in uses OAuth with PKCE: start from the app (`app.open('/overzicht')`
  redirects to the login host), never directly on the login host, or the
  redirect back is refused. `/login` on the app is a 404.
- After sign-in the app returns to the requested page.
- **Never log out in a setup to switch accounts**: "Uitloggen" ends the
  session on the server, so a session saved before it lands on the login
  screen. Each account signs in in its own `test.setup`, in its own browser.
- e2e sessions last one run, so every run signs in again.
- The "Wil je updates ontvangen?" bottom sheet appears for some accounts
  after sign-in and blocks clicks; "Sluiten" closes it.
- Accounts that sign in with Google (or the admin with 2FA) can't sign in
  unattended. Such a test runs headed with a manual step; keep it separate
  so the rest stays headless.
- Google signs in in a popup, which e2e opens in the background: use
  `browser.waitForPopup` to bring it to the front. Adding a login to a
  Google account asks to confirm with Google again. The popup did not open
  reliably, so keep such cases manual.

## Admin

- `qa.admin.makkelijk.nl` keeps its login in the API's session cookies
  (`qa.api.makkelijk.nl`), not on its own host. It redirects to `/inloggen`
  client-side, after load. Its session lasts about two hours.
- `npm run qa-access` saves the admin session apart from the access
  cookies; the `admin` setup loads it. Sign-in needs 2FA, by hand.
- A login-as-customer link asks for a fresh 2FA code each time, so tests
  can't create one. The old Filament admin (`qa.api.makkelijk.nl/beheer`)
  asks no code; it lists only billing customers, by customer number.
- The test browser's locale is Dutch: Filament shows Dutch labels.

## URLs

- The app adds `?uitnodiging=...` to its URLs. A glob such as
  `'**/overzicht'` doesn't match a query string: use a RegExp that allows
  one (`/\/overzicht(\?|$)/`).
- Some paths redirect: `/account/gegevens` → `/account/mijn-gegevens`.

## Links, tabs and files

- Terms and other PDFs open in a new tab (`target="_blank"`). The headless
  test browser (Chromium's headless shell) **downloads** a PDF instead of
  showing it, so the tab never gets a page and `waitForPopup` times out.
  Check the tab by `target="_blank"` and the opener staying put, and the
  file with `browser.waitForDownload` (or `request.get`) and `unpdf`.
- `waitForPopup` makes the popup active; `popup.close()` returns to the
  opener. A popup tab has no `waitForURL`: use `expect.poll(() => tab.url())`.

## Test data

- Accounts are named credentials in `e2e.config.ts`, read from `.env.e2e`.
  Use the names, never the values, in tests and plans.
- A case that deletes or changes an account's login creates its own
  throwaway account per run (unique `@example.com` address); sign-up on QA
  needs no e-mail verification. `@example.com` receives no mail, so e-mail
  checks are manual.
- Changing details of a test account is allowed when the test restores
  them.

## Known flakiness

- The QA API sometimes answers without CORS headers for a moment: pages show
  "Je gegevens konden niet worden geladen.", "We kunnen de producten nu niet
  laden." or "Versturen is niet gelukt.". It happens far more with several
  workers: run with `--workers 1`. A rerun passes; record it as flaky
  (environment), not as a defect.

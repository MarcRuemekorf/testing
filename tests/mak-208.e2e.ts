import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

const WELL_KNOWN = 'https://qa.makkelijk.nl/.well-known';

// TC01 to TC03 need the native app on a device; this session is web only.
// A pass here never makes the ticket Passed (decided in /prepare).
describe('MAK-208 App: makkelijk.nl links open in the installed app on iOS and Android (universal links)', { tags: ['MAK-208', 'topic-account'] }, () => {
  // Apple and Google fetch these files without a Cloudflare sign-in, so the request
  // sends no cookies on purpose.
  test('MAK-208-TC04: qa.makkelijk.nl serves the files that link the website to the app (apple-app-site-association and assetlinks.json)', { tags: ['AC1', 'priority-medium'] }, async ({ request }) => {
    const apple = await request.get(`${WELL_KNOWN}/apple-app-site-association`);
    const android = await request.get(`${WELL_KNOWN}/assetlinks.json`);

    expect(apple.status).toBe(200);
    expect(apple.headers['content-type']).toContain('application/json');
    const appLinks = JSON.parse(await apple.text()) as { applinks: { details: { appIDs: string[] }[] } };
    expect(appLinks.applinks.details.flatMap((d) => d.appIDs).join(' ')).toMatch(/\.nl\.makkelijk/);

    expect(android.status).toBe(200);
    expect(android.headers['content-type']).toContain('application/json');
    const assetLinks = JSON.parse(await android.text()) as { target: { package_name: string } }[];
    expect(assetLinks.map((l) => l.target.package_name).join(' ')).toMatch(/^nl\.makkelijk/);
  });
});

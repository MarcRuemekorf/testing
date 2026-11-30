import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';
import { gateway } from 'ai';

export default {
  // The Vercel AI Gateway serves the model id and reads AI_GATEWAY_API_KEY, or the OIDC token of a linked Vercel project.
  agents: {
    default: {
      model: gateway('openai/gpt-6-luna-fast'),
      system: 'You are a thorough QA agent. Verify every outcome.',
    },
  },
  // QA test accounts. Values come from the environment (see .env.e2e.example); passwords are read at fill time.
  credentials: {
    'customer-with-billing-account': {
      username: process.env.E2E_USER_CUSTOMER_WITH_BILLING_ACCOUNT_USERNAME ?? '',
      password: () => process.env.E2E_USER_CUSTOMER_WITH_BILLING_ACCOUNT_PASSWORD ?? '',
    },
    'customer-without-billing-account': {
      username: process.env.E2E_USER_CUSTOMER_WITHOUT_BILLING_ACCOUNT_USERNAME ?? '',
      password: () => process.env.E2E_USER_CUSTOMER_WITHOUT_BILLING_ACCOUNT_PASSWORD ?? '',
    },
  },
  targets: [{
    engine: web(),
    app: {
      url: process.env.APP_URL ?? 'http://localhost:3000',
      // Or let the runner start the dev server:
      // command: { executable: 'npm', args: ['run', 'dev'] },
    },
  }],
} satisfies E2EConfig;

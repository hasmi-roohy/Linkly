# Linkly deployment and runtime checklist

The code in this branch has stricter security checks than earlier Linkly versions. **Do not deploy publicly without configuring them.**

## Required server environment variables

- `DATABASE_URL`: PostgreSQL connection string for a persistent database.
- `BETTER_AUTH_SECRET`: strong, private signing secret.
- `BETTER_AUTH_URL`: exact HTTPS deployment origin (localhost URL only for development).
- `ENCRYPTION_KEY`: strong private encryption key. **Do not rotate it without re-encrypting existing credentials**, or saved AI keys become unreadable.
- `STRIPE_WEBHOOK_SECRET`: signing secret (`whsec_...`) from the Stripe webhook endpoint, required if Stripe triggers are used. This version supports one secret per Linkly deployment.
- `GOOGLE_FORM_WEBHOOK_SECRET`: strong random shared secret used by the Google Forms Apps Script and Linkly server. The trigger configuration dialog asks for the same value when generating the script.
- `HTTP_REQUEST_ALLOWED_HOSTS`: required for outbound HTTP workflow requests in production. Comma-separated exact domain names, such as `api.example.com,jsonplaceholder.typicode.com`. The HTTP executor blocks internal/private IP addresses and redirects.
- `NEXT_PUBLIC_APP_URL`: public HTTPS URL of Linkly for generating webhook URLs.
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: OAuth client credentials if using social login.
- Inngest event/signing keys: configure using the version-specific Inngest deployment instructions; the local dev server is not the production event service.

Never commit real secrets. Environment values must be configured in the deployment provider and locally in a gitignored `.env` file.

## Validate code

```powershell
npm ci
npx prisma generate
npx prisma validate
npx tsc --noEmit
npm test
npm run build
```

Run database migrations against the production database with `npx prisma migrate deploy` only after reviewing migration impact and backing up existing data.

## Manual runtime smoke tests

1. Sign up and sign in. Confirm user B cannot view user A's workflows, executions, or credentials.
2. Create a workflow: Manual Trigger → HTTP Request. Configure GET to an approved HTTPS host and save.
3. Execute from Linkly and verify the run in Inngest **and** the Execution history page. Check output and completedAt.
4. Add a second HTTP node and verify separate step results.
5. Save and reload a workflow to confirm graph persistence. Try a broken connection and a cycle; the API should reject them.
6. Add a Gemini/OpenAI/Anthropic credential. Verify list/detail responses never return the stored secret. Rename without entering a new key and test that the existing key still works.
7. Verify Google Forms webhook refuses requests without the shared secret, and properly configured Apps Script sends a successful response.
8. Verify Stripe webhook rejects invalid/missing signatures, accepts a properly signed Stripe test event, and triggers only a workflow containing a Stripe trigger.
9. Verify HTTP nodes reject localhost and cloud metadata IP addresses.
10. Test OAuth callbacks and public webhooks on the deployed HTTPS domain.

## Important current limitations

- Inngest Realtime subscriptions have session checks but their shared channel names still need user/workflow-specific isolation before a multi-tenant public launch.
- Outbound URL checks are defense-in-depth. Configure a production egress firewall or proxy to fully enforce destination restrictions, including protection against DNS rebinding.
- Stripe currently uses a single deployment-level signing secret; multiple independently configured Stripe endpoint secrets need a per-workflow credential model.
- GitHub CI validates Prisma/TypeScript/tests/build, **not** real database, browser, Stripe, Google Forms, or AI service behavior.

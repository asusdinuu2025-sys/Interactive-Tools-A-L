# PayHere Lite: StudyLab Plus one-time checkout deployment

The repository includes a configurable checkout for Plus, campaign purchases and campaign renewals. Hosted merchant verification and live activation are pending.

## One-time plan catalog

| Plus access | Price in LKR | Renewal |
|---|---:|---|
| One month | 199 | Student buys again manually |
| Three months | 499 | Student buys again manually |
| Twelve months | 1,799 | Student buys again manually |

On expiry, Free appearance returns; saved premium choices stay stored. After a subsequently verified renewal, saved choices reappear. No recurring charge, renewal token, or saved card is created.

## Connecting the merchant

The checkout and notification endpoint is `/.netlify/functions/payhere`. It uses the existing authenticated Supabase account and a private order ledger. On a new database, the PayHere order migration depends on the Plus foundation and sponsored campaign migrations. Use the upgrade sequence below for the existing hosted project. The browser offers checkout when the function reports an enabled configuration and the applicable product rules are satisfied.

Keep `PAYHERE_LIVE_ENABLED` unset during the database rollout. Live requests require `PAYHERE_LIVE_ENABLED=true`, `PAYHERE_ENVIRONMENT=live`, the production deployment context, and the complete server-side configuration. An eligible authorized operator configures the domain-approved merchant credentials and verifies the provider integration before enabling live mode. Use sandbox credentials and an isolated database for sandbox checkout.

The server sets prices in LKR. Default ad prices are 499 for banners, 999 for corner pop-ups, and 1,499 for centre pop-ups for seven days. Renewal uses the current placement price. Plus uses the one-time plan catalog above. Verified live receipts submit new campaigns for review, extend eligible campaigns, or add the selected Plus period. Sandbox receipts are recorded without granting live benefits.

The provider calls `/.netlify/functions/payhere?notify=1`. The server authenticates the callback, retrieves the payment independently, and passes the order ID, payment ID, environment, and exact amount to a service-role-only database transaction. Repeated callbacks for the same receipt have no additional effect. Check the actual hosted callback, retrieval permissions, sandbox purchase and return flow before enabling the live environment. Refund and chargeback operations require separate reconciliation.

## Testing from a signed-in StudyLab account

The **Test Plus checkout** button uses `/.netlify/functions/payhere-test` and is available to one configured StudyLab administrator on `https://studylablk.netlify.app`. It uses the existing session and Plus plan selector, submits sample billing details, and records sandbox orders in the private checkout ledger. Sandbox captures stop before writing Plus entitlements or revenue. The normal checkout has its own endpoint and settings.

On the live StudyLab Netlify project, add these variables to the Production deploy context for the test function:

- `STUDYLAB_PAYHERE_TEST_BUYER` — the authorized administrator’s StudyLab user ID.
- `STUDYLAB_PAYHERE_TEST_MERCHANT_ID` and `STUDYLAB_PAYHERE_TEST_MERCHANT_SECRET` — PayHere Sandbox credentials. Use the Merchant Secret PayHere issues for `studylablk.netlify.app`.
- `STUDYLAB_PAYHERE_TEST_APP_ID` and `STUDYLAB_PAYHERE_TEST_APP_SECRET` — PayHere Sandbox Retrieval API credentials.
- `STUDYLAB_PAYHERE_TEST_ENABLED` — `true` once the credentials are ready. Leave this variable unset to keep the button hidden.

The function also uses the existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for StudyLab. Redeploy after making changes. Use the official sample card to complete a test and verify the notification at `/.netlify/functions/payhere-test?notify=1` plus its sandbox order status. Leave live PayHere activation off during this test.

## Upgrade the hosted ad schema

The inspected hosted project already has the checkout ledger, campaign and renewal tables, advertiser approvals, reporting RPCs, and the ad image bucket and policy. The stored prerequisite SQL matched the repository after normalizing whitespace and transaction wrappers. These version differences explain why a blanket migration push can attempt to replay installed SQL.

| Prerequisite | Repository version | Hosted version |
|---|---|---|
| Plus foundation | `supabase/plus-preview/plus_foundation.sql` | `20261125115331` |
| Revenue periods | `20261130100200` | `20261201095304` |
| Sponsored campaigns | `20261130100400` | `20261201095316` |
| Advertiser review | `20261130100500` | `20261201095327` |
| Campaign renewals | `20261130100600` | `20261201095332` |
| PayHere orders | `20261130100700` | `20261201095340` |
| Registration growth | `20261130100000` | `20261201110854` |
| Self-service ads and avatar ring | `20261201113000` | `20261201111349` |

1. With explicit production authorization, verify a recoverable backup and capture the current migration ledger, ad and reporting definitions, and aggregate row counts. Confirm that the two target versions are pending, the prerequisites match, and there are no overlapping unexpired sponsored pop-ups in the same placement. Resolve any mismatch before applying SQL.
2. Apply only `20261201180000_advertiser_studio_creatives.sql`, which adds settings, availability, creative fields, engagement aggregates, and booking enforcement. Apply `20261201183000_ad_publication_and_reporting.sql` next for the publication switch, terms, renewed checkout guard and reports. Use a scoped runner that records the exact file versions in the migration ledger. If running a file manually, verify the committed schema first and then record just that file's version with `supabase migration repair <version> --status applied --remote` (CLI v3). Leave the earlier hosted entries in place.
3. Compare the preflight and post-upgrade row counts and check that the REST schema exposes ad settings and availability with their expected roles. Smoke-test existing ad delivery and the read-only preview. Run write-path checks against an isolated database with `npm run test:advertiser-studio` and `node scripts/studylab-checkout-http-tests.cjs`.

The ad settings singleton initially has no advertising terms URL. Keep it unset until an approved terms page is published. New ad checkout checks the accepted terms path and quoted price against the current settings in the same transaction. The publication switch also blocks new renewal requests while existing campaigns remain eligible for display.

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

The checkout and notification endpoint is `/.netlify/functions/payhere`. It uses the existing authenticated Supabase account and a private order ledger. Apply the dashboard migrations including `20261130100700_payhere_orders.sql` after the existing Plus foundation. Enable StudyLab Plus using the existing rollout control. The browser can offer checkout once the function reports an enabled configuration.

Configure the Netlify function environment using the merchant's domain-approved credentials. Supply `PAYHERE_ENVIRONMENT` (sandbox or live), `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`, `PAYHERE_APP_ID`, and `PAYHERE_APP_SECRET`. It also needs `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and the canonical HTTPS site origin in Netlify's `URL`. Keep credentials in server-side environment settings. Live mode requires the production deployment context. PayHere's live Retrieval API requires an allowlisted outbound server IP. Verify the hosting environment can provide that approved egress.

The server sets prices in LKR. Ads cost 499 for banners, 999 for corner pop-ups, and 1,499 for centre pop-ups for seven days. Renewal uses the same placement price. Plus uses the one-time plan catalog above. Successful verified live receipts publish campaigns, extend existing campaigns, or add the selected Plus period. Sandbox receipts are recorded without granting live benefits.

The provider calls `/.netlify/functions/payhere?notify=1`. The server authenticates the callback, retrieves the payment independently, and passes the order ID, payment ID, environment, and exact amount to a service-role-only database transaction. Repeated callbacks for the same receipt have no additional effect. Check the actual hosted callback, retrieval permissions, sandbox purchase and return flow before enabling the live environment. Refund and chargeback operations require separate reconciliation.
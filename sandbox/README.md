# StudyLab PayHere sandbox

Use this branch only for a separate Netlify sandbox project. The test page uses StudyLab's shared checkout dialog and server handler. It supports the one-month Plus sandbox test and shows the signed-in user's own latest test receipt.

In Netlify, set these parameters in the Functions environment for the separate sandbox site.

- PAYHERE_ENVIRONMENT = sandbox
- PAYHERE_MERCHANT_ID = Sandbox Merchant ID
- PAYHERE_MERCHANT_SECRET = Sandbox Merchant Secret
- PAYHERE_APP_ID = Sandbox Retrieval API App ID
- PAYHERE_APP_SECRET = Sandbox Retrieval API App Secret
- SUPABASE_URL = https://njciogrfpysvivilrgko.supabase.co
- SUPABASE_SERVICE_ROLE_KEY = Service-role key from the sandbox Supabase project

Netlify sets URL for the site. Keep all secrets out of Git. Create and confirm a test user in the sandbox Supabase project's Authentication panel. Use PayHere's official sandbox test card and sample billing details. The checkout database and receipt-status function are installed on the sandbox project.

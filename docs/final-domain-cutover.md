# Final StudyLab domain cutover (stage 2)

This PR prepares exact HTTP 301 redirects from the old studylablk.netlify.app host to the corresponding studylablk.com URLs for all 99 current public sitemap entries and the Live Study Room, including extensionless aliases and the homepage. It retains stage 1 rules. There is no wildcard redirect, and preview hosts, APIs, admin, static assets, manifest and service-worker URLs are excluded. No auth, database or payment logic is changed.

## Required before production publishing
- Confirm stage 1 is published and test the old exam hub, feature guide and subject past-paper links in a browser or with HTTP requests. Check the final URL and HTTP status.
- On the new domain, test Google sign-in, sign-out/sign-in, account recovery links, existing Plus membership, XP and saved study history using an existing account.
- Test a new study session and saving it, an installed new-domain PWA, and the old installed PWA's expected move to the browser/new app.
- Notify existing old-domain users of the move. Ask them to finish and save active study sessions before cutover and sign in on studylablk.com afterwards. Do not transfer tokens or local storage across origins.
- Confirm Supabase site URL and redirect allowlist retain the correct new domain. An auth flow started on the old domain before cutover may need to be restarted on the new domain. Keep old callback configuration until migration verification is complete.
- Payment integration is not part of this PR; verify any configured return/cancel/notify endpoints separately before accepting payments.

## After manual production publishing
- Verify old homepage returns 301 to the new homepage, and representative old resource URLs return 301 to matching pages. Verify HTTP/HTTPS, extensionless aliases and filenames containing spaces or Sinhala characters.
- Test bookmarks containing query parameters and fragments, check no redirect loops, and ensure new-domain and preview pages still load. Netlify may pass query parameters; never log or manually replay auth credentials.
- Re-test existing-account sign-in, study-room access, timer saving, profile, Plus and PWA. Old-origin session/local preferences do not automatically transfer. Old installed PWAs may require reinstalling from the new domain.
- If a critical regression appears, roll back to the prior published Netlify deploy; browser-cached permanent redirects may persist.
- Only after all checks pass, use Google Search Console's old-property Settings > Change of Address, select the new verified property, and validate. Retain the old property and redirects for at least one year.

## Verification
Static repository checks confirmed 402 unique exact old-host rules with matching targets and no wildcard or protected paths. The stage 1 GitHub release checks passed, but live stage 1 HTTP responses, browser compatibility and the stage 2 deployment remain unverified. This PR must not be treated as proof of live migration.

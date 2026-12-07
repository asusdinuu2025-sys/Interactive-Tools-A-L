# Staged migration from studylablk.netlify.app

## Phase 1
Only the eleven reviewed public educational pages listed in netlify.toml redirect permanently from the exact old production hostname to their corresponding new-domain pages. Both HTTP and HTTPS and extensionless aliases are explicitly covered. Netlify forwards query parameters for 301 redirects. No wildcard rule is used.

The old homepage and index.html remain available because OAuth currently returns to window.location.origin + "/", and installed PWAs start at "/". Authentication state and browser storage do not automatically move across origins. Account and study-room routes, API endpoints, static assets, preview hosts and the new domain are not matched by these rules. No database, authentication, payment or PWA code is changed.

## Before publishing
Review this PR and the build. Confirm the canonical new-domain URLs work. Confirm that no active study session depends on same-origin navigation to these public resources. Preview hosts must not redirect.

## After manually publishing
Check old-domain public links with HTTP requests without following redirects: expect 301 and the corresponding new-domain URL. Check a query parameter, an extensionless alias and both schemes. Check that the destination works and does not loop. Verify old and new homepages, sign-in, password recovery, PWA launch, existing timer sessions and study-room deep links. Existing visitors who follow a redirected resource may be treated as guests on the new origin until they sign in there. If problems occur, roll back the deploy; note that clients may cache permanent redirects.

## Phase 2 (not included)
Audit OAuth callbacks and existing browser-origin sessions, test migration with a real existing old-origin account and installed PWA, and plan an explicit cutover of the old homepage and remaining pages. Do not submit Google Change of Address until the full intended domain migration is in place and verified. Keep the old Search Console property and monitor both domains.

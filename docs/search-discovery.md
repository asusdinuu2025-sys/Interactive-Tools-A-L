# StudyLab LK search discovery and domain migration

## Current public identity
StudyLab LK is the all-in-one educational resource hub for Sri Lankan G.C.E. A/L students, centred on the Live Study Room, study goals, academic progress and interactive learning resources. The public English and Sinhala feature guide is at https://studylablk.com/study-room-guide.html.

## Search and AI discovery
The production sitemap is https://studylablk.com/sitemap.xml. The public robots.txt allows general search crawlers, including Googlebot, Bingbot, OAI-SearchBot, Applebot, and other crawlers that honour robots.txt. No special AI submission file is required. This is a crawl policy, not an access-control mechanism. Keep private student data behind authentication and preserve existing noindex restrictions for non-public app and admin pages. Do not expose private URLs or student information in the sitemap.

- Google: retain both verified properties; keep the new sitemap submitted and inspect public pages as necessary. IndexNow does not submit URLs to Google.
- Bing: retain the verified new-domain property, sitemap and URL submissions. After production is published, use the IndexNow workflow described in docs/indexnow.md.
- DuckDuckGo, Yahoo and Copilot: discovery via Bing and other sources; no separate submission required for this release.
- Brave Search, Apple search/Siri, ChatGPT Search, Perplexity and Claude search: keep the public site crawlable; review indexing and citations naturally. Access can also depend on host/firewall restrictions. No ranking or recommendation is guaranteed.

## Release order
1. Review PR #144 and all CI checks, then merge only when approved.
2. Publish the intended production deploy in Netlify.
3. Verify https://studylablk.com/, /robots.txt, /sitemap.xml, /study-room-guide.html, and the IndexNow verification file. Check the public pages return HTTP 200 and use the new domain for canonical URLs.
4. Run StudyLab IndexNow on main, initial=true, dry_run=true. If validation succeeds, run once with initial=true and dry_run=false. Record the HTTP status and check Bing Webmaster Tools.
5. For future published changes, submit only changed public URLs. Do not submit preview or private application URLs.

## Old-domain migration (not activated by this PR)
Keep the old Netlify hostname working until the owner explicitly approves moving its users. Test old and new login flows, password recovery/email links, OAuth redirects, installed PWA behaviour, bookmarks, deep links, active timers and payment callbacks (if applicable). Browser-origin storage and login sessions do not automatically transfer.
After approval, implement host-specific permanent redirects from old URLs to equivalent new URLs. Preserve paths and necessary query parameters; review auth/callback exceptions first. Test old homepage and representative public pages with HTTP requests, check for loops, ensure deploy-preview hosts are unaffected, and then use Change of Address in the old Google Search Console property if available. Retain the old property and monitor both domains. Do not use the Change of Address tool before permanent redirects are working.

## Monitoring
Review Google and Bing indexing, impressions, clicks and queries weekly initially. Use aggregate traffic and referral metrics; do not collect unnecessary student data. Inspect AI answers occasionally for factual accuracy rather than repeatedly prompting for ranking. Actual search and AI visibility can take time and depends on independent search services.

## Official guidance
- https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes
- https://support.google.com/webmasters/answer/9370220
- https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- https://developers.openai.com/api/docs/bots
- https://support.apple.com/en-gb/119829
- https://www.indexnow.org/faq

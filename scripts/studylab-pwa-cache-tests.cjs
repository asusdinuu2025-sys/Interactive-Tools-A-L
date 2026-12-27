const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = path => fs.readFileSync(path, "utf8");
const worker = read("service-worker.js");
const phoneCss = read("assets/css/studylab-phone.css");
const phoneJs = read("assets/js/studylab-phone.js");
const roomHtml = read("study-room.html");
const pwa = read("assets/js/pwa.js");
const headers = read("netlify.toml");

assert.match(worker, /request\.method !== "GET"/);
assert.match(worker, /request\.mode === "navigate"/);
assert.match(worker, /url\.origin !== self\.location\.origin/);
assert.match(worker, /STATIC_ASSET_PATH/);
assert.match(worker, /STATIC_ASSET_EXTENSION/);
assert.match(worker, /request\.destination && !\["script", "style", "image", "font"\]/);
assert.match(worker, /request\.headers\.has\("range"\)/);
assert.match(worker, /STATIC_CACHE_LIMIT = 180/);
assert.match(worker, /searchParams\.has\("rev"\)/);
assert.match(worker, /event\.waitUntil\(updatePromise\.then\(\(\) => cachePromise\)\.then\(trimStaticCache\)/);
assert.match(worker, /startsWith\(STATIC_CACHE_PREFIX\)/);
assert.match(worker, /self\.clients\.claim\(\)/);
assert.match(worker, /STUDYLAB_PUSH_NOTIFICATION/);
assert.match(worker, /notificationclick/);

assert.match(pwa, /service-worker\.js\?v=1\.1\.0/);
assert.doesNotMatch(pwa, /service-worker\.js\?v=1\.0\.2/);

assert.match(headers, /for = "\/assets\/js\/\*"\s+\[headers\.values\]\s+Cache-Control = "public, max-age=86400, stale-while-revalidate=604800"/);
assert.match(headers, /for = "\/assets\/css\/\*"\s+\[headers\.values\]\s+Cache-Control = "public, max-age=86400, stale-while-revalidate=604800"/);
assert.match(headers, /for = "\/service-worker\.js"\s+\[headers\.values\]\s+Cache-Control = "no-cache, no-store, must-revalidate"/);
assert.match(headers, /for = "\/manifest\.json"\s+\[headers\.values\]\s+Cache-Control = "no-cache, must-revalidate"/);
assert.match(headers, /for = "\/admin\.html"\s+\[headers\.values\]\s+Cache-Control = "no-store, max-age=0, must-revalidate"/);

assert.equal(phoneCss.split("html[data-sl-phone] .sl-phone-nav {").length - 1, 2);
assert.match(phoneCss, /inset: auto auto calc\(10px \+ env\(safe-area-inset-bottom\)\) 50%/);
assert.match(phoneCss, /width: min\(440px, calc\(100vw - 24px\)\)/);
assert.match(phoneCss, /border-radius: 999px/);
assert.match(phoneCss, /background-clip: padding-box/);
assert.match(phoneCss, /\.sl-phone-nav\\[data-sl-fluid-pill\\]::before \{[\\s\\S]*?content: none !important/);
assert.doesNotMatch(phoneCss, /inset:\s*auto 0 0/);
assert.match(phoneCss, /--ph-nav:\s*calc\(76px \+ env\(safe-area-inset-bottom\)\)/);

// Attendance cards on phone use the document's natural vertical scroll,
// not a nested max-height scroll box or a decorative outer panel.
assert.match(phoneCss, /html\\[data-sl-phone\\] body\\.study-room-page :is\\(#phone-attendance,\\.sl-phone-timer-people\\)/);
assert.match(phoneCss, /max-height: none !important/);
assert.match(phoneCss, /height: auto !important/);
assert.match(phoneCss, /overflow: visible !important/);
assert.match(phoneCss, /touch-action: pan-y/);
assert.match(phoneCss, /background: transparent !important/);

console.log("PASS: static-only PWA caching, cache bounds, update versioning and single floating phone dock.");


// The dock's surface remains visible, but its empty outer hit-area must not
// block page interaction. Only the tab controls receive pointer events.
assert.match(phoneCss, /html\\[data-sl-phone\\] \.sl-phone-nav \\{[\\s\\S]*?pointer-events: none !important/);
assert.match(phoneCss, /html\\[data-sl-phone\\] \.sl-phone-nav > \\* \\{[\\s\\S]*?pointer-events: auto !important/);
assert.match(phoneCss, /data-sl-phone-page=\\\"room\\\"\\] body\\.study-room-page \\.room-page \\{[\\s\\S]*?background: transparent !important/);
assert.ok(phoneCss.includes("padding-bottom: calc(var(--ph-nav) + 24px) !important"));
assert.match(phoneCss, /html\\[data-sl-phone\\] \\.sl-phone-nav \\{[\\s\\S]*?position: fixed/);
assert.match(phoneCss, /body\\.study-room-page > \\.room-page \\{[\\s\\S]*?margin: 0 auto !important/);
assert.match(phoneCss, /body\\.study-room-page > \\.room-page \\{[\\s\\S]*?height: auto !important/);
assert.match(phoneCss, /body\\.study-room-page > \\.room-page \\{[\\s\\S]*?overflow: visible !important/);
assert.ok(phoneCss.includes("body.study-room-page > .room-page") && phoneCss.includes("padding-bottom: 0 !important"));
assert.match(phoneJs, /nav\\.hidden = social/);
assert.match(roomHtml, /<main class="room-page">[\\s\\S]*?<div class="room-layout sl-room-shell">[\\s\\S]*?<div class="sl-room-content">/);


 
// The phone dock keeps its width while becoming shorter and more translucent.
assert.ok(phoneCss.includes("height: 52px"));
assert.ok(phoneCss.includes("padding: 4px 7px"));
assert.ok(phoneCss.includes("backdrop-filter: blur(20px) saturate(150%)"));
assert.ok(phoneCss.includes("min-height: 42px"));


// Standalone room uses the document for scrolling and keeps dock clearance
// inside .sl-room-content rather than on the outer main wrapper.
const roomScrollFix = phoneCss.slice(phoneCss.lastIndexOf("/* Standalone phone Study Room:"));
assert.ok(roomScrollFix.includes("overflow-y: auto !important"));
assert.ok(roomScrollFix.includes("overflow-y: visible !important"));
assert.ok(roomScrollFix.includes("padding-bottom: 0 !important"));
assert.ok(roomScrollFix.includes(".sl-room-content") && roomScrollFix.includes("padding-bottom: calc(var(--ph-nav) + 24px) !important"));
assert.ok(roomScrollFix.includes("max-height: none !important"));
assert.ok(phoneJs.includes("pane === 'room' || pane === 'social' ? '#home-overview'"));
assert.ok(phoneJs.includes("pane === 'social' ? 'Social'"));

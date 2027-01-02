const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = path => fs.readFileSync(path, "utf8");

const worker = read("service-worker.js");
const phoneCss = read("assets/css/studylab-phone.css");
const phoneJs = read("assets/js/studylab-phone.js");
const roomHtml = read("study-room.html");
const indexHtml = read("index.html");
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

assert.ok(phoneCss.split("html[data-sl-phone] .sl-phone-nav {").length - 1 >= 2);
assert.ok(phoneCss.includes("inset: auto auto calc(10px + env(safe-area-inset-bottom)) 50%"));
assert.ok(phoneCss.includes("width: min(440px, calc(100vw - 24px))"));
assert.ok(phoneCss.includes("border-radius: 999px"));
assert.ok(phoneCss.includes("background-clip: padding-box"));
assert.ok(!phoneCss.includes("inset: auto 0 0"));
assert.ok(phoneCss.includes("--ph-nav: calc(76px + env(safe-area-inset-bottom))"));

// Attendance cards on phone use the document's natural vertical scroll,
// not nested height-capped scroll panes or a decorative outer panel.
assert.ok(phoneCss.includes("html[data-sl-phone] body.study-room-page :is(#phone-attendance,.sl-phone-timer-people)"));
assert.ok(phoneCss.includes("max-height: none !important"));
assert.ok(phoneCss.includes("height: auto !important"));
assert.ok(phoneCss.includes("overflow: visible !important"));
assert.ok(phoneCss.includes("touch-action: pan-y"));
assert.ok(phoneCss.includes("background: transparent !important"));

// The dock's empty outer area must not block page interaction.
assert.ok(phoneCss.includes("html[data-sl-phone] .sl-phone-nav {\n  pointer-events: none !important;"));
assert.ok(phoneCss.includes("html[data-sl-phone] .sl-phone-nav > * {\n  pointer-events: auto !important;"));

// Social must hide the dock even though the dock's normal layout uses display:grid.
assert.ok(phoneJs.includes("nav.hidden = social;"));
const dockFix = phoneCss.slice(phoneCss.lastIndexOf("/* Phone dock visibility and isolated acrylic surface fix."));
assert.ok(dockFix.includes("html[data-sl-phone] .sl-phone-nav[hidden]"));
assert.ok(dockFix.includes("display: none !important;"));
assert.ok(dockFix.includes(".sl-phone-nav::before"));
assert.ok(dockFix.includes(".sl-phone-nav::after"));
assert.ok(dockFix.includes("content: none !important;"));
assert.ok(dockFix.includes("background-clip: padding-box !important;"));
assert.ok(dockFix.includes("width: min(440px, calc(100vw - 24px)) !important;"));
assert.ok(dockFix.includes("background-color: color-mix(in srgb, var(--ph-card) 58%, transparent) !important;"));
assert.ok(dockFix.includes("backdrop-filter: blur(20px) saturate(150%) !important;"));
assert.ok(dockFix.includes("color: #263f83 !important;"));

// Verify the standalone Study Room keeps scrolling in the document.
const roomScrollFix = phoneCss.slice(phoneCss.lastIndexOf("/* Standalone phone Study Room:"));
assert.ok(roomScrollFix.includes("overflow-y: auto !important"));
assert.ok(roomScrollFix.includes("overflow-y: visible !important"));
assert.ok(roomScrollFix.includes("padding-bottom: 0 !important"));
assert.ok(roomScrollFix.includes(".sl-room-content"));
assert.ok(roomScrollFix.includes("padding-bottom: calc(var(--ph-nav) + 24px) !important"));
assert.ok(roomScrollFix.includes("max-height: none !important"));
assert.match(roomHtml, /<main\b(?=[^>]*\bclass="[^"]*\broom-page\b[^"]*")[^>]*>[\s\S]*?<div class="room-layout sl-room-shell">[\s\S]*?<div class="sl-room-content">/);

// The Social route keeps a clear back-to-home header state.
assert.ok(phoneJs.includes("pane === 'room' || pane === 'social' ? '#home-overview'"));
assert.ok(phoneJs.includes("pane === 'social' ? 'Social'"));

// The away-session chip was the remaining full-width bottom rail. It must be
// a compact floating chip, explicitly honor [hidden], and disappear on Social
// and Study views where it has no navigational purpose.
const miniRuleStart = phoneCss.indexOf("html[data-sl-phone] .sl-phone-mini {");
const miniRuleEnd = phoneCss.indexOf("}", miniRuleStart);
const miniHiddenStart = phoneCss.indexOf("html[data-sl-phone] .sl-phone-mini[hidden] {");
const miniHiddenEnd = phoneCss.indexOf("}", miniHiddenStart);
const miniRule = miniRuleStart >= 0 && miniRuleEnd >= 0 ? phoneCss.slice(miniRuleStart, miniRuleEnd + 1) : "";
const miniHiddenRule = miniHiddenStart >= 0 && miniHiddenEnd >= 0 ? phoneCss.slice(miniHiddenStart, miniHiddenEnd + 1) : "";
assert.ok(miniRule.includes("width: max-content;"));
assert.ok(miniRule.includes("left: 50%;"));
assert.ok(miniRule.includes("border-radius: 999px;"));
assert.ok(!miniRule.includes("left: 0;") && !miniRule.includes("right: 0;"));
assert.ok(!miniRule.includes("border-top: 1px solid var(--ph-border);"));
assert.ok(miniHiddenRule.includes("display: none !important;"));
assert.ok(phoneJs.includes("phoneView === 'social' || phoneView === 'room'"));
assert.ok(phoneJs.includes("addEventListener('hashchange', paint);"));
assert.match(indexHtml,/studylab-phone\.js\?v=[^"']+/);
assert.match(roomHtml,/studylab-phone\\.js\\?v=20270102-room-unstick-v2/);

console.log("PASS: static PWA caching, phone dock surface/visibility, away-chip route visibility and Study Room mobile scrolling.");

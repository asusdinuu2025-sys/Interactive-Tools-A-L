import { existsSync, readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";

const root = process.cwd();
const errors = [];
const requiredPages = ["index.html", "study-room.html", "study-room-mini.html", "study-tools.html", "exam-hub.html"];
const syntaxFiles = [
  "assets/js/studylab-admin-growth.js",
  "assets/js/studylab-advertiser.js",
  "assets/js/studylab-social.js",
  "assets/js/studylab-social-tools.js",
  "assets/js/studylab-follow.js",
  "assets/js/studylab-social-follow-ui.js",
  "assets/js/studylab-profile-view.js",
  "assets/js/studylab-avatar.js",
  "assets/js/studylab-avatar-icon.js",
  "assets/js/chat.js",
  "assets/js/studylab-popups.js",
  "assets/js/studylab-layout.js",
  "assets/js/studylab-phone.js",
  "assets/js/studylab-pet.js",
  "assets/js/profile.js",
  "assets/js/studylab-announcements.js",
  "assets/js/feed-drawer.js",
  "assets/js/study-room-analytics.js",
  "assets/js/study-room-manual.js",
  "assets/js/study-room-mini-standalone.js",
  "assets/js/study-room-mini-timer.js",
  "assets/js/study-room-mini-appearance.js",
  "assets/js/studylab-account.js",
  "assets/js/study-room-presence.js",
  "assets/js/study-room-realtime.js",
  "assets/js/study-room-subject-picker.js",
  "assets/js/studylab-global-search.js",
  "assets/js/studylab-name-mark.js",
  "netlify/functions/delete-account.js",
  "assets/js/interior-neon-doodles.js",
  "assets/js/study-room-enhancements.js",
  "assets/js/ai-response-renderer.js",
  "assets/js/ai-tutor.js",
  "assets/js/study-dashboard.js",
  "assets/js/past-paper-finder.js",
  "assets/js/main.js",
  "netlify/functions/gemini.js"
];

function fail(message) {
  errors.push(message);
}

function read(relativePath) {
  const absolutePath = path.join(root, relativePath);
  if (!existsSync(absolutePath)) {
    fail("Missing required file: " + relativePath);
    return "";
  }
  return readFileSync(absolutePath, "utf8");
}

function attribute(attributes, name) {
  const singleQuoted = attributes.match(new RegExp("\\b" + name + "\\s*=\\s*'([^']*)'", "i"));
  const doubleQuoted = attributes.match(new RegExp('\\b' + name + '\\s*=\\s*"([^"]*)"', "i"));
  const match = singleQuoted || doubleQuoted;
  return match ? match[1] : "";
}

function localFile(page, reference) {
  const value = String(reference || "").trim();
  if (!value || value.startsWith("#") || /^(?:https?:|data:|mailto:|tel:|javascript:|blob:)/i.test(value)) return null;
  const clean = value.split(/[?#]/, 1)[0];
  if (!clean) return null;
  return clean.startsWith("/")
    ? path.join(root, decodeURIComponent(clean.slice(1)))
    : path.resolve(root, path.dirname(path.join(root, page)), decodeURIComponent(clean));
}

function checkNode(filePath, label) {
  const result = spawnSync(process.execPath, ["--check", filePath], { encoding: "utf8" });
  if (result.status !== 0) {
    fail("JavaScript syntax error in " + label + ":\n" + (result.stderr || result.stdout || "node --check failed"));
  }
}

for (const page of requiredPages) {
  const html = read(page);
  if (!html) continue;

  if (!/<meta\s+name=["']viewport["'][^>]*>/i.test(html)) {
    fail(page + " is missing a viewport meta tag.");
  }
  if (/<meta\s+name=["']viewport["'][^>]*(?:user-scalable\s*=\s*no|maximum-scale\s*=\s*1)/i.test(html)) {
    fail(page + " prevents normal mobile zoom.");
  }

  if (page === "study-room.html" || page === "study-room-mini.html") {
    if (!/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) {
      fail(page + " should remain noindex.");
    }
  }

  const loadedStyles = new Set();
  for (const match of html.matchAll(/<(script|link)\b([^>]*)>/gi)) {
    const tag = match[1].toLowerCase();
    const attrs = match[2];
    const reference = tag === "script" ? attribute(attrs, "src") : attribute(attrs, "href");
    if (tag === "link" && !/\brel=["'][^"']*stylesheet|manifest|icon/i.test(attrs)) continue;
    if (!reference) continue;
    if (tag === "link" && /\brel=["'][^"']*stylesheet/i.test(attrs)) {
      const normalized = reference.split(/[?#]/, 1)[0];
      if (loadedStyles.has(normalized)) fail(page + " loads stylesheet twice: " + normalized);
      loadedStyles.add(normalized);
    }
    const target = localFile(page, reference);
    if (target && !existsSync(target)) {
      fail(page + " references a missing local " + (tag === "script" ? "script" : "asset") + ": " + reference);
    }
  }
}

// Shared-layout resources and the mini timer retain their standalone markup.
const standalonePages = ["study-room-mini.html", ...readdirSync("tools", { recursive: true })
  .filter(file => file.endsWith(".html"))
  .map(file => path.join("tools", file))];
for (const page of standalonePages) {
  const html = read(page);
  if (page !== "study-room-mini.html" && !html.includes("/assets/js/main.js")) continue;

  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || "";
  const viewport = head.match(/<meta\s+name=["']viewport["'][^>]*>/i);
  const selectors = [...head.matchAll(/<script\b([^>]*)>/gi)].filter(match =>
    /(?:^|\/)assets\/js\/studylab-layout\.js\?v=\d+$/.test(attribute(match[1], "src")));
  if (selectors.length !== 1 || !viewport || viewport.index >= selectors[0].index) {
    fail(page + " must load one versioned layout selector after its viewport meta tag.");
    continue;
  }

  const attrs = selectors[0][1];
  if (!/\sdata-sl-layout-standalone(?:\s|$)/.test(attrs) ||
      /\s(?:async|defer)(?:\s|=|$)/i.test(attrs) || attribute(attrs, "type") === "module") {
    fail(page + " must load its standalone layout selector synchronously.");
  }
  const reference = attribute(attrs, "src");
  if (!existsSync(localFile(page, reference))) fail(page + " references a missing layout selector: " + reference);
}

// Check the JavaScript files changed by the final Study Room and Social work.
for (const file of syntaxFiles) {
  const absolutePath = path.join(root, file);
  if (!existsSync(absolutePath)) fail("Missing JavaScript file: " + file);
  else checkNode(absolutePath, file);
}


const discoveryTests = spawnSync(process.execPath, ["scripts/studylab-announcements-check.mjs"], {encoding:"utf8"});
if(discoveryTests.status!==0){
  fail("StudyLab announcement carousel regressions:\n"+
    (discoveryTests.stderr||discoveryTests.stdout||"Announcement test failed"));
}
const uiPolishTests = spawnSync(process.execPath, ["scripts/studylab-ui-polish-check.mjs"], {encoding:"utf8"});
if (uiPolishTests.status !== 0) {
  fail("StudyLab UI polish regression checks failed:\n" +
    (uiPolishTests.stderr || uiPolishTests.stdout || "UI layout check failed"));
}

// The popup DOM simulations use jsdom; run them via npm run test:admin
// after npm ci. Release checks run without node_modules in GitHub Actions.
const chatSocialPolishTests = spawnSync(process.execPath, ["scripts/studylab-chat-social-polish-check.mjs"], {encoding:"utf8"});
if (chatSocialPolishTests.status !== 0) {
  fail("StudyLab Chat and Social polish checks failed:\n" +
    (chatSocialPolishTests.stderr || chatSocialPolishTests.stdout || "Chat/Social polish tests failed"));
}

const chatTests = spawnSync(process.execPath, ["scripts/studylab-chat-interactions-check.mjs"], {encoding:"utf8"});
if (chatTests.status !== 0) {
  fail("StudyLab Chat actions tests failed:\n" +
    (chatTests.stderr || chatTests.stdout || "Chat interaction test failed"));
}

const profilePetTests = spawnSync(process.execPath, ["scripts/studylab-profile-pet-v2-check.mjs"], {encoding:"utf8"});
if (profilePetTests.status !== 0) {
  fail("StudyLab profile and Pet v2 checks failed:\n" +
    (profilePetTests.stderr || profilePetTests.stdout || "Checks failed"));
}

const avatarRenderTests = spawnSync(process.execPath, ["scripts/studylab-avatar-render-regression.mjs"], {encoding:"utf8"});
if (avatarRenderTests.status !== 0) {
  fail("StudyLab avatar render regression failed:\n" +
    (avatarRenderTests.stderr || avatarRenderTests.stdout || "Avatar render test failed"));
}

const avatarTests = spawnSync(process.execPath, ["scripts/studylab-avatar-check.mjs"], {encoding:"utf8"});
if (avatarTests.status !== 0) {
  fail("StudyLab avatar lifecycle tests failed:\n" +
    (avatarTests.stderr || avatarTests.stdout || "Avatar test failed"));
}

const timerTests = spawnSync(process.execPath, ["scripts/study-room-target-tests.mjs"], { encoding: "utf8" });
if (timerTests.status !== 0) {
  fail("Study Room target/presence logic tests failed:\n" + (timerTests.stderr || timerTests.stdout || "node test failed"));
}

// Mock authenticated AI requests to catch token parser and quota regressions.
const aiTests = spawnSync(process.execPath, ["scripts/ai-quota-smoke-tests.cjs"], {encoding:"utf8"});
if (aiTests.status !== 0) {
  fail("StudyLab AI quota smoke tests failed:\n" +
    (aiTests.stderr || aiTests.stdout || "node test failed"));
}

// Exercise every interior page's icon set, theme isolation and Doodles off.
const neonTests = spawnSync(process.execPath, ["scripts/interior-neon-check.mjs"], {encoding:"utf8"});
if (neonTests.status !== 0) {
  fail("Interior neon/glass checks failed:\n" +
    (neonTests.stderr || neonTests.stdout || "node test failed"));
}

// Guided publishing requires jsdom and runs after npm ci in test:admin.

// Verify the generated global resource index, public links and Home layout isolation.
const searchTests = spawnSync(process.execPath, ["scripts/global-search-check.mjs"], {encoding:"utf8"});
if (searchTests.status !== 0) {
  fail("StudyLab global search checks failed:\n" +
    (searchTests.stderr || searchTests.stdout || "node test failed"));
}

// Cosmetic account badge: only the selected Auth IDs can receive the mark.
const nameMarkTests = spawnSync(process.execPath, ["scripts/name-mark-check.mjs"], {encoding:"utf8"});
if (nameMarkTests.status !== 0) {
  fail("Selected-account name mark checks failed:\n" +
    (nameMarkTests.stderr || nameMarkTests.stdout || "node test failed"));
}

// A mock-only account deletion safety suite. Never touches real students.
const profileTests = spawnSync(process.execPath, ["scripts/profile-view-check.cjs"], { encoding: "utf8" });
if (profileTests.status !== 0) {
  fail("View Profile and account deletion checks failed:\n" +
    (profileTests.stderr || profileTests.stdout || "node test failed"));
}

// Profile menu icon and shared four-subject dropdown stacking regression.
const profileDropdownTests = spawnSync(process.execPath, ["scripts/profile-menu-subject-dropdown-check.mjs"], {encoding:"utf8"});
if (profileDropdownTests.status !== 0) {
  fail("Profile menu and lesson dropdown regression failed:\n" +
    (profileDropdownTests.stderr || profileDropdownTests.stdout || "node test failed"));
}

// Shared Social / Study Room follow relationships and privacy regressions.
const followTests = spawnSync(process.execPath, ["scripts/studylab-follows-check.mjs"], {encoding:"utf8"});
if (followTests.status !== 0) {
  fail("StudyLab follows checks failed:\n" +
    (followTests.stderr || followTests.stdout || "node test failed"));
}

// Targeted View Profile / gender / room theme / mini-timer first-paint checks.
const profileRoomMiniTests=spawnSync(process.execPath,["scripts/profile-room-mini-refinements-check.mjs"],{encoding:"utf8"});
if(profileRoomMiniTests.status!==0){
  fail("StudyLab profile and mini timer refinements failed:\n"+
    (profileRoomMiniTests.stderr||profileRoomMiniTests.stdout||"node test failed"));
}

// Midnight Blue mini timer color and non-interactive themed Study Room watermark.
const miniWatermarkTests=spawnSync(process.execPath,["scripts/studylab-mini-watermark-check.mjs"],{encoding:"utf8"});
if(miniWatermarkTests.status!==0){
  fail("StudyLab mini timer and watermark checks failed:\n"+
    (miniWatermarkTests.stderr||miniWatermarkTests.stdout||"Mini timer/watermark test failed"));
}

// Seven requested StudyLab lifecycle and compact layout regressions.
const lifecycleTests=spawnSync(process.execPath,["scripts/studylab-lifecycle-check.mjs"],{encoding:"utf8"});
if(lifecycleTests.status!==0){
  fail("StudyLab lifecycle and layout checks failed:\n"+
    (lifecycleTests.stderr||lifecycleTests.stdout||"node test failed"));
}

// Parse inline JavaScript in the standalone Study Tools page without executing it.
const toolsHtml = read("study-tools.html");
if (toolsHtml) {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), "studylab-release-check-"));
  try {
    let index = 0;
    for (const match of toolsHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
      const attrs = match[1];
      if (/\bsrc\s*=/i.test(attrs)) continue;
      const type = attribute(attrs, "type").toLowerCase();
      if (type && !/^(?:module|text\/(?:java|ecma)script|application\/(?:java|ecma)script)$/.test(type)) continue;
      const extension = type === "module" ? ".mjs" : ".js";
      const tempFile = path.join(tempDir, "inline-" + (++index) + extension);
      writeFileSync(tempFile, match[2], "utf8");
      checkNode(tempFile, "study-tools.html inline script #" + index);
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

// Validate the sitemap declaration, duplicate URLs and every local URL target.
const sitemap = read("sitemap.xml");
if (sitemap) {
  if (!/^\s*<\?xml\s+version=["']1\.0["']/i.test(sitemap)) {
    fail("sitemap.xml must begin with an XML declaration.");
  }
  if (!/<urlset\b[\s\S]*<\/urlset>/i.test(sitemap)) {
    fail("sitemap.xml has no complete urlset.");
  }
  const locations = [...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)]
    .map(match => match[1].trim());
  if (!locations.length) fail("sitemap.xml contains no URL entries.");

  const seen = new Set();
  for (const location of locations) {
    if (seen.has(location)) fail("Duplicate sitemap URL: " + location);
    seen.add(location);
    try {
      const url = new URL(location);
      if (url.origin !== "https://studylablk.com") {
        fail("Unexpected sitemap origin: " + url.origin);
        continue;
      }
      const relative = decodeURIComponent(url.pathname.replace(/^\/+/, "")) || "index.html";
      const target = path.join(root, relative);
      if (!existsSync(target)) fail("Sitemap target does not exist: " + url.pathname);
    } catch {
      fail("Invalid sitemap URL: " + location);
    }
  }
}

// Run mocked checkout tests with dummy credentials; no external payments or writes.
const checkoutTests = spawnSync(process.execPath, ["scripts/studylab-checkout-http-tests.cjs"], { encoding: "utf8" });
if (checkoutTests.status !== 0) {
  fail("StudyLab checkout regression tests failed:\n" + (checkoutTests.stderr || checkoutTests.stdout || "Checkout test failed"));
}

// Both production hostnames must remain live, without opening unapproved previews.
const adminConfig = read("assets/js/studylab-admin-config.js");
if (adminConfig) {
  const adminHosts = [
    ["studylablk.com", "live", null],
    ["studylablk.netlify.app", "live", null],
    ["STUDYLABLK.COM", "live", null],
    ["deploy-preview-102--studylablk.netlify.app", "connected", "102"],
    ["deploy-preview-110--studylablk.netlify.app", "connected", "110"],
    ["deploy-preview-114--studylablk.netlify.app", "connected", "114"],
    ["deploy-preview-115--studylablk.netlify.app", "connected", "115"],
    ["deploy-preview-148--studylablk.netlify.app", "preview", "148"],
    ["localhost", "preview", null],
    ["127.0.0.1", "preview", null],
    ["studylablk.com.example.org", "preview", null],
    ["www.studylablk.com", "preview", null],
    ["studylab.com", "preview", null],
    ["", "preview", null],
  ];
  for (const [hostname, expectedMode, expectedReviewId] of adminHosts) {
    try {
      const window = { location: { hostname } };
      runInNewContext(adminConfig, { window }, { timeout: 1000 });
      const result = window.StudyLabAdminConfig;
      if (result?.mode !== expectedMode || result?.reviewId !== expectedReviewId ||
          !Object.isFrozen(result)) {
        fail("Unexpected admin runtime configuration for " + hostname);
      }
    } catch (error) {
      fail("Admin hostname regression for " + hostname + ": " + error.message);
    }
  }
}

if (errors.length) {
  console.error("StudyLab release checks failed:");
  for (const error of errors) console.error(" - " + error);
  process.exitCode = 1;
} else {
  console.log("StudyLab release checks passed.");
  console.log("Checked core page assets, mobile zoom, noindex rules, changed JavaScript syntax and sitemap targets.");
}

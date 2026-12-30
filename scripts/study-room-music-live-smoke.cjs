const { chromium } = require("playwright");

const baseUrl = String(process.env.PREVIEW_URL || "").replace(/\/+$/, "");
if (!baseUrl) {
  console.error("PREVIEW_URL is required.");
  process.exit(2);
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const browserErrors = [];
const failedRequests = [];
const providerResponses = [];
const cspViolations = [];

async function waitForPreview() {
  let lastStatus = "no response";
  for (let attempt = 1; attempt <= 36; attempt += 1) {
    try {
      const response = await fetch(baseUrl + "/study-room.html", {
        redirect: "follow",
        signal: AbortSignal.timeout(15000)
      });
      lastStatus = String(response.status);
      if (response.ok) return true;
      if (response.status === 401 || response.status === 403) {
        console.warn("SKIPPED LIVE EMBED TEST: Netlify protects this deploy preview (HTTP " + response.status + "). Make preview access public to run the external browser test. Unit tests still verify the player integration.");
        return false;
      }
    } catch (error) {
      lastStatus = error.message;
    }
    await sleep(5000);
  }
  throw new Error("Netlify deploy preview did not become available: " + lastStatus);
}

async function run() {
  const previewAvailable = await waitForPreview();
  if (!previewAvailable) return;

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1
    });

    page.on("console", message => {
      if (message.type() === "error") browserErrors.push(message.text().slice(0, 500));
    });
    page.on("pageerror", error => browserErrors.push("PAGE_ERROR: " + error.message.slice(0, 500)));
    page.on("requestfailed", request => {
      const url = request.url();
      if (/spotify\.com|youtube\.com|netlify\.app/i.test(url)) {
        failedRequests.push({
          url: url.slice(0, 260),
          error: request.failure()?.errorText || "request failed"
        });
      }
    });
    page.on("response", response => {
      const url = response.url();
      if (/open\.spotify\.com|spotifycdn\.com|youtube\.com|youtube-nocookie\.com/i.test(url)) {
        providerResponses.push({ status: response.status(), url: url.slice(0, 260) });
      }
    });
    await page.addInitScript(() => {
      window.__studyLabCspViolations = [];
      window.addEventListener("securitypolicyviolation", event => {
        window.__studyLabCspViolations.push({
          directive: event.violatedDirective,
          blockedURI: event.blockedURI,
          effectiveDirective: event.effectiveDirective
        });
      });
    });

    const response = await page.goto(baseUrl + "/study-room.html", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    if (!response || !response.ok()) {
      throw new Error("Study Room HTML returned " + (response ? response.status() : "no response"));
    }

    const mainHeaders = response.headers();
    const assetState = await page.evaluate(() => {
      const urls = performance.getEntriesByType("resource").map(entry => entry.name);
      return {
        title: document.title,
        referrerMeta: document.querySelector('meta[name="referrer"]')?.content || null,
        musicJsLoaded: urls.some(url => url.includes("study-room-music.js?v=20261230-spotify-embed-player-v3")),
        musicCssLoaded: urls.some(url => url.includes("study-room-music.css?v=20261230-spotify-embed-player-v3")),
        musicScriptPresent: Array.from(document.scripts).some(script =>
          script.src.includes("study-room-music.js?v=20261230-spotify-embed-player-v3")),
        cspViolations: window.__studyLabCspViolations || []
      };
    });

    await page.locator("#slRoomMusicTrigger").waitFor({ state: "visible", timeout: 45000 });
    await page.locator("#slRoomMusicTrigger").click();
    const panel = page.locator(".sl-room-music-panel");
    await panel.waitFor({ state: "visible", timeout: 15000 });

    async function testProvider(provider, url, tab) {
      await page.locator('[data-music-tab="' + tab + '"]').click();
      const section = page.locator('[data-music-section="' + tab + '"]');
      const form = section.locator('form[data-music-form="' + provider + '"]');
      await form.locator('input[name="musicUrl"]').fill(url);
      await form.locator('button[type="submit"]').click();

      const player = section.locator(".sl-room-music-player");
      const iframe = player.locator("iframe");
      await iframe.waitFor({ state: "attached", timeout: 15000 });

      const box = await iframe.boundingBox();
      const frameHandle = await iframe.elementHandle();
      const child = frameHandle ? await frameHandle.contentFrame() : null;
      let frameInfo = null;
      let frameLoadError = null;

      if (child) {
        try {
          await child.waitForLoadState("domcontentloaded", { timeout: 45000 });
          frameInfo = await child.evaluate(() => {
            const body = document.body;
            return {
              url: location.href,
              title: document.title,
              readyState: document.readyState,
              bodyTextLength: (body?.innerText || "").trim().length,
              bodyHtmlLength: body?.innerHTML?.length || 0,
              bodyChildCount: body?.children?.length || 0,
              bodyHeight: body?.scrollHeight || 0
            };
          });
        } catch (error) {
          frameLoadError = error.message.slice(0, 400);
          frameInfo = { url: child.url() };
        }
      }

      const status = await player.locator(".sl-room-music-player-status").innerText().catch(() => "missing player status");
      const iframeAllow = await iframe.getAttribute("allow");
      const visibleGeometry = Boolean(box && box.width >= 280 && box.height >= 150);
      const finalUrl = frameInfo?.url || child?.url() || "";
      const providerPageLoaded = Boolean(
        finalUrl.startsWith("https://") &&
        frameInfo &&
        (frameInfo.bodyHtmlLength > 250 || frameInfo.bodyChildCount > 0 || frameInfo.bodyTextLength > 20)
      );

      return {
        provider,
        iframeAttached: true,
        iframeUrl: iframe.getAttribute("src"),
        iframeFinalUrl: finalUrl,
        iframeGeometry: box ? { width: Math.round(box.width), height: Math.round(box.height) } : null,
        iframeAllowsEncryptedMedia: provider !== "spotify" || /encrypted-media/.test(iframeAllow || ""),
        visibleGeometry,
        providerPageLoaded,
        frameInfo,
        frameLoadError,
        playerStatus: status.slice(0, 500)
      };
    }

    const spotify = await testProvider(
      "spotify",
      "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
      "spotify"
    );

    const youtube = await testProvider(
      "youtube",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "youtube"
    );

    const finalCsp = await page.evaluate(() => window.__studyLabCspViolations || []);
    const report = {
      previewUrl: baseUrl,
      pageStatus: response.status(),
      headers: {
        contentSecurityPolicy: mainHeaders["content-security-policy"] || null,
        xFrameOptions: mainHeaders["x-frame-options"] || null,
        referrerPolicy: mainHeaders["referrer-policy"] || null,
        contentType: mainHeaders["content-type"] || null
      },
      assets: assetState,
      spotify,
      youtube,
      providerResponses: providerResponses.slice(-40),
      failedProviderRequests: failedRequests.slice(-30),
      browserErrors: browserErrors.slice(-40),
      cspViolations: finalCsp
    };

    console.log("STUDYLAB_LIVE_MUSIC_DIAGNOSTICS");
    console.log(JSON.stringify(report, null, 2));

    const failures = [];
    if (!assetState.musicJsLoaded) failures.push("Updated music JavaScript was not observed loading.");
    if (!assetState.musicCssLoaded) failures.push("Updated music CSS was not observed loading.");
    if (assetState.cspViolations.length || finalCsp.length) failures.push("The page reported Content Security Policy violations.");
    for (const result of [spotify, youtube]) {
      if (!result.iframeAttached) failures.push(result.provider + ": iframe not attached.");
      if (!result.visibleGeometry) failures.push(result.provider + ": iframe has no useful visible dimensions.");
      if (!result.iframeAllowsEncryptedMedia) failures.push("Spotify: iframe does not allow encrypted media, so full-song playback may be restricted.");
      if (!result.providerPageLoaded) failures.push(result.provider + ": external provider document did not render detectable content.");
      if (result.iframeFinalUrl === "about:blank") failures.push(result.provider + ": iframe stayed at about:blank.");
    }

    if (failures.length) {
      console.error("LIVE EMBED TEST FAILED:");
      for (const failure of failures) console.error(" - " + failure);
      process.exitCode = 1;
    } else {
      console.log("LIVE EMBED TEST PASSED: both provider documents rendered inside visible iframe boxes.");
    }
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error("LIVE EMBED TEST COULD NOT RUN:", error.stack || error.message);
  process.exitCode = 1;
});

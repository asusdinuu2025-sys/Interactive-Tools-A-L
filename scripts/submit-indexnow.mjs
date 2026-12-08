import { pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";

const ORIGIN = "https://studylablk.com";
const KEY = "a4ebe77c7a584bd793e05769d3cb2d25";
const ENDPOINT = "https://api.indexnow.org/indexnow";
const KEY_LOCATION = ORIGIN + "/" + KEY + ".txt";
const PUBLIC_TOP = new Set(["/","/Audio_Books.html","/Telegram_Channels.html","/biology.html","/chemistry.html","/exam-hub.html","/generalenglish.html","/generalknowledge.html","/git.html","/study-tools.html","/lesson-packs.html","/maths.html","/physics.html","/smk-physics-lessons.html","/study-room-guide.html","/install.html","/login.html","/social.html","/plus.html","/simulations.html"]);
const TOOL_PATH = /^\/tools\/(?:Biology|Maths|audios|chemistry|physics)\/.+\.html$/;
const PRIVATE_SEGMENT = /^(?:admin|private|auth|account|profile|test|tests|fixtures|draft|preview|sandbox)(?:[._-]|$)/i;

export function publicUrl(value) {
  const u = new URL(value, ORIGIN);
  if (u.origin !== ORIGIN || u.username || u.password || u.search || u.hash)
    throw new Error("Not a production public URL: " + value);
  const decoded = decodeURIComponent(u.pathname);
  if (decoded.includes("\\") || /[\u0000-\u001f]/.test(decoded) ||
      decoded.split("/").some(s => s === "." || s === ".." || s.startsWith(".") || PRIVATE_SEGMENT.test(s)))
    throw new Error("Disallowed URL path: " + u.pathname);
  if (!PUBLIC_TOP.has(decoded) && !TOOL_PATH.test(decoded))
    throw new Error("URL is not a public educational page: " + u.pathname);
  return u.href;
}

function xmlDecode(s) {
  return s.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, entity => {
    const table = {"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'"};
    if (entity in table) return table[entity];
    return String.fromCodePoint(entity[2].toLowerCase() === "x" ? parseInt(entity.slice(3,-1),16) : Number(entity.slice(2,-1)));
  });
}

export function sitemapUrls(xml) {
  if (!/<urlset\b/i.test(xml) || !/<\/urlset>/i.test(xml)) throw new Error("Not a sitemap URL set");
  const entries = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map(m=>publicUrl(xmlDecode(m[1])));
  if (!entries.length) throw new Error("Empty sitemap");
  return [...new Set(entries)];
}

export function selectUrls(live, requested, initial) {
  if (initial) {
    if (requested.trim()) throw new Error("Choose either initial sitemap submission or explicit URLs.");
    return live;
  }
  const wanted = [...new Set(requested.split(/\s+/).filter(Boolean).map(publicUrl))];
  if (!wanted.length) throw new Error("Enter changed public URLs or paths.");
  const allowed = new Set(live);
  for (const url of wanted) if (!allowed.has(url)) throw new Error("URL is not present in live sitemap: " + url);
  return wanted;
}

async function fetchText(url) {
  const res = await fetch(url,{redirect:"error",signal:AbortSignal.timeout(20000),headers:{"cache-control":"no-cache"}});
  if (!res.ok) throw new Error("Cannot verify live resource: " + url + " HTTP " + res.status);
  return res.text();
}

export async function main() {
  const initial = process.env.INDEXNOW_INITIAL === "true";
  const requested = process.env.INDEXNOW_URLS || "";
  const dryRun = process.env.INDEXNOW_DRY_RUN !== "false";
  const publishedKey = await fetchText(KEY_LOCATION);
  if (publishedKey.trim() !== KEY) throw new Error("Live key does not match. Publish the intended Netlify deploy first.");
  const live = sitemapUrls(await fetchText(ORIGIN + "/sitemap.xml"));
  // Refuse to submit URLs not in both the live and checked-out sitemap.
  const local = new Set(sitemapUrls(await readFile(new URL("../sitemap.xml",import.meta.url),"utf8")));
  const selected = selectUrls(live,requested,initial);
  const urls = selected.filter(url => local.has(url));
  if (urls.length !== selected.length) throw new Error("Live and repository sitemap differ for selected URLs; verify production.");
  console.log("Validated " + urls.length + " public production URLs.");
  if (dryRun) { console.log("Dry run: no URLs sent."); console.log(urls.join("\n")); return; }
  for (let i=0;i<urls.length;i+=1000) {
    const batch = urls.slice(i,i+1000);
    const res = await fetch(ENDPOINT,{method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),headers:{"content-type":"application/json; charset=utf-8"},body:JSON.stringify({host:"studylablk.com",key:KEY,keyLocation:KEY_LOCATION,urlList:batch})});
    if (![200,202].includes(res.status)) throw new Error("IndexNow rejected submission: HTTP "+res.status+" "+(await res.text()).slice(0,300));
    console.log("IndexNow accepted "+batch.length+" URLs (HTTP "+res.status+").");
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error=>{console.error(error.message);process.exitCode=1;});
}

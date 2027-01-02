import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Public, indexable HTML only. Keep account pages and application shells out.
const ROOT = process.cwd();
const BASE_URL = "https://studylablk.com/";
const BRAND_LOGO = "/assets/icon/studylab-approved-master.png?v=studylab-20270102-v2";
const BRAND_ICON = "/assets/icon/studylab-icon-192.png?v=studylab-20270102-v2";
const BRAND_TOUCH = "/assets/icon/apple-touch-icon.png?v=studylab-20270102-v2";
const SOCIAL_PREVIEW = "https://studylablk.com/assets/icon/studylab-og-1200x630.jpg?v=studylab-20270102-v2";
const SOCIAL_PREVIEW_ALT = "StudyLab LK, an interactive learning platform for Sri Lankan G.C.E. A/L students.";
const TOP_LEVEL = new Set([
  "index.html", "Audio_Books.html", "Telegram_Channels.html",
  "biology.html", "chemistry.html", "exam-hub.html", "generalenglish.html",
  "generalknowledge.html", "git.html", "study-tools.html", "lesson-packs.html",
  "maths.html", "physics.html", "smk-physics-lessons.html", "study-room-guide.html", "install.html", "login.html", "social.html", "plus.html", "pricing.html", "terms.html", "refund.html", "privacy.html", "simulations.html"
]);
const TOOL_ROOTS = ["tools/Biology", "tools/Maths", "tools/audios", "tools/chemistry", "tools/physics"];
const excludedSegment = /^(?:admin|private|auth|account|profile|test|tests|fixtures|draft|preview|sandbox)(?:[._-]|$)/i;
function escapeHtml(value) {
  return value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");
}
function attribute(tag, name) {
  const match = tag.match(new RegExp("(?:^|\\s)" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))","i"));
  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : "";
}
async function collect(directory) {
  const entries = await readdir(path.join(ROOT,directory),{withFileTypes:true});
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".") || excludedSegment.test(entry.name)) continue;
    const relative = directory + "/" + entry.name;
    if (entry.isDirectory()) files.push(...await collect(relative));
    else if (entry.isFile() && /\.html$/i.test(entry.name)) files.push(relative);
  }
  return files;
}
function publicUrl(relative) {
  return BASE_URL + (relative === "index.html" ? "" : relative.split("/").map(encodeURIComponent).join("/"));
}
function normalizeHead(html, relative) {
  const head = html.match(/<head\b[^>]*>[\s\S]*?<\/head\s*>/i)?.[0];
  if (!head) return null;
  const tokens = /<!--[\s\S]*?-->|<(script|style|title|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>|<(meta|link)\b[^>]*>/gi;
  const tags = [...head.matchAll(tokens)].filter(m => m[2]?.toLowerCase() === "meta").map(m => m[0]);
  if (tags.some(tag => /^(?:robots|googlebot|bingbot)$/i.test(attribute(tag,"name")) && /(?:^|[\s,])(?:noindex|none)(?:$|[\s,])/i.test(attribute(tag,"content")))) return null;
  const canonical = escapeHtml(publicUrl(relative));
  let next = head.replace(/<!-- studylab-public-seo:start -->[\s\S]*?<!-- studylab-public-seo:end -->\r?\n?/gi,"");
  next = next.replace(tokens,(tag,raw,kind) => {
    if (kind?.toLowerCase() === "link" && ["canonical","icon","apple-touch-icon"].some(rel => attribute(tag,"rel").toLowerCase().split(/\s+/).includes(rel))) return "";
    if (kind?.toLowerCase() === "meta" && (
      ["og:url","og:site_name","og:image","og:image:alt"].includes(attribute(tag,"property").toLowerCase()) ||
      ["twitter:image","twitter:image:alt"].includes(attribute(tag,"name").toLowerCase())
    )) return "";
    return tag;
  });
  const metadata = '<!-- studylab-public-seo:start -->\n  <link rel="canonical" href="' + canonical + '">\n  <link rel="icon" type="image/png" sizes="192x192" href="' + BRAND_ICON + '">\n  <link rel="apple-touch-icon" href="' + BRAND_TOUCH + '">\n  <meta property="og:url" content="' + canonical + '">\n  <meta property="og:site_name" content="StudyLab LK">\n  <meta property="og:image" content="' + SOCIAL_PREVIEW + '">\n  <meta property="og:image:alt" content="' + SOCIAL_PREVIEW_ALT + '">\n  <meta name="twitter:image" content="' + SOCIAL_PREVIEW + '">\n  <meta name="twitter:image:alt" content="' + SOCIAL_PREVIEW_ALT + '">\n<!-- studylab-public-seo:end -->\n';
  next = next.replace(/<\/head\s*>/i, closing => metadata + closing);
  let normalized = html.replace(head,()=>next);
  normalized = normalized.replace(/<img\b[^>]*>/gi, tag => {
    if (!/\bclass=["'][^"']*(?:sl-brand-icon|sl-boot-icon)[^"']*["']/i.test(tag)) return tag;
    return tag.replace(/\bsrc=(["'])[^"']*\1/i, 'src="' + BRAND_LOGO + '"');
  });
  return normalized;
}
const files = [...new Set([...TOP_LEVEL, ...(await Promise.all(TOOL_ROOTS.map(collect))).flat()])].sort();
const urls = [];
for (const relative of files) {
  const filename = path.join(ROOT,relative);
  const html = await readFile(filename,"utf8");
  const normalized = normalizeHead(html,relative);
  if (normalized === null) continue;
  if (html !== normalized) await writeFile(filename,normalized,"utf8");
  const imageTags = normalized.matchAll(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>|(<img\s+data-sitemap-image\s+[^>]*>)/gi);
  const images = new Set();
  for (const [, , tag] of imageTags) {
    if (!tag) continue;
    const src = attribute(tag, "src");
    if (!/^\/assets\/images\/[a-z0-9-]+\.(?:jpg|png|webp)$/.test(src) || !attribute(tag, "alt").trim()) {
      throw new Error("Invalid public sitemap image in " + relative + ": " + src);
    }
    await readFile(path.join(ROOT, src.slice(1)));
    images.add(new URL(src, BASE_URL).href);
  }
  const imageEntries = [...images].map(src => "<image:image><image:loc>" + escapeHtml(src) + "</image:loc></image:image>").join("");
  urls.push("  <url><loc>" + escapeHtml(publicUrl(relative)) + "</loc>" + imageEntries + "</url>");
}
await writeFile(path.join(ROOT,"sitemap.xml"),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'+urls.join("\n")+"\n</urlset>\n","utf8");
console.log("Generated public sitemap and canonical metadata for "+urls.length+" HTML URLs.");

import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Public, indexable HTML only. Keep account pages and application shells out.
const ROOT = process.cwd();
const BASE_URL = "https://studylablk.com/";
const TOP_LEVEL = new Set([
  "index.html", "Audio_Books.html", "Telegram_Channels.html",
  "biology.html", "chemistry.html", "exam-hub.html", "generalenglish.html",
  "generalknowledge.html", "git.html", "study-tools.html", "lesson-packs.html",
  "maths.html", "physics.html", "smk-physics-lessons.html", "study-room-guide.html"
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
  const tags = [...head.matchAll(/<meta\b[^>]*>/gi)].map(m=>m[0]);
  if (tags.some(tag => /^(?:robots|googlebot|bingbot)$/i.test(attribute(tag,"name")) && /(?:^|[\s,])(?:noindex|none)(?:$|[\s,])/i.test(attribute(tag,"content")))) return null;
  const canonical = escapeHtml(publicUrl(relative));
  let next = head.replace(/<link\b[^>]*>/gi, tag => attribute(tag,"rel").toLowerCase().split(/\s+/).includes("canonical") ? "" : tag);
  next = next.replace(/<meta\b[^>]*>/gi, tag => ["og:url","og:site_name"].includes(attribute(tag,"property").toLowerCase()) ? "" : tag);
  next = next.replace(/<\/head\s*>/i, '  <link rel="canonical" href="' + canonical + '">\n  <meta property="og:url" content="' + canonical + '">\n  <meta property="og:site_name" content="StudyLab LK">\n</head>');
  return html.replace(head,()=>next);
}
const files = [...new Set([...TOP_LEVEL, ...(await Promise.all(TOOL_ROOTS.map(collect))).flat()])].sort();
const urls = [];
for (const relative of files) {
  const filename = path.join(ROOT,relative);
  const html = await readFile(filename,"utf8");
  const normalized = normalizeHead(html,relative);
  if (normalized === null) continue;
  if (html !== normalized) await writeFile(filename,normalized,"utf8");
  urls.push("  <url><loc>" + escapeHtml(publicUrl(relative)) + "</loc></url>");
}
await writeFile(path.join(ROOT,"sitemap.xml"),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.join("\n")+"\n</urlset>\n","utf8");
console.log("Generated public sitemap and canonical metadata for "+urls.length+" HTML URLs.");

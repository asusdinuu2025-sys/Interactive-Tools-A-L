/* Validate the exported icons and keep page-specific favicon links current. */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const version = 'studylab-20270102-v2';
const masterIcon = '/assets/icon/studylab-icon-192.png?v=' + version;
const touchIcon = '/assets/icon/apple-touch-icon.png?v=' + version;
const main = 'studylab-favicon';
const byPage = new Map([
  ['study-room.html', 'studylab-live-study-room'],
  ['study-room-mini.html', 'studylab-study-timer'],
  ['exam-hub.html', 'studylab-papers-lessons'],
  ['lesson-packs.html', 'studylab-papers-lessons'],
  ['smk-physics-lessons.html', 'studylab-papers-lessons'],
  ['generalenglish.html', 'studylab-papers-lessons'],
  ['generalknowledge.html', 'studylab-papers-lessons'],
  ['git.html', 'studylab-papers-lessons']
]);

const generated = /<!-- StudyLab favicons -->[\s\S]*?<!-- \/StudyLab favicons -->/;
const legacy = /<link\b(?=[^>]*\brel="icon")(?=[^>]*\bhref="\/?assets\/icon\/studylab-(?:pwa|favicon)\.svg(?:\?[^"]*)?")[^>]*>/i;
const extraPages = new Set(['study-room-mini.html', 'simulation-viewer.html']);
// Preserve the stable single brand icon on public search landing pages.
const publicEntries = new Set(['index.html','login.html','social.html','plus.html','simulations.html','install.html','study-room-guide.html']);

function stampIcons(page, html) {
  let next = html.replace(generated, '');
  next = next.replace(/<link\b(?=[^>]*\brel=["'](?:shortcut\s+)?icon["'])[^>]*>\s*/gi, '');
  next = next.replace(/<link\b(?=[^>]*\brel=["']apple-touch-icon["'])[^>]*>\s*/gi, '');
  const icons = [
    '<!-- StudyLab favicons -->',
    '<link rel="icon" type="image/png" sizes="1024x1024" href="' + masterIcon + '">',
    '<link rel="apple-touch-icon" href="' + touchIcon + '">',
    '<!-- /StudyLab favicons -->'
  ].join('\n  ');
  next = next.replace(/<\/head\s*>/i, icons + '\n</head>');
  return next.replace(/href=["']\/?manifest\.json(?:\?[^"']*)?["']/g,
    'href="manifest.json?v=' + version + '"');
}

const root = process.cwd();
const iconDir = join(root, 'assets', 'icon');
const variantNames = new Set(byPage.values());
const pngSizes = [
  ['studylab-192.png', 192],
  ['studylab-512.png', 512],
  ['apple-touch-icon.png', 180],
  ['studylab-maskable-512.png', 512],
  ['studylab-32.png', 32],
  ...Array.from(variantNames, stem => [stem + '-32.png', 32])
];
for (const [name, size] of pngSizes) {
  const png = readFileSync(join(iconDir, name));
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
      png.readUInt32BE(16) !== size || png.readUInt32BE(20) !== size) {
    throw new Error('Invalid StudyLab icon format or size: ' + name);
  }
}
for (const stem of [main, 'studylab-pwa', ...variantNames]) {
  if (!existsSync(join(iconDir, stem + '.svg'))) {
    throw new Error('Missing StudyLab icon: ' + stem + '.svg');
  }
}

// Provide the conventional root favicon for crawlers and older browsers.
const icoImages = [32, 192].map(size => ({
  size, data: readFileSync(join(iconDir, 'studylab-' + size + '.png'))
}));
const icoHeader = Buffer.alloc(6 + 16 * icoImages.length);
icoHeader.writeUInt16LE(1, 2);
icoHeader.writeUInt16LE(icoImages.length, 4);
let offset = icoHeader.length;
for (const [i, image] of icoImages.entries()) {
  const entry = 6 + i * 16;
  icoHeader[entry] = image.size;
  icoHeader[entry + 1] = image.size;
  icoHeader.writeUInt16LE(1, entry + 4);
  icoHeader.writeUInt16LE(32, entry + 6);
  icoHeader.writeUInt32LE(image.data.length, entry + 8);
  icoHeader.writeUInt32LE(offset, entry + 12);
  offset += image.data.length;
}
writeFileSync(join(root, 'favicon.ico'), Buffer.concat([icoHeader, ...icoImages.map(image => image.data)]));

let updated = 0;
for (const page of readdirSync(root).filter(name => name.endsWith('.html'))) {
  const path = join(root, page);
  const original = readFileSync(path, 'utf8');
  const next = stampIcons(page, original);
  if (next === original) continue;
  writeFileSync(path, next);
  updated++;
}
console.log('StudyLab icons verified; ' + updated + ' pages synchronized.');

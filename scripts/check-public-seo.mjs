import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read = p => readFileSync(p,'utf8');
const origin='https://studylablk.com/';
const sitemap=read('sitemap.xml');
const pages=['login.html','social.html','plus.html','simulations.html','install.html','study-room-guide.html','exam-hub.html','lesson-packs.html'];
const home=read('index.html');
for(const page of pages){
  const html=read(page);
  assert.ok(sitemap.includes('<loc>'+origin+page+'</loc>'),page+' absent from sitemap');
  assert.ok(home.includes('href="/'+page+'"'),page+' absent from home links');
  assert.ok(html.includes(origin+page),page+' missing canonical URL');
  assert.ok(!/<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html),page+' noindex');
  assert.ok(/<title>[^<]+<\/title>/i.test(html),page+' missing title');
  if(['login.html','social.html','plus.html','simulations.html','install.html','study-room-guide.html'].includes(page)){
    for(const [,href] of html.matchAll(/<a\b[^>]*href="(\/[^"#?]+)(?:[?#][^"]*)?"/gi)){
      assert.ok(existsSync(decodeURIComponent(href.slice(1))),page+' broken local link: '+href);
    }
  }
}
for(const privatePage of ['admin.html','study-room.html','study-room-mini.html']){
  assert.ok(!sitemap.includes('<loc>'+origin+privatePage+'</loc>'),privatePage+' in sitemap');
  assert.match(read(privatePage),/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i);
}
const homeIcons = [...home.matchAll(/<link\b[^>]*\brel="(?:shortcut )?icon"[^>]*>/gi)].map(match => match[0]);
assert.deepEqual(homeIcons, ['<link rel="icon" type="image/png" sizes="192x192" href="/assets/icon/studylab-192.png">']);
assert.match(home, /<link rel="canonical" href="https:\/\/studylablk\.com\/">/);
assert.match(read('robots.txt'), /^Sitemap: https:\/\/studylablk\.com\/sitemap\.xml$/m);
const ico=readFileSync('favicon.ico');
assert.equal(ico.readUInt16LE(2),1);
assert.ok(ico.readUInt16LE(4)>0);
const png=readFileSync('assets/icon/studylab-192.png');
assert.equal(png.readUInt32BE(16),192);assert.equal(png.readUInt32BE(20),192);
const previewPath = '/assets/images/studylab-pendulum-lab.png';
const preview = readFileSync(previewPath.slice(1));
const simulations = read('simulations.html');
assert.equal(preview.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
assert.equal(preview.readUInt32BE(16), 1440);
assert.equal(preview.readUInt32BE(20), 1000);
assert.ok(simulations.includes('<img src="' + previewPath + '" alt="'));
assert.ok(simulations.includes('property="og:image" content="' + new URL(previewPath, origin).href + '"'));
assert.ok(sitemap.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'));
assert.ok(sitemap.includes('<loc>' + origin + 'simulations.html</loc><image:image><image:loc>' +
  new URL(previewPath, origin).href + '</image:loc></image:image>'));
console.log('Public sitemap, navigation, canonical metadata, icons, simulation preview and private indexing rules verified.');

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
assert.ok(home.includes('href="/assets/icon/studylab-192.png"'));
const ico=readFileSync('favicon.ico');
assert.equal(ico.readUInt16LE(2),1);
assert.ok(ico.readUInt16LE(4)>0);
const png=readFileSync('assets/icon/studylab-192.png');
assert.equal(png.readUInt32BE(16),192);assert.equal(png.readUInt32BE(20),192);
console.log('Public entry sitemap, navigation, canonical metadata, icons and private indexing rules verified.');

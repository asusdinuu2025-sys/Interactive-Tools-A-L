import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read = p => readFileSync(p,'utf8');
const origin='https://studylablk.com/';
const sitemap=read('sitemap.xml');
const pages=['login.html','social.html','plus.html','pricing.html','terms.html','refund.html','privacy.html','simulations.html','install.html','study-room-guide.html','exam-hub.html','lesson-packs.html'];
const home=read('index.html');
for(const page of pages){
  const html=read(page);
  assert.ok(sitemap.includes('<loc>'+origin+page+'</loc>'),page+' absent from sitemap');
  assert.ok(home.includes('href="/'+page+'"'),page+' absent from home links');
  assert.ok(html.includes(origin+page),page+' missing canonical URL');
  assert.ok(!/<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html),page+' noindex');
  assert.ok(/<title>[^<]+<\/title>/i.test(html),page+' missing title');
  if(['login.html','social.html','plus.html','pricing.html','terms.html','refund.html','privacy.html','simulations.html','install.html','study-room-guide.html'].includes(page)){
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
assert.deepEqual(homeIcons, ['<link rel="icon" type="image/png" sizes="1024x1024" href="/assets/icon/studylab-approved-master.png?v=studylab-20270102-v2">']);
assert.match(home, /<link rel="canonical" href="https:\/\/studylablk\.com\/">/);
assert.match(read('robots.txt'), /^Sitemap: https:\/\/studylablk\.com\/sitemap\.xml$/m);
const ico=readFileSync('favicon.ico');
assert.equal(ico.readUInt16LE(2),1);
assert.ok(ico.readUInt16LE(4)>0);
const png=readFileSync('assets/icon/studylab-approved-master.png');
assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
assert.equal(png.readUInt32BE(16),1024);assert.equal(png.readUInt32BE(20),1024);
const socialPreview=readFileSync('assets/icon/studylab-og-1200x630.jpg');
assert.equal(socialPreview[0],0xff);assert.equal(socialPreview[1],0xd8);
const previewPath = '/assets/images/studylab-pendulum-lab.png';
const preview = readFileSync(previewPath.slice(1));
assert.equal(preview.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
assert.equal(preview.readUInt32BE(16), 1440);
assert.equal(preview.readUInt32BE(20), 1000);
assert.ok(sitemap.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'));
for (const page of ['exam-hub.html', 'install.html', 'lesson-packs.html', 'plus.html',
  'simulations.html', 'social.html', 'study-room-guide.html', 'study-tools.html', 'Telegram_Channels.html']) {
  const html = read(page);
  const pageEntry = sitemap.split('\n').find(line => line.includes('<loc>' + origin + page + '</loc>'));
  assert.ok(pageEntry, page + ' missing from sitemap');
  const images = [...html.matchAll(/<img data-sitemap-image src="([^"]+)" alt="([^"]+)" width="\d+" height="\d+"/g)];
  assert.ok(images.length > 0, page + ' missing a crawlable image with alt text and dimensions');
  const imageUrls = images.map(([, src]) => {
    assert.ok(existsSync(src.slice(1)), page + ' missing image file: ' + src);
    return new URL(src, origin).href;
  });
  assert.deepEqual([...pageEntry.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map(match => match[1]), imageUrls);
  assert.ok(html.includes('property="og:image" content="https://studylablk.com/assets/icon/studylab-og-1200x630.jpg?v=studylab-20270102-v2"'), page + ' missing shared v2 social preview');
  assert.ok(html.includes('name="twitter:image" content="https://studylablk.com/assets/icon/studylab-og-1200x630.jpg?v=studylab-20270102-v2"'), page + ' missing shared v2 Twitter preview');
}
for(const page of ['index.html','pricing.html','terms.html','refund.html','privacy.html','plus.html']){
  const footer=read(page).match(/<footer\b[^>]*>[\s\S]*?<\/footer>/i)?.[0] || '';
  assert.ok(footer.includes('href="/pricing.html#contact">Contact &amp; Support</a>'), page+' missing footer support link');
  assert.ok(footer.includes('StudyLab LK &copy; 2026. All Rights Reserved.'),page+' missing copyright notice');
}
const pricing=read('pricing.html');
for(const page of ['terms.html','refund.html','privacy.html']){
  assert.ok(pricing.includes('href="/'+page+'"'),page+' absent from public pricing');
  assert.match(read(page),/Proposed policy for review/);
  assert.ok(!/studylab-account\.js|payhere-test|<form\b/i.test(read(page)),page+' must be public and informational');
}
for(const [months,amount] of [[1,199],[3,499],[12,1799]]){
  assert.match(read('assets/js/studylab-plus.js'),new RegExp('months:'+months+',price:'+amount+','));
  assert.ok(pricing.includes('data-months="'+months+'" data-price="'+amount+'"'), 'Public membership price mismatch');
}
for(const amount of [499,999,1499])assert.ok(pricing.includes('data-price="'+amount+'"'),'Public ad price missing');
assert.ok(!/studylab-account\.js|payhere-test|<form\b/i.test(pricing),'Pricing must not require an account or accept payment');
assert.match(pricing,/No login required/i);
console.log('Public sitemap, navigation, canonical metadata, unified v2 branding, social previews, pricing and private indexing rules verified.');

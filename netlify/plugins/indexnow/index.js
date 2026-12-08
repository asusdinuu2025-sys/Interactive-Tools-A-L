const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const origin = 'https://studylablk.com';
const key = 'a4ebe77c7a584bd793e05769d3cb2d25';
const keyFile = key + '.txt';
const keyLocation = origin + '/' + keyFile;

function publicUrl(file) {
  return origin + '/' + (file === 'index.html' ? '' : file.split('/').map(encodeURIComponent).join('/'));
}
function changedPublicUrls(files, sitemap) {
  const allowed = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replaceAll('&amp;', '&')));
  const urls = files.filter(f => /\.html$/i.test(f)).map(publicUrl);
  if (files.includes('scripts/sync-brand-icons.mjs')) urls.push(origin + '/');
  // Changes to the shared public entry routes and styles affect the linked guides.
  if (files.includes('assets/js/studylab-auth-gateway.js') || files.includes('assets/css/public-entry.css')) {
    urls.push(...['login.html','plus.html','social.html','simulations.html'].map(p => origin + '/' + p));
  }
  // First installation of IndexNow: notify only the homepage and SEO guides.
  if (files.includes(keyFile)) urls.push(origin + '/', origin + '/study-room-guide.html', origin + '/install.html');
  return [...new Set(urls)].filter(u => allowed.has(u));
}
async function onSuccess({ constants }) {
  if (process.env.CONTEXT !== 'production') return;
  const previous = process.env.CACHED_COMMIT_REF;
  const current = process.env.COMMIT_REF;
  if (!previous || !current || !/^[0-9a-f]{7,64}$/i.test(previous) || !/^[0-9a-f]{7,64}$/i.test(current)) {
    console.log('IndexNow: skipped; no trustworthy previous/current commit pair.');
    return;
  }
  try {
    const files = execFileSync('git', ['diff','--name-only','-z',previous,current], {encoding:'utf8'}).split('\0').filter(Boolean);
    const sitemap = fs.readFileSync(path.join(constants.PUBLISH_DIR, 'sitemap.xml'), 'utf8');
    const urls = changedPublicUrls(files, sitemap);
    if (!urls.length) { console.log('IndexNow: no changed public HTML URLs.'); return; }
    const verification = await fetch(keyLocation, {signal:AbortSignal.timeout(10000),redirect:'error',cache:'no-store'});
    if (!verification.ok || (await verification.text()).trim() !== key) {
      console.warn('IndexNow: live verification file unavailable; no submission sent.');
      return;
    }
    // Confirm changed pages are served before notifying search engines.
    const ready = [];
    for (let i=0;i<urls.length;i+=8) {
      const results = await Promise.all(urls.slice(i,i+8).map(async url => {
        try {
          const res = await fetch(url,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(5000)});
          return res.ok && (res.headers.get('content-type')||'').includes('text/html') ? url : null;
        } catch { return null; }
      }));
      ready.push(...results.filter(Boolean));
    }
    if (!ready.length) { console.warn('IndexNow: no changed pages verified on production.'); return; }
    for(let i=0;i<ready.length;i+=100) {
      const response = await fetch('https://api.indexnow.org/indexnow', {
        method:'POST', headers:{'Content-Type':'application/json; charset=utf-8'},
        body:JSON.stringify({host:'studylablk.com',key,keyLocation,urlList:ready.slice(i,i+100)}),
        signal:AbortSignal.timeout(15000)
      });
      console.log('IndexNow:', response.status, response.status===200?'submitted':response.status===202?'received; key validation pending':'submission not accepted');
    }
  } catch (error) {
    // SEO notification failure must never break a production release.
    console.warn('IndexNow: notification skipped or failed:', error.message);
  }
}
module.exports = { onSuccess };

import test from "node:test";
import assert from "node:assert/strict";
import { publicUrl, sitemapUrls, selectUrls } from "./submit-indexnow.mjs";
const home="https://studylablk.com/";
const guide=home+"study-room-guide.html";
test("accepts production homepage, guide and encoded public tool",()=>{
  assert.equal(publicUrl("/"),home);
  assert.equal(publicUrl(guide),guide);
  assert.equal(publicUrl("/tools/Maths/Complex%20Numbers.html"),home+"tools/Maths/Complex%20Numbers.html");
});
test("rejects other hosts, private paths, query, hash, credentials and traversal",()=>{
  for (const url of ["https://studylablk.netlify.app/","https://deploy-preview-143--studylablk.netlify.app/","https://www.studylablk.com/","/admin.html","/study-room.html","/study-room-mini.html","/tools/Maths/private.html","/tools/Maths/%2e%2e/admin.html","/tools/Maths/a.html?x=1","/#timer","https://x@studylablk.com/","/tools/Maths/foo%5cbar.html"]) assert.throws(()=>publicUrl(url),url);
});
test("parses and deduplicates sitemap; refuses invalid entries",()=>{
  assert.deepEqual(sitemapUrls("<urlset><url><loc>"+home+"</loc></url><url><loc>"+home+"</loc></url><url><loc>"+guide+"</loc></url></urlset>"),[home,guide]);
  assert.throws(()=>sitemapUrls("<urlset><url><loc>"+home+"admin.html</loc></url></urlset>"));
  assert.throws(()=>sitemapUrls("<html></html>"));
});
test("initial submission or changed URLs, constrained by live sitemap",()=>{
  assert.deepEqual(selectUrls([home,guide],"",true),[home,guide]);
  assert.deepEqual(selectUrls([home,guide],"/study-room-guide.html\n/study-room-guide.html",false),[guide]);
  assert.throws(()=>selectUrls([home,guide],"/maths.html",false));
  assert.throws(()=>selectUrls([home,guide],"",false));
  assert.throws(()=>selectUrls([home,guide],"/",true));
});

test("public entry pages are eligible, account app shells stay excluded",()=>{
  for(const p of ["login","social","plus","simulations","install"])assert.equal(publicUrl("/"+p+".html"),home+p+".html");
  assert.throws(()=>publicUrl("/study-room.html"));
});

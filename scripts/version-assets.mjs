/* Deployment-only content fingerprints. Preserve manual version prefixes,
   URL paths, order, attributes, and existing content-hashed CSS bundles. */
import { readFileSync,writeFileSync,readdirSync,existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve,relative,dirname } from 'node:path';
const root=process.cwd();
const dependencies=['studylab-phone.css','studylab-phone-learn.css','studylab-tablet.css','studylab-phone-social.css'];
const hashes=new Map();
function digest(file){
  if(hashes.has(file))return hashes.get(file);
  const hash=createHash('sha256').update(readFileSync(file));
  if(file===resolve(root,'assets/js/studylab-layout.js')){
    for(const name of dependencies){
      const css=resolve(root,'assets/css',name);
      if(!existsSync(css))throw Error('Missing layout dependency '+name);
      hash.update(name).update(readFileSync(css));
    }
  }
  const value=hash.digest('hex').slice(0,16);hashes.set(file,value);return value;
}
const pages=readdirSync(root).filter(x=>x.endsWith('.html')).map(x=>resolve(root,x));
const tools=resolve(root,'tools');
if(existsSync(tools))for(const name of readdirSync(tools,{recursive:true}))if(name.endsWith('.html'))pages.push(resolve(tools,name));
let count=0;
for(const page of pages){
  const source=readFileSync(page,'utf8');
  const next=source.replace(/<(?:script|link)\b[^>]*>/gi,tag=>{
    const script=/^<script\b/i.test(tag);
    if(!script&&!/\brel\s*=\s*["']stylesheet["']/i.test(tag))return tag;
    const attr=script?'src':'href',pattern=new RegExp('(\\b'+attr+'\\s*=\\s*)(["\'])([^"\']+)\\2','i');
    return tag.replace(pattern,(all,lead,quote,value)=>{
      const url=value.replace(/&amp;/g,'&');
      if(/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(url))return all;
      const [pathAndQuery,fragment='']=url.split('#',2);
      const [path,query='']=pathAndQuery.split('?',2);
      const file=path.startsWith('/')?resolve(root,'.'+path):resolve(dirname(page),path);
      const rel=relative(root,file).replaceAll('\\','/');
      if(!/^assets\/(?:js\/[^/]+\.js|css\/[^/]+\.css)$/.test(rel)||!existsSync(file)||/\/sl-bundle-[a-f0-9]+\.css$/.test(rel))return all;
      const params=query.split('&').filter(x=>x&&!x.startsWith('rev='));
      params.push('rev='+digest(file));
      const updated=path+'?'+params.join('&amp;')+(fragment?'#'+fragment:'');
      count++;return lead+quote+updated+quote;
    });
  });
  if(next!==source)writeFileSync(page,next);
}
console.log('Content-fingerprinted '+count+' local script/style references.');

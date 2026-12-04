/* Startup layout selector regression; no network, browser or live data required.
   Run: node scripts/studylab-viewport-selection-tests.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const scripts = ['tablet', 'phone'].map(name => fs.readFileSync('assets/js/studylab-' + name + '-device.js', 'utf8'));
const desktop = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0';
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) Mobile/15E148';
const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/18 Safari/605.1.15';
function select({w,h,ua=desktop,touch=0,screenWidth=1920,screenHeight=1080,preview='',hasMeta=true}) {
  const root = {dataset:{},clientWidth:w,clientHeight:h,
    removeAttribute(key) { if (key==='data-sl-tablet') delete this.dataset.slTablet; }};
  const links=[];
  const viewport={content:'width=device-width, initial-scale=1'};
  const stored = new Map();
  const host=preview?'deploy-preview-139--studylablk.netlify.app':'studylablk.netlify.app';
  const context = vm.createContext({
    document: {documentElement:root,currentScript:{src:'https://'+host+'/assets/js/selector.js'},
      head:{append(node){links.push(node.href);}},
      createElement(){return {setAttribute(){}};},
      querySelector(){return hasMeta?viewport:null;}},
    location:{hostname:host,search:preview,pathname:'/index.html'},
    navigator:{userAgent:ua,maxTouchPoints:touch},
    screen:{width:screenWidth,height:screenHeight},
    window:{innerWidth:w,innerHeight:h},
    matchMedia:()=>({matches:touch>0}),
    sessionStorage:{getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},
    URL,URLSearchParams
  });
  for(const script of scripts) vm.runInContext(script, context);
  assert.ok(!(root.dataset.slPhone && root.dataset.slTablet),'phone and tablet must not be active together');
  if(root.dataset.slPhone) assert.ok(links.some(v=>v.includes('studylab-phone.css')));
  if(root.dataset.slTablet) assert.ok(links.some(v=>v.includes('studylab-tablet.css')));
  return root.dataset.slPhone?'phone':root.dataset.slTablet?'tablet':'computer';
}
for(const [w,h,expected] of [
  [320,640,'phone'],[390,844,'phone'],[844,390,'phone'],
  [599,900,'phone'],[600,900,'tablet'],[744,1133,'tablet'],
  [820,1180,'tablet'],[1023,800,'tablet'],[1024,800,'computer'],
  [1366,768,'computer'],[1920,1080,'computer']
]) assert.equal(select({w,h}),expected,w+'x'+h);
assert.equal(select({w:844,h:390,ua:iphone,touch:5,screenWidth:390,screenHeight:844}),'phone');
assert.equal(select({w:1180,h:820,ua:ipad,touch:5,screenWidth:820,screenHeight:1180}),'tablet');
assert.equal(select({w:390,h:844,preview:'?view=tablet'}),'tablet');
assert.equal(select({w:1920,h:1080,preview:'?view=phone'}),'phone');
assert.equal(select({w:980,h:1200,hasMeta:false}),'computer');
console.log('PASS: startup phone/tablet viewport selection and preview overrides');

// Offline decoding and loading of every runtime image, font and sound.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const root=path.resolve(__dirname,'..');
 const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_CHANNEL?{channel:process.env.TEST_BROWSER_CHANNEL}:{})});
 try {
  const context=await browser.newContext({offline:true}),page=await context.newPage(),errors=[],remote=[],failed=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});page.on('requestfailed',r=>failed.push(r.url()));
  await page.goto(pathToFileURL(path.join(root,'index.html')).href);
  const assets=[...new Set(fs.readdirSync(path.join(root,'js')).filter(n=>n.endsWith('.js')).flatMap(name=>[...fs.readFileSync(path.join(root,'js',name),'utf8').matchAll(/['"]((?:assets|audio)\/[^'"]+\.(?:png|mp3|wav))['"]/g)].map(m=>m[1])))];
  const loaded=await page.evaluate(async assets=>{
    await document.fonts.ready;
    await Promise.all([document.fonts.load('800 40px "TM Display"'),document.fonts.load('italic 800 40px "TM Display"'),document.fonts.load('600 20px "TM Text"')]);
    const images=[],sounds=[];
    for(const src of assets){
      if(src.endsWith('.png')){const i=new Image();i.src=src;await i.decode();images.push([src,i.naturalWidth,i.naturalHeight]);}
      else {const a=new Audio();await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(src+': timeout')),10000);a.onloadedmetadata=()=>{clearTimeout(timer);resolve();};a.onerror=()=>{clearTimeout(timer);reject(Error(src+': decode failed'));};a.preload='auto';a.src=src;a.load();});sounds.push([src,a.duration]);}
    }
    return {images,sounds,fonts:[...document.fonts].map(f=>({family:f.family,status:f.status}))};
  },assets);
  assert.ok(loaded.images.length>=10);assert.equal(loaded.sounds.length,2);assert.ok(loaded.sounds.every(([,d])=>d>0));
  assert.equal(loaded.fonts.filter(f=>f.status==='loaded').length,3);assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);assert.deepEqual(failed,[]);
  console.log('PASS offline file://:',loaded.images.length,'images,',loaded.fonts.length,'fonts and',loaded.sounds.length,'audio files decoded; no missing requests or runtime errors');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

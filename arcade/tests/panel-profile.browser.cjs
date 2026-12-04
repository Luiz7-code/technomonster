// Confirmed portable profile, tested through the real adapter without overrides.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const root=path.resolve(__dirname,'../..'),sandbox={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'arcade/arcade-config.js'),'utf8'),sandbox);
 const p=JSON.parse(JSON.stringify(sandbox.window.TECHNOMONSTER_ARCADE_CONFIG));
 assert.deepEqual(['K1','K2','K3','K4','L1'].map(k=>p.bindings[k].index),[0,1,2,3,6]);
 assert.deepEqual(['UP','DOWN','LEFT','RIGHT'].map(k=>[p.bindings[k].index,p.bindings[k].sign]),[[1,-1],[1,1],[0,-1],[0,1]]);
 const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_CHANNEL?{channel:process.env.TEST_BROWSER_CHANNEL}:{})});
 try{
  const context=await browser.newContext({offline:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(p=>{window.pad={index:0,id:p.device.id,connected:true,mapping:'',buttons:Array.from({length:p.device.buttons},()=>({pressed:false,value:0})),axes:[...p.neutral]};Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});},p);
  await page.goto(pathToFileURL(path.join(root,'index.html')).href);
  await page.evaluate(()=>{tutorialChoice.answered=true;gameState='MENU';titleUI.pending=null;menuOption=0;});await page.waitForFunction(()=>ArcadeGame.ready);
  assert.equal(await page.evaluate(()=>ArcadeGame.profileSource),'Arquivo permanente');
  async function button(i){await page.waitForFunction(()=>ArcadeGame.ready);await page.evaluate(i=>pad.buttons[i].pressed=true,i);await page.waitForTimeout(70);await page.evaluate(i=>pad.buttons[i].pressed=false,i);await page.waitForTimeout(70);}
  async function axes(x,y){await page.evaluate(({x,y})=>{pad.axes[0]=x;pad.axes[1]=y;},{x,y});await page.waitForTimeout(70);const keys=await page.evaluate(()=>ArcadeGame.lastState.keys);await page.evaluate(n=>{pad.axes[0]=n;pad.axes[1]=n;},p.neutral[0]);await page.waitForTimeout(70);return keys;}
  await axes(p.neutral[0],1);assert.equal(await page.evaluate(()=>menuOption),1);
  await axes(p.neutral[0],-1);assert.equal(await page.evaluate(()=>menuOption),0);
  await button(1);await page.waitForFunction(()=>gameState==='NICKNAME'&&ArcadeGame.ready);
  await axes(1,p.neutral[1]);assert.equal(await page.evaluate(()=>kbCol),1);
  await axes(-1,p.neutral[1]);assert.equal(await page.evaluate(()=>kbCol),0);
  const diagonal=await axes(1,1);assert.ok(diagonal.RIGHT&&diagonal.DOWN&&!diagonal.UP&&!diagonal.LEFT);
  await page.evaluate(()=>{resetGame();gameState='PLAYING';tutorial.active=false;updateWorld=()=>{};player.jumpCount=0;});await page.waitForFunction(()=>ArcadeGame.ready);
  await button(6);assert.equal(await page.evaluate(()=>player.jumpCount),1);await button(6);assert.equal(await page.evaluate(()=>player.jumpCount),2);
  await axes(-1,-1);assert.equal(await page.evaluate(()=>player.jumpCount),2);
  await button(1);assert.equal(await page.evaluate(()=>gameState),'PAUSED');await button(1);assert.equal(await page.evaluate(()=>gameState),'PLAYING');
  assert.equal(await page.evaluate(()=>ArcadeGame.externalReturn.enabled),false);assert.deepEqual(errors,[]);
  await page.reload();await page.waitForFunction(()=>window.ArcadeGame);assert.equal(await page.evaluate(()=>ArcadeGame.profile.bindings.L1.index),6);
  console.log('PASS shipped profile, exact measured wiring, axis navigation/diagonals, B6 double jump, joystick menu-only, B1 pause/resume, reload and offline');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

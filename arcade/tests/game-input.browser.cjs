// Development only: real game + Gamepad API injection. Never a physical test.
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'../..');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_CHANNEL?{channel:process.env.TEST_BROWSER_CHANNEL}:{})});
 try{
  const context=await browser.newContext({offline:true,viewport:{width:1280,height:720},acceptDownloads:true});
  const page=await context.newPage(),errors=[],network=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
  await page.addInitScript(()=>{
   window.testPad={index:0,id:'Generic USB Joystick (Vendor: 0079 Product: 0006)',mapping:'',connected:true,buttons:Array.from({length:12},()=>({pressed:false,value:0})),axes:[0,0,0,0,0,0,0,0,0,3.285714]};
   Object.defineProperty(navigator,'getGamepads',{value:()=>testPad.connected?[testPad]:[]});
  });
  await page.goto(pathToFileURL(path.join(root,'arcade/calibration.html')).href);
  await page.locator('#arcade-device option').waitFor({state:'attached'});
  await page.locator('#arcade-neutral').click();await page.waitForFunction(()=>document.querySelector('#arcade-status').textContent.includes('Repouso registrado'));
  async function button(index,pressed){await page.evaluate(({index,pressed})=>{testPad.buttons[index]={pressed,value:pressed?1:0};},{index,pressed});await page.waitForTimeout(70);}
  for(let i=0;i<4;i++){
   await page.locator(`[data-command="K${i+1}"]`).click();await page.waitForTimeout(260);
   await button(i,true);await page.waitForTimeout(240);await button(i,false);
   await page.waitForFunction(({i})=>document.querySelector('#arcade-binding-K'+(i+1)).textContent==='B'+i,{i});
  }
  assert.match(await page.locator('#arcade-binding-L1').textContent(),/Não configurado/);
  const downloadPromise=page.waitForEvent('download');await page.locator('#arcade-json').click();const download=await downloadPromise;
  const fs=require('node:fs'),profile=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(profile.neutral[9],3.285714);assert.equal(profile.bindings.L1,null);
  const jsDownloadPromise=page.waitForEvent('download');await page.locator('#arcade-js').click();const jsDownload=await jsDownloadPromise;
  const exported={window:{}};require('node:vm').runInNewContext(fs.readFileSync(await jsDownload.path(),'utf8'),exported);
  assert.deepEqual(JSON.parse(JSON.stringify(exported.window.TECHNOMONSTER_ARCADE_CONFIG)),profile);
  await page.goto(pathToFileURL(path.join(root,'index.html')).href+'#arcade-config');
  await page.evaluate(()=>{window.originalHasFocus=document.hasFocus;document.hasFocus=()=>false;});
  await page.locator('#arcade-import').setInputFiles({name:'profile.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(profile))});
  await page.waitForFunction(()=>document.querySelector('#arcade-import-status').textContent.includes('4 de 9'));
  assert.match(await page.locator('#arcade-import-status').textContent(),/profile.json.*Aplicar no jogo/);
  assert.equal(await page.locator('#arcade-import').evaluate(e=>e.files[0].name),'profile.json');
  await page.evaluate(()=>{document.hasFocus=window.originalHasFocus;});
  await page.waitForFunction(()=>document.querySelector('#arcade-status').textContent.includes('importada'));
  await page.locator('#arcade-apply').click();assert.match(await page.locator('#arcade-import-status').textContent(),/aplicada no jogo/);assert.equal(await page.evaluate(()=>ArcadeGame.profile.neutral[9]),3.285714);await page.locator('#arcade-close').click();
  // Avoid automatic intro timeout while testing skip and residual held buttons.
  await page.evaluate(()=>{gameState='INTRO';intro.started=performance.now();});await page.waitForFunction(()=>ArcadeGame.ready);
  await button(1,true);await page.waitForFunction(()=>gameState==='MENU');await page.waitForTimeout(350);
  assert.equal(await page.evaluate(()=>tutorialChoice.answered),false,'Held skip cannot answer the invitation');await button(1,false);await page.waitForFunction(()=>ArcadeGame.ready);
  // Install the remaining five TEST bindings, not claims about physical indices.
  await page.evaluate(()=>{const p=ArcadeGame.profile;p.bindings.L1={type:'button',index:4};for(const [k,index] of [['UP',5],['DOWN',6],['LEFT',7],['RIGHT',8]])p.bindings[k]={type:'button',index};ArcadeGame.configure(p);});await page.waitForFunction(()=>ArcadeGame.ready);
  async function tap(index){await button(index,true);await button(index,false);}
  await tap(8);assert.equal(await page.evaluate(()=>tutorialChoice.option),1);await tap(1);assert.equal(await page.evaluate(()=>tutorialChoice.answered),true);await page.waitForFunction(()=>ArcadeGame.ready);
  await tap(6);assert.equal(await page.evaluate(()=>menuOption),1);await tap(5);assert.equal(await page.evaluate(()=>menuOption),0);
  await tap(1);await page.waitForFunction(()=>gameState==='NICKNAME');await page.waitForFunction(()=>ArcadeGame.ready);
  await tap(8);assert.equal(await page.evaluate(()=>kbCol),1,JSON.stringify(await page.evaluate(()=>({state:gameState,last:ArcadeGame.lastState,error:ArcadeGame.lastError,ready:ArcadeGame.ready}))));await tap(1);assert.ok((await page.evaluate(()=>playerName)).length>0);
  await page.evaluate(()=>{kbRow=vkGrid.findIndex(r=>r.includes('OK'));kbCol=vkGrid[kbRow].indexOf('OK');});await tap(1);await page.waitForFunction(()=>gameState==='START');await page.waitForFunction(()=>ArcadeGame.ready);await tap(1);await page.waitForFunction(()=>gameState==='PLAYING');
  // Freeze only automatic world simulation in the test, keeping real action logic.
  await page.evaluate(()=>{updateWorld=()=>{};player.jumpCount=0;tutorial.active=false;items=[];});await page.waitForFunction(()=>ArcadeGame.ready);
  await button(4,true);assert.equal(await page.evaluate(()=>player.jumpCount),1);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>player.jumpCount),1);await button(4,false);await tap(4);assert.equal(await page.evaluate(()=>player.jumpCount),2);
  await page.evaluate(()=>{player.jumpCount=0;items=[{type:'ELETRONICO',x:player.x+player.width/2,y:player.y+player.height/2}];eWasteInBag=0;});
  await page.evaluate(()=>{testPad.buttons[2].pressed=true;testPad.buttons[4].pressed=true;});await page.waitForTimeout(100);
  assert.equal(await page.evaluate(()=>eWasteInBag),1);assert.equal(await page.evaluate(()=>player.jumpCount),1);await button(2,false);await button(4,false);
  await page.evaluate(()=>{items=[{type:'RECICLAVEL',x:player.x,y:player.y}];scoreBase=0;});await tap(0);assert.equal(await page.evaluate(()=>scoreBase),20);
  await page.evaluate(()=>{items=[{type:'CANTEIRO',x:player.x,y:player.y}];seedsInBag=1;});await tap(3);assert.equal(await page.evaluate(()=>seedsInBag),0);
  const jumps=await page.evaluate(()=>player.jumpCount);await tap(5);assert.equal(await page.evaluate(()=>player.jumpCount),jumps,'Joystick UP must not jump');
  await button(1,true);assert.equal(await page.evaluate(()=>gameState),'PAUSED');await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>gameState),'PAUSED');await button(1,false);await page.waitForFunction(()=>ArcadeGame.ready);await tap(1);assert.equal(await page.evaluate(()=>gameState),'PLAYING');await page.waitForFunction(()=>ArcadeGame.ready);
  await page.evaluate(()=>{testPad.connected=false;dispatchEvent(new Event('gamepaddisconnected'));});await page.waitForTimeout(100);await button(4,true);await page.evaluate(()=>{testPad.connected=true;dispatchEvent(new Event('gamepadconnected'));});await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>player.jumpCount),jumps);await button(4,false);await page.waitForFunction(()=>ArcadeGame.ready);
  await page.evaluate(()=>dispatchEvent(new Event('blur')));await button(4,true);assert.equal(await page.evaluate(()=>player.jumpCount),jumps);await button(4,false);await page.waitForFunction(()=>ArcadeGame.ready);
  // X alone pauses but is no longer the external return gesture.
  await page.evaluate(()=>{const p=ArcadeGame.profile;p.holdMs=400;ArcadeGame.configure(p);window.exitCalls=0;ArcadeGame.externalReturn.handler=()=>exitCalls++;});
  await page.waitForFunction(()=>ArcadeGame.ready);await button(1,true);await page.waitForTimeout(550);
  assert.equal(await page.evaluate(()=>gameState),'PAUSED');assert.equal(await page.evaluate(()=>ArcadeGame.lastState.combo.latched),false);
  await button(1,false);await page.waitForFunction(()=>ArcadeGame.ready);
  // The two-button gesture also works while paused, without selecting anything.
  await page.evaluate(()=>{testPad.buttons[0].pressed=true;testPad.buttons[2].pressed=true;});
  await page.waitForFunction(()=>ArcadeGame.lastState.combo.latched);
  assert.equal(await page.evaluate(()=>exitCalls),0);assert.equal(await page.evaluate(()=>gameState),'PAUSED');
  await button(0,false);await button(2,false);await page.waitForFunction(()=>ArcadeGame.ready);
  await tap(4);assert.equal(await page.evaluate(()=>gameState),'PAUSED','Circle cannot confirm interfaces');
  await tap(1);assert.equal(await page.evaluate(()=>gameState),'PLAYING');await page.waitForFunction(()=>ArcadeGame.ready);
  await page.keyboard.press('p');assert.equal(await page.evaluate(()=>gameState),'PAUSED');await page.keyboard.press('p');assert.equal(await page.evaluate(()=>gameState),'PLAYING');
  await page.mouse.click(1200,25);assert.equal(await page.evaluate(()=>gameState),'PAUSED');
  for(const state of ['GAMEOVER','ECOPONTO_PAUSE','TUTORIAL_COMPLETE']){
   await page.evaluate(state=>{gameState=state;gameOverOption=0;ecopontoOption=0;},state);await page.waitForFunction(()=>ArcadeGame.ready);await tap(8);
   assert.equal(await page.evaluate(state=>state==='GAMEOVER'?gameOverOption:ecopontoOption,state),1);
   // For tutorial completion choose return, not replay.
   if(state==='TUTORIAL_COMPLETE'){await tap(7);}
   await tap(1);await page.waitForFunction(()=>ArcadeGame.ready);assert.equal(await page.evaluate(()=>gameState),state==='ECOPONTO_PAUSE'?'GAMEOVER':'MENU');
  }
  await page.evaluate(()=>{gameState='MENU';menuOption=4;});await page.waitForFunction(()=>ArcadeGame.ready);await tap(1);await page.waitForFunction(()=>gameState==='CREDITS');await page.waitForFunction(()=>ArcadeGame.ready);await tap(1);await page.waitForFunction(()=>gameState==='MENU');
  await page.keyboard.press('F8');assert.ok(await page.locator('dialog').isVisible());await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('#arcade-import').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":99}')});await page.waitForFunction(()=>document.querySelector('#arcade-status').textContent.includes('recusada'));
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.equal(await page.evaluate(()=>ArcadeGame.lastError),null);
  console.log(JSON.stringify({result:'PASS',browser:browser.version(),protocol:'file:',offline:true,physicalHardwareTested:false,checks:'partial guided calibration, JSON import into game, A9, intro/invitation, menu/nickname/start, double jump, collect/store/plant, simultaneous, joystick menu-only, pause, hotplug/focus, keyboard/mouse, Game Over/ecopoint/tutorial completion, credits, invalid import, mobile setup'},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

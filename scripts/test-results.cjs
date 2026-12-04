// Real game over logic and artwork with injected gamepad input; no physical claims.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_CHANNEL?{channel:process.env.TEST_BROWSER_CHANNEL}:{})});
 try{
  const context=await browser.newContext({offline:true,viewport:{width:1280,height:720}}),page=await context.newPage(),errors=[],remote=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});
  await page.addInitScript(()=>{
   window.pad={index:0,id:'Generic USB Joystick',mapping:'',connected:true,buttons:Array.from({length:12},()=>({pressed:false,value:0})),axes:[]};
   Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  });
  const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;await page.goto(url);await page.waitForFunction(()=>lossResultImage.complete&&lossResultImage.naturalWidth>0&&gameOverArtwork.complete&&gameOverArtwork.naturalWidth>0&&ScoreStorage.status().ready);
  await page.evaluate(()=>{
   localStorage.removeItem('techno_monster_scores');localStorage.removeItem('techno_monster_personal_bests');tutorialChoice.answered=true;
   const profile=ArcadeInput.referenceProfile();profile.bindings.RIGHT={type:'button',index:4};ArcadeGame.configure(profile);
   window.drawn=[];const draw=typeText;typeText=(text,...args)=>{drawn.push(String(text));return draw(text,...args);};
  });
  async function tap(i){await page.waitForFunction(()=>ArcadeGame.ready);await page.evaluate(i=>pad.buttons[i].pressed=true,i);await page.waitForTimeout(80);await page.evaluate(i=>pad.buttons[i].pressed=false,i);await page.waitForTimeout(80);}
  async function end(reason,score){
   await page.evaluate(({reason,score})=>{resetGame();playerName='TESTADOR';scoreBase=score;distance=0;gameState=reason==='voluntary'?'ECOPONTO_PAUSE':'PLAYING';if(reason==='voluntary'){ecopontoOption=1;handleGameKey({code:'Enter',key:'Enter',preventDefault(){}});}else{lives=1;items=[{type:'ELETRONICO',x:player.x,y:player.y}];handleGameKey({code:'KeyC',key:'c',preventDefault(){}});}}, {reason,score});
   await page.waitForFunction(()=>gameState==='GAMEOVER'&&gameOverScoresReady);assert.equal(await page.evaluate(()=>gameState),'GAMEOVER');assert.equal(await page.evaluate(()=>gameOverReason),reason);
  }
  await end('voluntary',100);assert.equal(await page.evaluate(()=>gameOverNewRecord),true);
  const first=await page.evaluate(()=>localStorage.getItem('techno_monster_scores'));
  await page.evaluate(()=>{triggerGameOver('voluntary');triggerGameOver();});assert.equal(await page.evaluate(()=>localStorage.getItem('techno_monster_scores')),first);
  await tap(1);assert.equal(await page.evaluate(()=>gameState),'PLAYING');assert.equal(await page.evaluate(()=>gameOverReason),null);
  await end('lives',200);assert.equal(await page.evaluate(()=>gameOverNewRecord),true);assert.equal(await page.evaluate(()=>gameOverPersonalBest),200);
  await tap(4);assert.equal(await page.evaluate(()=>gameOverOption),1);await tap(1);assert.equal(await page.evaluate(()=>gameState),'MENU');
  await end('voluntary',150);assert.equal(await page.evaluate(()=>gameOverNewRecord),false);assert.equal(await page.evaluate(()=>gameOverPersonalBest),200);
  assert.equal(await page.evaluate(()=>getScores().length),3);
  await page.reload();await page.waitForFunction(()=>ScoreStorage.status().ready);assert.equal(await page.evaluate(()=>Math.max(...getScores().filter(s=>s.name==='TESTADOR').map(s=>s.score))),200);
  await end('lives',250);assert.equal(await page.evaluate(()=>gameOverNewRecord),true);
  // Repeated training failures and exits must not save or select a loss variant.
  const records=await page.evaluate(()=>localStorage.getItem('techno_monster_scores'));
  await page.evaluate(()=>{startTutorial();lives=0;triggerGameOver();});assert.equal(await page.evaluate(()=>gameOverReason),null);assert.equal(await page.evaluate(()=>gameState),'PLAYING');
  await page.evaluate(()=>{gameState='ECOPONTO_PAUSE';finishEcopontoRun();});assert.equal(await page.evaluate(()=>gameState),'MENU');assert.equal(await page.evaluate(()=>localStorage.getItem('techno_monster_scores')),records);
  await page.evaluate(()=>{resetGame();gameState='PLAYING';triggerGameOver();});assert.equal(await page.evaluate(()=>gameState),'PLAYING');
  const shots=process.env.RESULT_SCREENSHOTS;if(shots)fs.mkdirSync(shots,{recursive:true});
  for(const [width,height] of [[1280,720],[390,844],[844,390],[1920,1080]]){
   await page.setViewportSize({width,height});
   for(const reason of ['voluntary','lives']){
    await end(reason,reason==='lives'?12346:12345);await page.evaluate(()=>{window.drawn=[];const draw=typeText;if(!window.captureResults){window.captureResults=true;typeText=(text,...args)=>{drawn.push(String(text));return draw(text,...args);};}});await page.waitForTimeout(120);
    await page.waitForFunction(title=>drawn.includes(title),reason==='lives'?'Game Over':'Corrida finalizada!');const text=await page.evaluate(()=>drawn);assert.ok(text.includes(reason==='lives'?'Game Over':'Corrida finalizada!'));assert.ok(text.some(t=>t.includes('RECORDE PESSOAL')));
    assert.ok(await page.evaluate(()=>uiActionButtons('GAMEOVER').every(b=>b.x>=0&&b.y>=0&&b.x+b.w<=canvas.width&&b.y+b.h<=canvas.height)));
    if(reason==='lives')assert.ok(await page.evaluate(()=>{const l=gameOverLayout();return l.buttons.every(b=>l.portrait?b.y>=l.art.y+l.art.h:b.x>=l.art.x+l.art.w*.535);}));
    if(shots)await page.screenshot({path:path.join(shots,`${reason}-${width}.png`)});
   }
  }
  // Mouse hit regions use the same loss layout as drawing.
  const button=await page.evaluate(()=>uiActionButtons('GAMEOVER')[1]);await page.mouse.click(button.x+button.w/2,button.y+button.h/2);assert.equal(await page.evaluate(()=>gameState),'MENU');
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  console.log('PASS voluntary/loss flows, unique score writes, personal records/new records, reload persistence, consecutive variants/reset, tutorial isolation, simulated arcade confirm/menu/restart, pointer hit regions, four resolutions, offline file assets');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

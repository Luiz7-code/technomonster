const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'../..'),url=pathToFileURL(path.join(root,'index.html')).href;
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_CHANNEL?{channel:process.env.TEST_BROWSER_CHANNEL}:{})});
 try{
  const context=await browser.newContext({offline:true,viewport:{width:1280,height:720}}),page=await context.newPage(),errors=[],network=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
  await page.goto(url+'#arcade-config');await page.locator('#arcade-save-browser').click();assert.match(await page.locator('#arcade-save-status').textContent(),/SALVO NESTE NAVEGADOR/);
  await page.reload();assert.equal(await page.evaluate(()=>ArcadeGame.profileSource),'Armazenamento deste navegador');
  await page.close();const reopened=await context.newPage();await reopened.goto(url+'#arcade-config');assert.equal(await reopened.evaluate(()=>ArcadeGame.profileSource),'Armazenamento deste navegador');
  await reopened.evaluate(()=>{window.showDirectoryPicker=undefined;});await reopened.locator('#arcade-save-file').click();assert.match(await reopened.locator('#arcade-save-status').textContent(),/NÃO confirmada/);
  await reopened.evaluate(()=>{window.showDirectoryPicker=async()=>{throw new DOMException('Recusado','NotAllowedError');};});await reopened.locator('#arcade-save-file').click();await reopened.waitForFunction(()=>document.querySelector('#arcade-save-status').textContent.includes('Recusado'));
  await reopened.evaluate(()=>{
    window.savedFiles={'index.html':'TechnoMonster','input-core.js':'core','arcade-config.js':'OLD'};
    const dir={name:'Jogo',async getDirectoryHandle(){return dir;},async getFileHandle(name){return {getFile:async()=>({text:async()=>savedFiles[name]}),createWritable:async()=>{let staged;return {write:async text=>{staged=text;},close:async()=>{savedFiles[name]=staged;},abort:async()=>{}};}};}};
    window.showDirectoryPicker=async()=>dir;
  });
  await reopened.locator('#arcade-save-file').click();await reopened.waitForFunction(()=>document.querySelector('#arcade-save-status').textContent.includes('CONCLUÍDA'));
  const saved=await reopened.evaluate(()=>savedFiles['arcade-config.js']);assert.equal(await reopened.evaluate(()=>savedFiles['arcade-config.js.bak']),'OLD');
  // Reopen an actual local HTML with the saved JS file, without browser storage.
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'tm-profile-'));
  try{
    fs.writeFileSync(path.join(folder,'arcade-config.js'),saved);
    fs.writeFileSync(path.join(folder,'index.html'),`<script src="${pathToFileURL(path.join(root,'arcade/input-core.js')).href}"></script><script src="${pathToFileURL(path.join(root,'arcade/profile-storage.js')).href}"></script><script src="arcade-config.js"></script><script>window.result=ArcadeStorage.load(window.TECHNOMONSTER_ARCADE_CONFIG,null);</script>`);
    const filePage=await context.newPage();await filePage.goto(pathToFileURL(path.join(folder,'index.html')).href);assert.equal(await filePage.evaluate(()=>result.source),'Arquivo permanente');assert.equal(await filePage.evaluate(()=>result.profile.bindings.K1.index),0);await filePage.close();
  }finally{fs.rmSync(folder,{recursive:true,force:true});}
  reopened.on('pageerror',e=>errors.push(e.message));await reopened.locator('#arcade-close').click();
  await reopened.evaluate(()=>{tutorialChoice.answered=true;window.texts=new Set();const original=typeText;typeText=function(text,...args){texts.add(String(text));return original(text,...args);};});
  const initializationPage=await context.newPage();
  await initializationPage.addInitScript(()=>{
    const originalOpen=IDBFactory.prototype.open;
    IDBFactory.prototype.open=function(...args){
      const request=originalOpen.apply(this,args);let onSuccess;
      window.scoreInitializationRequest=request;
      Object.defineProperty(request,'onsuccess',{
        configurable:true,
        get(){return onSuccess;},
        set(handler){
          onSuccess=handler;
          window.releaseScoreInitialization=()=>{if(onSuccess)onSuccess.call(request,{target:request});};
        }
      });
      return request;
    };
  });
  await initializationPage.goto(url+'#arcade-config');await initializationPage.locator('#arcade-close').click();
  await initializationPage.evaluate(()=>{
    window.initializationQueries=[];
    const original=ScoreStorage.getScores;
    ScoreStorage.getScores=()=>{initializationQueries.push(ScoreStorage.status().ready);return original();};
    tutorialChoice.answered=true;gameState='MENU';titleUI.pending=null;menuOption=3;titleActivate(3);
  });
  await initializationPage.waitForFunction(()=>window.scoreInitializationRequest&&window.scoreInitializationRequest.readyState==='done');
  await initializationPage.waitForTimeout(320);
  const initializationWaiting=await initializationPage.evaluate(()=>({
    state:gameState,ready:ScoreStorage.status().ready,queries:[...initializationQueries]
  }));
  assert.equal(initializationWaiting.state,'MENU','RECORDS remains hidden during ScoreStorage initialization');
  assert.equal(initializationWaiting.ready,false,'The test holds ScoreStorage initialization pending');
  assert.deepEqual(initializationWaiting.queries,[],'No cached ranking is queried before initialization completes');
  await initializationPage.evaluate(()=>releaseScoreInitialization());
  await initializationPage.waitForFunction(()=>ScoreStorage.status().ready&&gameState==='RECORDS'&&initializationQueries.length>0);
  const initializationAfter=await initializationPage.evaluate(()=>initializationQueries);
  assert.ok(initializationAfter.every(ready=>ready),'RECORDS only queries scores after initialization');
  await initializationPage.close();
  await reopened.evaluate(()=>ScoreStorage.init());
  const singleFlight=await reopened.evaluate(()=>{const first=ScoreStorage.refresh(),second=ScoreStorage.refresh();return first===second;});
  assert.equal(singleFlight,true,'Concurrent refresh requests share one synchronization');
  await reopened.evaluate(()=>{
    window.recordsSyncReleased=false;window.recordsQueries=[];
    window.originalScoreRefresh=ScoreStorage.refresh;window.originalGetScores=ScoreStorage.getScores;
    ScoreStorage.refresh=()=>new Promise(resolve=>{window.finishRecordsSync=()=>{window.recordsSyncReleased=true;resolve(ScoreStorage.status());};});
    ScoreStorage.getScores=()=>{const name=recordsSyncReleased?'AUTORITATIVO':'DESATUALIZADO';recordsQueries.push(name);return [{name:gameState==='GAMEOVER'?'TESTE':name,score:recordsSyncReleased?900:1}];};
    gameState='MENU';titleUI.pending=null;titleUI.recordsSyncing=false;menuOption=3;titleActivate(3);
  });
  await reopened.waitForTimeout(320);
  const recordsWaiting=await reopened.evaluate(()=>({state:gameState,queries:[...recordsQueries],syncing:titleUI.recordsSyncing}));
  assert.equal(recordsWaiting.state,'MENU','RECORDS remains hidden until storage sync completes');
  assert.deepEqual(recordsWaiting.queries,[],'No cached ranking is queried while sync is pending');
  await reopened.evaluate(()=>finishRecordsSync());
  await reopened.waitForFunction(()=>gameState==='RECORDS'&&recordsQueries.length>0);
  const recordsAfterSync=await reopened.evaluate(()=>({state:gameState,queries:[...recordsQueries]}));
  assert.ok(recordsAfterSync.queries.every(name=>name==='AUTORITATIVO'),'RECORDS only renders the synchronized ranking');
  await reopened.evaluate(()=>{
    ScoreStorage.getScores=window.originalGetScores;
    ScoreStorage.refresh=window.originalScoreRefresh;
    window.recordsSyncReleased=false;window.recordsQueries=[];
    window.originalScoreStatus=ScoreStorage.status;
    ScoreStorage.status=()=>({...window.originalScoreStatus(),ready:false});
    ScoreStorage.refresh=()=>new Promise(resolve=>{window.finishGameOverSync=()=>{window.recordsSyncReleased=true;resolve(window.originalScoreStatus());};});
    ScoreStorage.getScores=()=>{const name=recordsSyncReleased?'AUTORITATIVO':'DESATUALIZADO';recordsQueries.push(name);return [{name:gameState==='GAMEOVER'?'TESTE':name,score:recordsSyncReleased?900:1}];};
    gameState='PLAYING';tutorial.active=false;scoreSaved=false;playerName='TESTE';scoreBase=100;distance=0;lives=0;triggerGameOver();
  });
  await reopened.waitForTimeout(100);
  const gameOverWaiting=await reopened.evaluate(()=>({ready:gameOverScoresReady,queries:[...recordsQueries]}));
  assert.equal(gameOverWaiting.ready,false,'Game Over holds its record list until synchronization completes');
  assert.deepEqual(gameOverWaiting.queries,[],'Game Over does not read the stale ranking while pending');
  await reopened.evaluate(()=>finishGameOverSync());
  await reopened.waitForFunction(()=>gameOverScoresReady&&recordsQueries.length>0);
  const gameOverAfterSync=await reopened.evaluate(()=>({
    queries:[...recordsQueries],best:gameOverPersonalBest,isNewRecord:gameOverNewRecord
  }));
  assert.ok(gameOverAfterSync.queries.every(name=>name==='AUTORITATIVO'),'Game Over only renders the synchronized ranking');
  assert.equal(gameOverAfterSync.best,900,'Game Over personal best uses the synchronized prior score');
  assert.equal(gameOverAfterSync.isNewRecord,false,'Game Over does not announce a record against stale scores');
  await reopened.evaluate(()=>{
    ScoreStorage.getScores=window.originalGetScores;
    ScoreStorage.refresh=window.originalScoreRefresh;
    ScoreStorage.status=window.originalScoreStatus;
    gameState='MENU';titleUI.pending=null;titleUI.recordsSyncing=false;titleUI.recordsSyncError='';
  });
  const shots=process.env.ARCADE_SCREENSHOTS;if(shots)fs.mkdirSync(shots,{recursive:true});
  for(const [width,height] of [[1280,720],[390,844],[844,390]]){
    await reopened.setViewportSize({width,height});
    for(const state of ['MENU','CONTROLS','TUTORIAL','NICKNAME','START','PAUSED','GAMEOVER','ECOPONTO_PAUSE','TUTORIAL_COMPLETE','RECORDS','CREDITS','INTRO']){
      await reopened.evaluate(state=>{gameState=state;titleUI.pending=null;intro.started=performance.now();texts.clear();},state);await reopened.waitForTimeout(140);
      const texts=await reopened.evaluate(()=>[...texts]);assert.ok(!texts.some(t=>/superior direito|superior esquerdo|inferior central|SUP\. ESQ\.|♻ COLETAR|↓ ARMAZENAR|\+ PLANTAR/i.test(t)),state+': outdated control instructions');assert.ok(!texts.some(t=>/\b(ENTER|ESPAÇO|ESC|TECLADO|MOUSE|CLIQUE|SETAS)\b|\b[CXYP]\s*·/i.test(t)),state+': '+texts.join(' / '));
      if(shots&&['CONTROLS','NICKNAME','PAUSED'].includes(state))await reopened.screenshot({path:path.join(shots,`${state}-${width}.png`)});
    }
    await reopened.evaluate(()=>{startTutorial();tutorialPrepare(2);});await reopened.waitForTimeout(160);
    if(shots)await reopened.screenshot({path:path.join(shots,`TUTORIAL-${width}.png`)});
  }
  await reopened.evaluate(()=>{startTutorial();tutorialPrepare(3);gameState='PAUSED';pauseOption=2;handleGameKey({code:'Enter',key:'Enter',preventDefault(){}});});assert.equal(await reopened.evaluate(()=>gameState),'PLAYING');assert.equal(await reopened.evaluate(()=>tutorial.step),3);
  await reopened.evaluate(()=>{tutorial.active=false;gameState='PAUSED';pauseOption=2;scoreBase=700;handleGameKey({code:'Enter',key:'Enter',preventDefault(){}});});assert.equal(await reopened.evaluate(()=>scoreBase),0);
  assert.equal(await reopened.evaluate(()=>ArcadeGame.externalReturn.enabled),false);assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('PASS browser storage/reopen; granted/denied/missing folder API (mock); real file profile reload; RECORDS waits for pending init and sync; single-flight refresh; Game Over waits for sync; player text audit; three resolutions; pause retry/restart; external exit disabled. Physical permissions/Linux still pending.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

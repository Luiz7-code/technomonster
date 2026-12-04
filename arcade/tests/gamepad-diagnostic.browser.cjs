// Development-only. PLAYWRIGHT_MODULE may point to an installed Playwright package.
// TEST_BROWSER_CHANNEL=msedge (optional); DIAGNOSTIC_SCREENSHOTS=folder (optional).
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=pathToFileURL(path.resolve(__dirname,'../gamepad-diagnostic.html')).href;
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_CHANNEL?{channel:process.env.TEST_BROWSER_CHANNEL}:{})});
 try {
  const context=await browser.newContext({acceptDownloads:true,offline:true,viewport:{width:1280,height:900}});
  const page=await context.newPage(),errors=[],network=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
  await page.goto(url);await page.waitForFunction(()=>document.getElementById('status').textContent.length>0);
  const actual=await page.evaluate(()=>({protocol:location.protocol,secure:window.isSecureContext,api:typeof navigator.getGamepads,count:typeof navigator.getGamepads==='function'?navigator.getGamepads().filter(Boolean).length:0}));
  assert.equal(actual.protocol,'file:');assert.equal(await page.locator('#simulation').isVisible(),false);
  await page.locator('[value=simulation]').check();assert.match(await page.locator('#source-badge').textContent(),/SIMULADOS/);
  await page.locator('[data-sim-button="0:1"]').click();await page.locator('[data-sim-button="0:4"]').click();
  await page.locator('[data-sim-axis="0:0"]').evaluate(e=>{e.value='-.75';e.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.match(await page.locator('.controller .combination').first().textContent(),/B1 \+ B4 \+ A0−/);
  await page.locator('[data-sim-connect="3"]').check();assert.equal(await page.locator('.controller').count(),2);
  await page.locator('[data-sim-button="3:2"]').click();assert.match(await page.locator('#all-signals').textContent(),/#3:B2/);
  await page.locator('[data-sim-connect="0"]').uncheck();assert.equal(await page.locator('.controller').count(),1);
  assert.match(await page.locator('#events').textContent(),/Liberação/);
  await page.locator('[data-sim-connect="0"]').check();await page.locator('#notes').fill('SIMULAÇÃO: nenhum teste físico.');
  const downloadEvent=page.waitForEvent('download');await page.locator('#download-report').click();const download=await downloadEvent;
  const json=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(json.simulated,true);assert.equal(json.source,'simulation');assert.ok(json.events.every(e=>e.source==='simulation'));
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('denied in test'))}}));
  await page.locator('#copy-report').click();await page.waitForFunction(()=>document.getElementById('report-status').textContent.includes('Ctrl+C'));
  assert.ok(await page.locator('#report-text').evaluate(e=>e.selectionEnd>e.selectionStart));
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copiedDiagnostic=text;}}}));
  await page.locator('#copy-report').click();await page.waitForFunction(()=>document.getElementById('report-status').textContent.includes('copiado'));
  assert.equal(await page.evaluate(()=>JSON.parse(window.copiedDiagnostic).source),'simulation');
  await page.locator('[value=real]').check();await page.locator('#copy-report').click();
  const real=JSON.parse(await page.locator('#report-text').inputValue());assert.equal(real.simulated,false);assert.ok(real.events.every(e=>e.source==='real'));assert.equal(real.notes,'');
  const shots=process.env.DIAGNOSTIC_SCREENSHOTS;if(shots){fs.mkdirSync(shots,{recursive:true});await page.locator('#report-preview').evaluate(e=>e.open=false);await page.screenshot({path:path.join(shots,'real.png'),fullPage:true});}
  await page.locator('[value=simulation]').check();await page.locator('[data-sim-button="0:0"]').click();await page.locator('[data-sim-axis="0:1"]').evaluate(e=>{e.value='1';e.dispatchEvent(new Event('input',{bubbles:true}));});
  if(shots)await page.screenshot({path:path.join(shots,'simulation.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(shots)await page.screenshot({path:path.join(shots,'mobile.png'),fullPage:true});
  await page.locator('#sim-reset').click();assert.ok((await page.locator('.controller .combination').allTextContents()).every(s=>s.includes('Nenhum')));
  await page.locator('#clear-log').click();assert.match(await page.locator('#events').textContent(),/Eventos limpos/);
  await page.locator('#panel-duration').fill('0.2');await page.locator('#panel-form button').click();
  await page.locator('[data-sim-button="0:0"]').click();await page.locator('[data-sim-button="0:2"]').click();
  await page.waitForFunction(()=>document.getElementById('panel-live').textContent.includes('limiar detectado'));
  assert.match(await page.locator('#panel-live').textContent(),/K3 \+ K1/);assert.equal(page.url(),url);
  await page.locator('#sim-reset').click();assert.match(await page.locator('#panel-live').textContent(),/0.0 s/);
  // Injected browser input below exercises the real adapter, NOT physical hardware.
  const injected=await context.newPage();injected.on('pageerror',e=>errors.push(e.message));
  await injected.addInitScript(()=>{window.mockPads=[];Object.defineProperty(navigator,'getGamepads',{value:()=>window.mockPads,configurable:true});});
  await injected.goto(url);await injected.evaluate(()=>{window.mockPads=[null,{id:'FAKE <img src=x onerror=alert(1)>',index:1,mapping:'',connected:true,timestamp:1,buttons:[{pressed:false,touched:false,value:0}],axes:[0,0]}];window.dispatchEvent(new Event('gamepadconnected'));});
  await injected.waitForFunction(()=>document.querySelectorAll('.controller').length===1);assert.equal(await injected.locator('.controller img').count(),0);
  await injected.evaluate(()=>{mockPads[1].buttons[0]={pressed:true,value:1};mockPads[1].axes[1]=-1;});
  await injected.waitForFunction(()=>document.querySelector('.controller .combination').textContent.includes('B0 + A1−'));
  await injected.evaluate(()=>{window.mockPads=[];window.dispatchEvent(new Event('gamepaddisconnected'));});
  await injected.waitForFunction(()=>document.querySelectorAll('.controller').length===0);assert.match(await injected.locator('#events').textContent(),/Desconectado/);
  await injected.evaluate(()=>Object.defineProperty(navigator,'getGamepads',{value:()=>{throw new DOMException('Blocked for test','SecurityError');}}));
  await injected.locator('#refresh').click();assert.match(await injected.locator('#status').textContent(),/SecurityError/);
  await injected.locator('[value=simulation]').check();assert.equal(await injected.locator('.controller').count(),1);
  const missing=await context.newPage();missing.on('pageerror',e=>errors.push(e.message));await missing.addInitScript(()=>Object.defineProperty(navigator,'getGamepads',{value:undefined}));await missing.goto(url);
  await missing.waitForFunction(()=>document.getElementById('status').textContent.includes('indisponível'));await missing.locator('[value=simulation]').check();assert.equal(await missing.locator('.controller').count(),1);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log(JSON.stringify({result:'PASS',browser:browser.version(),actualFileEnvironment:actual,checked:'offline file loading, no network, simulation, simultaneous inputs, hotplug via injected API, missing/blocked API, JSON download, manual clipboard fallback, mode separation, responsive layout',physicalHardwareTested:false},null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

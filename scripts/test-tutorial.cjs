// Run with: node scripts/test-tutorial.cjs
// Executes the real simulation and keyboard handlers, without browser rendering.
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
function game({width=1280,height=720,blocked=false,saved=[],arcade=false}={}) {
  const listeners={},storage=new Map(saved);
  const canvas={width,height,getContext:()=>({}),addEventListener(){},style:{}};
  const context=vm.createContext({
    console,Math,performance,document:{getElementById:()=>canvas},
    window:{innerWidth:width,innerHeight:height,addEventListener(name,fn){(listeners[name]??=[]).push(fn);}},
    localStorage:{getItem(k){if(blocked)throw Error('blocked');return storage.get(k)||null;},setItem(k,v){if(blocked)throw Error('blocked');storage.set(k,v);}},
    visualClean:0,ART:{mint:'#abc',copper:'#def'},titleKey:()=>false,
    playBackgroundMusic(){},stopBackgroundMusic(){}
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['word','player','controls','tutorial','title']) vm.runInContext(readFileSync(path.join(root,'js',file+'.js'),'utf8'),context,{filename:file+'.js'});
  let key=code=>listeners.keydown.forEach(fn=>fn({code,key:code,repeat:false,preventDefault(){}}));
  if(arcade) {
    const A=require('../arcade/input-core.js'),S=require('../arcade/profile-storage.js');
    const profile=A.referenceProfile();profile.bindings.L1={type:'button',index:4};
    ['UP','DOWN','LEFT','RIGHT'].forEach((k,i)=>profile.bindings[k]={type:'button',index:5+i});
    const pad={index:0,id:'Generic USB Joystick',connected:true,buttons:Array.from({length:9},()=>({pressed:false})),axes:[]};
    let frame,now=0;
    Object.assign(context,{ArcadeStorage:S,navigator:{getGamepads:()=>[pad]},requestAnimationFrame:fn=>{frame=fn;},bgMusic:{paused:false}});
    context.window.ArcadeInput=A;context.window.TECHNOMONSTER_ARCADE_CONFIG=profile;
    Object.assign(context.document,{hasFocus:()=>true,addEventListener(){},hidden:false});
    vm.runInContext(readFileSync(path.join(root,'arcade/game-input.js'),'utf8'),context);
    const pump=()=>frame(now+=50),keyboard=key;
    key=code=>{
      const i={KeyC:0,Enter:1,KeyP:1,KeyX:2,KeyY:3,Space:4,ArrowUp:5,ArrowDown:6,ArrowLeft:7,ArrowRight:8}[code];
      if(i===undefined){keyboard(code);return;}
      for(let n=0;n<5;n++)pump();pad.buttons[i].pressed=true;pump();pad.buttons[i].pressed=false;pump();
      assert.equal(context.window.ArcadeGame.lastError,null);
    };
  }
  const frames=n=>{for(let i=0;i<n;i++)run("if(gameState==='PLAYING')updateWorld()");};
  const until=(condition,limit=900)=>{while(!run(condition)&&limit-->0)frames(1);assert.ok(run(condition),`Timed out: ${condition} ${run("JSON.stringify({step:tutorial.step,jumps:tutorial.jumps,player,target:tutorial.target})")}`);};
  return {run,key,frames,until,storage};
}
function circuitInput(g,{collect=true,dodge=true}={}) {
  const {run,key}=g;
  if(run('tutorial.success>0')) return;
  if(collect && run('!tutorial.circuit.recycled && isPlayerNearItem(tutorial.circuit.recyclable)')) key('KeyC');
  if(!run('player.isGrounded')) return;
  if(run('!tutorial.circuit.landedLow && tutorial.circuit.low.x<=player.x+player.width+64')) key('Space');
  else if(run('tutorial.circuit.landedLow && !tutorial.circuit.landedHigh && tutorial.circuit.low.x+tutorial.circuit.low.width<=player.x+player.width+32')) key('Space');
  else if(dodge && run('tutorial.circuit.landedHigh && tutorial.circuit.drone.x<=player.x+player.width+32 && tutorial.circuit.drone.x+tutorial.circuit.drone.width>=player.x')) key('Space');
}
function completeCircuit(g) {
  for(let i=0;i<2000&&g.run("gameState==='PLAYING'");i++) {circuitInput(g);g.frames(1);}
  assert.equal(g.run('gameState'),'TUTORIAL_COMPLETE',g.run('JSON.stringify({player,circuit:tutorial.circuit,hint:tutorial.hint})'));
  assert.ok(g.run('tutorial.circuit.landedLow && tutorial.circuit.landedHigh && tutorial.circuit.recycled && tutorial.circuit.seedCollected'));
  assert.equal(g.run('tutorial.hint'),'');
}
function complete(g) {
  const {run,key,frames,until}=g;
  run('startTutorial()');assert.ok(run('tutorial.target.x>canvas.width'));frames(900);
  assert.equal(run('tutorial.step'),0);assert.equal(run('obstacles.length'),1);
  const d=run('distance');frames(60);assert.equal(run('distance'),d);
  key('Space');until('tutorial.step===1');assert.ok(run('tutorial.target.x>canvas.width'));until('speed===0');
  key('Space');frames(60);
  assert.equal(run('tutorial.step'),1);assert.equal(run('tutorial.success'),0);
  key('Space');frames(18);key('Space');until('tutorial.success>0');
  assert.equal(run('player.y+player.height'),run('tutorial.target.y'));
  until('tutorial.step===2');key('KeyC');assert.equal(run('scoreBase'),0);
  until('speed===0');key('KeyX');frames(1);assert.equal(run('tutorial.success'),0);
  key('KeyC');until('tutorial.step===3');assert.equal(run('scoreBase'),20);
  until('speed===0');key('KeyC');frames(1);
  assert.equal(run('lives'),3);assert.equal(run('tutorial.step'),3);
  assert.equal(run('scoreBase'),20);assert.equal(run('eWasteInBag'),0);
  until('speed===0');key('KeyX');until('tutorial.step===4');
  assert.equal(run('eWasteInBag'),1);
  assert.ok(run('tutorial.target.isAerial && tutorial.target.x>canvas.width'));
  until('speed===0');frames(100);assert.equal(run('tutorial.step'),4);
  key('KeyC');key('KeyX');frames(1);assert.equal(run('obstacles.length'),1);
  assert.equal(run('eWasteInBag'),1);assert.equal(run('scoreBase'),20);
  // A single jump collides with the drone; retry restores the lesson checkpoint.
  key('Space');until('tutorial.hintTicks>0');assert.equal(run('lives'),3);
  assert.equal(run('tutorial.step'),4);assert.equal(run('eWasteInBag'),1);
  until('speed===0');key('Space');frames(18);key('Space');until('tutorial.step===5');
  assert.equal(run('scoreBase'),20);assert.equal(run('lives'),3);
  until('tutorial.step===6');assert.equal(run('seedsInBag'),1);
  until('speed===0');key('KeyY');frames(1);
  assert.equal(run('trees.length'),1);
  // Retry after planting must not duplicate the tree or its rewards.
  key('KeyR');assert.equal(run('trees.length'),0);assert.equal(run('seedsInBag'),1);
  until('speed===0');key('KeyY');until('tutorial.step===7');
  assert.equal(run('scoreBase'),70);assert.equal(run('seedsInBag'),0);
  assert.ok(run('tutorial.sea.x>canvas.width && platforms.every(p=>p.x>canvas.width)'));
  assert.equal(run('tutorial.sea.seaType'),'NORMAL');
  assert.equal(run('platforms.length'),run('GAME_CONFIG.SEA_NORMAL.PLAT_COUNT'));
  assert.equal(run('new Set(platforms.map(p=>p.y)).size'),3);
  assert.ok(run('new Set(platforms.map(p=>p.width)).size>1'));
  until('speed===0');const before=run('distance');frames(200);assert.equal(run('distance'),before);
  // Actual jump inputs traverse the same collidable platforms as the game.
  for(let i=0;i<2000&&!run('tutorial.success>0');i++) {
    if(run('speed===0 && player.isGrounded')) key('Space');
    frames(1);
  }
  assert.ok(run('tutorial.success>0'),run('JSON.stringify({player,sea:tutorial.sea,hint:tutorial.hint})'));
  assert.equal(run('tutorial.seaLandings.size'),run('GAME_CONFIG.SEA_NORMAL.PLAT_COUNT'));
  until('tutorial.step===8');assert.ok(run('tutorial.target.x>canvas.width'));
  until("gameState==='ECOPONTO_PAUSE'");
  assert.equal(run('tutorial.active'),true);assert.equal(run('tutorial.justCompleted'),false);
  assert.equal(run('scoreBase'),100);assert.equal(run('seedsInBag'),2);
  assert.equal(run('eWasteInBag'),0);assert.equal(run('totalCleanActions'),11);
  assert.equal(run('lives'),3);assert.equal(run('phase'),1);
  key('Enter');assert.equal(run('gameState'),'PLAYING');assert.equal(run('tutorial.step'),9);
  assert.ok(run('platforms.length===2 && platforms.every(p=>p.x>canvas.width)'));
  assert.ok(run('items.length===2 && obstacles.length===2 && obstacles[1].isAerial'));
  completeCircuit(g);assert.equal(run('tutorialSeen()'),true);
  assert.equal(run('scoreBase'),120);assert.equal(run('seedsInBag'),3);
  key('Enter');assert.equal(run('gameState'),'MENU');assert.equal(run('tutorial.active'),false);
  assert.equal(run('scoreBase'),0);assert.equal(run('eWasteInBag+seedsInBag'),0);
  assert.equal(run('scoreSaved'),false);assert.equal(g.storage.has('techno_monster_scores'),false);
  run("resetGame();gameState='START';beginFirstRun()");
  assert.equal(run('tutorial.active'),false);assert.equal(run('gameState'),'PLAYING');
  assert.equal(run('tutorial.justCompleted'),false);
  frames(56);assert.ok(run('spawnTimer>=56'));
  assert.ok(run('items.length+platforms.length+obstacles.length>0'));
}
for(const size of [{width:1280,height:720},{width:390,height:844},{width:844,height:390},{width:1920,height:1080}]) {
  complete(game(size));console.log(`PASS complete route ${size.width}x${size.height}`);
}
const g=game();
g.run('startTutorial()');assert.equal(g.run('tutorial.active'),true);
g.frames(30);g.key('KeyP');const ticks=g.run('tutorial.ticks');g.frames(300);
assert.equal(g.run('tutorial.ticks'),ticks);g.key('Escape');g.frames(1);assert.equal(g.run('tutorial.ticks'),ticks+1);
g.run('window.innerHeight=900;resizeCanvas()');g.frames(1);
assert.equal(g.run('tutorial.target.y+48'),g.run('GROUND_Y'));
g.key('KeyN');assert.equal(g.run('tutorial.active'),false);assert.equal(g.run('tutorialSeen()'),true);
g.run('startTutorial()');assert.equal(g.run('tutorial.active'),true);
g.run('resetGame()');assert.equal(g.run('tutorial.active'),false);
const blocked=game({blocked:true});complete(blocked);
console.log('PASS first run, pause, resize, skip, replay, reset and blocked storage');
const choice=game();choice.run("gameState='MENU'");
assert.equal(choice.run('tutorialPromptVisible()'),true);
choice.key('Enter');assert.equal(choice.run('tutorial.active'),true);
assert.equal(choice.run('gameState'),'PLAYING');
assert.equal(choice.run('tutorialPromptVisible()'),false);
choice.key('KeyN');assert.equal(choice.run('gameState'),'MENU');
choice.key('ArrowDown');choice.key('Space');assert.equal(choice.run('titleUI.pending'),'GUIDED_RUN');
choice.run("titleUI.pending=null;resetGame();gameState='START'");choice.key('Enter');assert.equal(choice.run('tutorial.active'),false);
choice.run("resetGame();gameState='MENU'");assert.equal(choice.run('tutorialPromptVisible()'),false);
const restored=game({saved:[...choice.storage]});restored.run("gameState='MENU'");
assert.equal(restored.run('tutorialPromptVisible()'),false);
restored.run("resetGame();gameState='START'");restored.key('Enter');assert.equal(restored.run('tutorial.active'),false);
const declined=game();declined.run("gameState='MENU'");declined.key('ArrowRight');declined.key('Enter');
assert.equal(declined.run('gameState'),'MENU');assert.equal(declined.run('tutorialPromptVisible()'),false);
declined.run("resetGame();gameState='START'");declined.key('Enter');assert.equal(declined.run('tutorial.active'),false);
const privateMode=game({blocked:true});privateMode.run("gameState='MENU'");privateMode.key('Escape');
assert.equal(privateMode.run('tutorialPromptVisible()'),false);
const seaRetry=game();seaRetry.run('startTutorial();tutorialPrepare(7)');
seaRetry.until('tutorial.sea.x<=player.x+player.width/2+150');seaRetry.key('Space');
seaRetry.until('tutorial.hintTicks>0');
assert.equal(seaRetry.run('tutorial.step'),7);assert.equal(seaRetry.run('lives'),3);
assert.ok(seaRetry.run('tutorial.sea.x>canvas.width'));
assert.equal(seaRetry.run('platforms.length'),7);
seaRetry.run('window.innerHeight=900;resizeCanvas();tutorialResize()');
assert.ok(seaRetry.run('platforms.every((p,i)=>p.y===GROUND_Y-GAME_CONFIG.TIERS[TUTORIAL_SEA_TIERS[i]])'));
seaRetry.key('KeyN');assert.equal(seaRetry.run('gameState'),'MENU');
assert.ok(seaRetry.run('groundSegments.every(s=>s.type===\'ASPHALT\')'));
const migration=game({saved:[['techno_monster_tutorial_choice_v1','{"answered":true,"enabled":true}']]});
migration.run("gameState='MENU'");assert.equal(migration.run('tutorialPromptVisible()'),false);
migration.run("resetGame();gameState='START'");migration.key('Enter');assert.equal(migration.run('tutorial.active'),false);
console.log('PASS toxic-water damage/retry, sea resize/exit, migration from old enabled checkbox');
console.log('PASS first-access invitation, separate menu routes, saved invitation and private-mode fallback');
for(const config of [{collect:false},{dodge:false}]) {
  const challenge=game();challenge.run('startTutorial();scoreBase=100;seedsInBag=2;tutorialPrepare(9)');
  for(let i=0;i<1000&&!challenge.run('tutorial.hintTicks>0');i++){circuitInput(challenge,config);challenge.frames(1);}
  assert.ok(challenge.run('tutorial.hintTicks>0'));
  assert.equal(challenge.run('tutorial.step'),9);assert.equal(challenge.run('gameState'),'PLAYING');
  assert.equal(challenge.run('scoreBase'),100);assert.equal(challenge.run('seedsInBag'),2);assert.equal(challenge.run('lives'),3);
  assert.ok(challenge.run('tutorial.circuit.low.x>canvas.width'));
}
const circuitResize=game();circuitResize.run('startTutorial();tutorialPrepare(9);window.innerHeight=900;resizeCanvas();tutorialResize()');
assert.ok(circuitResize.run('tutorial.circuit.recyclable.y===tutorial.circuit.low.y-28 && tutorial.circuit.seed.y===tutorial.circuit.high.y-28 && tutorial.circuit.drone.y===tutorial.circuit.high.y-65 && tutorial.circuit.barrier.y===GROUND_Y-48'));
completeCircuit(circuitResize);circuitResize.key('ArrowRight');circuitResize.key('Enter');assert.equal(circuitResize.run('tutorial.step'),0);
console.log('PASS final circuit completion, missed collectible, drone collision, retry checkpoint, resize and replay');

complete(game({arcade:true}));
console.log('PASS complete tutorial through actual Arcade adapter with simulated symbol buttons');

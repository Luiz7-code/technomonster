// A small scenario director. Physics, collisions and rewards stay in their
// original systems; only spawning and scrolling belong to this practice route.
const TUTORIAL_STORAGE = 'techno_monster_tutorial_v1';
const TUTORIAL_CHOICE_STORAGE = 'techno_monster_tutorial_choice_v1';
const tutorialChoice = {answered:false,option:0};
try {
  const saved=JSON.parse(localStorage.getItem(TUTORIAL_CHOICE_STORAGE));
  if (saved?.answered===true) tutorialChoice.answered=true;
} catch { /* A missing/corrupt preference asks once in this session. */ }
function rememberTutorialInvitation() {
  tutorialChoice.answered=true;
  try { localStorage.setItem(TUTORIAL_CHOICE_STORAGE,JSON.stringify({answered:true})); } catch {}
}
function tutorialPromptVisible() {
  return gameState==='MENU' && !tutorialChoice.answered;
}
function answerTutorialPrompt(enabled) {
  rememberTutorialInvitation();menuOption=0;canvas.style.cursor='default';
  if (enabled) startTutorial();
}
function tutorialPromptKey(e) {
  if (!tutorialPromptVisible()) return false;
  e.preventDefault();
  if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyS','Tab'].includes(e.code)) tutorialChoice.option=1-tutorialChoice.option;
  if (['Enter','Space'].includes(e.code)) answerTutorialPrompt(tutorialChoice.option===0);
  if (e.code==='Escape') answerTutorialPrompt(false);
  return true;
}
function tutorialPromptLayout() {
  const w=Math.min(560,canvas.width-32),x=(canvas.width-w)/2,stack=w<440;
  const size=stack?26:32;
  const title=typeLines('Vamos aprender jogando?',w-48,'heading',size);
  const copy=typeLines('Quer fazer um treino antes de jogar? Ao terminar, você volta ao menu. O tutorial também fica disponível no botão Tutorial.',w-48,'body',18);
  const contentH=34+title.length*36+14+copy.length*25;
  const h=contentH+24+(stack?106:48)+24,y=(canvas.height-h)/2;
  const bw=stack?w-48:(w-60)/2;
  const buttons=[0,1].map(i=>({x:x+24+(stack?0:i*(bw+12)),y:y+contentH+24+(stack?i*58:0),w:bw,h:48}));
  return {x,y,w,h,size,title,copy,buttons};
}
function tutorialPromptPointer(e,click) {
  if (!tutorialPromptVisible()) return false;
  const rect=canvas.getBoundingClientRect();
  const x=(e.clientX-rect.left)*canvas.width/rect.width,y=(e.clientY-rect.top)*canvas.height/rect.height;
  const i=tutorialPromptLayout().buttons.findIndex(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
  canvas.style.cursor=i<0?'default':'pointer';
  if (i>=0) {tutorialChoice.option=i;if(click)answerTutorialPrompt(i===0);}
  return true;
}
function drawTutorialPrompt() {
  if (!tutorialPromptVisible()) return;
  const l=tutorialPromptLayout();
  ctx.save();
  artRect(0,0,canvas.width,canvas.height,'#08151ed9');
  ctx.shadowColor='#0008';ctx.shadowBlur=32;
  artRect(l.x,l.y,l.w,l.h,'#18343d',14);ctx.shadowBlur=0;
  artRect(l.x+24,l.y+18,48,3,'#a8df9b',1);
  let y=l.y+48;
  for(const line of l.title){typeText(line,l.x+24,y,{role:'heading',size:l.size,color:'#d8e7b5'});y+=36;}
  y+=14;
  for(const line of l.copy){typeText(line,l.x+24,y,{size:18,color:'#e0e8da'});y+=25;}
  l.buttons.forEach((b,i)=>{
    const selected=tutorialChoice.option===i;
    artRect(b.x,b.y,b.w,b.h,selected?'#b5d38e':'#2b4c55',7);
    ctx.strokeStyle=selected?'#e1efbc':'#74958b';ctx.lineWidth=selected?2:1;
    ctx.strokeRect(b.x+3,b.y+3,b.w-6,b.h-6);
    typeText(i===0?'Sim, treinar':'Agora não',b.x+b.w/2,b.y+31,{role:'button',size:18,color:selected?'#18343d':'#e0e8da',align:'center',maxWidth:b.w-20});
  });
  ctx.restore();
}
const TUTORIAL_STEPS = [
  {title:'Pule o obstáculo',copy:'A corrida é automática. Use o botão superior direito para pular.',color:'#ef4444'},
  {title:'Alcance a plataforma',copy:'Pule. Perto do alto, aperte de novo para o pulo duplo.',color:'#e5c590'},
  {title:'Coma os recicláveis',copy:'Azul é reciclável. Chegue perto e use o botão inferior esquerdo.',color:'#38bdf8'},
  {title:'Guarde os eletrônicos',copy:'Laranja vai na mochila: botão superior esquerdo. Comer eletrônico causa dano!',color:'#f97316'},
  {title:'Desvie dos drones',copy:'Drone vermelho causa dano! Use o pulo duplo para passar por cima.',color:'#ef4444'},
  {title:'Encontre uma semente',copy:'Verde é vida. A semente é coletada ao passar perto.',color:'#22c55e'},
  {title:'Plante uma nova árvore',copy:'Perto do canteiro verde, use o botão inferior central para plantar.',color:'#22c55e'},
  {title:'Atravesse o mar tóxico',copy:'A água causa dano! Pule pelas plataformas em alturas diferentes.',color:'#ef4444'},
  {title:'Entregue no ecoponto',copy:'Entrega automática: cada eletrônico rende 2 sementes e 30 pontos.',color:'#e5c590'},
  {title:'Complete o circuito',copy:'Suba, colete o reciclável, pegue a semente e desvie do drone.',color:'#e5c590'}
];
// A fixed, learnable route using the normal sea's spacing and existing tiers.
const TUTORIAL_SEA_TIERS = [1,2,3,2,1,2,1];
const TUTORIAL_SEA_WIDTHS = [230,210,240,200,225,215,230];
const tutorial = {
  active:false, sessionSeen:false, justCompleted:false, step:0, target:null,
  checkpoint:null, ticks:0, success:0, jumps:0, launched:false,
  hint:'', hintTicks:0, banner:0, bannerText:'', ground:0, cameraY:0, sea:null, seaLandings:null, circuit:null
};
function tutorialSeen() {
  if (tutorial.sessionSeen) return true;
  try { return ['complete','skipped'].includes(localStorage.getItem(TUTORIAL_STORAGE)); }
  catch { return false; }
}
function tutorialRemember(value) {
  tutorial.sessionSeen=true;
  try { localStorage.setItem(TUTORIAL_STORAGE,value); } catch { /* Session still works in private/blocked storage. */ }
}
function beginFirstRun() {
  gameState='PLAYING';
}
function startTutorial() {
  rememberTutorialInvitation();
  resetGame();
  if (!playerName.trim()) playerName='JOGADOR';
  tutorial.active=true;tutorial.justCompleted=false;tutorial.banner=0;tutorial.cameraY=0;
  gameState='PLAYING';tutorialPrepare(0);
  playBackgroundMusic();
}
function tutorialPrepare(step, retry=false) {
  tutorial.step=step;tutorial.ticks=0;tutorial.success=0;tutorial.jumps=0;tutorial.launched=false;
  tutorial.ground=GROUND_Y;
  speed=Math.min(4.4,baseSpeed);
  items=[];obstacles=[];platforms=[];ecopontoBuilding=null;
  initGroundSegments();tutorial.sea=null;tutorial.seaLandings=new Set();tutorial.circuit=null;
  if (!retry) {
    tutorial.hint='';tutorial.hintTicks=0;
    tutorial.checkpoint={lives,distance,scoreBase,totalCleanActions,eWasteInBag,seedsInBag,trees:trees.map(tree=>({...tree}))};
  }
  // Every lesson enters from beyond the right edge, just like a normal run.
  const x=canvas.width+100;
  if (step===0) {
    tutorial.target={x,y:GROUND_Y-48,width:48,height:48,isAerial:false};
    obstacles.push(tutorial.target);
  } else if (step===1) {
    tutorial.target={x,y:GROUND_Y-185,width:144};
    platforms.push(tutorial.target);
  } else if (step===4) {
    tutorial.target={x,y:GROUND_Y-110,width:44,height:44,isAerial:true};
    obstacles.push(tutorial.target);
  } else if (step<7) {
    tutorial.target={x,y:GROUND_Y-28,type:({2:'RECICLAVEL',3:'ELETRONICO',5:'SEMENTE',6:'CANTEIRO'})[step],variant:0};
    items.push(tutorial.target);
  } else if (step===7) {
    const cfg=GAME_CONFIG.SEA_NORMAL,width=cfg.PLAT_COUNT*cfg.PLAT_SPACING+180;
    tutorial.sea={x,width,type:'SEA',seaType:'NORMAL'};
    groundSegments=[{x:0,width:x,type:'ASPHALT'},tutorial.sea,{x:x+width,width:canvas.width+1000,type:'ASPHALT'}];
    for(let i=0;i<cfg.PLAT_COUNT;i++) platforms.push({x:x+80+i*cfg.PLAT_SPACING,y:GROUND_Y-GAME_CONFIG.TIERS[TUTORIAL_SEA_TIERS[i%TUTORIAL_SEA_TIERS.length]],width:TUTORIAL_SEA_WIDTHS[i%TUTORIAL_SEA_WIDTHS.length]});
    tutorial.target=tutorial.sea;
  } else if (step===9) {
    const low={x,y:GROUND_Y-GAME_CONFIG.TIERS[1],width:260};
    const high={x:x+300,y:GROUND_Y-GAME_CONFIG.TIERS[2],width:320};
    const barrier={x:x+20,y:GROUND_Y-48,width:48,height:48,isAerial:false};
    const recyclable={x:x+55,y:low.y-28,type:'RECICLAVEL',variant:0};
    const seed={x:high.x+70,y:high.y-28,type:'SEMENTE',variant:0};
    const drone={x:high.x+high.width-60,y:high.y-65,width:44,height:44,isAerial:true};
    platforms.push(low,high);items.push(recyclable,seed);obstacles.push(barrier,drone);
    tutorial.circuit={low,high,barrier,recyclable,seed,drone,landedLow:false,landedHigh:false,recycled:false,seedCollected:false};
    tutorial.target=low;
  } else {
    tutorial.target={x,width:GAME_CONFIG.ECOPONTO_WIDTH,height:GAME_CONFIG.ECOPONTO_HEIGHT};
    ecopontoBuilding=tutorial.target;
  }
}
function tutorialRetry(message='Tente de novo. Seu progresso até aqui está guardado.') {
  if (!tutorial.active) return;
  const saved=tutorial.checkpoint;
  lives=saved.lives;distance=saved.distance;scoreBase=saved.scoreBase;totalCleanActions=saved.totalCleanActions;
  eWasteInBag=saved.eWasteInBag;seedsInBag=saved.seedsInBag;
  trees=saved.trees.map(tree=>({...tree}));
  player.reset();particles=[];floatingMessages=[];flashRed=0;screenShake=0;
  tutorialPrepare(tutorial.step,true);
  tutorial.hint=message;tutorial.hintTicks=180;
}
function tutorialRelease(completed=false) {
  tutorialRemember(completed?'complete':'skipped');
  // Practice never submits a score or carries its inventory into a real run.
  resetGame();tutorial.cameraY=0;menuOption=0;gameState='MENU';
}
function tutorialResize() {
  if (!tutorial.active) return;
  // Keep a lesson viable after rotation/resizing without restarting the run.
  const dy=GROUND_Y-tutorial.ground;
  if (dy) {
    player.y+=dy;
    const objects=new Set([...platforms,...items,...obstacles,tutorial.target]);
    for(const object of objects) if(object && 'y' in object) object.y+=dy;
    tutorial.ground=GROUND_Y;
  }
}
window.addEventListener('resize',tutorialResize);
function tutorialBeforeUpdate() {
  tutorialResize();
  tutorial.ticks++;
  if (tutorial.hintTicks>0) tutorial.hintTicks--;
  const target=tutorial.target,step=tutorial.step;
  tutorial.jumps=Math.max(tutorial.jumps,player.jumpCount);
  const pace=Math.min(4.4,baseSpeed);
  if (tutorial.success) { speed=step===1?pace:0;return; }
  if (step===0 || step===4) {
    const stop=player.x+player.width+(step===4?65:32);
    if (target.x<=stop+.1 && player.jumpCount>0) tutorial.launched=true;
    speed=tutorial.launched?pace:Math.min(pace,Math.max(0,target.x-stop));
  } else if (step===1) {
    // One-way platform: wait over the player until a real double-jump landing.
    speed=Math.min(pace,Math.max(0,target.x-(player.x+8)));
  } else if (step<7) {
    speed=Math.min(pace,Math.max(0,target.x-(player.x+player.width/2+60)));
  } else if (step===7) {
    speed=pace;
    if (player.isGrounded) {
      const support=platforms.find(p=>Math.abs(player.y+player.height-p.y)<1 && player.x+player.width>p.x && player.x<p.x+p.width);
      if (support) speed=Math.min(pace,Math.max(0,support.x+support.width-player.x-player.width-32));
      else if (tutorial.sea.x>player.x+player.width/2) speed=Math.min(pace,Math.max(0,tutorial.sea.x-player.x-player.width/2-65));
    }
  } else if (step===9) {
    // Final exercise runs continuously. Only failure restarts its checkpoint.
    speed=pace;
  } else {
    speed=pace;
    if (tutorial.ticks<100) speed=Math.min(pace,Math.max(0,target.x-player.x-player.width-80));
  }
}
function tutorialAfterUpdate() {
  const {step,target,checkpoint}=tutorial;
  if (lives<checkpoint.lives) {
    tutorialRetry(step===9?'Tente de novo: suba nas plataformas e desvie dos perigos.':step===3?'Eletrônico não é comida! Use X para guardar.':step===4?'Use o segundo pulo no ar para passar acima do drone.':step===7?'A água é tóxica. Pule de plataforma em plataforma.':'Pule antes do barril chegar. Vamos tentar de novo.');return;
  }
  if (step===8 && gameState==='ECOPONTO_PAUSE') {
    return;
  }
  if (tutorial.success) {
    tutorial.success++;
    // Let the elevated platform pass and the player fall with normal gravity.
    if (tutorial.success>65 && player.isGrounded && Math.abs(player.y+player.height-GROUND_Y)<1) {
      if (step===9) {
        tutorial.justCompleted=true;tutorialRemember('complete');ecopontoOption=0;gameState='TUTORIAL_COMPLETE';
      } else tutorialPrepare(step+1);
    }
    return;
  }
  let done=false;
  if (step===0) done=tutorial.launched && target.x+target.width<player.x && player.isGrounded;
  if (step===1) done=tutorial.jumps===2 && player.isGrounded && Math.abs(player.y+player.height-target.y)<1;
  if (step===2) done=!items.includes(target) && scoreBase===checkpoint.scoreBase+20;
  if (step===3) done=!items.includes(target) && eWasteInBag===checkpoint.eWasteInBag+1;
  if (step===4) done=tutorial.launched && tutorial.jumps===2 && target.x+target.width<player.x && player.isGrounded;
  if (step===5) done=!items.includes(target) && seedsInBag===checkpoint.seedsInBag+1;
  if (step===6) done=!items.includes(target) && seedsInBag===checkpoint.seedsInBag-1 && scoreBase===checkpoint.scoreBase+50;
  if (step===7) {
    for(const p of platforms) if(player.isGrounded && Math.abs(player.y+player.height-p.y)<1 && player.x+player.width>p.x && player.x<p.x+p.width) tutorial.seaLandings.add(p);
    done=tutorial.seaLandings.size>0 && tutorial.sea.x+tutorial.sea.width<player.x+player.width/2 && player.isGrounded && Math.abs(player.y+player.height-GROUND_Y)<1;
  }
  if (step===9) { tutorialUpdateCircuit();return; }
  if (done) tutorial.success=1;
  // A single jump or an early second press never counts as reaching the ledge.
  if (step===1 && tutorial.jumps && player.isGrounded && !done) {
    tutorial.jumps=0;tutorial.hint='Espere subir um pouco antes do segundo pulo.';tutorial.hintTicks=150;
  }
}
function tutorialUpdateCircuit() {
  const c=tutorial.circuit,checkpoint=tutorial.checkpoint;
  const standing=p=>player.isGrounded && Math.abs(player.y+player.height-p.y)<1 && player.x+player.width>p.x && player.x<p.x+p.width;
  c.landedLow ||= standing(c.low);c.landedHigh ||= standing(c.high);
  c.recycled=scoreBase===checkpoint.scoreBase+20;
  c.seedCollected=seedsInBag===checkpoint.seedsInBag+1;
  if ((!c.landedLow && c.low.x+c.low.width<player.x) || (!c.landedHigh && c.high.x+c.high.width<player.x)) {
    tutorialRetry('Pouse nas duas plataformas para completar o circuito.');return;
  }
  if (!c.recycled && c.recyclable.x<player.x+player.width/2-95) {
    tutorialRetry('Faltou o reciclável. Aperte C quando estiver perto dele.');return;
  }
  if (!c.seedCollected && c.seed.x<player.x+player.width/2-95) {
    tutorialRetry('Pegue a semente na plataforma mais alta.');return;
  }
  if (c.landedLow && c.landedHigh && c.recycled && c.seedCollected && c.drone.x+c.drone.width<player.x && c.high.x+c.high.width<player.x && player.isGrounded && Math.abs(player.y+player.height-GROUND_Y)<1) tutorial.success=1;
}
function tutorialCircuitTarget() {
  const c=tutorial.circuit;
  if (!c.landedLow) return c.low;
  if (!c.recycled) return c.recyclable;
  if (!c.seedCollected) return c.seed;
  if (!c.landedHigh) return c.high;
  return c.drone;
}
function tutorialKey(e) {
  if (gameState==='TUTORIAL_COMPLETE') {
    e.preventDefault();
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyS','Tab'].includes(e.code)) ecopontoOption=1-ecopontoOption;
    if (['Enter','Space'].includes(e.code)) {if(ecopontoOption===0)tutorialRelease(true);else startTutorial();}
    if (e.code==='Escape') tutorialRelease(true);
    return true;
  }
  if (gameState!=='PLAYING' || !tutorial.active) return false;
  if (e.code==='KeyN') { e.preventDefault();tutorialRelease();return true; }
  if (e.code==='KeyR') { e.preventDefault();tutorialRetry();return true; }
  if (['Space','ArrowUp','KeyW','KeyC','KeyX','KeyY'].includes(e.code)) e.preventDefault();
  return false;
}
function tutorialPanelY() {
  if (tutorial.step===7 && canvas.height<500 && canvas.width>=600) return canvas.height-69;
  return tutorial.step===7 && canvas.height>=600 ? (canvas.width<900?162:124) : GROUND_Y+7;
}
function tutorialSkipButton() {
  return {x:canvas.width-142,y:(canvas.width<600?164:tutorialPanelY())+5,w:130,h:28};
}
function tutorialClick(x,y) {
  if (gameState==='TUTORIAL_COMPLETE') {
    const choice=uiActionButtons('ECOPONTO_PAUSE').findIndex(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
    if(choice===0)tutorialRelease(true);else if(choice===1)startTutorial();
    return true;
  }
  if (gameState!=='PLAYING' || !tutorial.active) return false;
  const b=tutorialSkipButton();
  if (x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h) {pauseOption=0;gameState='PAUSED';return true;}
  return false;
}
function drawTutorialMarker() {
  if (tutorial.success) return;
  const step=tutorial.step;
  const target=step===9?tutorialCircuitTarget():step===7?platforms.find(p=>p.x+p.width>player.x+20):tutorial.target;
  if (!target) return;
  const x=target.x+(target.width?target.width/2:0);
  const y=step===8?GROUND_Y-target.height:target.y;
  const color=step===9?(target.isAerial?'#ef4444':target.type==='RECICLAVEL'?'#38bdf8':target.type==='SEMENTE'?'#22c55e':'#e5c590'):step===7?'#e5c590':TUTORIAL_STEPS[step].color;
  if (x<12 || x>canvas.width-12) return;
  const bob=Math.sin(tutorial.ticks*.07)*4;
  ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.globalAlpha=.8;
  if (target.width) {
    const height=target.height||GAME_CONFIG.PLATFORM_HEIGHT;
    ctx.strokeRect(target.x-6,y-6,target.width+12,height+12);
  } else {ctx.beginPath();ctx.arc(x,y,29+Math.sin(tutorial.ticks*.06)*2,0,Math.PI*2);ctx.stroke();}
  ctx.globalAlpha=1;
  const label=step===9?(target.isAerial?'DESVIE DO DRONE':target.type==='RECICLAVEL'?'♻ COLETAR':target.type==='SEMENTE'?'PEGUE A SEMENTE':'SUBA AQUI'):['PULAR','2 PULOS','♻ COLETAR','↓ ARMAZENAR','DRONE · PERIGO','SEMENTE','+ PLANTAR','PULE SOBRE O MAR','ECOPONTO'][step];
  if (canvas.height<500 && y<150) {
    const left=Math.min(canvas.width-162,target.x+(target.width||32)+22);
    artRect(left,y+5,150,26,'#102d35ed',6);
    typeText(label,left+75,y+23,{role:'label',size:13,color,align:'center'});
    artLine([[left-8,y+10],[left-14,y+18],[left-8,y+26]],color,2);
    ctx.restore();return;
  }
  const markerY=y-([2,3,5,6].includes(step)?42:20)+bob;
  artLine([[x-7,markerY-5],[x,markerY+2],[x+7,markerY-5]],color,3);
  const width=Math.min(160,canvas.width-24),left=Math.max(12,Math.min(x-width/2,canvas.width-width-12));
  artRect(left,markerY-39,width,26,'#102d35ed',6);
  typeText(label,left+width/2,markerY-21,{role:'label',size:13,color,align:'center'});
  ctx.restore();
}
function drawTutorialCompactHUD() {
  // Leave room for the double jump in short landscape viewports.
  artRect(10,12,canvas.width-20,49,'#102d35f5',9);
  typeText(`${scoreBase+Math.floor(distance)} PTS  ·  VIDAS ${lives}  ·  FASE ${phase}  ·  CARGA ${eWasteInBag}  ·  SEMENTES ${seedsInBag}`,22,43,{role:'label',size:16,maxWidth:canvas.width-150});
  artRect(canvas.width-110,12,80,32,'#315b61',8);
  typeText('Ⅱ PAUSA',canvas.width-70,34,{role:'button',size:16,align:'center'});
  artRect(22,66,180,3,'#183e46',2);
  artRect(22,66,180*Math.min(1,totalCleanActions/CITY_TRANSFORMATION_ACTIONS_REQUIRED),3,'#a8df9b',2);
}
function tutorialCameraOffset() {
  if (!tutorial.active || canvas.height>=500) { tutorial.cameraY=0;return 0; }
  // Follow tall jumps on short screens without changing their trajectory.
  const target=Math.max(0,90-player.y);
  if (gameState==='PLAYING') tutorial.cameraY+=(target-tutorial.cameraY)*.35;
  return tutorial.cameraY;
}
function drawTutorial() {
  if (!tutorial.active) {
    if (tutorial.banner>0) {
      tutorial.banner--;
      ctx.save();ctx.globalAlpha=Math.min(1,tutorial.banner/30);
      artRect(12,GROUND_Y+14,canvas.width-24,72,'#102d35f5',10);
      typeParagraph(tutorial.bannerText,canvas.width/2,GROUND_Y+43,canvas.width-48,{size:18,align:'center',lineHeight:23});
      ctx.restore();
    }
    return;
  }
  ctx.save();ctx.translate(0,tutorial.cameraY);drawTutorialMarker();ctx.restore();
  const step=TUTORIAL_STEPS[tutorial.step],y=(canvas.width<600?164:tutorialPanelY());
  const height=canvas.width<600?158:(tutorial.step===7&&canvas.height<500?62:96);
  artRect(8,y,canvas.width-16,height,'#102d35f5',10);
  artRect(8,y+10,3,height-20,step.color,2);
  typeText(`${String(tutorial.step+1).padStart(2,'0')}/${String(TUTORIAL_STEPS.length).padStart(2,'0')} · ${tutorial.success?'Muito bem!':step.title}`,22,y+26,{role:'button',size:16,color:tutorial.success?'#bce3a7':'#f5e7be',maxWidth:canvas.width-174,minSize:13});
  const b={...tutorialSkipButton(),y:y+5};artRect(b.x,b.y,b.w,b.h,'#294851',5);
  typeText('Ⅱ Opções do treino',b.x+b.w/2,b.y+19,{role:'label',size:13,align:'center'});
  let copy=step.copy;
  if (tutorial.hintTicks>0) copy=tutorial.hint;
  if (tutorial.success) copy=['Boa! Vermelho indica perigo.','Isso! Dois pulos levam você mais alto.','Reciclável comido: +20 pontos.','Eletrônico guardado! Leve ao ecoponto.','Boa! Drones são perigos: desvie, não tente coletar.','Semente na mochila! Agora vamos plantar.','Árvore plantada: +50 pontos.','Travessia concluída! Use as plataformas para evitar a água.','','Circuito completo! Você reuniu tudo o que aprendeu.'][tutorial.step];
  const font=height<90?14:canvas.width<480?16:18;
  const highlights=[['K4'],['K4'],['K1'],['K2'],['K4'],[],['K3'],['K4'],[],['K4','K1']][tutorial.step];
  drawArcadePanel(22,y+36,132,height<90?24:height<120?48:62,highlights,tutorial.step===1);
  typeParagraph(copy,168,y+49,canvas.width-190,{size:font,lineHeight:canvas.width<480?19:21,color:'#e0e8da'});
  const segment=(canvas.width-44)/TUTORIAL_STEPS.length;
  for(let i=0;i<TUTORIAL_STEPS.length;i++) artRect(22+i*segment,y+height-4,segment-5,3,i<tutorial.step||i===tutorial.step&&tutorial.success?'#bce3a7':i===tutorial.step?step.color:'#38535a',1);
}

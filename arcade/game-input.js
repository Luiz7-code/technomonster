/* Physical input adapter: uses the existing action handler, never game rules. */
(function(){
  'use strict';
  const A=window.ArcadeInput;
  let storage;try{storage=localStorage;}catch{}
  const loaded=ArcadeStorage.load(window.TECHNOMONSTER_ARCADE_CONFIG,storage);
  // Standalone remains unchanged. A hosted game owns the detector; WePlay owns navigation.
  const hosted=!!(window.TECHNOMONSTER_HOST&&window.WePlayVoltar?.managedByGame);
  const runtimeProfile=p=>hosted&&p?{...p,holdMs:p.holdMs??window.TECHNOMONSTER_HOST.holdMs}:p;
  const reader=new A.Reader(runtimeProfile(loaded.profile));
  const externalReturn={enabled:hosted,handler:hosted?()=>window.WePlayVoltar.voltar():null};
  if(hosted)window.TechnoMonsterBeforeExit=()=>window.ScoreStorage?.refresh();
  function context(){return [gameState,tutorialPromptVisible(),titleUI.pending,tutorial.active?tutorial.step:''].join('|');}
  function suspend(){reader.reset();}
  function codeFor(command){
    if(gameState==='INTRO'&&command==='K3')return 'KeyM';
    if(command==='K2')return gameState==='PLAYING'?'KeyP':'Enter';
    if(command==='L1')return gameState==='PLAYING'?'Space':null;
    if(['K1','K3','K4'].includes(command))return gameState==='PLAYING'?{K1:'KeyC',K3:'KeyX',K4:'KeyY'}[command]:null;
    // Physical joystick is menu-only; UP must never invoke keyboard jump during play.
    if(gameState==='PLAYING'||gameState==='INTRO')return null;
    return {UP:'ArrowUp',DOWN:'ArrowDown',LEFT:'ArrowLeft',RIGHT:'ArrowRight'}[command];
  }
  function frame(now){
    requestAnimationFrame(frame);
    if(document.hidden||!document.hasFocus()||window.ArcadeSetup?.isOpen){suspend();return;}
    try{
      const pads=Array.from(navigator.getGamepads?.()||[]).filter(p=>A.matches(p,reader.profile));
      // Never silently select between two identically matching controllers.
      const startContext=context(),state=reader.sample(pads.length===1?pads[0]:null,now,startContext);
      window.ArcadeGame.lastState=state;
      for(const command of state.pressed){
        if(context()!==startContext)break;
        const code=codeFor(command);
        if(code){handleGameKey({code,key:code,repeat:false,preventDefault(){}});if(gameState!=='INTRO'&&typeof playBackgroundMusic==='function'&&bgMusic.paused)playBackgroundMusic();}
      }
      if(state.combo.reached&&externalReturn.enabled&&typeof externalReturn.handler==='function')externalReturn.handler();
    }catch(error){suspend();window.ArcadeGame.lastError=error.message;}
  }
  window.ArcadeGame={get ready(){return reader.ready && reader.context===context();},get profile(){return A.clone(reader.profile);},configure(profile){reader.configure(runtimeProfile(profile));this.profileSource='Temporária — sessão atual';},profileSource:loaded.source,externalReturn,suspend,
    pauseForSetup(){if(gameState==='PLAYING'){pauseOption=0;gameState='PAUSED';}suspend();},lastState:null,lastError:null};
  window.addEventListener('blur',suspend);window.addEventListener('focus',suspend);
  document.addEventListener('visibilitychange',suspend);
  window.addEventListener('gamepaddisconnected',suspend);window.addEventListener('gamepadconnected',suspend);
  requestAnimationFrame(frame);
})();

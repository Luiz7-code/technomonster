/* Physical input adapter: uses the existing action handler, never game rules. */
(function(){
  'use strict';
  const A=window.ArcadeInput;
  let reader;
  try{reader=new A.Reader(window.TECHNOMONSTER_ARCADE_CONFIG||A.referenceProfile());}
  catch(error){console.warn('Configuração arcade recusada:',error.message);reader=new A.Reader({...A.referenceProfile(),bindings:A.emptyBindings()});}
  function context(){return [gameState,tutorialPromptVisible(),titleUI.pending,tutorial.active?tutorial.step:''].join('|');}
  function suspend(){reader.reset();}
  function codeFor(command){
    if(command==='K4')return gameState==='PLAYING'?'Space':'Enter';
    if(command==='L1')return ['PLAYING','PAUSED'].includes(gameState)?'KeyP':'Enter';
    if(['K1','K2','K3'].includes(command))return gameState==='PLAYING'?{K1:'KeyC',K2:'KeyX',K3:'KeyY'}[command]:null;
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
        if(context()!==startContext){suspend();break;}
        const code=codeFor(command);
        if(code){handleGameKey({code,key:code,repeat:false,preventDefault(){}});if(gameState!=='INTRO'&&typeof playBackgroundMusic==='function'&&bgMusic.paused)playBackgroundMusic();}
      }
      // state.combo reports detection only. No external-menu action is installed.
    }catch(error){suspend();window.ArcadeGame.lastError=error.message;}
  }
  window.ArcadeGame={get ready(){return reader.ready && reader.context===context();},get profile(){return A.clone(reader.profile);},configure(profile){reader.configure(profile);},suspend,
    pauseForSetup(){if(gameState==='PLAYING'){pauseOption=0;gameState='PAUSED';}suspend();},lastState:null,lastError:null};
  window.addEventListener('blur',suspend);window.addEventListener('focus',suspend);
  document.addEventListener('visibilitychange',suspend);
  window.addEventListener('gamepaddisconnected',suspend);window.addEventListener('gamepadconnected',suspend);
  requestAnimationFrame(frame);
})();

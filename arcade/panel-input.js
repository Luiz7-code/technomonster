(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ArcadePanel=api;})(globalThis,function(){
  'use strict';
  const defaults={K1:0,K2:1,K3:2,K4:3,L1:null};
  const layout={K1:'Inferior esquerdo · △ Coletar reciclável',K2:'Superior esquerdo · × Pausar / confirmar',K3:'Inferior central · ★ Guardar eletrônico',K4:'Superior direito · □ Plantar',L1:'Inferior direito · ○ Pular'};
  class PanelInput {
    constructor(){this.configure(defaults,null);}
    configure(mapping,holdMs){
      const used=new Set(),next={};
      for(const key of Object.keys(defaults)){const n=mapping[key];if(n!==null&&(!Number.isInteger(n)||n<0||used.has(n)))throw Error('Use índices inteiros distintos ou deixe sem calibração.');if(n!==null)used.add(n);next[key]=n;}
      if(holdMs!==null&&(!Number.isFinite(holdMs)||holdMs<=0))throw Error('A duração precisa ser positiva ou ficar indefinida.');
      this.mapping=next;this.holdMs=holdMs;this.reset();
    }
    reset(){this.started=null;this.last=null;this.identity=null;this.fired=false;}
    update(pad,now,observable=true){
      const keys=Object.fromEntries(Object.entries(this.mapping).map(([k,i])=>[k,!!(observable&&pad?.connected!==false&&i!==null&&pad?.buttons?.[i]?.pressed)]));
      const identity=pad?JSON.stringify([pad.index,pad.id,pad.buttons?.length]):null;
      if(!observable||!pad||pad.connected===false||identity!==this.identity||this.last!==null&&(now<this.last||now-this.last>250)){this.reset();this.identity=identity;}
      this.last=now;
      let reached=false,elapsedMs=0;
      if(keys.K1&&keys.K3){if(this.started===null)this.started=now;elapsedMs=now-this.started;if(this.holdMs!==null&&elapsedMs>=this.holdMs&&!this.fired){this.fired=true;reached=true;}}
      else {this.started=null;this.fired=false;}
      // Observe only; never consume actions, dispatch keys, navigate or close windows.
      return {keys,actions:{collect:keys.K1,store:keys.K3,plant:keys.K4,jump:keys.L1,pauseConfirm:keys.K2},combo:{held:keys.K1&&keys.K3,elapsedMs,thresholdMs:this.holdMs,reached,latched:this.fired,externalReturnEnabled:false}};
    }
  }
  return {defaults,layout,PanelInput};
});

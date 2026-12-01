/* Plain script + CommonJS for offline file:// use and dependency-free tests. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GamepadDiagnostic=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const finite=v=>Number.isFinite(Number(v))?Number(v):0;
  const copy=v=>JSON.parse(JSON.stringify(v));
  function snapshot(pad) {
    return {index:pad.index,id:String(pad.id||''),mapping:String(pad.mapping||''),connected:pad.connected!==false,timestamp:finite(pad.timestamp),
      buttons:Array.from(pad.buttons||[],b=>({pressed:!!b.pressed,touched:!!b.touched,value:finite(b.value)})),axes:Array.from(pad.axes||[],finite)};
  }
  class Tracker {
    constructor(source,{limit=1000,clock=()=>new Date().toISOString()}={}) {
      if(!['real','simulation'].includes(source))throw Error('Origem inválida');
      this.source=source;this.limit=limit;this.clock=clock;this.startedAt=clock();this.current=new Map();this.seen=new Map();this.events=[];this.dropped=0;this.sequence=0;this.revision=0;this.samples=0;this.lastSampleAt=null;this.crossDeviceSignals='';this.neutrals=new Map();
    }
    log(type,index,details={}) {
      this.events.push({sequence:++this.sequence,at:this.clock(),source:this.source,index,type,details:copy(details)});
      if(this.events.length>this.limit){this.events.shift();this.dropped++;}this.revision++;
    }
    clearEvents(){this.events=[];this.dropped=0;this.log('log-cleared',null);}
    identity(p){return JSON.stringify([p.index,p.id,p.mapping,p.buttons.length,p.axes.length]);}
    axisState(value,previous=0){const magnitude=Math.abs(value);return magnitude>=.2?Math.sign(value):magnitude<=.15?0:previous;}
    recordNeutral() {
      for(const state of this.current.values()) {
        if(state.pad.buttons.some(b=>b.pressed))throw Error('Solte as botoeiras antes de registrar o repouso.');
      }
      for(const state of this.current.values()) {
        this.neutrals.set(this.identity(state.pad),[...state.pad.axes]);
        state.axisStates.fill(0);
        this.log('neutral-recorded',state.pad.index,{axes:state.pad.axes});
      }
    }
    disconnect(state,reason) {
      state.pad.buttons.forEach((b,i)=>{if(b.pressed)this.log('button-up',state.pad.index,{button:i,value:0,reason});});
      state.axisStates.forEach((a,i)=>{if(a)this.log('axis-neutral',state.pad.index,{axis:i,reason});});
      this.log('disconnected',state.pad.index,{id:state.pad.id,reason});
    }
    sample(pads) {
      const next=new Map();for(const p of Array.from(pads||[]))if(p&&p.connected!==false&&Number.isInteger(p.index))next.set(p.index,snapshot(p));
      for(const [index,state] of this.current) {
        if(!next.has(index)||this.identity(next.get(index))!==this.identity(state.pad)) {this.disconnect(state,next.has(index)?'device-replaced':'not-in-snapshot');this.current.delete(index);}
      }
      for(const [index,pad] of next) {
        let state=this.current.get(index);const identity=this.identity(pad);
        if(!state) {
          state={pad:{...pad,buttons:pad.buttons.map(()=>({pressed:false,touched:false,value:0}))},axisStates:pad.axes.map(()=>0),combination:''};
          this.log('connected',index,{id:pad.id,mapping:pad.mapping,buttons:pad.buttons.length,axes:pad.axes.length});
        }
        if(!this.neutrals.has(identity))this.neutrals.set(identity,pad.axes.map(v=>Math.abs(v)>1.05?v:0));
        const neutral=this.neutrals.get(identity);
        let stats=this.seen.get(identity);
        if(!stats){stats={index,id:pad.id,mapping:pad.mapping,buttonCount:pad.buttons.length,axisCount:pad.axes.length,firstSeenAt:this.clock(),lastSeenAt:null,pressedButtons:[],axisRanges:pad.axes.map(v=>({min:v,max:v})),maxSimultaneous:0,combinations:[]};this.seen.set(identity,stats);}
        stats.lastSeenAt=this.clock();
        pad.buttons.forEach((b,i)=>{
          if(b.pressed!==state.pad.buttons[i].pressed)this.log(b.pressed?'button-down':'button-up',index,{button:i,value:b.value});
          if(b.pressed&&!stats.pressedButtons.includes(i))stats.pressedButtons.push(i);
        });
        pad.axes.forEach((v,i)=>{
          // A value outside the normal axis range is a neutral POV sentinel, not a held direction.
          if(Math.abs(v)>1.05)neutral[i]=v;
          const active=this.axisState(v-neutral[i],state.axisStates[i]);
          if(active!==state.axisStates[i])this.log(active?'axis-active':'axis-neutral',index,{axis:i,value:v,direction:active});
          state.axisStates[i]=active;stats.axisRanges[i].min=Math.min(stats.axisRanges[i].min,v);stats.axisRanges[i].max=Math.max(stats.axisRanges[i].max,v);
        });
        const signals=pad.buttons.flatMap((b,i)=>b.pressed?[`B${i}`]:[]).concat(state.axisStates.flatMap((a,i)=>a?[`A${i}${a>0?'+':'−'}`]:[]));
        const combination=signals.length>=2?signals.join(' + '):'';
        if(combination!==state.combination) {
          if(combination)this.log('simultaneous',index,{signals});else if(state.combination)this.log('simultaneous-ended',index);
          state.combination=combination;
        }
        if(combination&&!stats.combinations.includes(combination)&&stats.combinations.length<100)stats.combinations.push(combination);
        stats.maxSimultaneous=Math.max(stats.maxSimultaneous,signals.length);
        state.pad=pad;state.signals=signals;this.current.set(index,state);
      }
      const active=Array.from(this.current.values()).filter(s=>s.signals.length);
      const crossDeviceSignals=active.length>1?active.flatMap(s=>s.signals.map(signal=>`#${s.pad.index}:${signal}`)).join(' + '):'';
      if(crossDeviceSignals!==this.crossDeviceSignals){this.log(crossDeviceSignals?'simultaneous-devices':'simultaneous-devices-ended',null,{signals:crossDeviceSignals});this.crossDeviceSignals=crossDeviceSignals;}
      this.samples++;this.lastSampleAt=this.clock();
    }
    report(environment={},notes='') {
      return copy({schemaVersion:1,source:this.source,simulated:this.source==='simulation',startedAt:this.startedAt,exportedAt:this.clock(),environment,
        validation:'Compatibilidade com ARC-968/Linux Mint ainda requer validação física.',sampling:{samples:this.samples,lastSampleAt:this.lastSampleAt,axisActivation:.2,axisNeutral:.15,limitations:'Amostragem por frame; pode perder pulsos entre amostras ou em segundo plano. Até 100 combinações distintas por dispositivo.'},
        notes,axisNeutrals:Array.from(this.neutrals,([identity,axes])=>({identity,axes})),crossDeviceSignals:this.crossDeviceSignals,devices:Array.from(this.current.values(),s=>s.pad),observedDevices:Array.from(this.seen.values()),eventRetention:{limit:this.limit,retained:this.events.length,dropped:this.dropped},events:this.events});
    }
  }
  function simulatedPad(index=0,buttons=12,axes=4){return {index,id:`SIMULADO • Controle ${index}`,mapping:'',connected:true,timestamp:0,buttons:Array.from({length:buttons},()=>({pressed:false,touched:false,value:0})),axes:Array(axes).fill(0)};}
  return {Tracker,snapshot,simulatedPad};
});

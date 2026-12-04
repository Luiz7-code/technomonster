/* Offline shared input/calibration logic. No DOM, navigation or game rules. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ArcadeInput = api;
})(globalThis, function() {
  'use strict';
  const commands = ['K1', 'K2', 'K3', 'K4', 'L1', 'UP', 'DOWN', 'LEFT', 'RIGHT'];
  const clone = value => JSON.parse(JSON.stringify(value));
  const emptyBindings = () => Object.fromEntries(commands.map(k => [k, null]));
  function referenceProfile() {
    const bindings = emptyBindings();
    ['K1','K2','K3','K4'].forEach((k,index) => bindings[k] = {type:'button',index});
    return {version:1, device:null, neutral:[], bindings, holdMs:null};
  }
  function validate(raw) {
    if (!raw || raw.version !== 1) throw Error('Versão de configuração inválida.');
    const p = {version:1, device:null, neutral:[], bindings:emptyBindings(), holdMs:null};
    if (raw.device !== null) {
      const d = raw.device;
      if (!d || typeof d.id !== 'string' || !Number.isInteger(d.buttons) || d.buttons < 0 || d.buttons > 256 || !Number.isInteger(d.axes) || d.axes < 0 || d.axes > 256) throw Error('Dispositivo inválido.');
      p.device = {id:d.id,buttons:d.buttons,axes:d.axes};
    }
    if (!Array.isArray(raw.neutral) || raw.neutral.length > 256 || !raw.neutral.every(Number.isFinite)) throw Error('Repouso inválido.');
    p.neutral = [...raw.neutral];
    if (raw.holdMs !== null) {
      if (!Number.isFinite(raw.holdMs) || raw.holdMs < 100 || raw.holdMs > 60000) throw Error('Duração deve ser de 100 a 60000 ms, ou null.');
      p.holdMs = raw.holdMs;
    }
    const seen = new Set();
    for (const k of commands) {
      const b = raw.bindings?.[k];
      if (b === null || b === undefined) continue;
      if (!Number.isInteger(b.index) || b.index < 0 || b.index > 255) throw Error('Índice inválido: '+k);
      let next;
      if (b.type === 'button') next = {type:'button',index:b.index};
      else if (b.type === 'axis' && Number.isFinite(b.neutral) && [-1,1].includes(b.sign)) next = {type:'axis',index:b.index,neutral:b.neutral,sign:b.sign};
      else if (b.type === 'hat' && Number.isFinite(b.neutral) && Array.isArray(b.values) && b.values.length > 0 && b.values.length <= 8 && b.values.every(v => Number.isFinite(v) && Math.abs(v-b.neutral) > .1)) next = {type:'hat',index:b.index,neutral:b.neutral,values:[...new Set(b.values)].sort((a,b)=>a-b)};
      else throw Error('Sinal inválido: '+k);
      if (p.device && b.index >= (b.type === 'button' ? p.device.buttons : p.device.axes)) throw Error('Índice fora do dispositivo: '+k);
      // Hats may share diagonal values; their central directions must differ.
      const signature = JSON.stringify(next);
      if (seen.has(signature)) throw Error('Sinal duplicado: '+k);
      seen.add(signature); p.bindings[k] = next;
    }
    return p;
  }
  function identity(pad) { return pad ? JSON.stringify([pad.index,pad.id,pad.buttons.length,pad.axes.length]) : ''; }
  function matches(pad, profile) {
    if (!pad || pad.connected === false) return false;
    const d = profile.device;
    return d ? pad.id === d.id && pad.buttons.length === d.buttons && pad.axes.length === d.axes : /0079.*0006|Generic USB Joystick/i.test(pad.id);
  }
  function active(binding, pad, previous=false) {
    if (!binding || !pad || pad.connected === false) return false;
    if (binding.type === 'button') return !!pad.buttons[binding.index]?.pressed;
    const v = pad.axes[binding.index];
    if (!Number.isFinite(v)) return false;
    if (binding.type === 'hat') return binding.values.some(n => Math.abs(v-n) < (previous ? .09 : .06));
    return (v-binding.neutral)*binding.sign >= (previous ? .18 : .4);
  }
  // Capture a single deliberate signal against an explicitly recorded rest pose.
  function candidates(pad, neutral, mode='auto', command='') {
    const list = [];
    pad.buttons.forEach((b,index) => { if (b.pressed) list.push({type:'button',index}); });
    pad.axes.forEach((v,index) => {
      const n = neutral[index];
      if (!Number.isFinite(n) || !Number.isFinite(v) || Math.abs(v-n) < (mode==='hat'?.1:.4)) return;
      if (mode === 'hat' || (mode === 'auto' && Math.abs(n) > 1.05)) {
        let values = [v];
        // Standard normalized eight-position POV values; include adjacent diagonals.
        // Unknown encodings remain exact-value bindings instead of guessing a layout.
        const sector = Math.round((v+1)*3.5);
        if (['UP','DOWN','LEFT','RIGHT'].includes(command) && sector >= 0 && sector <= 7 && Math.abs(v-(-1+sector*2/7)) < .04) {
          values = [-1+((sector+7)%8)*2/7, -1+sector*2/7, -1+((sector+1)%8)*2/7];
        }
        list.push({type:'hat',index,neutral:n,values});
      } else list.push({type:'axis',index,neutral:n,sign:Math.sign(v-n)});
    });
    return list;
  }
  class Reader {
    constructor(profile) { this.configure(profile); }
    configure(profile) { this.profile = validate(profile); this.reset(); }
    reset() { this.id='';this.context=null;this.last=null;this.ready=false;this.neutralSince=null;this.previous={};this.heldSince=null;this.fired=false; }
    sample(pad, now, context, observable=true) {
      const id=identity(pad);
      if (!observable || !matches(pad,this.profile)) { this.reset(); return {pressed:[],keys:{},combo:{reached:false,externalReturnEnabled:false}}; }
      if (id !== this.id || this.last !== null && (now-this.last > 250 || now < this.last)) {
        this.reset();this.id=id;this.context=context;
      }
      // Context transitions disarm actions, but do not cancel an intentional Star + Triangle hold.
      if(context !== this.context){this.context=context;this.ready=false;this.neutralSince=null;}
      this.last=now;
      const keys=Object.fromEntries(commands.map(k=>[k,active(this.profile.bindings[k],pad,this.previous[k])]));
      if(keys.UP&&keys.DOWN)keys.UP=keys.DOWN=false;
      if(keys.LEFT&&keys.RIGHT)keys.LEFT=keys.RIGHT=false;
      const any = commands.some(k=>active(this.profile.bindings[k],pad,this.previous[k]));
      let reached=false,elapsedMs=0;
      if(keys.K1&&keys.K3) {
        if(this.heldSince===null&&this.ready)this.heldSince=now;
        if(this.heldSince!==null) {
          elapsedMs=now-this.heldSince;
          if(this.profile.holdMs!==null&&elapsedMs>=this.profile.holdMs&&!this.fired){reached=true;this.fired=true;}
        }
      } else {this.heldSince=null;this.fired=false;}
      const combo={reached,held:keys.K1&&keys.K3,elapsedMs,latched:this.fired,externalReturnEnabled:false};
      if (!this.ready) {
        if (any) this.neutralSince=null;
        else { if(this.neutralSince===null)this.neutralSince=now;if(now-this.neutralSince>=150)this.ready=true; }
        this.previous=keys;
        return {pressed:[],keys,combo};
      }
      const pressed=commands.filter(k=>keys[k]&&!this.previous[k]);this.previous=keys;
      return {pressed,keys,combo};
    }
  }
  class Capture {
    constructor(neutral,command,mode='auto',source='') {this.neutral=[...neutral];this.command=command;this.mode=mode;this.source=source;this.reset();}
    reset(){this.phase='rest';this.since=null;this.signal=null;this.token='';}
    sample(pad,now) {
      const resting=!pad.buttons.some(b=>b.pressed)&&pad.axes.every((v,i)=>Math.abs(v-this.neutral[i])<.1);
      const list=candidates(pad,this.neutral,this.mode,this.command).filter(b=>!this.source||this.source===`${b.type==='button'?'button':'axis'}:${b.index}`);
      if(this.phase==='rest') {
        if(!resting)this.since=null;
        else {if(this.since===null)this.since=now;if(now-this.since>=200){this.phase='press';this.since=null;}}
      } else if(this.phase==='press') {
        if(list.length!==1){this.since=null;this.token='';return null;}
        const token=JSON.stringify(list[0]);
        if(token!==this.token){this.token=token;this.since=now;}
        if(now-this.since>=180){this.signal=list[0];this.phase='release';this.since=null;}
      } else if(resting) {
        if(this.since===null)this.since=now;
        if(now-this.since>=200)return clone(this.signal);
      } else this.since=null;
      return null;
    }
  }
  return {commands,clone,emptyBindings,referenceProfile,validate,identity,matches,active,candidates,Reader,Capture};
});

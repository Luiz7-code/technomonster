const assert=require('node:assert/strict');
const {PanelInput,defaults}=require('../panel-input.js');
const {simulatedPad}=require('../gamepad-diagnostic-core.js');
const p=new PanelInput(),pad=simulatedPad();pad.buttons[1].pressed=true;pad.buttons[3].pressed=true;
for(let t=0;t<4000;t+=100){const s=p.update(pad,t);assert.equal(s.combo.reached,false);assert.ok(s.actions.store&&s.actions.jumpConfirm);}
p.configure(defaults,1000);assert.equal(p.update(pad,0).combo.elapsedMs,0);
for(let t=100;t<1000;t+=100)assert.equal(p.update(pad,t).combo.reached,false);
assert.equal(p.update(pad,1000).combo.reached,true);assert.equal(p.update(pad,1100).combo.reached,false);
pad.buttons[1].pressed=false;assert.equal(p.update(pad,1200).combo.elapsedMs,0);pad.buttons[1].pressed=true;p.update(pad,1300);
assert.equal(p.update(pad,1900).combo.elapsedMs,0,'A gap cannot count as a held combination');
p.update(null,2000);assert.equal(p.update(pad,2100).combo.elapsedMs,0);
p.update(pad,2200,false);assert.equal(p.update(pad,2300).combo.elapsedMs,0);
p.configure({...defaults,K2:5,K4:6},500);assert.equal(p.update(pad,2400).combo.held,false);
pad.buttons[5].pressed=true;pad.buttons[6].pressed=true;const s=p.update(pad,2500);assert.ok(s.actions.store&&s.actions.jumpConfirm);assert.equal(s.actions.startPause,false);assert.equal(s.combo.externalReturnEnabled,false);
assert.throws(()=>p.configure({...defaults,L1:0},500));assert.throws(()=>p.configure(defaults,0));
console.log('PASS configurable mapping, unknown L1, immediate simultaneous actions, undefined duration, hold threshold, one-shot detection, release/disconnect/focus/gap reset; external return disabled');

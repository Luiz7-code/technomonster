const assert=require('node:assert/strict');
const A=require('../input-core.js');
const {simulatedPad,Tracker}=require('../gamepad-diagnostic-core.js');
const pad=simulatedPad(0,12,10);pad.id='Generic USB Joystick (Vendor: 0079 Product: 0006)';pad.axes[9]=3.285714;
let profile=A.referenceProfile();profile.device={id:pad.id,buttons:12,axes:10};profile.neutral=[...pad.axes];
// Guided capture: rest, stable press, release. Partial profile has no guessed L1/directions.
function capture(command,press,release,mode='auto') {
 const c=new A.Capture(profile.neutral,command,mode);
 c.sample(pad,0);c.sample(pad,210);press();assert.equal(c.sample(pad,220),null);c.sample(pad,410);release();assert.equal(c.sample(pad,420),null);return c.sample(pad,630);
}
for(let i=0;i<4;i++)profile.bindings['K'+(i+1)]=capture('K'+(i+1),()=>pad.buttons[i].pressed=true,()=>pad.buttons[i].pressed=false);
assert.deepEqual(profile.bindings.K1,{type:'button',index:0});
assert.equal(profile.bindings.L1,null);
profile.bindings.L1=capture('L1',()=>pad.buttons[4].pressed=true,()=>pad.buttons[4].pressed=false);
for(const [k,v] of [['UP',-1],['RIGHT',-3/7],['DOWN',1/7],['LEFT',5/7]])profile.bindings[k]=capture(k,()=>pad.axes[9]=v,()=>pad.axes[9]=3.285714);
profile=A.validate(profile);assert.equal(Object.values(profile.bindings).filter(Boolean).length,9);
assert.deepEqual(A.validate(JSON.parse(JSON.stringify(profile))),profile);
assert.equal(A.active(profile.bindings.UP,pad),false);pad.axes[9]=-5/7;
assert.equal(A.active(profile.bindings.UP,pad),true);assert.equal(A.active(profile.bindings.RIGHT,pad),true);assert.equal(A.active(profile.bindings.LEFT,pad),false);pad.axes[9]=3.285714;
const analog=capture('UP',()=>pad.axes[1]=-.9,()=>pad.axes[1]=0,'axis');assert.equal(analog.type,'axis');
pad.axes[1]=-.3;assert.equal(A.active(analog,pad),false);assert.equal(A.active(analog,pad,true),true);pad.axes[1]=0;
// Simultaneous signals are not accepted by calibration.
const c=new A.Capture(profile.neutral,'K1');c.sample(pad,0);c.sample(pad,210);pad.buttons[0].pressed=pad.buttons[1].pressed=true;c.sample(pad,220);assert.equal(c.sample(pad,500),null);pad.buttons[0].pressed=pad.buttons[1].pressed=false;
// Redundant representations can be explicitly narrowed to the chosen sensor.
const narrowed=new A.Capture(profile.neutral,'UP','auto','axis:9');narrowed.sample(pad,0);narrowed.sample(pad,210);
pad.buttons[5].pressed=true;pad.axes[9]=-1;narrowed.sample(pad,220);narrowed.sample(pad,410);
pad.buttons[5].pressed=false;pad.axes[9]=3.285714;narrowed.sample(pad,420);assert.equal(narrowed.sample(pad,630).type,'hat');
assert.throws(()=>A.validate({...profile,bindings:{...profile.bindings,K2:profile.bindings.K1}}));
assert.throws(()=>A.validate({...profile,holdMs:-1}));assert.throws(()=>A.validate({...profile,version:2}));
const reader=new A.Reader({...profile,holdMs:500});let now=0;
const sample=(context='PLAYING',delta=50,visible=true)=>reader.sample(pad,now+=delta,context,visible);
for(let i=0;i<5;i++)sample();pad.buttons[0].pressed=pad.buttons[2].pressed=true;
assert.deepEqual(sample().pressed,['K1','K3']);let fired=0;for(let i=0;i<15;i++)fired+=sample().combo.reached?1:0;assert.equal(fired,1);assert.equal(sample().combo.externalReturnEnabled,false);
assert.deepEqual(sample('PAUSED').pressed,[]);for(let i=0;i<5;i++)assert.deepEqual(sample('PAUSED').pressed,[]);
pad.buttons[0].pressed=pad.buttons[2].pressed=false;for(let i=0;i<5;i++)sample('PAUSED');pad.buttons[2].pressed=true;assert.deepEqual(sample('PAUSED').pressed,['K3']);
pad.buttons[0].pressed=pad.buttons[2].pressed=false;sample('PAUSED',50,false);assert.deepEqual(sample('PAUSED').pressed,[]);pad.buttons[3].pressed=false;for(let i=0;i<5;i++)sample('PAUSED');
pad.connected=false;sample();pad.connected=true;pad.buttons[3].pressed=true;assert.deepEqual(sample().pressed,[]);pad.buttons[3].pressed=false;for(let i=0;i<5;i++)sample();pad.buttons[3].pressed=true;assert.deepEqual(sample().pressed,['K4']);assert.deepEqual(sample('PLAYING',500).pressed,[]);
pad.buttons[3].pressed=false;const tracker=new Tracker('real');tracker.sample([pad]);assert.equal(tracker.current.get(0).axisStates[9],0);pad.axes[9]=-1;tracker.sample([pad]);assert.notEqual(tracker.current.get(0).axisStates[9],0);pad.axes[9]=3.285714;tracker.sample([pad]);assert.equal(tracker.current.get(0).axisStates[9],0);
pad.axes[2]=.5;tracker.sample([pad]);tracker.recordNeutral();tracker.sample([pad]);assert.equal(tracker.current.get(0).axisStates[2],0);
console.log('PASS complete/partial calibration, analog/hats/diagonals, A9 neutral, validation/roundtrip, hysteresis, simultaneous presses, one-shot hold, focus/context/disconnect/gap guards');

// Star + Triangle survives context changes, but neither alone (nor X) triggers.
for(const b of pad.buttons)b.pressed=false;
reader.configure({...profile,holdMs:500});for(let i=0;i<5;i++)sample();
for(const index of [0,1,2]){
 pad.buttons[index].pressed=true;for(let i=0;i<15;i++)assert.equal(sample().combo.reached,false);
 pad.buttons[index].pressed=false;sample();
}
pad.buttons[0].pressed=pad.buttons[2].pressed=true;assert.deepEqual(sample().pressed,['K1','K3']);
let reached=0;
for(let i=0;i<14;i++){const s=sample(i<5?'PAUSED':'MENU');reached+=Number(s.combo.reached);assert.deepEqual(s.pressed,[]);}
assert.equal(reached,1);assert.equal(sample('MENU').combo.latched,true);
pad.buttons[0].pressed=false;assert.equal(sample('MENU').combo.elapsedMs,0);
pad.buttons[2].pressed=false;for(let i=0;i<5;i++)sample('MENU');
pad.buttons[0].pressed=pad.buttons[2].pressed=true;sample('MENU');
sample('MENU',50,false);for(let i=0;i<15;i++)assert.equal(sample('MENU').combo.reached,false);
pad.buttons[0].pressed=pad.buttons[2].pressed=false;for(let i=0;i<5;i++)sample('MENU');
pad.buttons[0].pressed=pad.buttons[2].pressed=true;sample('MENU');pad.connected=false;sample('MENU');pad.connected=true;
for(let i=0;i<15;i++)assert.equal(sample('MENU').combo.reached,false);
console.log('PASS Star + Triangle only; one-shot across contexts; either release; focus/disconnect rearm');

// Every pair of gameplay action buttons remains independently observable.
for(const pair of [[0,2],[0,3],[0,4],[2,3],[2,4],[3,4]]) {
  for(const b of pad.buttons)b.pressed=false;
  reader.configure(profile);for(let i=0;i<5;i++)sample();
  pair.forEach(i=>pad.buttons[i].pressed=true);
  const expected=pair.map(i=>['K1','K2','K3','K4','L1'][i]);
  assert.deepEqual(sample().pressed,expected);
}
console.log('PASS all six gameplay button pairs remain simultaneous');

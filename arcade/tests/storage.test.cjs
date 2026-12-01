const assert=require('node:assert/strict'),A=require('../input-core.js'),S=require('../profile-storage.js');
const p=A.referenceProfile(),map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
S.saveBrowser(p,null,storage);assert.equal(S.load(null,storage).source,'Armazenamento deste navegador');
assert.deepEqual(S.load(p,storage).profile,p);assert.equal(S.load(p,storage).source,'Arquivo permanente','An updated file supersedes a stale browser override');
assert.throws(()=>S.saveBrowser(p,null,{setItem(){throw Error('blocked');}}));
assert.equal(S.load(null,{getItem(){throw Error('blocked');}}).source,'Referência parcial Windows');
assert.equal(S.load({version:99},storage).profile.bindings.K1,null);
function directory(failure=''){
 const files={'index.html':'<title>TechnoMonster</title>','input-core.js':'core','arcade-config.js':'OLD'},original={...files};
 function handle(name){return {async getFile(){return {text:async()=>files[name]};},async createWritable(){if(failure==='permission')throw Error('denied');let pending='';return {async write(text){if(failure==='write'&&name==='arcade-config.js')throw Error('disk');pending=text;},async close(){if(failure==='close'&&name==='arcade-config.js')throw Error('disk');files[name]=pending;},async abort(){}};}};}
 const dir={name:'TechnoMonster',async getFileHandle(name,opts){if(!(name in files)&&!opts?.create)throw Error('missing');return handle(name);},async getDirectoryHandle(name){assert.equal(name,'arcade');return dir;}};
 return {dir,files,original};
}
(async()=>{
 for(const failure of ['permission','write','close']){const d=directory(failure);await assert.rejects(()=>S.saveDirectory(d.dir,p));assert.equal(d.files['arcade-config.js'],'OLD');}
 const d=directory();await S.saveDirectory(d.dir,p);assert.equal(d.files['arcade-config.js.bak'],'OLD');
 const sandbox={window:{}};require('node:vm').runInNewContext(d.files['arcade-config.js'],sandbox);assert.deepEqual(JSON.parse(JSON.stringify(sandbox.window.TECHNOMONSTER_ARCADE_CONFIG)),p);
 const next=structuredClone(p);next.bindings.L1={type:'button',index:4};await S.saveDirectory(d.dir,next);assert.deepEqual(next.bindings.K1,p.bindings.K1);assert.equal(d.files['arcade-config.js.bak'],S.encode(p));
 console.log('PASS validated file saves, backup/update, denied permissions, write/close failures preserving prior file, browser fallback/blocked storage, precedence, partial profiles');
})().catch(e=>{console.error(e);process.exitCode=1;});

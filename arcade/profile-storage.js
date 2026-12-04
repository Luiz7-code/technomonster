/* File persistence is opt-in. Browser storage is a separate, weaker fallback. */
(function(root,factory){const api=factory(root.ArcadeInput||(typeof require==='function'?require('./input-core.js'):null));if(typeof module==='object'&&module.exports)module.exports=api;else root.ArcadeStorage=api;})(globalThis,function(A){
  const key='technomonster.arcade.profile.v1';
  const encode=p=>'window.TECHNOMONSTER_ARCADE_CONFIG = '+JSON.stringify(A.validate(p),null,2)+';\n';
  function load(file,storage){
    let permanent=null,error='';
    try{if(file)permanent=A.validate(file);}catch(e){error=e.message;}
    try{const saved=JSON.parse(storage?.getItem(key)||'null');if(saved&&saved.base===JSON.stringify(file??null))return {profile:A.validate(saved.profile),source:'Armazenamento deste navegador',error};}catch(e){error=error||e.message;}
    return {profile:permanent|| (file?{...A.referenceProfile(),bindings:A.emptyBindings()}:A.referenceProfile()),source:permanent?'Arquivo permanente':file?'Perfil inválido — calibre novamente':'Referência parcial Windows',error};
  }
  function saveBrowser(profile,file,storage){const value=JSON.stringify({base:JSON.stringify(file??null),profile:A.validate(profile)});storage.setItem(key,value);if(storage.getItem(key)!==value)throw Error('O navegador não confirmou a gravação.');}
  async function write(handle,text){let stream;try{stream=await handle.createWritable();await stream.write(text);await stream.close();}catch(error){try{await stream?.abort();}catch{}throw error;}}
  async function saveDirectory(directory,profile){
    const text=encode(profile);
    const index=await (await directory.getFileHandle('index.html')).getFile();
    if(!(await index.text()).includes('TechnoMonster'))throw Error('Selecione a pasta do TechnoMonster que contém index.html.');
    const arcade=await directory.getDirectoryHandle('arcade');
    await arcade.getFileHandle('input-core.js');
    const target=await arcade.getFileHandle('arcade-config.js');
    const previous=await (await target.getFile()).text();
    // Commit a backup before opening the original. createWritable commits at close.
    await write(await arcade.getFileHandle('arcade-config.js.bak',{create:true}),previous);
    await write(target,text);
    if(await (await target.getFile()).text()!==text){await write(target,previous);throw Error('Verificação falhou; arquivo anterior restaurado.');}
    return directory.name+'/arcade/arcade-config.js';
  }
  async function saveLocal(profile){
    if(!/^https?:$/.test(location.protocol)||!['127.0.0.1','localhost'].includes(location.hostname))throw Error('Abra o jogo pelo auxiliar local documentado em arcade/README.md.');
    const base=window.TECHNOMONSTER_HOST?.apiBase||'/arcade';
    const capability=await fetch(base+'/local-capability',{cache:'no-store'});if(!capability.ok)throw Error('Auxiliar local indisponível.');
    const {token}=await capability.json();
    const result=await fetch(base+'/profile',{method:'POST',headers:{'Content-Type':'application/json','X-Arcade-Token':token},body:JSON.stringify(A.validate(profile))});
    if(!result.ok)throw Error('Gravação local recusada: '+await result.text());return window.TECHNOMONSTER_HOST?'WePlay · calibração permanente':'arcade/arcade-config.js (auxiliar local)';
  }
  return {key,encode,load,saveBrowser,saveDirectory,saveLocal};
});

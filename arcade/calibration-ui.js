(function() {
  'use strict';
  const A=window.ArcadeInput;
  const names={K1:'Coletar · C',K2:'Armazenar · X',K3:'Plantar · Y',K4:'Pular / confirmar',L1:'Start / Pausar (K5)',UP:'Cima',DOWN:'Baixo',LEFT:'Esquerda',RIGHT:'Direita'};
  let host=null,profile=A.referenceProfile(),capture=null,neutralJob=null,queue=[],boundIdentity='',lastTime=null;
  let isOpen=false,notice='',lastList='';
  const $=id=>host.querySelector('#'+id);
  const setNotice=text=>{notice=text;};
  function selectedPad() {return Array.from(navigator.getGamepads?.()||[]).find(p=>p&&String(p.index)===$('arcade-device').value&&p.connected!==false);}
  function cancel(){capture=null;neutralJob=null;queue=[];lastTime=null;}
  function describe(b){if(!b)return 'Não configurado';if(b.type==='button')return 'B'+b.index;if(b.type==='axis')return `A${b.index} ${b.sign>0?'+':'−'} (neutro ${b.neutral.toFixed(3)})`;return `POV A${b.index}: ${b.values.map(v=>v.toFixed(3)).join(', ')}`;}
  function renderBindings(){
    for(const k of A.commands)$('arcade-binding-'+k).textContent=describe(profile.bindings[k]);
    $('arcade-duration').value=profile.holdMs===null?'':profile.holdMs/1000;
  }
  function begin(command) {
    const pad=selectedPad();
    if(!pad||!profile.device||!A.matches(pad,profile)||profile.neutral.length!==pad.axes.length){setNotice('Primeiro registre o repouso deste dispositivo.');return;}
    boundIdentity=A.identity(pad);capture=new A.Capture(profile.neutral,command,$('arcade-mode').value,$('arcade-source').value);lastTime=null;
  }
  function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function exportProfile(js){
    try {const next=A.validate({...profile,holdMs:$('arcade-duration').value===''?null:Number($('arcade-duration').value)*1000});profile=next;const json=JSON.stringify(next,null,2);download(js?'arcade-config.js':'technomonster-arcade.json',js?'window.TECHNOMONSTER_ARCADE_CONFIG = '+json+';\n':json,js?'text/javascript':'application/json');setNotice(js?'Substitua arcade/arcade-config.js pelo arquivo exportado e recarregue o jogo.':'JSON exportado. Importe no próprio jogo usando F8 ou index.html#arcade-config.');}catch(e){setNotice(e.message);}
  }
  function build(container,dialog=false){
    host=container;host.classList.add('arcade-setup');
    host.innerHTML=`<h2>Calibração dos controles</h2><p>Manutenção: use teclado/mouse nesta ferramenta. O jogo usa as nove entradas calibradas. Nenhum botão de alimentação é mapeado.</p>
      <label>Controle USB <select id="arcade-device" aria-label="Controle USB"></select></label>
      <button id="arcade-neutral">1. Registrar repouso</button><small>Solte todas as botoeiras e centralize o joystick. Mantenha por meio segundo. Trocar o dispositivo limpa os vínculos anteriores.</small>
      <label>Interpretação de eixo <select id="arcade-mode"><option value="auto">Automática (analógico / POV com neutro fora da faixa)</option><option value="axis">Eixo analógico</option><option value="hat">POV / Hat (valores discretos)</option></select></label>
      <label>Sinal a capturar <select id="arcade-source"><option value="">Automático — um sinal por vez</option></select></label><small>Se uma direção emitir vários sinais ao mesmo tempo, escolha um B ou A identificado no diagnóstico. Para a sequência completa, prefira Automático; use a seleção específica na recalibração individual.</small>
      <button id="arcade-guide">2. Calibrar os nove comandos</button><button id="arcade-skip">Pular etapa / deixar sem vínculo</button><button id="arcade-cancel">Cancelar captura</button>
      <output id="arcade-status" role="status" aria-live="polite"></output>
      <div class="arcade-scroll"><table><thead><tr><th>Comando</th><th>Sinal</th><th>Ajustar</th></tr></thead><tbody id="arcade-bindings"></tbody></table></div>
      <label>Tempo de teste K2 + K4 (segundos; vazio = indefinido) <input id="arcade-duration" type="number" min="0.1" max="60" step="0.1"></label><small>Retorno externo DESATIVADO. Esta duração só habilita o detector; não executa saída.</small>
      <label>Importar configuração JSON <input id="arcade-import" type="file" accept=".json,application/json"></label>
      <output id="arcade-import-status" role="status" aria-live="polite">Selecione o JSON exportado pela calibração.</output>
      <button id="arcade-json">Exportar JSON</button><button id="arcade-js">Exportar arcade-config.js</button>
      ${dialog?'<button id="arcade-apply">Aplicar no jogo</button><button id="arcade-close">Voltar ao jogo</button>':'<p>Para instalar de forma portátil e offline, substitua o arquivo <code>arcade/arcade-config.js</code> pelo exportado. Para testar sem substituir arquivos, importe o JSON no jogo (F8).</p>'}`;
    for(const k of A.commands){
      const row=document.createElement('tr'),name=document.createElement('td'),value=document.createElement('td'),actions=document.createElement('td'),button=document.createElement('button'),clear=document.createElement('button');
      name.textContent=k+' · '+names[k];value.id='arcade-binding-'+k;button.textContent='Calibrar '+k;button.dataset.command=k;clear.textContent='Limpar';clear.setAttribute('aria-label','Limpar '+k);
      button.onclick=()=>{cancel();queue=[k];begin(k);};clear.onclick=()=>{cancel();profile.bindings[k]=null;renderBindings();};actions.append(button,clear);row.append(name,value,actions);$('arcade-bindings').append(row);
    }
    $('arcade-neutral').onclick=()=>{cancel();const pad=selectedPad();if(!pad){setNotice('Conecte e acione um controle para expô-lo ao navegador.');return;}boundIdentity=A.identity(pad);neutralJob={since:null,axes:null};setNotice('Solte todos os controles e mantenha o joystick centralizado.');};
    $('arcade-guide').onclick=()=>{cancel();queue=[...A.commands];begin(queue[0]);};
    $('arcade-skip').onclick=()=>{if(!capture)return;profile.bindings[capture.command]=null;queue.shift();capture=null;if(queue.length)begin(queue[0]);else setNotice('Calibração parcial pronta.');renderBindings();};
    $('arcade-cancel').onclick=()=>{cancel();setNotice('Captura cancelada. Vínculos concluídos preservados.');};
    $('arcade-device').onchange=()=>{cancel();setNotice('Registre o repouso antes de calibrar o controle selecionado.');};
    $('arcade-json').onclick=()=>exportProfile(false);$('arcade-js').onclick=()=>exportProfile(true);
    // File selection can leave the page unfocused. Render feedback directly,
    // independently of gamepad polling and its focus/visibility guards.
    const importStatus=text=>{ $('arcade-import-status').textContent=text;setNotice(text); };
    $('arcade-import').onclick=e=>{e.target.value='';};
    $('arcade-import').onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      cancel();
      importStatus('Lendo '+file.name+'…');
      if(dialog)$('arcade-apply').disabled=true;
      try{
        if(file.size>65536)throw Error('Configuração muito grande (limite: 64 KB).');
        const raw=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
        if(raw.schemaVersion && raw.events)throw Error('Este arquivo é um relatório de diagnóstico. Use Exportar JSON na página de calibração.');
        const next=A.validate(raw);
        profile=next;renderBindings();
        const count=Object.values(next.bindings).filter(Boolean).length;
        importStatus(file.name+' — Configuração importada: '+count+' de 9 comandos configurados. '+(dialog?'Clique em Aplicar no jogo para ativar.':'Confira os vínculos abaixo ou exporte o perfil portátil.'));
      }catch(error){importStatus('Importação recusada: '+error.message+' A configuração anterior foi mantida.');}
      finally{if(dialog)$('arcade-apply').disabled=false;}
    };
    if(dialog){
      $('arcade-apply').onclick=()=>{try{const next=A.validate({...profile,holdMs:$('arcade-duration').value===''?null:Number($('arcade-duration').value)*1000});window.ArcadeGame.configure(next);profile=next;importStatus('Configuração aplicada no jogo nesta sessão. Clique em Voltar ao jogo. Exporte arcade-config.js para manter nos próximos acessos.');}catch(e){setNotice(e.message);}};
      $('arcade-close').onclick=close;host.addEventListener('cancel',e=>{e.preventDefault();close();});
    }
    renderBindings();
  }
  function tick(now){
    requestAnimationFrame(tick);if(!isOpen)return;
    try {
      if(document.hidden||!document.hasFocus()){if(capture||neutralJob){cancel();setNotice('Captura cancelada por perda de foco; inicie novamente.');}return;}
      const pads=Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected!==false),signature=JSON.stringify(pads.map(p=>[p.index,p.id]));
      if(signature!==lastList){const previous=$('arcade-device').value;$('arcade-device').replaceChildren(...pads.map(p=>{const option=document.createElement('option');option.value=p.index;option.textContent=`#${p.index} · ${p.id} · ${p.buttons.length} botões / ${p.axes.length} eixos`;return option;}));if(pads.some(p=>String(p.index)===previous))$('arcade-device').value=previous;lastList=signature;}
      const pad=selectedPad();
      const sourceIdentity=A.identity(pad);
      if($('arcade-source').dataset.device!==sourceIdentity){
        $('arcade-source').dataset.device=sourceIdentity;
        const options=[['','Automático — um sinal por vez']];
        if(pad){pad.buttons.forEach((_,i)=>options.push(['button:'+i,'B'+i]));pad.axes.forEach((_,i)=>options.push(['axis:'+i,'A'+i]));}
        $('arcade-source').replaceChildren(...options.map(([value,text])=>{const option=document.createElement('option');option.value=value;option.textContent=text;return option;}));
      }
      if((capture||neutralJob)&&(!pad||A.identity(pad)!==boundIdentity||lastTime!==null&&now-lastTime>250)){cancel();setNotice('Leitura interrompida. Reconecte, solte os controles e reinicie a captura.');}
      lastTime=now;
      if(neutralJob&&pad){
        const stable=!pad.buttons.some(b=>b.pressed)&&neutralJob.axes&&pad.axes.every((v,i)=>Math.abs(v-neutralJob.axes[i])<.04);
        if(!stable){neutralJob.since=now;neutralJob.axes=Array.from(pad.axes);}
        else if(now-neutralJob.since>=500){
          if(!A.matches(pad,profile)||!profile.device)profile.bindings=A.emptyBindings();
          profile.device={id:pad.id,buttons:pad.buttons.length,axes:pad.axes.length};profile.neutral=Array.from(pad.axes);
          // A new neutral invalidates axis bindings, but keeps verified button bindings.
          for(const k of A.commands)if(profile.bindings[k]?.type!=='button')profile.bindings[k]=null;
          neutralJob=null;renderBindings();setNotice('Repouso registrado. Calibre individualmente ou inicie a sequência.');
        }
      }
      if(capture&&pad){
        const binding=capture.sample(pad,now),k=capture.command;
        const hints={rest:'Solte todos os controles.',press:'Acione SOMENTE este comando e segure brevemente.',release:'Agora solte e centralize o joystick.'};
        setNotice(`${k} — ${names[k]}: ${hints[capture.phase]}`);
        if(binding){try{profile=A.validate({...profile,bindings:{...profile.bindings,[k]:binding}});queue.shift();capture=null;renderBindings();if(queue.length)begin(queue[0]);else setNotice('Calibração concluída. Exporte ou aplique no jogo.');}catch(e){cancel();setNotice(e.message+' Tente outro sinal ou limpe o vínculo anterior.');}}
      }
      const live=pad?A.commands.filter(k=>A.active(profile.bindings[k],pad)).join(' + '):'';
      const text=notice+'\nAtivos: '+(live||'nenhum')+(!pad?' · nenhum controle exposto':'');
      if($('arcade-status').textContent!==text)$('arcade-status').textContent=text;
    }catch(e){cancel();setNotice('Leitura indisponível: '+e.message);$('arcade-status').textContent=notice;}
  }
  function open(){
    if(!host){const dialog=document.createElement('dialog');document.body.append(dialog);build(dialog,true);}
    profile=A.clone(window.ArcadeGame?.profile||A.referenceProfile());renderBindings();cancel();$('arcade-import').value='';$('arcade-import-status').textContent='Selecione o JSON exportado pela calibração.';window.ArcadeGame?.pauseForSetup();isOpen=true;host.showModal();setNotice('Importe um JSON ou calibre o painel. Solte os botões antes de voltar ao jogo.');
  }
  function close(){cancel();isOpen=false;host.close();window.ArcadeGame?.suspend();}
  window.ArcadeSetup={open,get isOpen(){return isOpen;}};
  if(document.body.hasAttribute('data-arcade-calibration')){try{profile=A.validate(window.TECHNOMONSTER_ARCADE_CONFIG||A.referenceProfile());}catch{}build(document.getElementById('arcade-calibration-root'));isOpen=true;}
  else {window.addEventListener('keydown',e=>{if(e.code==='F8'){e.preventDefault();if(!isOpen)open();}});if(location.hash==='#arcade-config')open();}
  requestAnimationFrame(tick);
})();

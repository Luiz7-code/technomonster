(function(){
  'use strict';
  const {Tracker,simulatedPad}=window.GamepadDiagnostic;
  const $=id=>document.getElementById(id);
  const trackers={real:new Tracker('real'),simulation:new Tracker('simulation')};
  const panels={real:new ArcadePanel.PanelInput(),simulation:new ArcadePanel.PanelInput()};
  const panelDevices={real:0,simulation:0},panelStates={real:null,simulation:null};
  function updatePanel(pads){
    const pad=Array.from(pads||[]).find(p=>p&&p.index===panelDevices[source]);
    panelStates[source]=panels[source].update(pad,performance.now(),!document.hidden&&document.hasFocus());
    if(panelStates[source].combo.reached)trackers[source].log('return-combo-detected',pad.index,{durationMs:panels[source].holdMs,externalReturnEnabled:false});
  }
  const simulated=[simulatedPad(0),simulatedPad(3,6,2)];simulated[1].connected=false;
  let source='real',lastError='',lastLoggedError='',lastRender=0,lastLogRevision=-1;
  const cards=new Map(),notes={real:'',simulation:''},simWidgets=[];
  const labels={'neutral-recorded':'Repouso registrado','return-combo-detected':'Combinação de retorno detectada (saída desativada)','panel-calibration':'Calibração do painel',connected:'Conectado / observado',disconnected:'Desconectado / ausente','button-down':'Pressionamento','button-up':'Liberação','axis-active':'Eixo ativo','axis-neutral':'Eixo neutro',simultaneous:'Simultâneos','simultaneous-devices':'Simultâneos entre controles','simultaneous-devices-ended':'Fim entre controles','simultaneous-ended':'Fim da combinação','mode-enter':'Leitura selecionada','mode-leave':'Leitura suspensa','visibility':'Visibilidade','focus':'Foco','read-error':'Erro de leitura','read-recovered':'Leitura restabelecida','log-cleared':'Eventos limpos'};
  function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;}
  function setText(el,text){if(el.textContent!==String(text))el.textContent=text;}
  function fact(parent,name,value){const group=node('div',undefined,'fact');group.append(node('dt',name),node('dd',value));parent.append(group);}
  function environment(){
    let policy='não informada';try{const p=document.permissionsPolicy||document.featurePolicy;if(p&&typeof p.allowsFeature==='function')policy=p.allowsFeature('gamepad')?'permitida':'bloqueada';}catch{}
    return {userAgent:navigator.userAgent,platform:navigator.platform,protocol:location.protocol,secureContext:window.isSecureContext===true,gamepadAPI:typeof navigator.getGamepads==='function',gamepadPolicy:policy,visibility:document.visibilityState,focused:document.hasFocus(),lastReadError:source==='real'?lastError:null,expectedHardware:'ARC-968 (informado; não validado fisicamente)',physicalControls:['UP','DOWN','LEFT','RIGHT','K1','K2','K3','K4','L1'],excluded:'Botão branco isolado: alimentação elétrica, sem função no software'};
  }
  function poll(){
    if(document.hidden){panels[source].reset();panelStates[source]=null;return;}
    if(source==='simulation'){trackers.simulation.sample(simulated);updatePanel(simulated);return;}
    if(typeof navigator.getGamepads!=='function'){panels.real.reset();panelStates.real=null;lastError='Gamepad API indisponível neste navegador/contexto.';return;}
    try {
      const pads=navigator.getGamepads();trackers.real.sample(pads);updatePanel(pads);
      if(lastLoggedError)trackers.real.log('read-recovered',null);
      lastError='';lastLoggedError='';
    }catch(error){
      panels.real.reset();panelStates.real=null;
      lastError=`${error.name||'Erro'}: ${error.message||'Leitura bloqueada'}`;
      if(lastError!==lastLoggedError){trackers.real.log('read-error',null,{error:lastError});lastLoggedError=lastError;}
    }
  }
  function renderEnvironment(){
    const e=environment();$('environment').replaceChildren();
    for(const [name,value] of [['Protocolo',e.protocol],['Contexto seguro',e.secureContext?'Sim':'Não'],['Gamepad API',e.gamepadAPI?'Disponível':'Indisponível'],['Política gamepad',e.gamepadPolicy],['Foco / aba',`${e.focused?'Com foco':'Sem foco'} / ${e.visibility}`],['Plataforma informada',e.platform]])fact($('environment'),name,value);
    let status;
    if(source==='simulation') status='SIMULAÇÃO ATIVA — nenhum dado desta visualização comprova funcionamento da ARC-968. A leitura real está suspensa.';
    else if(lastError) status=`Leitura real indisponível: ${lastError}\nOs estados anteriores, se houver, estão desatualizados. Verifique o contexto e o navegador.`;
    else if(document.hidden)status='Aba oculta: amostragem pausada. Volte à página para continuar.';
    else if(!trackers.real.current.size)status='Leitura real: nenhum controle exposto. Clique em Verificar agora, mantenha a página em foco e pressione uma botoeira ou mova o joystick.';
    else status=`LEITURA REAL — ${trackers.real.current.size} controle(s) observado(s). Teste sinais isolados e simultâneos. ${e.focused?'':'Janela sem foco: o navegador pode limitar a atualização.'}`;
    setText($('status'),status);
  }
  function buildCard(pad){
    const card=node('article',undefined,'controller');card.dataset.index=pad.index;
    card.append(node('h3',`${source==='simulation'?'SIMULADO':'REAL'} · índice ${pad.index} · ${pad.id||'(sem identificação)'}`));
    const facts=node('dl',undefined,'facts');for(const [k,v] of [['Mapeamento',pad.mapping||'vazio (não padronizado)'],['Botões',pad.buttons.length],['Eixos',pad.axes.length]])fact(facts,k,v);
    const time=node('p',undefined,'muted');card.append(facts,time,node('h4','Botões — índices recebidos'));
    const buttons=node('div',undefined,'signal-grid');
    const buttonViews=pad.buttons.map((_,i)=>{const cell=node('div',undefined,'signal');const value=node('output'),state=node('small');cell.append(node('b',`B${i}`),value,state);buttons.append(cell);return {cell,value,state};});card.append(buttons,node('h4','Eixos — valores brutos'));
    const axes=node('div',undefined,'axes');
    const axisViews=pad.axes.map((_,i)=>{const cell=node('div',undefined,'axis'),title=node('span',`A${i}`),value=node('output'),meter=node('meter');meter.min=-1;meter.max=1;meter.setAttribute('aria-label',`Valor do eixo ${i}`);cell.append(title,value,meter);axes.append(cell);return {title,value,meter};});card.append(axes);
    const simultaneous=node('p',undefined,'combination');card.append(simultaneous);$('controllers').append(card);
    return {card,time,buttonViews,axisViews,simultaneous,identity:trackers[source].identity(pad)};
  }
  function renderControllers(){
    const tracker=trackers[source];
    $('all-signals').hidden=!tracker.crossDeviceSignals;setText($('all-signals'),`SIMULTÂNEOS ENTRE CONTROLES: ${tracker.crossDeviceSignals}`);
    for(const [index,view] of cards)if(!tracker.current.has(index)||tracker.identity(tracker.current.get(index).pad)!==view.identity){view.card.remove();cards.delete(index);}
    for(const [index,state] of tracker.current){
      const p=state.pad;let view=cards.get(index);if(!view){view=buildCard(p);cards.set(index,view);}
      setText(view.time,`Timestamp da API: ${p.timestamp.toFixed(1)} · amostra: ${tracker.lastSampleAt||'—'}${source==='real'&&lastError?' · DESATUALIZADO':''}`);
      p.buttons.forEach((b,i)=>{const v=view.buttonViews[i];v.cell.classList.toggle('active',b.pressed);setText(v.value,b.value.toFixed(3));setText(v.state,`${b.pressed?'PRESSIONADO':'solto'} · toque ${b.touched?'sim':'não'}`);});
      p.axes.forEach((a,i)=>{const v=view.axisViews[i];setText(v.value,a.toFixed(4));setText(v.title,`A${i} · ${state.axisStates[i]===0?'neutro':state.axisStates[i]>0?'ativo +':'ativo −'}`);v.meter.value=a;});
      setText(view.simultaneous,state.signals.length>=2?`SIMULTÂNEOS (${state.signals.length}): ${state.signals.join(' + ')}`:state.signals.length?`Sinal isolado: ${state.signals[0]}`:'Nenhum sinal ativo.');
    }
    $('empty').hidden=tracker.current.size>0;
    setText($('empty'),source==='simulation'?'Nenhum controle simulado conectado. Use as opções do laboratório.':'Nenhum controle exposto pelo navegador. Isso não confirma ausência de dispositivo USB.');
    setText($('count'),`${tracker.current.size} ${source==='simulation'?'simulado(s)':'real(is)'}`);
  }
  function renderEvents(){
    const tracker=trackers[source];if(lastLogRevision===tracker.revision)return;lastLogRevision=tracker.revision;
    const rows=tracker.events.slice(-120).reverse().map(e=>{const row=node('tr');for(const value of [e.at.slice(11,23),e.source==='simulation'?'SIMULADO':'REAL',e.index===null?'—':`#${e.index}`,labels[e.type]||e.type,JSON.stringify(e.details)])row.append(node('td',value));return row;});$('events').replaceChildren(...rows);
    setText($('log-count'),`${tracker.events.length} retidos · ${tracker.dropped} descartados pelo limite · mostrando os últimos 120`);
  }
  function render(){renderEnvironment();renderControllers();renderEvents();const state=panelStates[source];setText($('panel-live'),`${source==='real'?'REAL':'SIMULADO'} · ${state?Object.entries(state.keys).filter(([,v])=>v).map(([k])=>k).join(' + ')||'Nenhuma tecla do painel ativa':'Sem leitura válida'} · ★ + △ (K3 + K1) mantidos: ${state?(state.combo.elapsedMs/1000).toFixed(1):'0.0'} s · ${state?.combo.latched?'limiar detectado; nenhuma saída executada':panels[source].holdMs===null?'tempo ainda indefinido':'retorno externo desativado'}`);}
  function switchSource(value){
    if(value===source)return;notes[source]=$('notes').value;
    trackers[source].log('mode-leave',null,{note:'Fim do intervalo observado; transições durante a suspensão podem ser perdidas.'});
    panels[source].reset();source=value;panels[source].reset();panelStates[source]=null;loadPanelForm();trackers[source].log('mode-enter',null,{note:'Somente esta origem está sendo amostrada.'});
    cards.clear();$('controllers').replaceChildren();lastLogRevision=-1;$('notes').value=notes[source];
    $('simulation').hidden=source!=='simulation';$('source-badge').classList.toggle('sim',source==='simulation');setText($('source-badge'),source==='simulation'?'DADOS SIMULADOS':'LEITURA REAL');
    $('report-text').value='';$('report-preview').open=false;setText($('report-status'),'');poll();render();
  }
  function syncSimWidgets(){
    simulated.forEach((pad,i)=>{const w=simWidgets[i];w.connect.checked=pad.connected;pad.buttons.forEach((b,j)=>{w.buttons[j].disabled=!pad.connected;w.buttons[j].setAttribute('aria-pressed',String(b.pressed));});pad.axes.forEach((a,j)=>{w.axes[j].input.disabled=!pad.connected;w.axes[j].input.value=a;w.axes[j].output.value=a.toFixed(2);});});
  }
  function releaseSim(pad){pad.buttons.forEach(b=>{b.pressed=false;b.touched=false;b.value=0;});pad.axes.fill(0);}
  function buildSimulator(){
    simulated.forEach(pad=>{
      const area=node('div',undefined,'sim-device'),heading=node('h3',pad.id),label=node('label'),connect=node('input');connect.type='checkbox';connect.dataset.simConnect=pad.index;label.append(connect,document.createTextNode(' Conectado (simulado)'));area.append(heading,label);
      const buttons=node('div',undefined,'sim-buttons'),views=[];
      pad.buttons.forEach((_,i)=>{const b=node('button',`B${i}`);b.type='button';b.dataset.simButton=`${pad.index}:${i}`;b.addEventListener('click',()=>{const v=pad.buttons[i];v.pressed=!v.pressed;v.touched=v.pressed;v.value=v.pressed?1:0;pad.timestamp=performance.now();syncSimWidgets();poll();render();});buttons.append(b);views.push(b);});area.append(buttons);
      const axes=pad.axes.map((_,i)=>{const row=node('label',undefined,'sim-axis'),input=node('input'),output=node('output');input.type='range';input.min=-1;input.max=1;input.step=.01;input.value=0;input.dataset.simAxis=`${pad.index}:${i}`;input.addEventListener('input',()=>{pad.axes[i]=Number(input.value);pad.timestamp=performance.now();output.value=pad.axes[i].toFixed(2);poll();render();});row.append(document.createTextNode(`Eixo A${i}`),input,output);area.append(row);return {input,output};});
      connect.addEventListener('change',()=>{pad.connected=connect.checked;releaseSim(pad);syncSimWidgets();poll();render();});
      simWidgets.push({connect,buttons:views,axes});$('sim-controls').append(area);
    });syncSimWidgets();
  }
  function reportText(){poll();const report=trackers[source].report(environment(),$('notes').value);report.panel={mapping:panels[source].mapping,deviceIndex:panelDevices[source],holdMs:panels[source].holdMs,externalReturnEnabled:false,state:panelStates[source]};const text=JSON.stringify(report,null,2);$('report-text').value=text;return text;}
  $('report-preview').addEventListener('toggle',()=>{if($('report-preview').open&&!$('report-text').value)reportText();});
  $('copy-report').addEventListener('click',async()=>{
    const text=reportText(),reportSource=source;$('report-preview').open=true;
    try {if(!navigator.clipboard?.writeText)throw Error('indisponível');await navigator.clipboard.writeText(text);if(source===reportSource)setText($('report-status'),`Relatório ${reportSource==='real'?'REAL':'SIMULADO'} copiado.`);}
    catch {if(source===reportSource){$('report-text').focus();$('report-text').select();setText($('report-status'),'Cópia automática indisponível. O relatório está selecionado: use Ctrl+C para copiar manualmente.');}}
  });
  $('download-report').addEventListener('click',()=>{const text=reportText(),url=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'})),link=node('a');link.href=url;link.download=`technomonster-gamepad-${source}-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setText($('report-status'),`Exportação ${source==='real'?'REAL':'SIMULADA'} solicitada. Confira a pasta de downloads.`);});
  document.querySelectorAll('[name=source]').forEach(input=>input.addEventListener('change',()=>switchSource(input.value)));
  $('refresh').addEventListener('click',()=>{poll();render();});$('clear-log').addEventListener('click',()=>{trackers[source].clearEvents();render();});
  $('sim-reset').addEventListener('click',()=>{simulated.forEach(releaseSim);syncSimWidgets();poll();render();});
  window.addEventListener('gamepadconnected',()=>{if(source==='real'){poll();render();}});
  window.addEventListener('gamepaddisconnected',()=>{if(source==='real'){poll();render();}});
  document.addEventListener('visibilitychange',()=>{trackers[source].log('visibility',null,{state:document.visibilityState,note:'Amostragem suspensa enquanto oculta.'});if(source==='simulation'&&document.hidden){simulated.forEach(releaseSim);syncSimWidgets();trackers.simulation.sample(simulated);}poll();render();});
  for(const type of ['focus','blur'])window.addEventListener(type,()=>{panels[source].reset();panelStates[source]=null;trackers[source].log('focus',null,{focused:document.hasFocus()});renderEnvironment();});
  for(const [key,label] of Object.entries(ArcadePanel.layout)){
    const wrapper=node('label',`${key} — ${label}`, 'block'),input=node('input');input.id=`map-${key}`;input.type='number';input.min=0;input.step=1;input.placeholder='Não calibrado';input.style.width='100%';wrapper.append(input);$('panel-fields').append(wrapper);
  }
  function loadPanelForm(){for(const key of Object.keys(ArcadePanel.defaults))$(`map-${key}`).value=panels[source].mapping[key]??'';$('panel-device').value=panelDevices[source];$('panel-duration').value=panels[source].holdMs===null?'':panels[source].holdMs/1000;setText($('panel-feedback'),'');}
  $('record-neutral').onclick=()=>{try{trackers[source].recordNeutral();poll();render();}catch(e){setText($('report-status'),e.message);}};
  $('panel-form').addEventListener('submit',e=>{e.preventDefault();try{const mapping=Object.fromEntries(Object.keys(ArcadePanel.defaults).map(key=>[key,$(`map-${key}`).value===''?null:Number($(`map-${key}`).value)]));const device=Number($('panel-device').value);if(!Number.isInteger(device)||device<0)throw Error('Índice de controle inválido.');panels[source].configure(mapping,$('panel-duration').value===''?null:Number($('panel-duration').value)*1000);panelDevices[source]=device;trackers[source].log('panel-calibration',device,{mapping,holdMs:panels[source].holdMs,externalReturnEnabled:false});setText($('panel-feedback'),'Calibração aplicada nesta origem. Retorno externo permanece desativado.');poll();render();}catch(error){setText($('panel-feedback'),error.message);}});
  loadPanelForm();
  buildSimulator();trackers.real.log('mode-enter',null);poll();render();
  function frame(now){poll();if(now-lastRender>=50){render();lastRender=now;}requestAnimationFrame(frame);}requestAnimationFrame(frame);
})();

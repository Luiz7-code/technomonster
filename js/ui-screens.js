// Screen presentation shares typography, wrapping and mouse targets.
const gameOverArtwork=new Image();
gameOverArtwork.src='encerramento-v1.png';
const GAMEOVER_ART_WIDTH=1672;
const GAMEOVER_ART_HEIGHT=941;

function gameOverLayout() {
  const aspect=canvas.width/canvas.height;
  if(aspect<1.2) {
    const artHeightLimit=canvas.height<650?canvas.height*.24:canvas.height*.32;
    const scale=Math.min(canvas.width/GAMEOVER_ART_WIDTH,artHeightLimit/GAMEOVER_ART_HEIGHT);
    const art={x:(canvas.width-GAMEOVER_ART_WIDTH*scale)/2,y:12,w:GAMEOVER_ART_WIDTH*scale,h:GAMEOVER_ART_HEIGHT*scale};
    const panelY=art.y+art.h+10,panelH=Math.max(0,canvas.height-panelY-12);
    const panel={x:12,y:panelY,w:canvas.width-24,h:panelH};
    const buttonW=Math.min(panel.w-16,380),buttonH=Math.min(54,Math.max(38,panelH*.12));
    const buttonX=(canvas.width-buttonW)/2,buttonY=panelY+panelH*.72,gap=Math.max(8,buttonH*.2);
    return {
      portrait:true,art,panel,contentX:panel.x+12,contentW:panel.w-24,
      scale:Math.max(.62,Math.min(1.2,Math.min(canvas.width/390,panelH/600))),
      titleY:panelY+panelH*.07,nameY:panelY+panelH*.14,scoreLabelY:panelY+panelH*.22,
      scoreY:panelY+panelH*.34,recordY:panelY+panelH*.41,
      leaderboardY:panelY+panelH*.47,rowsY:panelY+panelH*.51,rowStep:Math.max(16,panelH*.034),
      buttons:[
        {x:buttonX,y:buttonY,w:buttonW,h:buttonH},
        {x:buttonX,y:buttonY+buttonH+gap,w:buttonW,h:buttonH}
      ],
      arcadePanel:null
    };
  }

  const scale=Math.min(canvas.width/GAMEOVER_ART_WIDTH,canvas.height/GAMEOVER_ART_HEIGHT);
  const art={x:(canvas.width-GAMEOVER_ART_WIDTH*scale)/2,y:(canvas.height-GAMEOVER_ART_HEIGHT*scale)/2,w:GAMEOVER_ART_WIDTH*scale,h:GAMEOVER_ART_HEIGHT*scale};
  const panel={x:art.x+art.w*.535,y:art.y+art.h*.07,w:art.w*.445,h:art.h*.86};
  const scaleFactor=Math.min(1.5,Math.max(.68,Math.min(art.w/1280,art.h/720)));
  const buttonW=panel.w*.82,buttonH=Math.min(72,54*scaleFactor),buttonX=panel.x+(panel.w-buttonW)/2;
  const buttonY=panel.y+panel.h*.77,gap=Math.max(9,11*scaleFactor);
  return {
    portrait:false,art,panel,contentX:panel.x+20,contentW:panel.w-40,scale:scaleFactor,
    titleY:panel.y+panel.h*.10,nameY:panel.y+panel.h*.18,scoreLabelY:panel.y+panel.h*.25,
    scoreY:panel.y+panel.h*.37,recordY:panel.y+panel.h*.44,
    leaderboardY:panel.y+panel.h*.50,rowsY:panel.y+panel.h*.54,rowStep:Math.max(15,panel.h*.034),
    buttons:[
      {x:buttonX,y:buttonY,w:buttonW,h:buttonH},
      {x:buttonX,y:buttonY+buttonH+gap,w:buttonW,h:buttonH}
    ]
  };
}
function gameOverActionButtons() {
  return gameOverLayout().buttons;
}
function drawGameOverBackground(layout) {
  artRect(0,0,canvas.width,canvas.height,resultColor('#282638'));
  const artwork=gameOverReason==='lives'?lossResultImage:gameOverArtwork;
  if(artwork.complete&&artwork.naturalWidth) {
    ctx.drawImage(artwork,layout.art.x,layout.art.y,layout.art.w,layout.art.h);
  }
  if(layout.portrait) {
    const fade=ctx.createLinearGradient(0,layout.panel.y-18,0,layout.panel.y+32);
    fade.addColorStop(0,resultColor('rgba(27,30,44,0)'));fade.addColorStop(1,resultColor('#202330'));
    ctx.fillStyle=fade;ctx.fillRect(0,layout.panel.y-18,canvas.width,50);
    artRect(0,layout.panel.y,canvas.width,canvas.height-layout.panel.y,resultColor('#202330'));
  } else {
    artRect(layout.panel.x,layout.panel.y,layout.panel.w,layout.panel.h,resultColor('rgba(24,31,44,.50)'),18);
    ctx.strokeStyle=resultColor('rgba(233,224,193,.24)');ctx.lineWidth=1.5;
    ctx.strokeRect(layout.panel.x+1,layout.panel.y+1,layout.panel.w-2,layout.panel.h-2);
  }
}
function gameOverButton(button,label,selected,scale) {
  ctx.save();
  ctx.shadowColor=selected?resultColor('#172a27aa'):resultColor('#101b25aa');ctx.shadowBlur=selected?10:4;ctx.shadowOffsetY=3;
  const fill=ctx.createLinearGradient(0,button.y,0,button.y+button.h);
  fill.addColorStop(0,selected?resultColor('#d5e5a0'):resultColor('#3b5552'));
  fill.addColorStop(1,selected?resultColor('#a6c980'):resultColor('#243c43'));
  ctx.fillStyle=fill;paintedButtonPath(button);ctx.fill();
  ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.strokeStyle=selected?resultColor('#f0e2ad'):resultColor('#91a293');ctx.lineWidth=selected?2:1;
  paintedButtonPath(button);ctx.stroke();
  paintedButtonPath(button,4*scale);ctx.strokeStyle=selected?resultColor('#6f925866'):resultColor('#c4c6a12b');ctx.lineWidth=1;ctx.stroke();
  if(selected) {
    const x=button.x+button.w-25*scale,y=button.y+button.h/2;
    ctx.fillStyle=resultColor('#31564a');ctx.beginPath();ctx.moveTo(x-5*scale,y-8*scale);ctx.lineTo(x+4*scale,y);ctx.lineTo(x-5*scale,y+8*scale);ctx.fill();
  }
  typeText(label,button.x+button.w/2,button.y+button.h*.65,{role:'button',size:20*scale,color:selected?resultColor('#243e38'):resultColor('#eee2c5'),align:'center',maxWidth:button.w-42*scale,minSize:14});
  ctx.restore();
}
function drawGameOverTrophy(x,y,color,scale) {
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.8;
  ctx.beginPath();ctx.moveTo(-5,-7);ctx.lineTo(5,-7);ctx.lineTo(4,0);ctx.quadraticCurveTo(0,5,-4,0);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(-5,-5);ctx.lineTo(-9,-5);ctx.lineTo(-9,-1);ctx.quadraticCurveTo(-8,2,-4,2);ctx.moveTo(5,-5);ctx.lineTo(9,-5);ctx.lineTo(9,-1);ctx.quadraticCurveTo(8,2,4,2);ctx.stroke();
  ctx.beginPath();ctx.moveTo(0,4);ctx.lineTo(0,8);ctx.moveTo(-4,9);ctx.lineTo(4,9);ctx.stroke();
  ctx.restore();
}
function drawGameOverHighScores(layout,scale) {
  if(!gameOverScoresReady) {
    typeText('SINCRONIZANDO RECORDES...',layout.contentX+layout.contentW/2,layout.rowsY,{role:'label',size:13*scale,color:resultColor('#d0d9c6'),align:'center',maxWidth:layout.contentW});
    return;
  }
  const storage=ScoreStorage.status();
  const warning=gameOverRecordsError||storage.error||
    (!storage.available&&storage.pending?'Gravação permanente pendente; exibindo dados locais.':'');
  if(warning)typeText(warning,layout.contentX+layout.contentW/2,layout.rowsY,{role:'small',size:10*scale,color:resultColor('#e6c998'),align:'center',maxWidth:layout.contentW});
  const scores=getScores().slice(0,5),x=layout.contentX,w=layout.contentW;
  const medals=[resultColor('#efc85e'),resultColor('#cdd6df'),resultColor('#c88a5b')];
  scores.forEach((entry,index)=>{
    const y=layout.rowsY+(warning?layout.rowStep:0)+index*layout.rowStep,rankWidth=34*scale;
    const medal=index<3;
    if(medal)drawGameOverTrophy(x+10*scale,y-5*scale,medals[index],scale);
    else typeText(String(index+1),x+10*scale,y,{role:'label',size:13*scale,color:resultColor('#d0d9c6'),align:'center'});
    typeText('-',x+26*scale,y,{role:'small',size:13*scale,color:resultColor('#d0d9c6')});
    const scoreWidth=medal?Math.min(w*.36,142*scale):0;
    const nameX=x+rankWidth;
    typeText(String(entry.name).slice(0,10),nameX,y,{role:'small',size:14*scale,color:medal?medals[index]:resultColor('#d0d9c6'),maxWidth:w-rankWidth-scoreWidth-8*scale,minSize:11});
    if(medal) {
      const score=`- ${new Intl.NumberFormat('pt-BR').format(entry.score)} PTS`;
      typeText(score,x+w,y,{role:'label',size:12*scale,color:medals[index],align:'right',maxWidth:scoreWidth,minSize:10});
    }
  });
}
function uiScreenTitle(text,y,color='#a8df9b') {
  typeText(text,canvas.width/2,y,{role:'heading',size:canvas.width<560?30:40,color,align:'center',maxWidth:canvas.width-40,minSize:24});
}
function uiScreenCopy(text,y,{color='#f5e7be',size=20}={}) {
  return typeParagraph(text,canvas.width/2,y,Math.min(760,canvas.width-48),{size,color,align:'center'});
}
function drawPauseOverlay() {
  artRect(0,0,canvas.width,canvas.height,'#0f172ae8');
  uiScreenTitle('Jogo pausado',canvas.height/2-65);
  uiDrawActions('PAUSED',arcadePauseOptions(),pauseOption);
  const last=uiActionButtons('PAUSED').at(-1);
  arcadeHint((canvas.width-Math.min(380,canvas.width-32))/2,last.y+last.h+12,Math.min(380,canvas.width-32),['NAV','K4'],'Escolha e confirme.',48);
}
function drawNicknameScreen() {
  drawParallaxCity();artRect(0,0,canvas.width,canvas.height,'#102d35a8');
  uiScreenTitle('TECHNOMONSTER',Math.max(40,canvas.height/2-190));
  uiScreenCopy('Escolha as letras com o joystick',Math.max(78,canvas.height/2-150),{size:18});
  const width=Math.min(360,canvas.width-40),y=Math.max(100,canvas.height/2-125);
  artRect((canvas.width-width)/2,y,width,48,'#102d35',7);
  typeText((playerName||'')+(Math.floor(Date.now()/500)%2===0?'_':''),canvas.width/2,y+33,{role:'score',size:26,align:'center',color:'#e5c590',maxWidth:width-24});
  uiNicknameKeys().flat().forEach(b=>{
    const selected=b.r===kbRow&&b.c===kbCol;
    artRect(b.x,b.y,b.w,b.h,selected?'#e5c590':'#1e293b',4);
    typeText(b.char,b.x+b.w/2,b.y+b.h*.7,{role:'button',size:Math.min(22,b.w*.6),color:selected?'#102d35':'#f5e7be',align:'center',maxWidth:b.w-4,minSize:12});
  });
  const bottom=Math.max(...uiNicknameKeys().flat().map(b=>b.y+b.h));
  if(canvas.height-bottom>76)arcadeHint((canvas.width-Math.min(380,canvas.width-32))/2,bottom+12,Math.min(380,canvas.width-32),['NAV','K4'],'Superior direito confirma. Escolha OK para terminar.');
}
function drawStartScreen() {
  drawParallaxCity();artRect(0,0,canvas.width,canvas.height,'#102d35b8');
  uiScreenTitle('TECHNOMONSTER',canvas.height/2-110);
  const end=uiScreenCopy(`Olá, ${playerName||'JOGADOR'}! Limpe a cidade para fazê-la brilhar novamente.`,canvas.height/2-50);
  arcadeHint((canvas.width-Math.min(400,canvas.width-32))/2,end+14,Math.min(400,canvas.width-32),['L1','K4'],'Último à direita: iniciar. Superior direito também confirma.');
}
function drawEcopontoOverlay() {
  artRect(0,0,canvas.width,canvas.height,'#0f172af2');
  uiScreenTitle(tutorial.active?'Entrega concluída!':`Fase ${phase} concluída!`,canvas.height/2-150);
  typeText(`${scoreBase+Math.floor(distance)} PTS`,canvas.width/2,canvas.height/2-98,{role:'score',align:'center'});
  uiScreenCopy(tutorial.active?'+2 sementes e +30 pontos! Agora tente completar o circuito final.':'Eletrônicos depositados! Você ganhou sementes para a próxima etapa.',canvas.height/2-56,{size:18,color:'#bce3a7'});
  uiDrawActions('ECOPONTO_PAUSE',tutorial.active?['Desafio final','Sair do treino']:['Próxima fase','Finalizar corrida'],ecopontoOption);
}
function drawTutorialComplete() {
  artRect(0,0,canvas.width,canvas.height,'#0f172af2');
  uiScreenTitle('Tutorial concluído!',canvas.height/2-150);
  typeText('CIRCUITO COMPLETO',canvas.width/2,canvas.height/2-98,{role:'label',size:18,color:'#bce3a7',align:'center'});
  uiScreenCopy('Você alcançou as duas plataformas, coletou os itens e passou pelo drone!',canvas.height/2-56,{size:18,color:'#e0e8da'});
  uiDrawActions('ECOPONTO_PAUSE',['Voltar ao menu','Repetir tutorial'],ecopontoOption);
}
function drawGameOverScreen() {
  const layout=gameOverLayout(),center=layout.panel.x+layout.panel.w/2,scale=layout.scale;
  drawGameOverBackground(layout);
  if(!layout.portrait) {
    artRect(layout.contentX,layout.scoreY-layout.panel.h*.12,layout.contentW,layout.panel.h*.19,resultColor('rgba(12,28,37,.32)'),10);
    ctx.strokeStyle=resultColor('rgba(203,222,168,.32)');ctx.lineWidth=1;
    ctx.strokeRect(layout.contentX+1,layout.scoreY-layout.panel.h*.12+1,layout.contentW-2,layout.panel.h*.19-2);
  }
  typeText(gameOverReason==='lives'?'Game Over':'Corrida finalizada!',center,layout.titleY,{role:'heading',size:(layout.portrait?35:40)*scale,color:resultColor('#f2e7c4'),align:'center',maxWidth:layout.contentW,minSize:22});
  typeText(playerName||'JOGADOR',center,layout.nameY,{role:'body',size:21*scale,color:resultColor('#d8e2ce'),align:'center',maxWidth:layout.contentW-12,minSize:14});
  typeText('PONTUAÇÃO FINAL',center,layout.scoreLabelY,{role:'label',size:14*scale,color:resultColor('#b8d69c'),align:'center',maxWidth:layout.contentW});
  const formattedScore=new Intl.NumberFormat('pt-BR').format(gameOverScore);
  typeText(formattedScore,center,layout.scoreY,{role:'display',size:(layout.portrait?68:86)*scale,color:resultColor('#fff0c9'),align:'center',maxWidth:layout.contentW-12,minSize:26});
  typeText('PONTOS',center,layout.scoreY+19*scale,{role:'label',size:12*scale,color:resultColor('#e4ddc4'),align:'center'});
  const record=gameOverPersonalBest===null?'':`${gameOverNewRecord?'NOVO RECORDE PESSOAL':'RECORDE PESSOAL'} · ${new Intl.NumberFormat('pt-BR').format(gameOverPersonalBest)} PTS`;
  if(record&&gameOverScoresReady)typeText(record,center,layout.recordY,{role:'label',size:(gameOverNewRecord?14:13)*scale,color:gameOverNewRecord?resultColor('#f0d496'):resultColor('#d0d9c6'),align:'center',maxWidth:layout.contentW,minSize:11});
  typeText('MELHORES CORRIDAS',center,layout.leaderboardY,{role:'label',size:13*scale,color:resultColor('#b8d69c'),align:'center'});
  drawGameOverHighScores(layout,scale);
  const labels=['Jogar novamente','Voltar ao menu'];
  layout.buttons.forEach((button,index)=>gameOverButton(button,labels[index],gameOverOption===index,scale));
}

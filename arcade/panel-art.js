// Canvas-only representation of the real panel. Position + symbols + outlines,
// never color alone. This palette does not modify collectible/hazard glows.
// Symbols are paths, independent of fonts installed on the cabinet.
function drawArcadeSymbol(key,x,y,r,color='#171c20') {
  ctx.save();ctx.translate(x,y);ctx.strokeStyle=color;ctx.fillStyle=color;
  ctx.lineWidth=Math.max(1.5,r*.25);ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
  if(key==='K1'){ctx.moveTo(0,-r);ctx.lineTo(r,r*.8);ctx.lineTo(-r,r*.8);ctx.closePath();}
  else if(key==='K2'){ctx.moveTo(-r*.7,-r*.7);ctx.lineTo(r*.7,r*.7);ctx.moveTo(r*.7,-r*.7);ctx.lineTo(-r*.7,r*.7);}
  else if(key==='K3'){
    for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,d=i%2?r*.42:r;const xx=Math.cos(a)*d,yy=Math.sin(a)*d;if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}
    ctx.closePath();ctx.fill();
  } else if(key==='K4'){ctx.rect(-r*.75,-r*.75,r*1.5,r*1.5);}
  else if(key==='L1'){ctx.arc(0,0,r*.85,0,Math.PI*2);}
  else if(key==='POWER'){ctx.arc(0,0,r*.85,-Math.PI*.32,Math.PI*1.32);ctx.moveTo(0,-r);ctx.lineTo(0,0);}
  ctx.stroke();ctx.restore();
}
function drawArcadePanel(x,y,w,h,highlight=[],twice=false) {
  ctx.save();ctx.translate(x,y);ctx.scale(w/300,h/110);
  artRect(0,0,300,110,'#102d35',12);
  ctx.strokeStyle='#698e82';ctx.lineWidth=2;ctx.strokeRect(3,3,294,104);
  const joystick=highlight.some(k=>['NAV','UP','DOWN','LEFT','RIGHT'].includes(k));
  artOval(40,66,21,11,'#091b23');artLine([[40,65],[40,42]],'#d3dfc9',7);artOval(40,36,15,15,'#70b841');
  if(joystick){ctx.strokeStyle='#fff2b1';ctx.lineWidth=3;ctx.beginPath();ctx.arc(40,36,21,0,Math.PI*2);ctx.stroke();}
  // Direction marks also use paths instead of font glyphs.
  for(let i=0;i<4;i++){ctx.save();ctx.translate(40,52);ctx.rotate(i*Math.PI/2);artLine([[-4,-30],[0,-35],[4,-30]],joystick?'#fff2b1':'#6f9189',2);ctx.restore();}
  const buttons=[['K2',115,29],['K4',181,29],['POWER',257,24],['K1',115,80],['K3',181,80],['L1',257,80]];
  for(const [key,xx,yy] of buttons){
    const power=key==='POWER',on=!power&&highlight.includes(key),r=power?13:19;
    artOval(xx,yy+4,r+2,r+1,'#07171d');artOval(xx,yy,r,r,power?'#aeb7b2':'#eeece6');
    ctx.strokeStyle=on?'#fff2b1':'#424f50';ctx.lineWidth=on?4:2;ctx.beginPath();ctx.arc(xx,yy,r+2,0,Math.PI*2);ctx.stroke();
    drawArcadeSymbol(key,xx,yy,power?8:10,power?'#66716f':'#171c20');
    if(on){ctx.fillStyle='#fff2b1';ctx.beginPath();ctx.moveTo(xx-4,yy-29);ctx.lineTo(xx+4,yy-29);ctx.lineTo(xx,yy-23);ctx.fill();}
    if(key==='L1'&&twice)typeText('2×',xx+24,yy+5,{role:'button',size:15,color:'#fff2b1'});
  }
  ctx.restore();
}
function arcadeHint(x,y,w,keys,label,h=60,twice=false) {
  const pw=Math.min(150,w*.44);drawArcadePanel(x,y,pw,h,keys,twice);
  typeParagraph(label,x+pw+12,y+18,w-pw-12,{size:h<55?14:16,lineHeight:h<55?17:20,color:'#dce7d3'});
}
function arcadePauseOptions(){return tutorial.active?['Continuar','Sair para o menu','Repetir etapa']:['Continuar','Sair para o menu','Reiniciar corrida'];}
function arcadePauseChoose(index){
  if(index===0)gameState='PLAYING';
  else if(index===1)gameState='MENU';
  else if(tutorial.active){tutorialRetry();gameState='PLAYING';}
  else {resetGame();beginFirstRun();}
}

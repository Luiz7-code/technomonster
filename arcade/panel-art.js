// Canvas-only representation of the real panel. Position + symbols + outlines,
// never color alone. This palette does not modify collectible/hazard glows.
function drawArcadePanel(x,y,w,h,highlight=[],twice=false) {
  ctx.save();ctx.translate(x,y);ctx.scale(w/300,h/110);
  artRect(0,0,300,110,'#102d35',12);
  ctx.strokeStyle='#698e82';ctx.lineWidth=2;ctx.strokeRect(3,3,294,104);
  const joystick=highlight.some(k=>['NAV','UP','DOWN','LEFT','RIGHT'].includes(k));
  artOval(40,66,21,11,'#091b23');artLine([[40,65],[40,42]],'#d3dfc9',7);artOval(40,36,15,15,'#549d67');
  if(joystick){ctx.strokeStyle='#f5e7be';ctx.lineWidth=3;ctx.beginPath();ctx.arc(40,36,21,0,Math.PI*2);ctx.stroke();}
  [['UP','↑',40,16],['DOWN','↓',40,98],['LEFT','←',13,57],['RIGHT','→',68,57]].forEach(([k,s,xx,yy])=>typeText(s,xx,yy,{size:16,align:'center',color:joystick&&(highlight.includes('NAV')||highlight.includes(k))?'#fff2b1':'#6f9189'}));
  const buttons=[['K2',120,30,'#45865b','↓'],['K4',180,30,'#16252d','↑'],['K1',100,80,'#16252d','♻'],['K3',160,80,'#16252d','+'],['L1',258,56,'#45865b','Ⅱ']];
  for(const [k,xx,yy,color,symbol] of buttons){
    const on=highlight.includes(k);artOval(xx,yy+4,21,20,'#07171d');artOval(xx,yy,19,19,color);
    ctx.strokeStyle=on?'#fff2b1':'#8eaaa0';ctx.lineWidth=on?4:1.5;ctx.beginPath();ctx.arc(xx,yy,21,0,Math.PI*2);ctx.stroke();
    typeText(symbol,xx,yy+7,{role:'button',size:22,color:on?'#fff2b1':'#d6e2d8',align:'center'});
    if(on){ctx.fillStyle='#fff2b1';ctx.beginPath();ctx.moveTo(xx-4,yy-31);ctx.lineTo(xx+4,yy-31);ctx.lineTo(xx,yy-25);ctx.fill();}
    if(k==='K4'&&twice)typeText('2×',xx+30,yy+7,{role:'button',size:20,color:'#fff2b1'});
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

// Static loss artwork. No crop, distortion, animation or image filters.
const lossResultImage = new Image();
lossResultImage.src = 'assets/results/encerramento-derrota-v1.png';
function lossResultsLayout() {
  const portrait = canvas.width / canvas.height < 1.25;
  const imageRatio = lossResultImage.naturalWidth / lossResultImage.naturalHeight || 16/9;
  const imageH = Math.min(canvas.height, canvas.width / imageRatio);
  const imageW = imageH * imageRatio;
  const image = {x:0, y:portrait?0:(canvas.height-imageH)/2, w:imageW, h:imageH};
  // In portrait keep the entire illustration above the results instead of
  // cropping out the protagonists or writing over their silhouettes.
  const area = portrait
    ? {x:20,y:imageH+18,w:canvas.width-40,h:canvas.height-imageH-34}
    : {x:canvas.width*.54,y:Math.max(20,canvas.height*.09),w:canvas.width*.42,h:canvas.height*.82};
  const scale = Math.min(1.25, area.h / 510, area.w / 350);
  const cx = area.x+area.w/2, top = area.y+Math.max(0,(area.h-480*scale)/2);
  const buttonHeight = Math.max(36,46*scale), gap=10;
  const buttonY = Math.min(top+360*scale,canvas.height-2*buttonHeight-gap-18);
  const buttons = [0,1].map(i=>({x:area.x,y:buttonY+i*(buttonHeight+gap),w:area.w,h:buttonHeight}));
  return {image,area,scale,cx,top,buttons};
}
function paintLossResultsBackground(layout) {
  artRect(0,0,canvas.width,canvas.height,'#414953');
  if(lossResultImage.complete&&lossResultImage.naturalWidth) {
    const r=layout.image;ctx.drawImage(lossResultImage,r.x,r.y,r.w,r.h);
  }
}

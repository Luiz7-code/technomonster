// Both endings share layout, score persistence and input handling.
// The loss illustration is static and drawn in full, without filters or cropping.
const lossResultImage = new Image();
lossResultImage.src = 'assets/results/encerramento-derrota-v1.png';
function resultColor(color) {
  if (gameOverReason !== 'lives') return color;
  return ({
    '#282638':'#414953', '#202330':'#262d35',
    'rgba(27,30,44,0)':'rgba(38,45,53,0)',
    'rgba(24,31,44,.50)':'rgba(25,32,40,.68)',
    'rgba(233,224,193,.24)':'rgba(215,224,229,.24)',
    'rgba(12,28,37,.32)':'rgba(15,22,29,.32)',
    'rgba(203,222,168,.32)':'rgba(206,218,227,.32)',
    '#d5e5a0':'#dce3e5', '#a6c980':'#b6c4cb',
    '#3b5552':'#495763', '#243c43':'#303b46',
    '#f0e2ad':'#edf2f3', '#91a293':'#93a2ad',
    '#6f925866':'#61788866', '#c4c6a12b':'#bac6ce2b',
    '#31564a':'#354550', '#243e38':'#25343e',
    '#eee2c5':'#e7ecee', '#f2e7c4':'#edf0ef',
    '#d8e2ce':'#d3dde2', '#b8d69c':'#c1cfd7',
    '#fff0c9':'#f6f3e9', '#e4ddc4':'#d9e1e5',
    '#f0d496':'#ded8b7', '#d0d9c6':'#d2dce2',
    '#efc85e':'#d6cfac', '#c88a5b':'#bca89b'
  })[color] || color;
}

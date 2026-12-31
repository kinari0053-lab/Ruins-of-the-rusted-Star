/* Canvas と画面サイズ */
import {VH, VW} from './core/util.js';

/* ===== 画面 ===== */
const canvas=document.getElementById('game');
const ctx=canvas.getContext('2d');
const View={w:0,h:0,dpr:1,s:1,ox:0,oy:0};
function resize(){
  View.w=window.innerWidth;View.h=window.innerHeight;
  View.dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.round(View.w*View.dpr);canvas.height=Math.round(View.h*View.dpr);
  canvas.style.width=View.w+'px';canvas.style.height=View.h+'px';
  View.s=Math.min(View.w/VW,View.h/VH);
  View.ox=(View.w-VW*View.s)/2;View.oy=(View.h-VH*View.s)/2;
}
window.addEventListener('resize',resize);
window.addEventListener('orientationchange',()=>setTimeout(resize,200));
resize();

export {View, canvas, ctx};

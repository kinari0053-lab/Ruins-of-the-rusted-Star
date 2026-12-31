/* キーボード・マウス・タッチ入力 */
import {hooks} from './core/store.js';
import {VH, VW, dist} from './core/util.js';
import {canvas, View} from './view.js';
import {AudioSys} from './audio.js';
import {G} from './state.js';
import {touchLayout, applyDomControls} from './layout.js';

/* ===== 入力 ===== */
const In={keys:{},jump:false,attackTap:false,mouseDown:false,mx:VW,my:VH/2,
  touch:window.matchMedia('(pointer:coarse)').matches,
  skill:[false,false],skillAim:[null,null],skillPtr:[null,null],
  move:{id:null,ox:0,oy:0,x:0,y:0},atk:{id:null,ox:0,oy:0,x:0,y:0,used:false},jumpId:null};
const STICK_R=56;
function resetInput(){
  In.keys={};In.jump=In.attackTap=In.mouseDown=false;
  In.move.id=In.atk.id=In.jumpId=null;
  In.skill=[false,false];In.skillAim=[null,null];In.skillPtr=[null,null];
}
window.addEventListener('keydown',e=>{
  const k=e.code;
  if(typeof G!=='undefined'&&G.state==='play'&&['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k))e.preventDefault();
  if(k==='Escape'&&!e.repeat){hooks.togglePause();return;}
  if(!e.repeat){
    if(k==='Space'||k==='KeyW'||k==='ArrowUp')In.jump=true;
    if(k==='ShiftLeft'||k==='ShiftRight'||k==='KeyK'){In.skillAim[0]=null;In.skill[0]=true;}
    if(k==='KeyJ')In.attackTap=true;
    if(k==='KeyE'){In.skillAim[1]=null;In.skill[1]=true;}
  }
  In.keys[k]=true;
});
window.addEventListener('keyup',e=>{In.keys[e.code]=false;});
window.addEventListener('blur',()=>{resetInput();if(typeof G!=='undefined'&&G.state==='play')hooks.togglePause();});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  e.preventDefault();AudioSys.init();
  const x=e.clientX,y=e.clientY;
  if(e.pointerType==='mouse'){
    In.touch=false;In.mx=(x-View.ox)/View.s;In.my=(y-View.oy)/View.s;
    if(e.button===0){In.mouseDown=true;In.attackTap=true;}
    if(e.button===2){In.skillAim[0]=null;In.skill[0]=true;}
    return;
  }
  if(!In.touch){In.touch=true;applyDomControls(true);}
  const L=touchLayout();
  /* ボタンが重なっている場合は、中心に最も近いものを押す */
  let hit=null,best=1;
  const test=(key,b,mul)=>{const q=dist(x,y,b.x,b.y)/(b.r*mul);if(q<best){best=q;hit=key;}};
  if(In.jumpId===null)test('jump',L.jump,1.3);
  [L.skillA,L.skillB].forEach((b,i)=>{if(typeof G!=='undefined'&&G.run&&G.run.slots[i]&&In.skillPtr[i]===null)test(i,b,1.2);});
  if(hit==='jump'){In.jumpId=e.pointerId;In.jump=true;return;}
  if(hit!==null){
    /* 移動スキル：押したままドラッグで照準、離して発動 */
    const id=G.run.slots[hit];
    In.skillAim[hit]=null;In.skillPtr[hit]={id:e.pointerId,ox:x,oy:y,done:hooks.NOAIM.has(id)};
    if(hooks.NOAIM.has(id))In.skill[hit]=true;
    return;
  }
  /* スティックは触れた位置が原点。配置を変えた場合は、近い方の定位置のスティックになる */
  const s=dist(x,y,L.move.x,L.move.y)<=dist(x,y,L.atk.x,L.atk.y)?In.move:In.atk;
  if(s.id===null){s.id=e.pointerId;s.ox=x;s.oy=y;s.x=0;s.y=0;s.used=false;}
});
window.addEventListener('pointermove',e=>{
  if(e.pointerType==='mouse'){In.mx=(e.clientX-View.ox)/View.s;In.my=(e.clientY-View.oy)/View.s;return;}
  for(let i=0;i<2;i++){const p=In.skillPtr[i];if(p&&p.id===e.pointerId){const dx=e.clientX-p.ox,dy=e.clientY-p.oy;In.skillAim[i]=Math.hypot(dx,dy)>18?Math.atan2(dy,dx):null;}}
  for(const s of [In.move,In.atk]){
    if(s.id!==e.pointerId)continue;
    let dx=e.clientX-s.ox,dy=e.clientY-s.oy;const d=Math.hypot(dx,dy),R=touchLayout()[s===In.move?'move':'atk'].r;
    if(d>R){dx*=R/d;dy*=R/d;}
    s.x=dx/R;s.y=dy/R;
    if(s===In.atk&&Math.hypot(s.x,s.y)>.3)s.used=true;
  }
});
function pointerEnd(e){
  if(e.pointerType==='mouse'){if(e.button===0||e.type==='pointercancel')In.mouseDown=false;return;}
  for(let i=0;i<2;i++){const p=In.skillPtr[i];if(p&&p.id===e.pointerId){if(!p.done){if(e.type==='pointerup')In.skill[i]=true;else In.skillAim[i]=null;}In.skillPtr[i]=null;}}
  if(In.move.id===e.pointerId)In.move.id=null;
  if(In.atk.id===e.pointerId){if(!In.atk.used&&e.type==='pointerup')In.attackTap=true;In.atk.id=null;}
  if(In.jumpId===e.pointerId)In.jumpId=null;
}
window.addEventListener('pointerup',pointerEnd);
window.addEventListener('pointercancel',pointerEnd);
document.addEventListener('touchmove',e=>{if(!e.target.closest('.screen'))e.preventDefault();},{passive:false});
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('dblclick',e=>e.preventDefault());

export {In, resetInput};

/* タッチ操作ボタンの位置・大きさ・当たり判定 */
import {clamp} from './core/util.js';
import {View} from './view.js';
import {CONTROLS, Controls} from './settings.js';

const scaleK=()=>clamp(View.h/400,.8,1.35);
/* 初期位置（画面のCSSピクセル） */
function defaultPos(id){
  const k=scaleK(),w=View.w,h=View.h;
  return{move:{x:96*k,y:h-92*k},atk:{x:w-102*k,y:h-82*k},jump:{x:w-58*k,y:h-182*k},skillA:{x:w-210*k,y:h-54*k},skillB:{x:w-210*k,y:h-128*k},pause:{x:w-76,y:28},mute:{x:w-28,y:28}}[id];
}
/* 1個分の実際の位置・大きさ・不透明度。必ず画面内に収める */
function controlBox(id,items=Controls.saved){
  const c=CONTROLS.find(q=>q.id===id),o=items[id],k=scaleK(),s=o?o.s:1;
  const r=c.r*(c.dom?1:k)*s;
  let p=defaultPos(id);
  if(o&&o.moved)p={x:o.ax==='r'?View.w-o.dx*k:o.dx*k,y:o.ay==='b'?View.h-o.dy*k:o.dy*k};
  return{x:clamp(p.x,r,Math.max(r,View.w-r)),y:clamp(p.y,r,Math.max(r,View.h-r)),r,s,a:o?o.a:1,moved:!!(o&&o.moved)};
}
function anchorFrom(x,y){
  const k=scaleK(),ax=x>View.w/2?'r':'l',ay=y>View.h/2?'b':'t';
  return{ax,ay,dx:(ax==='r'?View.w-x:x)/k,dy:(ay==='b'?View.h-y:y)/k,moved:true};
}
function touchLayout(){
  const k=scaleK(),L={k};
  for(const id of ['move','atk','jump','skillA','skillB'])L[id]=controlBox(id);
  L.moveHome=L.move;L.atkHome=L.atk;
  return L;
}
/* ポーズ・ミュート（DOMボタン）への反映。PCでは元の位置のまま */
function applyDomControls(touch){
  for(const c of CONTROLS){
    if(!c.dom)continue;const el=document.getElementById(c.dom);
    if(!touch||!Controls.saved[c.id]){el.style.left=el.style.top=el.style.right=el.style.width=el.style.height=el.style.opacity=el.style.fontSize='';continue;}
    const b=controlBox(c.id);
    Object.assign(el.style,{left:b.x-b.r+'px',top:b.y-b.r+'px',right:'auto',width:b.r*2+'px',height:b.r*2+'px',opacity:Math.min(1,b.a),fontSize:17*b.s+'px'});
  }
}

export {anchorFrom, applyDomControls, controlBox, touchLayout};

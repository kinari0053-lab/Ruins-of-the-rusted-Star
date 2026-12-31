/* 操作ボタン配置の編集画面 */
import {hooks} from './core/store.js';
import {clamp} from './core/util.js';
import {View} from './view.js';
import {G} from './state.js';
import {Controls, CONTROLS, clearControls, saveControls} from './settings.js';
import {anchorFrom, controlBox, applyDomControls} from './layout.js';
import {resetInput, In} from './input.js';
import {$, show} from './ui.js';

/* ===== 操作ボタン配置の編集画面（ゲームは停止中） ===== */
const Editor={items:null,sel:'atk',drag:null,els:{}};
const snapshotItem=id=>{const o=Controls.saved[id];if(o)return Object.assign({},o);const b=controlBox(id,{});return Object.assign(anchorFrom(b.x,b.y),{s:1,a:1,moved:false});};
function openControlEditor(){
  G.state='ctledit';resetInput();
  Editor.items={};for(const c of CONTROLS)Editor.items[c.id]=snapshotItem(c.id);
  Editor.drag=null;show('ctledit');$('ctlMsg').textContent='';renderEditor();
}
function closeControlEditor(){
  Editor.drag=null;resetInput();applyDomControls(In.touch);
  G.state='pause';show('pause');
}
function renderEditor(){
  if(G.state!=='ctledit')return;
  for(const c of CONTROLS){
    const b=controlBox(c.id,Editor.items),el=Editor.els[c.id],sel=Editor.sel===c.id;
    Object.assign(el.style,{left:b.x-b.r+'px',top:b.y-b.r+'px',width:b.r*2+'px',height:b.r*2+'px',opacity:sel?Math.max(.55,Math.min(1,b.a)):Math.min(1,b.a*.85),zIndex:sel?3:c.stick?1:2,fontSize:Math.max(9,Math.min(15,b.r*.42))+'px'});
    el.classList.toggle('sel',sel);
    document.querySelector(`[data-ctl="${c.id}"]`).classList.toggle('sel',sel);
  }
  const o=Editor.items[Editor.sel];
  $('ctlName').textContent=CONTROLS.find(c=>c.id===Editor.sel).label;
  $('ctlSize').value=Math.round(o.s*100);$('ctlSizeV').textContent=Math.round(o.s*100)+'%';
  $('ctlAlpha').value=Math.round(o.a*100);$('ctlAlphaV').textContent=Math.round(o.a*100)+'%';
}
function moveControl(id,x,y){
  const r=controlBox(id,Editor.items).r,o=Editor.items[id];
  Object.assign(o,anchorFrom(clamp(x,r,View.w-r),clamp(y,r,View.h-r)));
  renderEditor();
}
/* ドラッグ直後のタップは click にならないことがあるため、タッチは指を離した時点で反応する */
function onTap(el,fn){
  el.addEventListener('touchend',e=>{
    const t=e.changedTouches[0],r=el.getBoundingClientRect();
    e.preventDefault();/* 続く click を止めて二重実行を防ぐ */
    if(t.clientX>=r.left&&t.clientX<=r.right&&t.clientY>=r.top&&t.clientY<=r.bottom)fn();
  });
  el.addEventListener('click',fn);
}
function initControlEditor(){
  const layer=$('ctlLayer');
  for(const c of CONTROLS){
    const el=document.createElement('div');el.className='ctlKnob'+(c.stick?' stick':'');el.textContent=c.label;layer.appendChild(el);Editor.els[c.id]=el;
    el.addEventListener('pointerdown',e=>{
      e.preventDefault();e.stopPropagation();if(Editor.drag)return;
      Editor.sel=c.id;const b=controlBox(c.id,Editor.items);
      Editor.drag={id:c.id,pid:e.pointerId,dx:b.x-e.clientX,dy:b.y-e.clientY,sx:e.clientX,sy:e.clientY,on:false};
      try{el.setPointerCapture(e.pointerId);}catch(err){}
      renderEditor();
    });
    el.addEventListener('pointermove',e=>{
      const d=Editor.drag;if(!d||d.pid!==e.pointerId)return;e.preventDefault();
      if(!d.on&&Math.hypot(e.clientX-d.sx,e.clientY-d.sy)<4)return;d.on=true;
      moveControl(d.id,e.clientX+d.dx,e.clientY+d.dy);
    });
    const end=e=>{if(Editor.drag&&Editor.drag.pid===e.pointerId)Editor.drag=null;};
    el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
    const chip=document.createElement('button');chip.className='chip';chip.dataset.ctl=c.id;chip.textContent=c.label;
    onTap(chip,()=>{Editor.sel=c.id;renderEditor();});$('ctlChips').appendChild(chip);
  }
  $('ctlSize').oninput=e=>{Editor.items[Editor.sel].s=e.target.value/100;renderEditor();};
  $('ctlAlpha').oninput=e=>{Editor.items[Editor.sel].a=e.target.value/100;renderEditor();};
  document.querySelectorAll('[data-nudge]').forEach(b=>onTap(b,()=>{const [dx,dy]=b.dataset.nudge.split(',').map(Number),q=controlBox(Editor.sel,Editor.items);moveControl(Editor.sel,q.x+dx*6,q.y+dy*6);}));
  onTap($('ctlSave'),()=>{const ok=saveControls(JSON.parse(JSON.stringify(Editor.items)));$('ctlMsg').textContent=ok?'保存しました':'保存できませんでした（ブラウザの設定を確認してください）';applyDomControls(In.touch);});
  onTap($('ctlReset'),()=>{clearControls();for(const c of CONTROLS)Editor.items[c.id]=snapshotItem(c.id);applyDomControls(In.touch);$('ctlMsg').textContent='初期配置に戻しました';renderEditor();});
  onTap($('ctlDock'),()=>$('ctlPanel').classList.toggle('bottom'));
  onTap($('ctlClose'),closeControlEditor);
  $('btnControls').onclick=openControlEditor;
  $('btnControls').style.display=In.touch||navigator.maxTouchPoints>0?'':'none';
  window.addEventListener('resize',()=>{renderEditor();applyDomControls(In.touch);});
  window.addEventListener('orientationchange',()=>setTimeout(()=>{renderEditor();applyDomControls(In.touch);},260));
  applyDomControls(In.touch);
}

export {initControlEditor};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {closeControlEditor});

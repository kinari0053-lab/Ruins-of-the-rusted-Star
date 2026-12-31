/* 保存する設定（操作配置・最高到達層） */
import {clamp} from './core/util.js';

/* ===== タッチ操作ボタンの配置（保存・読込・当たり判定） ===== */
const CONTROL_KEY='rustedstar_controls';
const CONTROLS=[
  {id:'move',label:'移動',r:56,stick:true},{id:'atk',label:'攻撃',r:56,stick:true},
  {id:'jump',label:'ジャンプ',r:34},{id:'skillA',label:'スキル1',r:32},{id:'skillB',label:'スキル2',r:30},
  {id:'pause',label:'ポーズ',r:20,dom:'btnPause'},{id:'mute',label:'ミュート',r:20,dom:'btnMute'}];
/* 保存形式：近い方の画面端からの距離（基準倍率で割った値）。画面サイズや比率が変わっても崩れにくい */
function loadControls(){
  const out={};
  try{
    const d=JSON.parse(localStorage.getItem(CONTROL_KEY)||'null');
    if(d&&d.v===1&&d.items)for(const c of CONTROLS){
      const o=d.items[c.id];if(!o)continue;
      if(![o.dx,o.dy,o.s,o.a].every(Number.isFinite))continue;
      out[c.id]={ax:o.ax==='r'?'r':'l',ay:o.ay==='b'?'b':'t',dx:o.dx,dy:o.dy,s:clamp(o.s,.6,1.7),a:clamp(o.a,.2,1.8),moved:!!o.moved};
    }
  }catch(e){console.warn('操作設定を読み込めませんでした',e);}
  return out;
}
const Controls={saved:loadControls()};
function saveControls(items){
  Controls.saved=items;
  try{localStorage.setItem(CONTROL_KEY,JSON.stringify({v:1,items}));return true;}catch(e){return false;}
}
function clearControls(){Controls.saved={};try{localStorage.removeItem(CONTROL_KEY);}catch(e){}}
const best=()=>{try{return +localStorage.getItem('rustedstar_best')||0;}catch(e){return 0;}};
const saveBest=n=>{try{if(n>best())localStorage.setItem('rustedstar_best',n);}catch(e){}};

export {CONTROLS, Controls, best, clearControls, saveBest, saveControls};

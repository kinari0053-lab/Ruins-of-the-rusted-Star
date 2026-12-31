/* 敵キャラクター図鑑 */
import {DATA, hooks} from './core/store.js';
import {TAU} from './core/util.js';
import {G} from './state.js';
import {resetInput} from './input.js';
import {FOE} from './enemies.js';
import {STAGES} from './stages.js';
import {Art, renderFoe, STYLE} from './render/foes.js';

/* ===== 敵キャラクター図鑑 ===== */
const CODEX=DATA.codex;
const Codex={
  seen:(()=>{try{return new Set(JSON.parse(localStorage.getItem('rustedstar_seen'))||[]);}catch(e){return new Set();}})(),
  see(id){if(this.seen.has(id))return;this.seen.add(id);try{localStorage.setItem('rustedstar_seen',JSON.stringify([...this.seen]));}catch(e){}},
  filter:'all',open:-1
};
function mockFoe(id){
  const d=FOE[id];
  return{type:id,face:1,anim:0,pose:'',vx:0,vy:0,look:0,x:0,y:200,w:d.w,h:d.h,hp:1,maxHp:1,recoil:0,tele:null,guard:!!d.guard,noGrav:false};
}
/* ゲーム内と同じ renderFoe で図鑑の絵を描く */
function paintPortrait(cv,id,known,anim){
  const c=cv.getContext('2d'),w=cv.width,h=cv.height;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
  const g=c.createRadialGradient(w/2,h*.55,10,w/2,h*.55,w*.7);g.addColorStop(0,'#24443f');g.addColorStop(1,'#08100f');c.fillStyle=g;c.fillRect(0,0,w,h);
  c.strokeStyle='rgba(217,160,102,.16)';c.lineWidth=1;for(let i=w%32/2;i<w;i+=32){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.stroke();}for(let j=16;j<h;j+=32){c.beginPath();c.moveTo(0,j);c.lineTo(w,j);c.stroke();}
  /* [幅, 高さ, 足元より下] 描画の実寸 */
  const fit=STYLE[id].fit||{scout:[52,44,0],soldier:[84,76,0],golem:[126,114,0],turret:[68,48,0],drone:[62,46,4],mbeast:[108,56,0],ptero:[104,64,22],beast:[104,52,0],insect:[84,52,2],lurker:[76,40,0],
    grinder:[180,156,0],forge:[230,208,0],zephyr:[250,128,14],bastion:[220,168,0],archaeon:[400,200,8]}[id];
  const k=Math.min(w*.88/fit[0],h*.8/fit[1]),e=mockFoe(id);e.anim=anim;
  const bx=w/2/k,by=(h/2+(fit[1]/2-fit[2])*k)/k;
  c.setTransform(k,0,0,k,0,0);
  c.fillStyle='rgba(0,0,0,.45)';c.beginPath();c.ellipse(bx,by+fit[2]+3,fit[0]*.32,5,0,0,TAU);c.fill();
  Art.portrait=true;
  if(id==='archaeon'&&known)for(const s of [-1,1])renderFoe(c,'hand',{face:-s,look:0},bx+s*165,by-55+Math.sin(anim*2+s)*6);
  renderFoe(c,id,e,bx-(id==='ptero'?-6:0),by,{silhouette:!known});
  Art.portrait=false;
  if(!known){c.setTransform(1,0,0,1,0,0);c.fillStyle='rgba(127,232,207,.75)';c.font=`bold ${h*.32}px serif`;c.textAlign='center';c.textBaseline='middle';c.fillText('？',w/2,h/2);}
}
const stars=n=>'◆'.repeat(n)+'<i>'+'◆'.repeat(5-n)+'</i>';
const kindName=d=>d.boss?'守護者':d.bio?'生物型':'機械型';
function renderCodexList(){
  Codex.open=-1;hooks.$('codexList').hidden=false;hooks.$('codexDetail').hidden=true;
  hooks.$('codexCount').textContent=`観測記録 ${CODEX.filter(d=>Codex.seen.has(d.id)).length} / ${CODEX.length}`;
  document.querySelectorAll('#codexTabs button').forEach(b=>b.classList.toggle('sel',b.dataset.f===Codex.filter));
  const grid=hooks.$('codexGrid');grid.innerHTML='';
  CODEX.forEach((d,i)=>{
    if(Codex.filter!=='all'&&Codex.filter!==kindName(d))return;
    const known=Codex.seen.has(d.id),b=document.createElement('button');b.className='entry'+(known?'':' unknown');b.dataset.id=d.id;
    b.style.setProperty('--c',known?STYLE[d.id].col:'#4a5c58');
    b.innerHTML=`<small>記録 ${String(i+1).padStart(2,'0')}</small><canvas width="240" height="170"></canvas><strong>${known?d.name:'？？？'}</strong><span>${known?d.cls:'未観測'}</span><em>危険度 ${known?stars(d.danger):'―'}</em>`;
    grid.appendChild(b);paintPortrait(b.querySelector('canvas'),d.id,known,0);
    b.onclick=()=>openEntry(i);
  });
}
function openEntry(i){
  Codex.open=i=(i+CODEX.length)%CODEX.length;const d=CODEX[i],known=Codex.seen.has(d.id);
  hooks.$('codexList').hidden=true;hooks.$('codexDetail').hidden=false;
  hooks.$('entryNo').textContent=`記録 ${String(i+1).padStart(2,'0')} ／ ${known?kindName(d):'未観測'}`;
  hooks.$('entryName').textContent=known?d.name:'？？？';
  hooks.$('entryMeta').innerHTML=known?`分類：${d.cls}<br>危険度：<em>${stars(d.danger)}</em><br>観測地点：${d.stage}`:`分類：不明<br>痕跡：${d.stage}`;
  const sec=(t,v)=>`<h3>${t}</h3><p>${v}</p>`;
  hooks.$('entryText').innerHTML=known
    ?sec(d.bio?'生態観察記録':'解析所見',d.record.replace(/\n\n/g,'</p><p>'))+sec('特徴',d.traits)+sec('攻撃方法',d.attack)+sec('行動パターン',d.behavior)+sec(d.bio?'推測される生態':'推測される役割',d.role)
    :sec('未観測','この存在の記録はまだない。遺構の中で実際に遭遇すれば、調査記録が書き加えられる。');
  hooks.$('entryText').scrollTop=0;
  paintPortrait(hooks.$('entryArt'),d.id,known,G.t);
}
function codexTick(){
  if(G.state!=='codex'||Codex.open<0)return;
  const d=CODEX[Codex.open];if(Codex.seen.has(d.id))paintPortrait(hooks.$('entryArt'),d.id,true,G.t);
}
function openCodex(){G.state='codex';resetInput();renderCodexList();hooks.show('codex');hooks.$('codex').scrollTop=0;}
function codexBack(){if(Codex.open>=0)renderCodexList();else hooks.toTitle();}
/* ----- 図鑑の追加記録 ----- */
/* 図鑑の並びと観測地点はステージ定義から作る */
function codexSetup(){
  for(const d of CODEX){
    const at=[];STAGES.forEach((s,i)=>{if(s.boss===d.id||(s.foes&&s.foes[d.id]))at.push(i+1);});
    d.stage=at.length?at.map(n=>`第${n}層`).join('・'):'不明';d.first=at[0]||99;
  }
  CODEX.sort((a,b)=>(a.boss?1:0)-(b.boss?1:0)||a.first-b.first);
}

export {Codex, codexBack, codexSetup, codexTick, openCodex, openEntry, renderCodexList};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {Codex});

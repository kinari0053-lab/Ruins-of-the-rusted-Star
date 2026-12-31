/* メニュー・強化選択・ポーズ画面 */
import {hooks} from './core/store.js';
import {rnd, TAU} from './core/util.js';
import {AudioSys} from './audio.js';
import {G} from './state.js';
import {best, saveBest} from './settings.js';
import {resetInput} from './input.js';
import {CAT_NAME, ABILITY} from './abilities.js';
import {RARITY, EQUIP, SLOT_NAME, isRanged, WEAPON_TYPE} from './equipment.js';
import {newRun, computeStats, makeChoices, applyChoice} from './upgrades.js';
import {SKILL, skillChoices, invText, skillCd, slv, skillKeyLong, equipped, gainSkill, swapSlots} from './skills.js';
import {makePlayer} from './player.js';
import {STAGES, buildLevel, startRun, loadStage} from './stages.js';
import {drawIcon} from './render/icons.js';
import {preRenderStage} from './render/scenery.js';
import {codexBack, openCodex, renderCodexList, Codex, openEntry} from './codex.js';

/* ===== DOM 画面管理 ===== */
const $=id=>document.getElementById(id);
function show(id){
  document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('on',s.id===id));
  $('btnPause').style.display=G.state==='play'?'flex':'none';
}
function toTitle(){
  G.state='title';G.run=newRun();G.stage=1;G.level=buildLevel(1);preRenderStage(G.level);G.player=makePlayer();G.enemies=[];G.parts=[];G.boss=null;G.banner=null;G.intro=0;
  resetInput();AudioSys.music('title');
  $('best').textContent=best()?`最深到達：第${best()}層${best()>=STAGES.length?'（踏破済み）':''}`:'';
  show('title');
}
function cardEl(o,i,clickable=true){
  const b=document.createElement(clickable?'button':'div');b.className='card';b.style.setProperty('--c',RARITY[o.r].color);
  const kind=o.type==='skill'?'移動スキル':o.type==='stat'?'ステータス':o.type==='abil'?`アビリティ・${CAT_NAME[o.cat]}`:`装備・${SLOT_NAME[o.slot]}`;
  const note=o.type==='skill'?`<div class="desc how">○ ${SKILL[o.id].merit}<br>▲ ${SKILL[o.id].demerit}</div>`:o.type==='equip'&&o.slot==='weapon'?`<div class="desc how">${EQUIP[o.id].how}</div>`:'';
  b.innerHTML=`<div class="kind">${kind}</div><canvas width="168" height="168"></canvas><div class="name">${o.name}</div><div class="rar">${RARITY[o.r].name}</div><div class="desc">${o.desc}</div>${note}<div class="val">${o.val}</div>`;
  drawIcon(b.querySelector('canvas').getContext('2d'),o.type,o.id,84,84,160);
  return b;
}
/* 装備を差し替えた場合の能力値 */
function statsWith(slot,id){return computeStats(Object.assign({},G.run,{equip:Object.assign({},G.run.equip,{[slot]:id})}));}
function weaponInfo(id,S){
  const w=EQUIP[id],n=v=>Math.round(v),a=n(S.atk);
  let atk=`${a}`,rate=`毎秒 ${(S.aspd/.34).toFixed(1)}回`,area=`前方 ${n(w.arc*(w.kind==='spin'?1:1))}°`,cool='なし';
  if(w.hits)atk=`${a} ×2撃`;
  if(w.kind==='spin'){atk=`${a} ×4撃`;area='全周 360°';rate=`毎秒 ${(1/(.34/S.aspd+.06)).toFixed(1)}回`;}
  if(w.fuel){atk=`${a} /ヒット`;rate=`毎秒 ${(S.haste/(w.tick||.1)).toFixed(1)}ヒット`;cool=`連続${w.fuel}秒 → 冷却${w.cool}秒`;}
  if(w.kind==='chain'||w.kind==='lance')area='直線（幅が狭い）';
  if(w.kind==='steam')cool='約5回命中で蒸気爆裂';
  if(w.kind==='eblade')cool=`斬撃波はエネルギー${w.cost}消費`;
  if(isRanged(w)){rate=`毎秒 ${(S.aspd/(w.kind==='cannon'?.5:.34)).toFixed(1)}発`;area=w.kind==='bow'?(w.grav?'放物線':'直線・貫通'):w.kind==='cannon'?'直線の光条':w.seek?'敵を追尾':w.pellets?'扇状の散弾':'直線';}
  if(w.kind==='boomer'){atk=`${a}（往復2回）`;area='直線・貫通・往復';rate='手元に戻るまで1投';}
  if(w.kind==='mortar')area='放物線・爆発';
  if(w.kind==='mine'){area='設置・爆発';cool=`同時${w.max}個まで`;}
  if(w.kind==='flamer')area=`扇状 ${w.arc}°（継続）`;
  if(w.kind==='coil'){atk=`${a}（連鎖${w.jumps}体）`;rate=`毎秒 ${(S.haste/w.tick).toFixed(1)}回`;area=`扇内の敵へ自動放電 ${w.arc}°`;cool=`1回ごとにエネルギー${w.cost}消費`;}
  if(w.sweet)area+=`（刃先 ×${w.sweet.hit}）`;
  if(w.reflect)cool='敵弾を反射・殴打中の被ダメ軽減';
  if(w.pellets)atk=`${a} ×${w.pellets}発`;
  if(w.mag)cool=`${w.mag}発ごとに装填 ${(w.reload/S.haste).toFixed(1)}秒`;
  if(w.charge){const t=(w.charge/S.haste).toFixed(1);const mx=w.chargeMul?w.chargeMul:w.kind==='hammer'?2.6:w.kind==='bow'?3.2:1;atk=w.kind==='cannon'?`${n(S.atk*.25)}〜${a}`:`${a}〜${n(S.atk*mx)}`;cool=`溜め ${t}秒`+(w.cost?` / エネルギー${w.cost}`:'');rate=`溜め撃ち（最大 ${t}秒）`;}
  return[['攻撃力',atk,S.atk*(w.pellets||w.hits||w.ticks||1)],['攻撃速度',rate,w.fuel||w.tick?S.haste/(w.tick||.1):S.aspd],['射程',`${n(S.range)}`,S.range],['攻撃範囲',area],['特殊効果',w.how],['クールタイム',cool]];
}
function compareHTML(slot,oldId,newId){
  const A=statsWith(slot,oldId),B=statsWith(slot,newId);
  const mark=(x,y)=>y>x*1.005?'<i class="up">▲</i>':y<x*.995?'<i class="down">▼</i>':'';
  let rows;
  if(slot==='weapon'){const a=weaponInfo(oldId,A),b=weaponInfo(newId,B);rows=a.map((r,i)=>[r[0],r[1],b[i][1]+(r[2]!==undefined&&r[0]!=='攻撃速度'?mark(r[2],b[i][2]):'')]);}
  else{
    const L=[['最大HP',S=>S.maxHp,v=>v],['攻撃力',S=>S.atk,v=>Math.round(v)],['攻撃速度',S=>S.aspd,v=>'×'+v.toFixed(2)],['移動速度',S=>S.move,v=>Math.round(v)],['ジャンプ力',S=>S.jump,v=>Math.round(v)],['射程',S=>S.range,v=>Math.round(v)],['会心率',S=>S.crit,v=>Math.round(v*100)+'%'],['会心威力',S=>S.critd,v=>Math.round(v*100)+'%'],['被ダメ軽減',S=>S.armor,v=>Math.round(v*100)+'%']];
    rows=L.filter(([,f],i)=>i<2||i===8||Math.abs(f(A)-f(B))>.001).map(([n,f,t])=>[n,t(f(A)),t(f(B))+mark(f(A),f(B))]);
    rows.push(['特殊効果',EQUIP[oldId].val,EQUIP[newId].val]);
  }
  return`<table class="cmp"><tr><th></th><th>現在</th><th>新しい装備</th></tr>${rows.map(r=>`<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table>`;
}
let choosing=false,choiceDone=null,openedAt=0;
function openUpgrade(title,sub,done){
  G.state='upgrade';resetInput();choosing=false;choiceDone=done;openedAt=performance.now();
  $('upTitle').textContent=title;$('upSub').textContent=sub;
  const box=$('cards');box.innerHTML='';
  makeChoices(G.stage).forEach((o,i)=>{const el=cardEl(o,i);el.onclick=()=>chooseCard(o,el);box.appendChild(el);});
  $('btnSkip').style.display='none';
  show('upgrade');
}
function openSkill(done){
  const list=skillChoices(),initial=!G.run.slots[0]&&!G.run.slots[1];if(!list.length){done();return;}
  G.state='upgrade';resetInput();choosing=false;choiceDone=done;openedAt=performance.now();infoDone=null;
  $('upTitle').textContent=initial?'旅立ちの脚':'移動の遺物';
  $('upSub').textContent=initial?'移動スキルをひとつ選んで装備する（回避の代わりになる）':'移動スキル（通常の強化とは別枠。装備は2つまで）';
  const box=$('cards');box.innerHTML='';
  list.forEach((o,i)=>{const el=cardEl(o,i);el.onclick=()=>chooseCard(o,el);box.appendChild(el);});
  /* 最初の1つは必ず選ぶ */
  $('btnSkip').style.display=initial?'none':'';$('btnSkip').onclick=()=>{if(!choosing&&!initial){choosing=true;done();}};
  show('upgrade');
}
/* 2枠が埋まっている時：現在の2つと並べて比べ、交換先を選ぶ */
function openSkillSwap(o,el){
  const ids=[G.run.slots[0],G.run.slots[1],o.id],opened=performance.now();
  const head=ids.map((id,i)=>`<th style="color:${SKILL[id].col}"><canvas width="96" height="96" data-type="skill" data-id="${id}"></canvas><small>${i<2?skillKeyLong(i):'新しいスキル'}</small><b>${SKILL[id].name}${slv(id)>1?' Lv2':''}</b></th>`).join('');
  const rows=[['効果',id=>SKILL[id].desc],['移動距離',id=>SKILL[id].dist],['再使用',id=>(slv(id)?skillCd(id):SKILL[id].cd).toFixed(1)+'秒'],['無敵時間',invText],['長所',id=>SKILL[id].merit],['短所',id=>SKILL[id].demerit]];
  $('skillCmp').innerHTML=`<table class="cmp skcmp"><tr><th></th>${head}</tr>${rows.map(([n,f])=>`<tr><th>${n}</th>${ids.map(id=>`<td>${f(id)}</td>`).join('')}</tr>`).join('')}</table>`;
  paintIcons($('skillCmp'));
  const ready=()=>!choosing&&performance.now()-opened>350;
  [0,1].forEach(i=>{const b=$('skSwap'+i);b.textContent=`${i+1}枠「${SKILL[ids[i]].name}」と交換`;b.onclick=()=>{if(!ready())return;o.slot=i;show('upgrade');confirmChoice(o,el);};});
  $('skKeep').onclick=()=>{if(!ready())return;choosing=true;show('upgrade');choiceDone();};
  $('skBack').onclick=()=>{if(ready()){show('upgrade');openedAt=performance.now()-200;}};
  show('skillswap');$('skillswap').scrollTop=0;
}
let infoDone=null;
function openInfo(done=null){
  infoDone=done;fillStats('infoBody','',true);$('infoBack').textContent=done?'この装備で進む':'選択に戻る';show('info');$('info').scrollTop=0;
}
function closeInfo(){
  if(infoDone){const d=infoDone;infoDone=null;d();return;}
  show('upgrade');openedAt=performance.now()-200;
}
function burst(el,color){
  const r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  for(let i=0;i<36;i++){const s=document.createElement('i');s.className='spark';s.style.cssText=`left:${cx}px;top:${cy}px;background:${color};box-shadow:0 0 10px ${color}`;document.body.appendChild(s);
    const a=rnd(TAU),d=rnd(80,260);s.animate([{transform:'translate(0,0) scale(1.4)',opacity:1},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d}px) scale(0)`,opacity:0}],{duration:rnd(450,850),easing:'cubic-bezier(.1,.8,.3,1)',fill:'forwards'}).onfinish=()=>s.remove();}
}
function chooseCard(o,el){
  if(choosing||performance.now()-openedAt<450)return;AudioSys.init();
  if(o.type==='equip'&&G.run.equip[o.slot]){openSwap(o,el);return;}
  if(o.type==='skill'&&!equipped(o.id)&&G.run.slots.every(Boolean)){openSkillSwap(o,el);return;}
  confirmChoice(o,el);
}
function confirmChoice(o,el){
  choosing=true;AudioSys.play('pick');el.classList.add('chosen');burst(el,RARITY[o.r].color);
  for(const c of $('cards').children)if(c!==el)c.classList.add('fade');
  setTimeout(()=>{
    const done=choiceDone;
    if(o.type==='skill'){gainSkill(o.id,o.slot===undefined?null:o.slot);done();}
    else{applyChoice(o);done();}
  },850);
}
function openSwap(o,el){
  const cur=G.run.equip[o.slot],it=EQUIP[cur],nw=EQUIP[o.id],box=$('cards2');
  const head=(id,label,e)=>`<div class="gear" style="--c:${RARITY[e.r].color}"><canvas width="96" height="96" data-id="${id}"></canvas><div><small>${label}・${RARITY[e.r].name}</small><b>${e.name}</b><span>${e.desc}</span></div></div>`;
  box.innerHTML=`<div class="pair">${head(cur,'現在の装備',it)}<h2>▶</h2>${head(o.id,'新しい装備',nw)}</div>${compareHTML(o.slot,cur,o.id)}`;
  paintIcons(box);
  $('swapYes').onclick=()=>{show('upgrade');confirmChoice(o,el);};
  $('swapNo').onclick=()=>show('upgrade');
  show('swap');$('swap').scrollTop=0;
}
function paintIcons(box){box.querySelectorAll('canvas[data-id]').forEach(cv=>drawIcon(cv.getContext('2d'),cv.dataset.type||'equip',cv.dataset.id,48,48,92));}
function beginPlay(){G.state='play';resetInput();if(G.player){G.player.charging=false;G.player.charge=0;G.player.sawMin=0;}show(null);}
function newGame(){
  AudioSys.init();startRun();G.state='upgrade';AudioSys.music('stage');
  openUpgrade('旅立ちの加護','三つの遺物から、ひとつを選べ',()=>openSkill(beginPlay));
}
function stageCleared(){
  const P=G.player,heal=Math.round(P.S.maxHp*.3);P.hp=Math.min(P.S.maxHp,P.hp+heal);saveBest(G.stage);
  const next=G.stage+1;
  openUpgrade(`第${G.stage}層 踏破`,`HPが${heal}回復した。次は「${STAGES[next-1].name}」${STAGES[next-1].boss?'― 守護者の気配がする':''}`,()=>{const go=()=>{loadStage(next);beginPlay();};if(G.stage%2===1&&G.stage>=3)openSkill(go);else go();});
}
function skillsHTML(assign){
  const r=G.run,both=r.slots[0]&&r.slots[1];
  const body=[0,1].map(i=>{const id=r.slots[i];
    if(!id)return`<div class="gear empty"><div><small>${skillKeyLong(i)}</small><b>空き</b></div></div>`;
    const s=SKILL[id];
    return`<div class="gear" style="--c:${s.col}"><canvas width="96" height="96" data-type="skill" data-id="${id}"></canvas><div><small>${skillKeyLong(i)}　再使用 ${skillCd(id).toFixed(1)}秒・無敵 ${invText(id)}</small><b>${s.name}${r.skills[id]>1?' Lv2':''}</b><span>${s.desc}</span><em>○ ${s.merit}／▲ ${s.demerit}</em>${assign&&both?`<div class="assign"><button data-swapslots>${i?'1':'2'}枠へ移す</button></div>`:''}</div></div>`;}).join('');
  return`<h4>移動スキル（装備は2つまで）</h4><div class="gears">${body}</div>`;
}
function statsHTML(assign){
  const S=G.player.S,run=G.run,row=(a,b)=>`<span>${a}</span><b>${b}</b>`;
  const gear=['weapon','head','body','boots'].map(slot=>{
    const id=run.equip[slot];
    if(!id)return`<div class="gear empty"><div><small>${SLOT_NAME[slot]}</small><b>なし</b></div></div>`;
    const e=EQUIP[id];
    const info=slot==='weapon'?`<dl>${weaponInfo(id,S).map(r=>`<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl>`:`<span>${e.desc}</span><em>${e.val}</em>`;
    return`<div class="gear${slot==='weapon'?' wide':''}" style="--c:${RARITY[e.r].color}"><canvas width="96" height="96" data-id="${id}"></canvas><div><small>${SLOT_NAME[slot]}${slot==='weapon'?'・'+WEAPON_TYPE[e.kind]:''}・${RARITY[e.r].name}</small><b>${e.name}</b>${info}</div></div>`;
  }).join('');
  const ab=Object.entries(run.abil).map(([k,l])=>{const a=ABILITY[k];return`<div class="gear" style="--c:${RARITY[a.r].color}"><canvas width="96" height="96" data-type="abil" data-id="${k}"></canvas><div><small>${CAT_NAME[a.cat]}・${RARITY[a.r].name}</small><b>${a.name}${l>1?` Lv${l}`:''}</b><span>${a.desc}</span><em>${a.val(l)}</em></div></div>`;}).join('');
  return`<div class="stats">${row('HP',Math.ceil(G.player.hp)+'/'+S.maxHp)}${row('攻撃力',Math.round(S.atk))}${row('攻撃速度','×'+S.aspd.toFixed(2))}${row('移動速度',Math.round(S.move))}${row('ジャンプ',Math.round(S.jump))}${row('射程',Math.round(S.range))}${row('会心率',Math.round(S.crit*100)+'%')}${row('会心威力',Math.round(S.critd*100)+'%')}${row('軽減',Math.round(S.armor*100)+'%')}${row('撃破数',run.kills)}</div><h4>装備</h4><div class="gears">${gear}</div>${skillsHTML(assign)}<h4>アビリティ（${Object.keys(run.abil).length}）</h4><div class="gears">${ab||'<span>まだ取得していない</span>'}</div>`;
}
function fillStats(id,prefix='',assign=false){
  const el=$(id);el.innerHTML=prefix+statsHTML(assign);paintIcons(el);
  el.querySelectorAll('button[data-swapslots]').forEach(b=>b.onclick=()=>{swapSlots();AudioSys.play('reload');const sc=el.closest('.screen'),y=sc.scrollTop;fillStats(id,prefix,assign);sc.scrollTop=y;});
}
const timeStr=s=>`${Math.floor(s/60)}分${String(Math.floor(s%60)).padStart(2,'0')}秒`;
function togglePause(){
  if(G.state==='ctledit'){hooks.closeControlEditor();return;}
  if(G.state==='codex'){codexBack();return;}
  if(G.state==='upgrade'&&$('info').classList.contains('on')){closeInfo();return;}
  if(G.state==='upgrade'&&($('skillswap').classList.contains('on')||$('swap').classList.contains('on'))){show('upgrade');return;}
  if(G.state==='help'){toTitle();return;}
  if(G.state==='play'){G.state='pause';resetInput();G.player.charging=false;G.player.charge=0;fillStats('pauseInfo','',true);show('pause');$('pause').scrollTop=0;}
  else if(G.state==='pause')beginPlay();
}
function gameOver(){
  G.state='over';saveBest(G.stage-1);resetInput();
  fillStats('overInfo',`到達：第${G.stage}層「${STAGES[G.stage-1].name}」／${timeStr(G.run.time)}<br>`);show('over');$('over').scrollTop=0;
}
function gameClear(){
  G.state='clear';saveBest(STAGES.length);resetInput();AudioSys.play('clear');AudioSys.music('title');
  fillStats('clearInfo',`踏破時間 ${timeStr(G.run.time)}<br>`);show('clear');$('clear').scrollTop=0;
}
$('btnCheck').onclick=()=>openInfo();
$('infoBack').onclick=closeInfo;
$('btnStart').onclick=newGame;$('btnRetry').onclick=newGame;
$('btnCodex').onclick=openCodex;
$('codexClose').onclick=toTitle;
$('entryBack').onclick=renderCodexList;
$('entryPrev').onclick=()=>openEntry(Codex.open-1);
$('entryNext').onclick=()=>openEntry(Codex.open+1);
document.querySelectorAll('#codexTabs button').forEach(b=>b.onclick=()=>{Codex.filter=b.dataset.f;renderCodexList();});
$('btnHelp').onclick=()=>{G.state='help';show('help');};
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=toTitle);
$('btnResume').onclick=beginPlay;$('btnQuit').onclick=toTitle;
$('btnPause').onclick=()=>togglePause();
$('btnMute').onclick=()=>{AudioSys.init();AudioSys.muted=!AudioSys.muted;AudioSys.apply();$('btnMute').textContent=AudioSys.muted?'×':'♪';};
for(const [id,k] of [['volMaster','master'],['volSfx','sfx'],['volBgm','bgm']])$(id).oninput=e=>{AudioSys.vol[k]=e.target.value/100;AudioSys.apply();if(k==='sfx')AudioSys.play('hit');};
window.addEventListener('pointerdown',()=>AudioSys.init(),true);
window.addEventListener('keydown',()=>AudioSys.init(),{once:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(G.state==='play')togglePause();AudioSys.ac&&AudioSys.ac.suspend();}else AudioSys.ac&&AudioSys.ac.resume();});

export {$, show, toTitle};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {$, gameClear, gameOver, show, stageCleared, toTitle, togglePause});

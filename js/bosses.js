/* ボス共通の行動制御と攻撃部品 */
import {DATA, hooks} from './core/store.js';
import {pick, rnd, lerp, clamp, GY} from './core/util.js';
import {AudioSys} from './audio.js';
import {G} from './state.js';
import {smoke, screenFlash, quake, txt, debris, ring, part, sparks} from './effects.js';
import {floorBelow, hazard, shoot} from './world.js';
import {wait, ex, ey} from './enemies.js';

/* ===== ボス ===== */
const phaseOf=e=>e.ph?Math.min(3,e.ph):e.hp<e.maxHp*.33?3:e.hp<e.maxHp*.66?2:1;
/* reach: 高所まで届く攻撃 / combos: 第3段階だけの同時攻撃 */
function* bossLoop(e,attacks,reach=[],combos=[]){
  let last=null,phase=1,lastCombo=null,sinceCombo=1,reached=false;
  const all=attacks.concat(reach);
  while(G.intro>0)yield;
  for(;;){
    const p=phaseOf(e);
    if(p>phase){
      phase=p;e.tele=null;e.vx=0;e.pose='roar';txt(ex(e),e.y-10,p===3?'暴走':'激昂','#ff5d4a',30);
      G.banner={text:p===3?'最終段階 — 暴走':'第二段階 — 激昂',sub:p===3&&combos.length?'複数の攻撃が同時に襲う':'攻撃の間隔が短くなる',t:1.8};
      AudioSys.play('bossIn');quake(16);screenFlash('#ff5522',.35);
      yield* wait(1.3,()=>{if(Math.random()<.6)smoke(e.x+rnd(e.w),e.y+rnd(e.h*.5),1,'#e0a080',22);});e.pose='';sinceCombo=1;
    }
    let a;
    if(p===3&&combos.length&&sinceCombo>0){do{a=pick(combos);}while(a===lastCombo&&combos.length>1);lastCombo=a;sinceCombo=0;}
    else{
      /* 高所に居座る相手には、2回に1回以上は届く攻撃を選ぶ */
      if(aimInfo().high&&!reached&&reach.length)a=pick(reach);
      else do{a=pick(all);}while(a===last&&all.length>1);
      last=a;sinceCombo++;
    }
    reached=reach.includes(a)||combos.includes(a);e.move=a.name;
    yield* a(e,phase);
    const guard=e.guard;e.guard=false;e.pose='tired';yield* wait(pace(e).gap);e.pose='';e.guard=guard;
  }
}
function* drift(e,tx,ty,dur){
  const sx=e.x,sy=e.y;e.vx=e.vy=0;
  if(e.type!=='archaeon')dur*=Math.max(.6,pace(e).rec);
  yield* wait(dur,(dt,k)=>{const s=k*k*(3-2*k);e.x=lerp(sx,tx,s);e.y=lerp(sy,ty,s);});
}
/* 5: アルケイオン */
function handTo(e,i,x,y,hold){e.hands[i].tx=x;e.hands[i].ty=y;e.hands[i].hold=hold;}
const coreTo=(e,x,y,t=.8)=>drift(e,clamp(x-e.w/2,40,G.level.w-e.w-40),y-e.h/2,t);
function updateHands(e,dt){
  if(!e.hands)return;
  e.hands.forEach((h,i)=>{
    h.hold-=dt;
    const tx=h.hold>0?h.tx:ex(e)+(i?170:-170),ty=h.hold>0?h.ty:ey(e)+40+Math.sin(G.t*2+i*2)*16;
    const k=1-Math.pow(.0008,dt);h.x=lerp(h.x,tx,k);h.y=lerp(h.y,ty,k);
  });
}
function startBossDeath(e){
  e.dying=0;e.tele=null;G.shots=[];G.hazards=[];G.hitstop=.3;screenFlash('#ffffff',.8);quake(20);
  AudioSys.music(null);AudioSys.play('boom');AudioSys.play('bossIn');
  for(const f of G.enemies)if(f!==e){f.dead=true;debris(ex(f),ey(f),8,'#8a6a4a',240);}
  if(G.stage===hooks.STAGES.length){G.finale=6.5;G.player.inv=99;}
}
function updateBossDeath(dt){
  const e=G.boss,final=G.stage===hooks.STAGES.length,dur=final?6:2.8;e.dying+=dt;
  if(Math.random()<dt*14){
    const x=e.x+rnd(e.w),y=e.y+rnd(e.h);ring(x,y,rnd(30,80),pick(['#ffb45a','#fff','#48ffd0']),.35,6);sparks(x,y,20,'#ffd08a',480);
    debris(x,y,6,'#b07a4a',420);smoke(x,y,3,'#55504a',24);AudioSys.play('boom');quake(9);
  }
  if(final){
    if(Math.random()<dt*30)part({k:'glow',x:rnd(G.level.w),y:rnd(GY-20,GY),vx:0,vy:-rnd(60,220),r:rnd(4,12),color:pick(['#48ffd0','#ffd66b','#9fe8ff']),life:rnd(1,2.5)});
    if(e.dying>3&&!e.burst){e.burst=true;screenFlash('#ffffff',1);quake(30);AudioSys.play('clear');for(let i=1;i<6;i++)ring(ex(e),ey(e),i*130,'#aefce8',.5+i*.22,12);debris(ex(e),ey(e),70,'#c98a50',700);}
    G.finale-=dt;
  }
  if(e.dying>dur){
    debris(ex(e),ey(e),50,'#b07a4a',520);screenFlash('#fff',.7);
    G.enemies=G.enemies.filter(f=>f!==e);G.boss=null;G.finale=0;G.run.kills+=0;
  }
}
/* ===== ボスAI共通基盤 =====
   狙いの取得 → 予兆 → 発生・判定・終了 は、すべて hazard() の1オブジェクトで管理する。
   予兆と判定が同じ座標を使うのでずれず、生成後は狙いを変えない。 */

/* ----- 段階ごとの速さ： [攻撃間隔, 攻撃内の硬直・待機の倍率, 予備動作の倍率] ----- */
const BOSS_PACE=DATA.config.bossPace;
const TELE_FLOOR=DATA.config.telegraphFloor;
const bossPhase=e=>e.type==='archaeon'?e.ph:phaseOf(e);
function pace(e){
  const t=BOSS_PACE[G.stage>=hooks.STAGES.length?'final':G.stage>=10?'late':'early'],p=t[Math.min(t.length,bossPhase(e))-1];
  return{gap:p[0],rec:p[1],tele:p[2]};
}
/* 予備動作（予兆）の時間。元が短い追撃はそれ以上削らない */
const warnT=(e,base)=>Math.max(Math.min(base,TELE_FLOOR),base*pace(e).tele);
/* 攻撃後の硬直・次の行動までの待機 */
function* rest(e,base){yield* wait(base*pace(e).rec);}
/* ----- 狙う相手の位置・速度・足場 ----- */
const surfaceAt=(x,feet)=>Math.min(GY,floorBelow(x,feet-6));
function aimInfo(){
  const t=G.lure||G.player,x=t.x+11,feet=t.y+56,surf=surfaceAt(x,feet);
  return{x,y:t.y+28,feet,surf,vx:G.lure?0:G.player.vx,vy:G.lure?0:G.player.vy,high:surf<GY-40||feet<GY-70};
}
/* 移動方向の少し先（生成時に一度だけ読む） */
function predict(sec){
  const A=aimInfo(),x=clamp(A.x+clamp(A.vx*sec,-230,230),40,G.level.w-40),surf=surfaceAt(x,A.feet),air=A.feet<A.surf-60;
  return Object.assign(A,{x,surf,feet:air?A.feet:surf,y:air?A.y:surf-28});
}
/* 範囲攻撃の中心の高さ：空中なら本人、足場の上なら足元 */
const tgtY=A=>A.feet<A.surf-60?A.y:A.surf-22;
/* ----- 攻撃部品 ----- */
const zone=(e,x,y,r,delay,o={})=>hazard(Object.assign({shape:'circle',x,y,r,delay,dmg:e.dmg*.8,color:'#ff3b6a',fx:'boom'},o));
/* 足場への攻撃：立っている面の一帯が少し後に噴き上がる */
function footStrike(e,A,w,delay,o={}){
  const base=A.feet<A.surf-60?A.feet:A.surf;
  return hazard(Object.assign({shape:'rect',x:A.x-w/2,y:base-78,w,h:90,delay,active:.3,dmg:e.dmg*.85,color:'#ffb13d',fx:'beam'},o));
}
/* 予告線 → 発射。予告線の向きと弾道は一致する */
function volley(e,x,y,tx,ty,o={}){
  const a=Math.atan2(ty-y,tx-x),n=o.n||1,gap=o.spread||.18,spread=[...Array(n)].map((_,i)=>(i-(n-1)/2)*gap);
  return hazard({shape:'ray',fake:true,dmg:0,x,y,a,spread,len:o.len||900,delay:o.delay||.8,color:o.color||'#38e1ff',onFire:()=>{
    for(const s of spread)shoot(x,y,a+s,o.spd||460,e.dmg*(o.mul||.6),{r:o.r||11,color:o.color||'#38e1ff',k:o.k||'orb',life:3.2});
    AudioSys.play('shot');}});
}
/* 狙った点を貫く光線（地面で止まる） */
function beamThrough(e,x,y,tx,ty,o={}){
  const a=Math.atan2(ty-y,tx-x),s=Math.sin(a),L=s>.05?Math.min(1100,(GY+12-y)/s):1100;
  return hazard(Object.assign({shape:'beam',x,y,x2:x+Math.cos(a)*L,y2:y+s*L,width:36,delay:.85,active:.3,dmg:e.dmg*.85,color:'#ff5a8a',fx:'beam'},o));
}
/* 上空からの落下物 */
const dropAt=(e,x,surf,delay,o={})=>hazard(Object.assign({shape:'circle',x,y:surf-14,r:46,delay,dmg:e.dmg*.75,color:'#ff9a30',style:'fall',fx:'boom',obj:{kind:'rock',y0:-30}},o));
/* 弧を描いて撃ち出す弾（飛行中にも当たる） */
const lobAt=(e,x,y,delay,kind,o={})=>hazard(Object.assign({shape:'circle',x,y,r:48,delay,dmg:e.dmg*.8,color:'#ffd21f',fx:'boom',obj:{kind,lob:true,x0:ex(e),y0:e.y+20,g:900}},o));
/* 残り続ける危険地帯 */
const pool=(e,x,surf,delay,dur,color='#9ee83a')=>hazard({shape:'circle',x,y:surf-6,r:56,delay,active:dur,dmg:e.dmg*.45,color});
/* 足場の上にいる時は、地上技の発生に合わせて足場も噴き上げる */
function quakeUp(e,delay){const A=aimInfo();if(A.high)footStrike(e,A,180,delay,{color:'#ff6a50'});}
/* ----- 並行実行 ----- */
function* par(...gens){
  const rs=gens.map(g=>g.next());
  while(rs.some(r=>!r.done)){const dt=yield;gens.forEach((g,i)=>{if(!rs[i].done)rs[i]=g.next(dt);});}
}
function* after(sec,fn){yield* wait(sec);const g=fn();if(g&&g.next)yield* g;}
/* count回、interval秒おきに fn(i) を呼ぶ */
function* every(count,interval,fn){for(let i=0;i<count;i++){fn(i);yield* wait(interval);}}
/* 左右の端から、狙いの位置へ撃ち込む */
function edgeVolley(e,side,delay,o={}){
  const A=aimInfo(),x=side>0?G.level.w-30:30;
  volley(e,x,o.fromY||GY-250,A.x,A.y,Object.assign({delay,spd:420},o));
}
/* ===== 第3段階の同時攻撃（14・16・18・20層） ===== */
function comboCall(e,name){txt(ex(e),e.y-14,name,'#ffd21f',24);AudioSys.play('bossAtk');}

export {after, aimInfo, beamThrough, bossLoop, comboCall, coreTo, drift, dropAt, edgeVolley, every,
  footStrike, handTo, lobAt, pace, par, phaseOf, pool, predict, quakeUp, rest, surfaceAt, tgtY,
  updateBossDeath, updateHands, volley, warnT, zone};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {startBossDeath, warnT});

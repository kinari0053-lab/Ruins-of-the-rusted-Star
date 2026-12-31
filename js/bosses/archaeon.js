/* 最終ボス アルケイオン */
import {hooks} from '../core/store.js';
import {clamp, GY, lerp, TAU, rnd, dist, sign} from '../core/util.js';
import {AudioSys} from '../audio.js';
import {G} from '../state.js';
import {sparks, quake, debris, ring, txt, screenFlash} from '../effects.js';
import {hazard, shoot} from '../world.js';
import {circleHitsPlayer, realX} from '../projectiles.js';
import {hurtPlayer} from '../combat.js';
import {burstAt} from '../skills.js';
import {wait, ey, ex, px, tele, py, AI} from '../enemies.js';
import {dropAt, aimInfo, every, after, predict, footStrike, par, comboCall, coreTo, tgtY, zone,
  edgeVolley, beamThrough, pool, rest, surfaceAt, handTo, quakeUp} from '../bosses.js';
import {aPinpoint} from './late.js';

const W2=()=>G.level.w-40;
/* 20層 */
function* archFeetSky(e){yield* coreTo(e,G.level.w/2,130,.4);comboCall(e,'天地同調');const n=AP(e).n;
  yield* par(every(3+(n>2),.8,i=>{footStrike(e,i%2?predict(.6):aimInfo(),150,tt(e,1.25),{color:'#48ffd0'});AudioSys.play('warn');}),
    after(.4,()=>every(4+(n>2),.62,i=>{const A=aimInfo();dropAt(e,clamp(A.x+(i%2?1:-1)*140,40,W2()),A.surf,1.1,{color:'#ffd21f',r:52,obj:{kind:'core',y0:-30}});})));
  yield* wait(.6);}
function* archCross(e){yield* coreTo(e,G.level.w/2,120,.4);comboCall(e,'双極掃射');
  yield* par(every(3,.95,i=>{edgeVolley(e,i%2?-1:1,.85,{n:3+(AP(e).n>2),spread:.2,spd:400,color:'#ff8ae0'});}),
    after(.55,()=>every(3,.9,()=>{const B=predict(.7);zone(e,B.x,tgtY(B),72,tt(e,1.2),{color:'#9a7bff',fx:'beam'});})),
    after(.9,()=>aimBeams(e,2)));
  yield* wait(.5);}
function* aimBeams(e,n){for(let i=0;i<n;i++){const A=aimInfo();beamThrough(e,ex(e),ey(e),A.x,A.y,{color:'#48ffd0',delay:tt(e,1.3),width:40});yield* wait(1.1);}}
function* archSiege(e){comboCall(e,'封鎖突進');const A=aimInfo(),W=G.level.w;
  pool(e,A.x,A.surf,1.2,2.2,'#ff8ae0');pool(e,A.x<W/2?W-300:300,GY,1.5,2.2,'#ff8ae0');
  yield* par(after(.3,()=>aCharge(e)),after(1.4,()=>every(3,.8,()=>{const B=predict(.6);footStrike(e,B,130,1,{color:'#ffd21f'});})));}
/* ===== 最終ボス アルケイオン（4段階） ===== */

/* gap:攻撃後の間隔 tm:予備動作の倍率 spd:攻撃と弾の速さ n:段階番号-1 */
const ARCH=[null,{gap:1.2,tm:1,spd:1,n:0},{gap:.7,tm:.86,spd:1.14,n:1},{gap:.42,tm:.74,spd:1.27,n:2},{gap:.3,tm:.64,spd:1.4,n:3}];
const TELE_MIN=.52; /* どの段階でも確保する予兆の最短時間（秒） */
const tt=(e,base)=>Math.max(TELE_MIN,base*ARCH[e.ph].tm);
const AP=e=>ARCH[e.ph];
const lowCore=e=>coreTo(e,ex(e),GY-135,.55*AP(e).tm);
/* 予兆の描画だけを行う範囲（判定なし） */
const warnMark=o=>hazard(Object.assign({fake:true,dmg:0},o));
function* both(a,b){
  let ra=a.next(),rb=b.next();
  while(!ra.done||!rb.done){const dt=yield;if(!ra.done)ra=a.next(dt);if(!rb.done)rb=b.next(dt);}
}
/* 掌の叩きつけ */
function* aSlam(e){
  const p=AP(e);
  yield* coreTo(e,G.level.w/2,230,.7*p.tm);
  for(let i=0;i<3+Math.min(2,p.n);i++){
    const h=i%2,x=clamp(px(),80,G.level.w-80),d=tt(e,1.1),hand=e.hands[h],gy=surfaceAt(x,aimInfo().feet);
    hazard({shape:'circle',x,y:gy-34,r:96,delay:d,dmg:e.dmg,color:'#ff3b2a',style:'fall',fx:'boom',
      obj:{kind:'hand',x0:x,y0:150,ease:4,follow:hand},
      onFire:()=>{if(p.n>0)for(const s of [-1,1])shoot(x+s*70,gy-15,s>0?0:Math.PI,300*p.spd,e.dmg*.6,{r:14,color:'#ff3b2a',k:'quake',life:1.2});}});
    AudioSys.play('warn');yield* wait(Math.max(.5,d*.85));
  }
  yield* rest(e,.35);
}
/* 掌の薙ぎ払い */
function* aSweep(e){
  const p=AP(e);
  yield* coreTo(e,G.level.w/2,220,.7*p.tm);
  for(let i=0;i<[1,2,2,3][p.n];i++){
    const d=i%2?-1:1,sx=d>0?60:G.level.w-60,y=GY-36,h=e.hands[d>0?0:1];
    handTo(e,d>0?0:1,sx,y,tt(e,1)+.3);
    yield* tele(e,{type:'line',x:sx,y:GY,dir:d,len:G.level.w-120,dur:tt(e,1.05),color:'#ff2d20'});
    let hit=false;AudioSys.play('bossAtk');
    yield* wait(1.15/p.spd,(dt,k)=>{h.x=h.tx=lerp(sx,G.level.w-sx,k);h.y=h.ty=y;h.hold=.2;
      if(!hit&&circleHitsPlayer(h.x,h.y+6,36))hit=hurtPlayer(e.dmg,h.x-d*40);
      sparks(h.x,GY,2,'#ffb45a',220,-Math.PI/2,1.5);});
  }
}
/* 中枢光線 */
function* aBeam(e){
  const p=AP(e);
  yield* coreTo(e,G.level.w/2,170,.7*p.tm);e.pose='roar';
  for(let i=0;i<2+p.n;i++){
    const ox=ex(e),oy=ey(e),d=tt(e,1),base=clamp(px(),30,G.level.w-30),ay=py();
    for(const off of p.n>2?[0,i%2?260:-260]:[0])beamThrough(e,ox,oy,base+off,off?GY:ay,{width:44,delay:d,active:.32,dmg:e.dmg,color:'#48ffd0'});
    AudioSys.play('warn');yield* wait(Math.max(.55,d*.9));
  }
  yield* rest(e,.45);
}
/* 光弾の輪 */
function* aRing(e){
  const p=AP(e);
  yield* coreTo(e,G.level.w/2,250,.7*p.tm);e.pose='coil';
  yield* tele(e,{type:'circle',x:ex(e),y:ey(e),r:130,dur:tt(e,.95),color:'#38e1ff',air:true});
  for(let w=0;w<3+Math.min(2,p.n);w++){
    const n=12+Math.min(2,p.n)*2,off=w*TAU/n/2;
    for(let i=0;i<n;i++)shoot(ex(e),ey(e),i*TAU/n+off,215*p.spd,e.dmg*.6,{r:9,color:'#48ffd0',k:'orb',life:4.5});
    AudioSys.play('shot');yield* wait(.68/p.spd+.08);
  }
}
/* 光柱の雨 */
function* aRain(e){
  const p=AP(e);e.pose='roar';
  for(let i=0;i<10+p.n*3;i++){
    const x=clamp(i%3===0?px():rnd(G.level.w),30,G.level.w-30);
    hazard({shape:'rect',x:x-24,y:0,w:48,h:GY,delay:tt(e,1.05),active:.25,dmg:e.dmg*.8,color:'#9a7bff',style:'column',fx:'beam'});
    yield* wait(.24/p.spd);
  }
  yield* rest(e,.8);
}
/* 連続突進：毎回狙い直し、速さも変える */
function* aCharge(e){
  const p=AP(e),n=[2,2,3,4][p.n],W=G.level.w;
  for(let i=0;i<n;i++){
    const side=px()<W/2?1:-1;
    yield* coreTo(e,side>0?W-150:150,i%2?GY-230:GY-90,(i?.4:.7)*p.tm);
    const T={type:'shot',x:ex(e),y:ey(e),a:0,len:600,dur:tt(e,i?.8:1.1),color:'#ff2d20',wide:112};
    /* 主人公の少し先を終点にする（地面より下には潜らない） */
    const lock=()=>{const d=sign(px()-T.x),x=clamp(px()+d*150,80,W-80),y=clamp(py(),60,GY-48);T.a=Math.atan2(y-T.y,x-T.x);T.len=Math.max(120,dist(T.x,T.y,x,y));};
    e.pose='coil';
    yield* tele(e,T,k=>{if(k<.55)lock();else T.locked=true;});
    const tx=T.x+Math.cos(T.a)*T.len,ty=T.y+Math.sin(T.a)*T.len,sx=T.x,sy=T.y;
    e.pose='dash';AudioSys.play('bossAtk');let hit=false;
    const spd=(i%2?980:780)*p.spd;
    yield* wait(Math.max(.16,T.len/spd),(dt,k)=>{e.x=lerp(sx,tx,k)-e.w/2;e.y=lerp(sy,ty,k)-e.h/2;
      if(!hit&&circleHitsPlayer(ex(e),ey(e),56))hit=hurtPlayer(e.dmg,sx);
      sparks(ex(e),ey(e)+40,2,'#ffb45a',220);});
    quake(10);e.pose='';yield* wait(.12);
  }
}
/* 広範囲衝撃波 */
function* aQuake(e){
  const p=AP(e),x=clamp(px(),120,G.level.w-120);
  yield* coreTo(e,x,GY-230,.6*p.tm);e.pose='raise';quakeUp(e,tt(e,1.1));
  for(const d of [-1,1])warnMark({shape:'floor',x,y:GY,dir:d,delay:tt(e,1.1),color:'#ff6a50'});
  yield* tele(e,{type:'circle',x,y:GY,r:150,dur:tt(e,1.1),color:'#ff3b2a'});
  yield* coreTo(e,x,GY-80,.14);
  e.pose='slam';AudioSys.play('boom');quake(18);ring(x,GY,150,'#ff6a50',.45,10);debris(x,GY-6,30,'#7b7468',480);
  if(dist(x,GY,realX(),G.player.y+56)<150)hurtPlayer(e.dmg,x);
  for(let w=0;w<[1,2,3,3][p.n];w++){
    for(const d of [-1,1])shoot(x+d*90,GY-17,d>0?0:Math.PI,310*p.spd,e.dmg*.8,{r:16,color:'#ff3b2a',k:'quake',life:4});
    AudioSys.play('bossAtk');yield* wait(.8);
  }
}
/* 追尾エネルギー弾 */
function homingOrb(e,x,y,delay){
  const p=AP(e);
  shoot(x,y,0,0,e.dmg*.65,{r:11,color:'#ff8ae0',k:'orb',life:4.6,home:{t:0,delay,dur:2.1,turn:2.7+p.n*.25,spd:215*p.spd}});
}
function* aHoming(e){
  const p=AP(e);
  yield* coreTo(e,G.level.w/2,190,.6*p.tm);e.pose='coil';
  yield* tele(e,{type:'circle',x:ex(e),y:ey(e),r:105,dur:tt(e,.9),color:'#ff8ae0',air:true});
  const n=3+p.n;
  for(let i=0;i<n;i++){const a=i*TAU/n-Math.PI/2;homingOrb(e,ex(e)+Math.cos(a)*105,ey(e)+Math.sin(a)*105,.6+i*.24/p.spd);}
  yield* wait(.9+n*.24);
}
/* 落下攻撃 */
function* sideFall(e,n,gap){
  const p=AP(e);
  for(let i=0;i<n;i++){
    const x=clamp(i%3===0?px():rnd(G.level.w),40,G.level.w-40);
    hazard({shape:'circle',x,y:(i%3===0?aimInfo().surf:GY)-17,r:56,delay:tt(e,1.3),dmg:e.dmg*.8,color:'#48ffd0',style:'fall',fx:'boom',obj:{kind:'core',y0:-30}});
    yield* wait(gap/p.spd);
  }
}
function* aFall(e){
  const p=AP(e);
  yield* coreTo(e,G.level.w/2,110,.6*p.tm);e.pose='roar';AudioSys.play('bossAtk');
  yield* sideFall(e,7+p.n*3,.24);yield* rest(e,.8);
}
/* 連続範囲攻撃：番号順に発動。自分の区画の隣に必ず安全地帯を残す */
function* aSequence(e){
  const p=AP(e),N=6,w=G.level.w/N;
  yield* coreTo(e,G.level.w/2,150,.6*p.tm);e.pose='roar';
  for(let wave=0;wave<(p.n>2?2:1);wave++){
    const mine=clamp(Math.floor(px()/w),0,N-1),safe=mine===0?1:mine===N-1?N-2:mine+(Math.random()<.5?-1:1);
    const rest=[...Array(N).keys()].filter(i=>i!==mine&&i!==safe).sort(()=>Math.random()-.5);
    const order=[mine,...rest.slice(0,[2,3,3,4][p.n])],first=Math.max(.95,tt(e,1.35)),step=Math.max(.36,.55-p.n*.06);
    order.forEach((z,i)=>hazard({shape:'rect',x:z*w+6,y:0,w:w-12,h:GY,delay:first+i*step,active:.24,dmg:e.dmg*.9,color:'#ffd21f',style:'column',fx:'beam',num:i+1}));
    AudioSys.play('warn');yield* wait(first+order.length*step+.15);
  }
}
/* フェイント：予兆を中断して別の場所へ、または発動をずらす */
function* aFeint(e){
  const p=AP(e);
  yield* coreTo(e,G.level.w/2,200,.5*p.tm);
  const kind=Math.floor(rnd(p.n>1?3:2));
  if(kind===0){
    const x=px(),d=tt(e,1);e.pose='raise';handTo(e,0,x,140,d);
    warnMark({shape:'circle',x,y:GY-24,r:96,delay:d*.62,color:'#ff3b2a'});AudioSys.play('warn');
    yield* wait(d*.62);
    txt(x,GY-90,'中断…','#c8d8d4',18);ring(x,GY-24,60,'#8aa0a0',.3,3);AudioSys.play('nope');e.pose='';
    yield* wait(.3);
    const x2=clamp(px(),60,G.level.w-60),d2=tt(e,1);
    hazard({shape:'circle',x:x2,y:surfaceAt(x2,aimInfo().feet)-34,r:96,delay:d2,dmg:e.dmg,color:'#ff3b2a',style:'fall',fx:'boom',obj:{kind:'hand',x0:x2,y0:150,ease:4,follow:e.hands[1]}});
    AudioSys.play('warn');yield* wait(d2+.35);
  }else if(kind===1){
    for(let i=0;i<2+p.n;i++){
      const d=tt(e,.8)+(Math.random()<.5?.45:0);
      beamThrough(e,ex(e),ey(e),clamp(px(),30,G.level.w-30),py(),{width:44,delay:d,active:.3,dmg:e.dmg,color:'#48ffd0',flash:.28});
      AudioSys.play('warn');yield* wait(d+.12);
    }
  }else{
    handTo(e,0,60,GY-36,1);e.pose='coil';
    const T={type:'line',x:60,y:GY,dir:1,len:G.level.w-120,dur:tt(e,1),color:'#ff2d20'};e.tele=T;T.k=0;
    yield* wait(T.dur*.65,(dt,k)=>{T.k=k*.65;});e.tele=null;txt(ex(e),e.y,'？','#ff9ad0',30);AudioSys.play('nope');yield* wait(.3);
    const sx=G.level.w-60,h=e.hands[1];handTo(e,1,sx,GY-36,tt(e,1)+.3);
    yield* tele(e,{type:'line',x:sx,y:GY,dir:-1,len:G.level.w-120,dur:tt(e,1),color:'#ff2d20'});
    let hit=false;AudioSys.play('bossAtk');
    yield* wait(1.1/p.spd,(dt,k)=>{h.x=h.tx=lerp(sx,60,k);h.y=h.ty=GY-36;h.hold=.2;if(!hit&&circleHitsPlayer(h.x,h.y+6,36))hit=hurtPlayer(e.dmg,h.x+40);});
  }
}
/* 複合攻撃（第3段階以降） */
function* sideOrbs(e,n){
  yield* wait(.5);
  for(let i=0;i<n;i++){homingOrb(e,i%2?G.level.w-70:70,120+i*22,.75);yield* wait(.55);}
}
function* aCombo(e){
  const p=AP(e),list=[()=>both(aSweep(e),sideFall(e,4+p.n,.42)),()=>both(aQuake(e),sideOrbs(e,p.n)),()=>both(aCharge(e),sideFall(e,3+p.n,.7)),()=>both(aBeam(e),sideOrbs(e,p.n))];
  if(p.n>2)list.push(()=>both(aSequence(e),sideOrbs(e,3)));
  let i;do{i=Math.floor(rnd(list.length));}while(i===e.lastCombo);e.lastCombo=i;
  txt(ex(e),e.y-12,'複合','#ffd21f',22);
  yield* list[i]();
}
const ARCH_MOVES=[null,
  [aSlam,aSweep,aBeam,aRing,aFall,aPinpoint],
  [aSlam,aSweep,aBeam,aRing,aCharge,aQuake,aHoming,aFeint,aFall,aPinpoint],
  [aSlam,aCharge,aQuake,aHoming,aFeint,aSequence,aRain,aCombo,archFeetSky,archCross,archSiege,aPinpoint],
  [aCombo,aCombo,archFeetSky,archFeetSky,archCross,archCross,archSiege,aCharge,aSequence,aPinpoint,aRain]];
function* archRoar(e){
  const ph=e.ph;e.invuln=true;e.tele=null;e.pose='roar';G.shots=[];G.hazards=G.hazards.filter(h=>h.player);
  for(const h of e.hands)h.hold=0;
  txt(ex(e),e.y-14,['','','第二段階','第三段階','最終段階'][ph],'#ff5d4a',34);
  G.banner={text:['','','第二段階 — 覚醒','第三段階 — 加速','最終段階 — 暴走'][ph],sub:['','','攻撃が増え、間隔が短くなる','予兆が速くなる','全ての機関を解放する'][ph],t:2};
  AudioSys.play('bossIn');quake(20);screenFlash(ph===4?'#ff3322':'#48ffd0',.4);
  yield* coreTo(e,G.level.w/2,200,.8);
  yield* wait(1.1,()=>{if(Math.random()<.5)burstAt(e.x+rnd(e.w),e.y+rnd(e.h),ph===4?'#ff6a3a':'#48ffd0');});
  e.invuln=false;e.pose='';
}
function* archTurn(e,move){
  e.pose='';yield* move(e);
  e.pose='';yield* lowCore(e);
  e.pose='tired';yield* wait(AP(e).gap);e.pose='';
}
AI.archaeon=function(e){
  e.hands=[{x:e.x-150,y:300,tx:0,ty:0,hold:0},{x:e.x+e.w+150,y:300,tx:0,ty:0,hold:0}];
  return(function*(){
    e.ph=1;e.gate=e.maxHp*.75;e.haste=1;
    while(G.intro>0)yield;
    let bag=[],last=null;
    for(;;){
      if(!bag.length){bag=ARCH_MOVES[e.ph].slice().sort(()=>Math.random()-.5);if(bag[bag.length-1]===last)bag.reverse();}
      /* 高所に居座られたら、届く技を前倒しする */
      if(aimInfo().high&&![aPinpoint,archFeetSky,archCross].includes(last)){const i=bag.findIndex(m=>[aPinpoint,aRain,aHoming,aBeam,archFeetSky,archCross].includes(m));if(i>=0)bag.push(bag.splice(i,1)[0]);else bag.push(aPinpoint);}
      last=bag.pop();e.move=last.name;
      const g=archTurn(e,last);let r=g.next();
      while(!r.done){const dt=yield;if(e.gate&&e.hp<=e.gate)break;r=g.next(dt);}
      if(e.gate&&e.hp<=e.gate){
        e.ph++;yield* archRoar(e);
        e.gate=e.ph<4?e.maxHp*(1-.25*e.ph):0;bag=[];
      }
    }
  })();
};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {AP, W2, tt});

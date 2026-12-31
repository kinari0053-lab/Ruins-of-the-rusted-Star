/* 第10〜18層のボス */
import {hooks} from '../core/store.js';
import {dist, GY, clamp, rnd, sign, overlap, lerp, TAU} from '../core/util.js';
import {AudioSys} from '../audio.js';
import {G} from '../state.js';
import {debris, ring, quake, smoke, part} from '../effects.js';
import {shoot, hazard} from '../world.js';
import {realX} from '../projectiles.js';
import {hurtPlayer} from '../combat.js';
import {ex, ey, spawnEnemy, hitSector, tele, facePlayer, approach, wait, px, AI, dash, hitP} from '../enemies.js';
import {rest, warnT, aimInfo, quakeUp, bossLoop, drift, surfaceAt, beamThrough, lobAt, predict, tgtY,
  zone, footStrike, coreTo, edgeVolley, every, after, par, comboCall, dropAt, volley, pool} from '../bosses.js';
import {fColumns} from './early.js';

/* ----- ボス共通 ----- */
function groundSlam(e,r,waves,gy=GY){
  e.pose='slam';AudioSys.play('bossAtk');AudioSys.play('boom');quake(17);ring(ex(e),gy,r,'#ff7a50',.45,10);debris(ex(e),gy-6,26,'#7b7468',450);
  if(dist(ex(e),gy,realX(),G.player.y+56)<r)hurtPlayer(e.dmg,ex(e));
  if(waves)for(const d of [-1,1])shoot(ex(e)+d*80,gy-17,d>0?0:Math.PI,360,e.dmg*.75,{r:16,color:'#ff3b2a',k:'quake',life:2.2});
}
function summon(e,type,max,xs){
  let n=G.enemies.filter(f=>f!==e&&!f.dead).length;
  for(const x of xs){
    if(n>=max)break;n++;
    const m=spawnEnemy(type,clamp(x,40,G.level.w-90),0);m.seen=true;m.hp=m.maxHp=Math.round(m.maxHp*.5);
    ring(ex(m),ey(m),50,'#c98cff',.4,6);smoke(ex(m),ey(m),8,'#6a5a70',16);
  }
}
/* 10: スクラップ・タイラント */
function* sClaw(e,ph){
  yield* approach(e,110,170,2.2);
  for(let i=0;i<1+ph;i++){
    facePlayer(e);const a=e.face>0?.2:Math.PI-.2,sy=e.y+70;e.pose='raise';
    yield* tele(e,{type:'fan',r:200,a,half:.9,y:sy,dur:i?.48:.9,color:'#ff3fa0'});
    e.pose='slash';AudioSys.play('bossAtk');quake(9);e.vx=e.face*260;hitSector(ex(e),sy,200,a,.9,e.dmg);
    part({k:'arc',x:ex(e),y:sy,r:200,a,half:.9,life:.22,color:'#ffb060'});yield* rest(e,.2);e.vx=0;
  }
}
function* sSaws(e,ph){
  for(let i=0;i<1+ph;i++){
    facePlayer(e);const d=e.face;e.pose='coil';
    yield* tele(e,{type:'shot',x:ex(e)+d*80,y:GY-22,a:d>0?0:Math.PI,len:G.level.w,dur:i?.5:.85,color:'#ffd21f',locked:true,wide:30});
    shoot(ex(e)+d*80,GY-22,d>0?0:Math.PI,430+ph*30,e.dmg*.8,{k:'saw',r:20,color:'#ffb45a',life:3.2});
    if(ph>1&&i===1)shoot(ex(e)+d*80,GY-80,d>0?-.6:Math.PI+.6,420,e.dmg*.7,{k:'saw',r:16,g:900,color:'#ffb45a',life:2.4,bounce:true});
    AudioSys.play('saw');AudioSys.play('bossAtk');yield* wait(.55);
  }
}
function* sScrap(e,ph){
  e.pose='roar';AudioSys.play('bossAtk');
  for(let i=0;i<6+ph*3;i++){
    const x=clamp(i%3===0?px():rnd(G.level.w),40,G.level.w-40),A=aimInfo();
    hazard({shape:'circle',x,y:(i%3===0?A.surf:GY)-12,r:44,delay:warnT(e,1),dmg:e.dmg*.8,color:'#ffaa30',style:'fall',fx:'boom',rock:true});
    yield* wait(.19);
  }
  yield* rest(e,.8);
}
function* sMagnet(e,ph){
  facePlayer(e);e.pose='raise';AudioSys.play('charge');quakeUp(e,warnT(e,1.7));
  yield* tele(e,{type:'circle',x:ex(e),y:GY,r:175,dur:1.7,color:'#4f9dff'},(k,dt)=>{
    const P=G.player;P.x+=sign(ex(e)-realX())*(90+ph*25)*dt;
    if(Math.random()<.6){const s=Math.random()<.5?-1:1,x=ex(e)+s*rnd(160,420);part({k:'spark',x,y:rnd(GY-160,GY),vx:-s*420,vy:0,life:.35,color:'#7fb8ff',g:0});}
  });
  groundSlam(e,175,ph>1);yield* rest(e,.5);
}
AI.tyrant=e=>bossLoop(e,[sClaw,sSaws,sScrap,sMagnet],[sLob]);
/* 12: ボイラーサーペント */
function* vWeave(e,ph){
  const side=sign(ex(e)-G.level.w/2);
  yield* drift(e,side>0?G.level.w-e.w-10:10,GY-190,.9);e.face=-side;e.pose='coil';
  yield* tele(e,{type:'line',len:G.level.w-e.w,dur:1,color:'#ff2d20',y:GY-60});
  e.pose='dash';AudioSys.play('bossAtk');let hit=false;const sx=e.x,tx=side>0?10:G.level.w-e.w-10;
  yield* wait(ph>2?1.35:1.6,(dt,k)=>{e.x=lerp(sx,tx,k);e.y=GY-190+Math.abs(Math.sin(k*Math.PI*(ph>1?3:2)))*110;
    if(!hit&&overlap(G.player,{x:e.x+25,y:e.y+20,w:e.w-50,h:e.h-30}))hit=hurtPlayer(e.dmg,ex(e));
    if(Math.random()<.5)smoke(ex(e),e.y+e.h*.7,1,'#e8e0d0',16);});
  e.pose='tired';yield* rest(e,.8);
}
function* vBreath(e,ph){
  const side=sign(ex(e)-G.level.w/2);
  yield* drift(e,side>0?G.level.w-e.w-60:60,110,.9);e.face=-side;e.pose='roar';
  const n=5+ph;
  for(let i=0;i<n;i++){
    const ox=ex(e)+e.face*75,oy=e.y+40,tx=ox+e.face*(90+i*(620/n)),a=Math.atan2(GY-oy,tx-ox),L=Math.hypot(tx-ox,GY-oy)+30;
    hazard({shape:'beam',x:ox,y:oy,x2:ox+Math.cos(a)*L,y2:oy+Math.sin(a)*L,width:34,delay:.75,active:.22,dmg:e.dmg*.85,color:'#ffb060',fx:'beam'});
    yield* wait(.21);
  }
  yield* rest(e,.8);yield* drift(e,e.x,GY-175,.7);
}
function* vOrbs(e,ph){
  yield* drift(e,G.level.w/2-e.w/2,120,.8);e.pose='coil';
  yield* tele(e,{type:'circle',x:ex(e),y:ey(e),r:110,dur:.85,color:'#ff9a30',air:true});
  for(let w=0;w<1+ph;w++){
    const n=9+ph*2,off=w*.28;
    for(let i=0;i<n;i++)shoot(ex(e),ey(e),i*TAU/n+off,200+ph*20,e.dmg*.65,{r:11,color:'#ff6a1f',k:'fire',life:4});
    AudioSys.play('shot');yield* wait(.6);
  }
  yield* drift(e,e.x,GY-175,.7);
}
function* vColumns(e,ph){yield* drift(e,G.level.w/2-e.w/2,90,.6);yield* fColumns(e,ph);yield* drift(e,e.x,GY-175,.7);}
AI.serpent=e=>bossLoop(e,[vWeave,vBreath,vOrbs,vColumns],[vJet]);
/* 14: ブルードマザー */
function* mLeap(e,ph){
  for(let i=0;i<(ph>2?2:1);i++){
    facePlayer(e);const tx=clamp(px(),110,G.level.w-110),ty=surfaceAt(tx,aimInfo().feet);e.pose='coil';
    yield* tele(e,{type:'circle',x:tx,y:ty,r:135,dur:i?.65:1,color:'#ff3050'});
    e.pose='dash';AudioSys.play('bossAtk');const sx=e.x,sy=e.y;e.noGrav=true;
    yield* wait(.55,(dt,k)=>{e.x=lerp(sx,tx-e.w/2,k);e.y=lerp(sy,ty-e.h,k)-Math.sin(k*Math.PI)*190;e.vx=e.vy=0;});
    e.noGrav=false;groundSlam(e,135,ph>1,ty);yield* rest(e,.5);
  }
}
function* mSpawn(e,ph){
  e.pose='raise';AudioSys.play('bossIn');smoke(ex(e)-e.face*70,GY-30,14,'#8a6a90',22);
  yield* wait(.8);
  summon(e,ph>2?'bomber':'beast',1+ph,[ex(e)-190,ex(e)+190,ex(e)-260]);
  yield* wait(.6);e.pose='';yield* approach(e,70,200,1.6);
}
function* mSpit(e,ph){
  facePlayer(e);e.pose='raise';
  yield* wait(.5);
  for(let i=0;i<2+ph;i++){
    const A=aimInfo(),tx=clamp(A.x+(i%2?rnd(-130,130):0),40,G.level.w-40),x=ex(e)+e.face*80,y=e.y+40,T=warnT(e,.95);
    hazard({shape:'circle',x:tx,y:surfaceAt(tx,A.feet)-12,r:46,delay:T,active:1.6,dmg:e.dmg*.6,color:'#9ee83a',fx:'boom',obj:{kind:'acid',lob:true,x0:x,y0:y,g:900}});
    AudioSys.play('shot');yield* wait(ph>1?.3:.45);
  }
  yield* rest(e,.8);
}
function* mSweep(e,ph){
  yield* approach(e,100,160,2);facePlayer(e);
  for(let i=0;i<2;i++){
    const back=i===1,a=(e.face>0)!==back?.3:Math.PI-.3,sy=e.y+60;e.pose=back?'coil':'raise';
    yield* tele(e,{type:'fan',r:195,a,half:.95,y:sy,dur:i?.6:.85,color:'#c04bff'});
    e.pose='slash';AudioSys.play('clang');quake(8);hitSector(ex(e),sy,195,a,.95,e.dmg);part({k:'arc',x:ex(e),y:sy,r:195,a,half:.95,life:.22,color:'#c98cff'});
    yield* wait(.25);
  }
}
AI.brood=e=>bossLoop(e,[mLeap,mSpawn,mSpit,mSweep],[mArc],[mc1,mc2,mc3]);
/* 16: オーバーシア */
const eyeTo=(e,x,y,t=.8)=>drift(e,clamp(x-e.w/2,40,G.level.w-e.w-40),y-e.h/2,t);
function* oGrid(e,ph){
  yield* eyeTo(e,G.level.w/2,150);e.pose='roar';
  for(let w=0;w<ph+1;w++){
    for(let x=60+(w%2)*110;x<G.level.w;x+=220)hazard({shape:'rect',x:x-30,y:0,w:60,h:GY,delay:.95,active:.3,dmg:e.dmg,color:'#4fd8ff',style:'column',fx:'beam'});
    AudioSys.play('warn');yield* wait(ph>2?.9:1.15);
  }
  yield* eyeTo(e,ex(e),GY-130,.6);e.pose='tired';yield* rest(e,.9);
}
function* oSummon(e,ph){
  yield* eyeTo(e,G.level.w/2,160);e.pose='raise';AudioSys.play('bossIn');yield* wait(.6);
  summon(e,'drone',1+ph,[ex(e)-280,ex(e)+240,ex(e)-120]);
  yield* wait(.8);yield* eyeTo(e,clamp(px(),200,G.level.w-200),GY-130,.8);e.pose='tired';yield* rest(e,.8);
}
function* oScan(e,ph){
  const d=Math.random()<.5?-1:1;
  yield* eyeTo(e,G.level.w/2-d*330,210);e.pose='coil';
  const n=7+ph;
  for(let i=0;i<n;i++){
    const ox=ex(e),oy=ey(e),tx=ox+d*(30+i*(720/n)),a=Math.atan2(GY-oy,tx-ox),L=Math.hypot(tx-ox,GY-oy)+20;
    hazard({shape:'beam',x:ox,y:oy,x2:ox+Math.cos(a)*L,y2:oy+Math.sin(a)*L,width:32,delay:.7,active:.2,dmg:e.dmg*.85,color:'#ff5a8a',fx:'beam'});
    yield* wait(.19);
  }
  /* 掃射の締めに、相手の現在位置を撃つ */
  const A=aimInfo();beamThrough(e,ex(e),ey(e),A.x,A.y,{delay:warnT(e,.8)});
  yield* wait(.7);yield* eyeTo(e,ex(e),GY-130,.6);e.pose='tired';yield* rest(e,1.1);
}
function* oPulse(e,ph){
  yield* eyeTo(e,G.level.w/2,230);e.pose='coil';
  yield* tele(e,{type:'circle',x:ex(e),y:ey(e),r:120,dur:.85,color:'#38e1ff',air:true});
  for(let w=0;w<2+ph;w++){
    const n=16,gap=Math.floor(rnd(n));
    for(let i=0;i<n;i++)if((i-gap+n)%n>1)shoot(ex(e),ey(e),i*TAU/n,190+ph*20,e.dmg*.6,{r:9,color:'#7fe8ff',k:'orb',life:4.5});
    AudioSys.play('shot');yield* wait(.75);
  }
  yield* eyeTo(e,ex(e),GY-130,.6);e.pose='tired';yield* rest(e,1);
}
AI.overseer=e=>bossLoop(e,[oGrid,oSummon,oScan,oPulse],[oLock],[oc1,oc2,oc3]);
/* 18: イージス（攻撃後の硬直中だけ盾が下がる） */
function* gdCharge(e,ph){
  for(let i=0;i<(ph>1?2:1);i++){
    facePlayer(e);const d=e.face;e.pose='coil';
    yield* tele(e,{type:'line',len:460,dur:i?.55:.95,color:'#ff2d20'});
    yield* dash(e,d,720,.65,e.dmg);quake(10);yield* rest(e,.25);
  }
}
function* gdThrust(e,ph){
  yield* approach(e,100,230,2);
  for(let i=0;i<1+ph;i++){
    facePlayer(e);const d=e.face,y=i%2?GY-112:GY-46,x=d>0?ex(e):ex(e)-330;e.pose='raise';
    yield* tele(e,{type:'shot',x:ex(e),y,a:d>0?0:Math.PI,len:330,dur:i?.55:.85,color:'#38e1ff',locked:true,wide:30});
    e.pose='slash';AudioSys.play('bossAtk');hitP({x,y:y-18,w:330,h:36},e.dmg,ex(e));
    part({k:'beam',x:ex(e),y,x2:ex(e)+d*330,y2:y,w:24,color:'#9fe8ff',life:.22});yield* wait(.25);
  }
  const A=aimInfo();if(A.high){beamThrough(e,ex(e),e.y+40,A.x,A.y,{color:'#38e1ff',delay:warnT(e,.85)});yield* wait(.6);}
}
function* gdSlam(e,ph){
  yield* approach(e,100,170,2);facePlayer(e);e.pose='raise';
  quakeUp(e,warnT(e,.95));
  yield* tele(e,{type:'circle',x:ex(e),y:GY,r:185,dur:.95,color:'#ff3b2a'});
  groundSlam(e,185,true);if(ph>2){yield* wait(.55);for(const d of [-1,1])shoot(ex(e)+d*80,GY-17,d>0?0:Math.PI,420,e.dmg*.7,{r:16,color:'#ff3b2a',k:'quake',life:2});}
  yield* rest(e,.5);
}
function* gdLances(e,ph){
  e.pose='roar';AudioSys.play('bossAtk');
  for(let w=0;w<(ph>2?2:1);w++){
    facePlayer(e);const d=w?-e.face:e.face;
    for(let i=0;i<8;i++){
      const x=ex(e)+d*(110+i*105);if(x<30||x>G.level.w-30)continue;
      const top=Math.min(GY-190,aimInfo().surf-80);
      hazard({shape:'rect',x:x-26,y:top,w:52,h:GY-top,delay:warnT(e,.8),active:.3,dmg:e.dmg*.85,color:'#9a7bff',style:'column',fx:'beam'});
      yield* wait(.15);
    }
    yield* wait(.5);
  }
  yield* rest(e,.5);
}
AI.aegis=e=>bossLoop(e,[gdCharge,gdThrust,gdSlam,gdLances],[gdRise],[dc1,dc2,dc3]);
/* 10層 タイラント：足場に食い込み、左右へ走る鋸 */
function* sLob(e,ph){
  facePlayer(e);e.pose='raise';
  for(let i=0;i<ph;i++){
    const A=i%2?predict(.7):aimInfo(),y=A.surf-22;
    lobAt(e,A.x,y,warnT(e,1.1),'gear',{color:'#ffb45a',onFire:h=>{for(const d of [-1,1])shoot(h.x+d*40,y,d>0?0:Math.PI,300,e.dmg*.6,{k:'saw',r:16,color:'#ffb45a',life:1.1});AudioSys.play('saw');}});
    yield* wait(.6);
  }
  yield* wait(.6);yield* rest(e,.6);e.pose='';
}
/* 12層 サーペント：斜めに貫く蒸気噴射 */
function* vJet(e,ph){
  yield* drift(e,aimInfo().x<G.level.w/2?G.level.w-e.w-80:80,90,.8);facePlayer(e);e.pose='roar';
  for(let i=0;i<ph+1;i++){
    const A=i%2?predict(.6):aimInfo();
    beamThrough(e,ex(e)+e.face*75,e.y+40,A.x,A.y,{color:'#ffb060',delay:warnT(e,.9)});AudioSys.play('warn');yield* wait(.55);
  }
  yield* wait(.5);yield* drift(e,e.x,GY-175,.7);e.pose='';
}
/* 14層 ブルードマザー：足場を酸で汚す */
function* mArc(e,ph){
  facePlayer(e);e.pose='raise';yield* wait(.25);
  for(let i=0;i<ph+1;i++){
    const A=i%2?predict(.8):aimInfo();
    lobAt(e,A.x,tgtY(A),warnT(e,1),'acid',{color:'#9ee83a',active:1.5,dmg:e.dmg*.6});AudioSys.play('shot');yield* wait(.4);
  }
  yield* rest(e,.9);e.pose='';
}
/* 16層 オーバーシア：照準固定と偏差射撃 */
function* oLock(e,ph){
  yield* eyeTo(e,aimInfo().x<G.level.w/2?G.level.w-260:260,110,.7);e.pose='coil';
  for(let i=0;i<ph+1;i++){
    const A=aimInfo(),B=predict(.7);
    zone(e,A.x,tgtY(A),60,warnT(e,.95),{color:'#4fd8ff',fx:'beam'});
    if(i%2)beamThrough(e,ex(e),ey(e),B.x,B.y,{delay:warnT(e,1.1)});
    AudioSys.play('warn');yield* wait(.65);
  }
  yield* wait(.5);yield* eyeTo(e,ex(e),GY-130,.6);e.pose='tired';yield* rest(e,.8);e.pose='';
}
/* 18層 イージス：足場を突き上げる槍と対空光線 */
function* gdRise(e,ph){
  facePlayer(e);e.pose='raise';
  for(let i=0;i<ph+1;i++){
    const A=i%2?predict(.6):aimInfo();
    footStrike(e,A,150,warnT(e,.95),{color:'#9a7bff'});
    if(i===ph)beamThrough(e,ex(e)+e.face*40,e.y+30,A.x,A.y,{color:'#9fe8ff',delay:warnT(e,1.3)});
    AudioSys.play('warn');yield* wait(.55);
  }
  yield* wait(.6);yield* rest(e,.7);e.pose='';
}
/* 20層 アルケイオン：座標を指定して潰す */
function* aPinpoint(e){
  const p=hooks.AP(e);
  yield* coreTo(e,G.level.w/2,130,.6*p.tm);e.pose='coil';
  for(let i=0;i<3+p.n;i++){
    const A=i%2?predict(.7):aimInfo();
    footStrike(e,A,140,hooks.tt(e,1.05),{color:'#48ffd0',dmg:e.dmg*.9});
    if(p.n>0&&i%2===0)beamThrough(e,ex(e),ey(e),A.x,A.y,{color:'#48ffd0',delay:hooks.tt(e,1.5),width:40});
    AudioSys.play('warn');yield* wait(.55/p.spd);
  }
  yield* wait(.5);yield* rest(e,.6);
}
/* 14層：跳びかかり＋横からの胞子弾／酸と落下物／薙ぎ払いと頭上 */
function* mc1(e){comboCall(e,'巣の包囲');yield* par(mLeap(e,2),after(.55,()=>every(2,1.1,i=>edgeVolley(e,i%2?-1:1,.8,{n:3,spread:.22,spd:330,color:'#c8ff60'}))));}
function* mc2(e){comboCall(e,'酸と卵の雨');yield* par(mArc(e,2),
  after(.8,()=>every(5,.34,i=>{const A=i%2?predict(.6):aimInfo();dropAt(e,clamp(A.x+(i-2)*105,40,G.level.w-40),i===2?A.surf:GY,1.05,{color:'#c8ff60',obj:{kind:'spore',y0:-30}});})));}
function* mc3(e){comboCall(e,'母体の猛り');yield* par(mSweep(e,3),after(.7,()=>every(3,.65,()=>{const A=aimInfo();dropAt(e,A.x,A.surf,1,{color:'#c04bff'});})));}
/* 16層：柱と偏差射撃／足元と頭上／全方位弾と予測範囲 */
function* oc1(e){comboCall(e,'走査網');yield* eyeTo(e,G.level.w/2,130,.5);e.pose='roar';
  yield* par(every(2,1.35,w=>{for(let x=60+w*125;x<G.level.w;x+=250)hazard({shape:'rect',x:x-30,y:0,w:60,h:GY,delay:1,active:.3,dmg:e.dmg,color:'#4fd8ff',style:'column',fx:'beam'});AudioSys.play('warn');}),
    after(.65,()=>every(3,.8,i=>edgeVolley(e,i%2?-1:1,.8,{spd:460,color:'#ff5a8a'}))));
  e.pose='';}
function* oc2(e){comboCall(e,'上下同時照準');yield* par(every(3,.95,i=>{footStrike(e,i%2?predict(.6):aimInfo(),150,1,{color:'#4fd8ff'});AudioSys.play('warn');}),
  after(.5,()=>every(3,.95,()=>{const B=predict(.8);dropAt(e,clamp(B.x+(Math.random()<.5?-150:150),40,G.level.w-40),B.surf,1.05,{color:'#ff5a8a',r:52,obj:{kind:'core',y0:-30}});})));}
function* oc3(e){comboCall(e,'制圧波形');yield* par(oPulse(e,1),after(1.1,()=>every(3,.8,i=>{const A=i%2?predict(.7):aimInfo();zone(e,A.x,tgtY(A),64,1,{color:'#38e1ff',fx:'beam'});})));}
/* 18層：突進と危険地帯／衝撃波と落下／左右射撃と足元 */
function* dc1(e){comboCall(e,'封鎖突撃');const A=aimInfo(),W=G.level.w,far=A.x<W/2?W-260:260;
  pool(e,A.x,A.surf,1.1,2.4,'#c98cff');pool(e,far,GY,1.4,2.2,'#c98cff');
  yield* par(after(.35,()=>gdCharge(e,2)),after(1.5,()=>{const B=predict(.6);volley(e,B.x<W/2?W-30:30,GY-250,B.x,B.y,{delay:.9,n:3,spread:.24,spd:380,color:'#9fe8ff'});}));}
function* dc2(e){comboCall(e,'天地挟撃');yield* par(gdSlam(e,2),after(.55,()=>every(5,.36,i=>{const A=aimInfo();dropAt(e,clamp(i===0?A.x:A.x+(i%2?1:-1)*(90+i*45),40,hooks.W2()),i===0?A.surf:GY,1.05,{color:'#9a7bff'});})));}
function* dc3(e){comboCall(e,'十字砲火');yield* par(every(2,1.25,i=>{edgeVolley(e,i%2?-1:1,.9,{n:4,spread:.2,spd:350,color:'#9fe8ff'});}),
  after(.6,()=>every(3,.85,i=>{footStrike(e,i%2?predict(.6):aimInfo(),140,.95,{color:'#9a7bff'});AudioSys.play('warn');})));yield* wait(.4);}

export {aPinpoint};

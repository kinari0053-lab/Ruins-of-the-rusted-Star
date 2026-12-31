/* 第2〜8層のボス */
import {GY, overlap, dist, rnd, clamp, lerp, sign, angDiff} from '../core/util.js';
import {AudioSys} from '../audio.js';
import {G} from '../state.js';
import {debris, quake, sparks, ring, part, smoke} from '../effects.js';
import {shoot, hazard} from '../world.js';
import {realX} from '../projectiles.js';
import {hurtPlayer} from '../combat.js';
import {ex, tele, facePlayer, wait, approach, AI, hitSector, px, py, body, ey} from '../enemies.js';
import {rest, warnT, quakeUp, surfaceAt, aimInfo, predict, bossLoop, pace, drift, footStrike, tgtY,
  lobAt, volley, zone} from '../bosses.js';

/* 1: グラインダー */
function* gRoll(e,ph){
  for(let i=0;i<(ph>1?2:1);i++){
    facePlayer(e);const d=e.face;e.pose='coil';
    yield* tele(e,{type:'line',len:d>0?G.level.w-e.x-e.w:e.x,dur:i?.65:1.1,color:'#ff2d20'});
    e.pose='roll';AudioSys.play('bossAtk');let t=0,hit=false;
    while(t<2.2){const dt=yield;t+=dt;e.vx=d*(ph>1?760:620);
      if(!hit&&overlap(G.player,{x:e.x+12,y:e.y+24,w:e.w-24,h:e.h-24}))hit=hurtPlayer(e.dmg,ex(e));
      sparks(ex(e)-d*50,GY,2,'#ffb45a',260,-Math.PI/2-d,.7);if(e.blocked===d)break;}
    e.vx=0;quake(16);AudioSys.play('boom');debris(d>0?e.x+e.w:e.x,GY-60,20,'#8a6a4a',420);
    e.pose='tired';yield* rest(e,.55);
  }
}
function* gSlam(e,ph){
  facePlayer(e);e.pose='raise';quakeUp(e,warnT(e,1.05));
  yield* tele(e,{type:'circle',x:ex(e),y:GY,r:165,dur:1.05,color:'#ff3b2a'});
  e.pose='slam';AudioSys.play('bossAtk');AudioSys.play('boom');quake(18);
  ring(ex(e),GY,165,'#ff6a50',.45,10);debris(ex(e),GY-8,30,'#7b7468',460);
  if(dist(ex(e),GY,realX(),G.player.y+56)<165)hurtPlayer(e.dmg,ex(e));
  for(let w=0;w<ph;w++){
    for(const d of [-1,1])shoot(ex(e)+d*70,GY-17,d>0?0:Math.PI,330,e.dmg*.8,{r:16,color:'#ff3b2a',k:'quake',life:2.4});
    yield* wait(.6);
  }
}
function* gToss(e,ph){
  e.pose='raise';const n=2+ph;
  for(let i=0;i<n;i++){
    const A=i%3===2?predict(.8):aimInfo(),tx=clamp(A.x+(i?rnd(-190,190):0),40,G.level.w-40),sx=ex(e),sy=e.y+10,T=warnT(e,1.1);
    hazard({shape:'circle',x:tx,y:surfaceAt(tx,A.feet)-12,r:46,delay:T,dmg:e.dmg*.8,color:'#ffd21f',style:'fall',fx:'boom',obj:{kind:'gear',lob:true,x0:sx,y0:sy,g:900}});
    AudioSys.play('shot');yield* wait(ph>1?.28:.45);
  }
  yield* rest(e,.9);e.pose='';
}
function* gWalk(e){e.pose='';yield* approach(e,100,150,1.6);yield* gSlam(e,1);}
AI.grinder=e=>bossLoop(e,[gRoll,gSlam,gToss,gWalk],[gLaunch]);
/* 2: フォージ */
function* fPunch(e,ph){
  yield* approach(e,85,150,2.2);
  for(let i=0;i<ph;i++){
    facePlayer(e);const a=e.face>0?.25:Math.PI-.25,sy=e.y+80;e.pose='raise';
    yield* tele(e,{type:'fan',r:190,a,half:.85,y:sy,dur:i?.5:.95,color:'#ff3fa0'});
    e.pose='slash';AudioSys.play('bossAtk');quake(10);e.vx=e.face*240;
    hitSector(ex(e),sy,190,a,.85,e.dmg);part({k:'arc',x:ex(e),y:sy,r:190,a,half:.85,life:.25,color:'#ff9a3c'});sparks(ex(e)+e.face*130,GY-10,24,'#ff9a3c',460);
    yield* wait(.22);e.vx=0;
  }
}
function* fColumns(e,ph){
  e.pose='raise';const L=G.level.w;
  for(let wave=0;wave<(ph>1?2:1);wave++){
    const base=px();
    const xs=wave?[base-260,base-130,base+130,base+260]:[base,base-200,base+200,base-400,base+400];
    for(const x of xs){
      if(x<30||x>L-30)continue;
      hazard({shape:'rect',x:x-34,y:40,w:68,h:GY-40,delay:1.05,active:.55,dmg:e.dmg,color:'#ff4a2a',style:'column',fx:'steam'});
    }
    AudioSys.play('warn');yield* wait(Math.max(.85,1.35*pace(e).rec));
  }
  yield* rest(e,.5);
}
function* fBalls(e,ph){
  facePlayer(e);const T={type:'shot',x:ex(e),y:e.y+60,a:0,len:600,dur:.95,color:'#ffd21f',spread:ph>1?[-.4,-.2,0,.2,.4]:[-.25,0,.25]};
  e.pose='coil';yield* tele(e,T,k=>{if(k<.7)T.a=Math.atan2(py()-T.y,px()-T.x);else T.locked=true;});
  for(let n=0;n<(ph>2?3:1);n++){for(const s of T.spread)shoot(T.x,T.y,T.a+s+(n%2)*.1,370,e.dmg*.75,{r:13,color:'#ff6a1f',k:'fire'});AudioSys.play('bossAtk');yield* wait(.35);}
  e.pose='';
}
function* fErupt(e,ph){
  e.pose='roar';
  for(let i=0;i<6+ph*3;i++){
    const x=clamp(i%3===0?px():rnd(G.level.w),40,G.level.w-40),A=aimInfo();
    hazard({shape:'circle',x,y:(i%3===0?A.surf:GY)-12,r:52,delay:warnT(e,1.05),dmg:e.dmg*.85,color:'#ff3050',style:'fall',fx:'boom',rock:true});
    yield* wait(.2);
  }
  yield* rest(e,.9);
}
AI.forge=e=>bossLoop(e,[fPunch,fColumns,fBalls,fErupt],[fCannon]);
/* 3: ゼファー */
const hover=(e,side)=>drift(e,side>0?G.level.w-e.w-140:140,100,.9);
function* zDive(e,ph){
  for(let i=0;i<ph;i++){
    yield* drift(e,clamp(px()+(i%2?-260:260)-e.w/2,20,G.level.w-e.w-20),70,i?.55:.9);
    facePlayer(e);e.pose='coil';const gy=aimInfo().surf;const T={type:'mark',x:px(),y:gy,r:92,dur:i?.7:1,color:'#ff3050',from:e};
    yield* tele(e,T,k=>{if(k<.55)T.x=px();facePlayer(e);});
    e.pose='dash';AudioSys.play('bossAtk');const sx=ex(e),sy=ey(e);let hit=false;
    yield* wait(.42,(dt,k)=>{e.x=lerp(sx,T.x,k)-e.w/2;e.y=lerp(sy,gy-55,k*k)-e.h/2;if(!hit&&overlap(G.player,body(e,-6)))hit=hurtPlayer(e.dmg,sx);});
    quake(14);ring(T.x,gy,100,'#ff9a5a',.35,8);debris(T.x,gy-5,20,'#8fa0a0',400);
    if(Math.abs(realX()-T.x)<92&&Math.abs(G.player.y+56-gy)<60)hurtPlayer(e.dmg,T.x);
    e.pose='tired';yield* rest(e,1);
  }
}
function* zBlades(e,ph){
  const side=sign(ex(e)-G.level.w/2);yield* hover(e,side);
  for(let i=0;i<1+ph;i++){
    const y=clamp(py()+2,120,GY-22),sx=side>0?G.level.w-40:40,d=-side;facePlayer(e);e.pose='raise';
    yield* tele(e,{type:'shot',x:sx,y,a:d>0?0:Math.PI,len:G.level.w,dur:.8,color:'#38e1ff',locked:true,wide:30});
    for(let k=0;k<3;k++)shoot(sx-d*k*40,y,d>0?0:Math.PI,780,e.dmg*.8,{r:15,color:'#8ff2ff',k:'blade'});
    AudioSys.play('bossAtk');yield* wait(.3);
  }
  e.pose='';yield* drift(e,e.x,GY-170,.7); /* 低空に降りて隙を見せる */
}
function* zRain(e,ph){
  yield* drift(e,G.level.w/2-e.w/2,60,.8);e.pose='roar';
  for(let i=0;i<7+ph*3;i++){
    const x=clamp(i%3===0?px():px()+rnd(-380,380),30,G.level.w-30),A=aimInfo();
    hazard({shape:'circle',x,y:surfaceAt(x,A.feet)-12,r:40,delay:warnT(e,.95),dmg:e.dmg*.7,color:'#7fe9ff',style:'fall',fx:'boom',feather:true});
    yield* wait(.17);
  }
  yield* wait(.8);e.pose='';
  yield* drift(e,G.level.w/2-e.w/2,GY-190,.8);e.pose='tired';yield* rest(e,1.2);
}
function* zSweep(e,ph){
  const side=sign(ex(e)-G.level.w/2);
  yield* drift(e,side>0?G.level.w-e.w-10:10,GY-100,.9);e.face=-side;e.pose='coil';
  yield* tele(e,{type:'line',len:G.level.w-e.w,dur:1.1,color:'#ff2d20'});
  e.pose='dash';AudioSys.play('bossAtk');let hit=false;const sx=e.x,tx=side>0?10:G.level.w-e.w-10;
  yield* wait(ph>1?.9:1.2,(dt,k)=>{e.x=lerp(sx,tx,k);if(!hit&&overlap(G.player,{x:e.x+25,y:e.y+20,w:e.w-50,h:e.h-20}))hit=hurtPlayer(e.dmg,ex(e));smoke(ex(e),e.y+e.h,1,'#bfe6ea',12);});
  e.pose='tired';yield* rest(e,.9);
}
AI.zephyr=e=>bossLoop(e,[zDive,zBlades,zRain,zSweep],[zGale]);
/* 4: バスティオン */
function* bLaser(e,ph){
  facePlayer(e);e.pose='coil';
  for(let i=0;i<ph;i++){
    const A=aimInfo(),high=i%2===1||(i===0&&Math.random()<.4);
    /* 相手が高所にいれば、その高さを撃つ */
    const y=A.high&&i%2===0?A.y:high?GY-118:GY-22,sx=ex(e)+e.face*80,x2=e.face>0?G.level.w:0;
    hazard({shape:'beam',x:sx,y,x2,y2:y,width:high?52:30,delay:warnT(e,1.15),active:.45,dmg:e.dmg,color:'#ff3b6a',fx:'beam'});
    AudioSys.play('warn');yield* wait(Math.max(.95,1.75*pace(e).rec));
  }
}
function* bMissiles(e,ph){
  e.pose='raise';
  for(let i=0;i<4+ph*2;i++){
    const A=i%3===2?predict(.8):aimInfo(),x=clamp(A.x+(i%2?rnd(-160,160):0),30,G.level.w-30);
    hazard({shape:'circle',x,y:surfaceAt(x,A.feet)-12,r:54,delay:warnT(e,1.1),dmg:e.dmg*.8,color:'#ffdd33',style:'fall',fx:'boom',bomb:true,from:0});
    smoke(ex(e),e.y,3,'#d0c8b8',14);AudioSys.play('shot');yield* wait(ph>2?.22:.36);
  }
  yield* rest(e,.9);
}
function* bStomp(e,ph){
  yield* approach(e,90,170,2);facePlayer(e);e.pose='raise';quakeUp(e,warnT(e,.95));
  yield* tele(e,{type:'circle',x:ex(e),y:GY,r:180,dur:.95,color:'#ff3b2a'});
  e.pose='slam';AudioSys.play('boom');quake(18);ring(ex(e),GY,180,'#ff6a50',.45,10);debris(ex(e),GY-6,26,'#7b7468',440);
  if(dist(ex(e),GY,realX(),G.player.y+56)<180)hurtPlayer(e.dmg,ex(e));
  if(ph>1)for(const d of [-1,1])shoot(ex(e)+d*80,GY-17,d>0?0:Math.PI,370,e.dmg*.8,{r:16,color:'#ff3b2a',k:'quake',life:2});
  yield* rest(e,.5);
}
function* bBurst(e,ph){
  facePlayer(e);
  const T={type:'shot',x:ex(e)+e.face*70,y:e.y+50,a:0,len:700,dur:.9,color:'#38e1ff'};
  yield* tele(e,T,k=>{if(k<.7)T.a=Math.atan2(py()-T.y,px()-T.x);else T.locked=true;});
  for(let i=0;i<5+ph*2;i++){const a=Math.atan2(py()-T.y,px()-T.x);T.a+=clamp(angDiff(a,T.a),-.09,.09);
    shoot(T.x,T.y,T.a,560,e.dmg*.55,{color:'#38e1ff'});AudioSys.play('shot');e.recoil=1;yield* wait(.13);}
}
AI.bastion=e=>bossLoop(e,[bLaser,bMissiles,bStomp,bBurst],[bFlak]);
/* ===== 各ボスの位置依存攻撃 ===== */
/* 2層 グラインダー：歯車を打ち上げる */
function* gLaunch(e,ph){
  facePlayer(e);e.pose='raise';
  for(let i=0;i<ph+1;i++){
    const A=i%2?predict(.8):aimInfo();
    lobAt(e,A.x,tgtY(A),warnT(e,1.1),'gear');AudioSys.play('shot');yield* wait(.38);
    if(i===ph&&A.high)footStrike(e,A,170,warnT(e,1.1),{color:'#ff6a50'});
  }
  yield* rest(e,1);e.pose='';
}
/* 4層 フォージ：炉心砲と足場の噴火 */
function* fCannon(e,ph){
  facePlayer(e);e.pose='coil';
  for(let i=0;i<ph;i++){
    const A=i%2?predict(.6):aimInfo();
    volley(e,ex(e),e.y+55,A.x,A.y,{n:3,spread:.17,spd:470,delay:warnT(e,.9),color:'#ff8a2a',k:'fire',r:12});
    yield* wait(.55);
  }
  footStrike(e,aimInfo(),170,warnT(e,1.1),{color:'#ff5a1f',fx:'steam'});AudioSys.play('warn');
  yield* wait(.7);yield* rest(e,.7);e.pose='';
}
/* 6層 ゼファー：高所を狙う風刃 */
function* zGale(e,ph){
  yield* drift(e,aimInfo().x<G.level.w/2?G.level.w-e.w-60:60,70,.8);facePlayer(e);e.pose='coil';
  for(let i=0;i<ph+1;i++){
    const A=i%2?predict(.5):aimInfo();
    volley(e,ex(e),ey(e),A.x,A.y,{n:ph>2?3:1,spread:.2,spd:680,delay:warnT(e,.85),color:'#8ff2ff',k:'blade',r:14,mul:.75});
    AudioSys.play('warn');yield* wait(.5);
  }
  yield* wait(.5);e.pose='';yield* drift(e,e.x,GY-180,.7);
}
/* 8層 バスティオン：対空砲撃 */
function* bFlak(e,ph){
  e.pose='raise';
  for(let i=0;i<2+ph;i++){
    const A=i%2?predict(.8):aimInfo();
    zone(e,A.x,i%2?tgtY(A):A.y,60,warnT(e,1.05),{color:'#ffdd33'});
    volley(e,ex(e),e.y+10,A.x,i%2?tgtY(A):A.y,{delay:warnT(e,1.05),spd:900,color:'#ffdd33',mul:.4,r:8});
    yield* wait(.42);
  }
  yield* rest(e,.9);e.pose='';
}

export {fColumns};

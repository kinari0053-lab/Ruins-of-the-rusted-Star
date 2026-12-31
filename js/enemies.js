/* 通常の敵の性能と AI */
import {DATA, hooks} from './core/store.js';
import {GY, rnd, sign, overlap, lerp, clamp, TAU, dist, VW, VH, GRAV} from './core/util.js';
import {AudioSys} from './audio.js';
import {G} from './state.js';
import {sparks, part, quake, smoke, debris, ring, txt, glowP} from './effects.js';
import {floorBelow, hazard, shoot, moveBody} from './world.js';
import {realX, realY} from './projectiles.js';
import {hurtPlayer, sectorHits, updateStatus} from './combat.js';

/* ===== 敵の定義 ===== */
const FOE=DATA.enemies;
function spawnEnemy(type,x,y){
  const d=FOE[type],st=G.stage;
  const sc=DATA.config.enemyScaling,hpMul=d.boss?1:1+(st-1)*sc.hpPerStage,dmgMul=d.boss?1+(st-2)*sc.bossDamagePerStage:1+(st-1)*sc.damagePerStage;
  const e={type,x,y:GY-d.h,w:d.w,h:d.h,vx:0,vy:0,kbx:0,hp:Math.round(d.hp*hpMul),dmg:d.dmg*dmgMul,mass:d.mass,metal:d.metal,boss:d.boss,fly:d.fly,guard:d.guard,
    fix:d.fix||type==='turret',haste:d.boss?1+Math.max(0,st-10)*.008:1+Math.max(0,st-8)*.015,face:-1,flash:0,anim:rnd(10),tele:null,pose:'',ground:false,dead:false,seen:false};
  e.maxHp=e.hp;e.homeX=x;
  if(type==='drone')e.y=GY-200;if(type==='ptero')e.y=110;if(type==='lurker')e.y=62;
  if(type==='diver')e.y=GY-150;if(type==='serpent')e.y=130;if(type==='overseer')e.y=170;
  if(type==='zephyr')e.y=120;if(type==='archaeon')e.y=200;
  e.ai=AI[type](e);e.ai.next();
  G.enemies.push(e);return e;
}
/* ----- AI共通 ----- */
const ex=e=>e.x+e.w/2, ey=e=>e.y+e.h/2, px=()=>(G.lure||G.player).x+11, py=()=>(G.lure||G.player).y+28;
const toP=e=>px()-ex(e);
const facePlayer=e=>{e.face=sign(toP(e));};
function* wait(t,fn){let el=0;while(el<t){const dt=yield;el+=dt;fn&&fn(dt,Math.min(1,el/t));}}
function* tele(e,T,fn){
  if(e.boss&&e.type!=='archaeon')T.dur=hooks.warnT(e,T.dur);
  e.tele=T;T.k=0;AudioSys.play('warn');
  yield* wait(T.dur,(dt,k)=>{T.k=k;fn&&fn(k,dt);});
  e.tele=null;
}
function hitP(r,dmg,fx){if(overlap(G.player,r))hurtPlayer(dmg,fx??r.x+r.w/2);}
const body=(e,pad=0)=>({x:e.x-pad,y:e.y-pad,w:e.w+pad*2,h:e.h+pad*2});
function hitSector(x,y,R,a,half,dmg){if(sectorHits(x,y,R,a,half,G.player))hurtPlayer(dmg,x);}
function ledge(e,d){return floorBelow(d>0?e.x+e.w+6:e.x-6,e.y+e.h)>e.y+e.h+40&&floorBelow(d>0?e.x+e.w+6:e.x-6,e.y+e.h)>GY+10;}
function walk(e,d,spd){
  if(e.ground&&ledge(e,d)){e.vx=0;return;}
  e.vx=d*spd;
  if(e.blocked===d&&e.ground)e.vy=-520;
}
/* 地上の敵が相手に近づく。range内かつ高さが近くなれば戻る */
function* approach(e,spd,range,maxT=2.5){
  let t=0;
  while(t<maxT){
    const dt=yield;t+=dt;facePlayer(e);
    const dx=toP(e);
    if(Math.abs(dx)<range&&Math.abs(py()-ey(e))<90)break;
    if(Math.abs(dx)>14)walk(e,sign(dx),spd);else e.vx=0;
    if(e.ground&&py()<e.y-50&&Math.abs(dx)<120&&Math.random()<dt*1.2)e.vy=-640;
  }
  e.vx=0;
}
function* idle(e){
  while(!e.seen&&(Math.abs(toP(e))>600||G.player.dead)){
    const dt=yield;const d=Math.sin(e.anim*.5)>0?1:-1;
    if(!e.fly&&!e.fix){walk(e,d,25);e.face=d;}
  }
  e.seen=true;e.vx=0;
}
function* dash(e,dir,spd,dur,dmg){
  e.pose='dash';let hit=false;
  yield* wait(dur,dt=>{
    if(e.ground&&ledge(e,dir)){e.vx=0;return;}
    e.vx=dir*spd;if(!hit&&overlap(G.player,body(e,2)))hit=hurtPlayer(dmg,ex(e));
    if(Math.random()<.6)sparks(ex(e)-dir*e.w/2,e.y+e.h,2,'#ffb45a',160,-Math.PI/2-dir,.8);
  });
  e.vx=0;e.pose='';
}
const AI={
*scout(e){yield* idle(e);for(;;){
  yield* approach(e,170,260);facePlayer(e);
  yield* wait(.22);
  yield* tele(e,{type:'line',len:340,dur:.55,color:'#ff3b30'},()=>e.pose='coil');
  yield* dash(e,e.face,740,.44,e.dmg);
  e.pose='tired';yield* wait(.8);e.pose='';
}},
*soldier(e){yield* idle(e);for(;;){
  yield* approach(e,105,72);facePlayer(e);
  const fan=(d,r=88)=>({type:'fan',r,a:d>0?-.15:Math.PI+.15,half:1.05,dur:.55,color:'#ff3fa0'});
  if(Math.random()<.35){ /* フェイント */
    const T=fan(e.face);T.dur=.8;e.tele=T;e.pose='raise';yield* wait(.34,(dt,k)=>T.k=k*.4);e.tele=null;e.pose='';
    txt(ex(e),e.y-8,'？','#ff9ad0',22);e.vx=-e.face*130;yield* wait(.2);e.vx=0;yield* wait(.12);facePlayer(e);
  }
  const combo=(Math.random()<.5?3:2)+(G.stage>=11?1:0);
  for(let i=0;i<combo;i++){
    facePlayer(e);const T=fan(e.face,i===2?108:88);T.dur=i===0?.55:i===2?.55:.32;
    e.pose='raise';yield* tele(e,T);
    e.pose='slash';AudioSys.play('slash');e.vx=e.face*220;
    part({k:'arc',x:ex(e),y:e.y+20,r:T.r,a:T.a,half:T.half,life:.18,color:'#ff6ab8'});
    hitSector(ex(e),e.y+22,T.r,T.a,T.half,e.dmg*(i===2?1.3:1));
    yield* wait(.13);e.vx=0;
  }
  e.pose='tired';yield* wait(.95);e.pose='';
}},
*golem(e){yield* idle(e);for(;;){
  yield* approach(e,52,100,4);facePlayer(e);e.pose='raise';
  const cx=ex(e)+e.face*58,cy=e.y+e.h;
  yield* tele(e,{type:'circle',x:cx,y:cy,r:112,dur:1.15,color:'#ff3b2a'});
  e.pose='slam';AudioSys.play('boom');quake(12);
  ring(cx,cy,112,'#ff6a50',.4,8);debris(cx,cy-5,16,'#7b7468',360);smoke(cx,cy,10,'#8a8276',20);
  if(dist(cx,cy,realX(),G.player.y+56)<112)hurtPlayer(e.dmg,cx);
  if(G.stage>=7)for(const d of [-1,1])shoot(cx,cy-14,d>0?0:Math.PI,300,e.dmg*.6,{r:12,color:'#ff3b2a',k:'quake',life:.9});
  yield* wait(.35);e.pose='tired';yield* wait(1.15);e.pose='';
}},
*turret(e){yield* idle(e);for(;;){
  yield* wait(rnd(.5,1.1),()=>facePlayer(e));
  while(Math.abs(toP(e))>620)yield;
  const T={type:'shot',x:ex(e),y:e.y+10,a:0,len:620,dur:1,color:'#ffd21f'};
  yield* tele(e,T,k=>{if(k<.68){facePlayer(e);T.a=Math.atan2(py()-T.y,px()-T.x);}else T.locked=true;});
  const n=G.stage>=15?5:G.stage>=5?3:1;
  for(let i=0;i<n;i++){shoot(T.x+Math.cos(T.a)*28,T.y+Math.sin(T.a)*28,T.a,520,e.dmg,{color:'#ffd21f'});AudioSys.play('shot');smoke(T.x+Math.cos(T.a)*30,T.y,3,'#c9c2b0',9);e.recoil=1;yield* wait(.15);}
  yield* wait(1.5);
}},
*drone(e){yield* idle(e);let side=sign(-toP(e));for(;;){
  yield* wait(rnd(1.1,1.8),dt=>{
    facePlayer(e);const tx=px()+side*200-e.w/2,ty=clamp(py()-150,70,330)+Math.sin(e.anim*3)*14;
    e.vx=clamp((tx-e.x)*2,-180,180);e.vy=clamp((ty-e.y)*2,-160,160);
  });
  e.vx=e.vy=0;
  if(Math.random()<.6){
    const T={type:'shot',x:ex(e),y:ey(e),a:0,len:480,dur:.85,color:'#38e1ff'};
    yield* tele(e,T,k=>{T.x=ex(e);T.y=ey(e);if(k<.65)T.a=Math.atan2(py()-T.y,px()-T.x);else T.locked=true;});
    for(const off of G.stage>=13?[-.2,0,.2]:[0])shoot(T.x,T.y,T.a+off,440,e.dmg,{color:'#38e1ff'});AudioSys.play('shot');yield* wait(.5);
  }else{
    yield* wait(.7,()=>{e.vx=clamp(toP(e)*3,-260,260);});e.vx=0;
    const x=ex(e),y=Math.min(GY,floorBelow(x,ey(e)));
    yield* tele(e,{type:'mark',x,y,r:58,dur:.7,color:'#ffdd33'});
    hazard({shape:'circle',x,y:y-10,r:58,delay:.3,dmg:e.dmg,color:'#ffdd33',style:'fall',fx:'boom',bomb:true,from:ey(e)});
    yield* wait(.6);
  }
  side*=-1;
}},
*mbeast(e){yield* idle(e);for(;;){
  yield* approach(e,120,400);facePlayer(e);
  const n=(Math.random()<.5?2:1)+(G.stage>=15?1:0);
  for(let i=0;i<n;i++){
    facePlayer(e);e.pose='coil';
    yield* tele(e,{type:'line',len:500,dur:i?.45:.85,color:'#ff2d20'});
    AudioSys.play('bossAtk');yield* dash(e,e.face,800,.62,e.dmg);
    yield* wait(.18);
  }
  e.pose='tired';yield* wait(1.1);e.pose='';
}},
*ptero(e){yield* idle(e);let a=rnd(TAU);for(;;){
  yield* wait(rnd(1.6,2.6),dt=>{
    a+=dt*2;facePlayer(e);const tx=px()+Math.cos(a)*210-e.w/2,ty=110+Math.sin(a)*48;
    e.vx=clamp((tx-e.x)*3,-300,300);e.vy=clamp((ty-e.y)*3,-260,260);
  });
  e.vx=e.vy=0;e.pose='coil';
  const T={type:'mark',x:px(),y:GY,r:52,dur:.85,color:'#ff3050',from:e};
  yield* tele(e,T,k=>{if(k<.55){T.x=px();T.y=Math.min(GY,floorBelow(px(),G.player.y+40));}facePlayer(e);});
  e.pose='dash';AudioSys.play('dodge');
  const sx=ex(e),sy=ey(e),dur=.38;let hit=false;
  yield* wait(dur,(dt,k)=>{
    e.x=lerp(sx,T.x,k)-e.w/2;e.y=lerp(sy,T.y-20,k*k)-e.h/2;
    if(!hit&&overlap(G.player,body(e,6)))hit=hurtPlayer(e.dmg,sx);
  });
  smoke(T.x,T.y,8,'#8a8276',16);quake(5);
  e.pose='tired';yield* wait(.75);e.pose='';
  yield* wait(.6,()=>{e.vy=-260;e.vx=e.face*80;});
}},
*beast(e){yield* idle(e);for(;;){
  yield* approach(e,200,210);facePlayer(e);
  if(Math.random()<.4){e.vy=-300;e.vx=-e.face*230;yield* wait(.36);e.vx=0;yield* wait(.15);facePlayer(e);}
  const tx=clamp(px(),40,G.level.w-40),ty=Math.min(GY,floorBelow(tx,G.player.y+40));
  e.pose='coil';yield* tele(e,{type:'mark',x:tx,y:ty,r:46,dur:.62,color:'#ff3050'});
  e.pose='dash';const sx=ex(e),sy=e.y,dur=.46;let hit=false;e.noGrav=true;
  yield* wait(dur,(dt,k)=>{e.x=lerp(sx,tx,k)-e.w/2;e.y=lerp(sy,ty-e.h,k)-Math.sin(k*Math.PI)*90;e.vy=0;e.vx=0;
    if(!hit&&overlap(G.player,body(e,2)))hit=hurtPlayer(e.dmg,sx);});
  e.noGrav=false;e.pose='slash';smoke(tx,ty,6,'#8a8276',12);hitSector(ex(e),ey(e),60,e.face>0?0:Math.PI,1,e.dmg*.8);
  yield* wait(.25);e.pose='tired';yield* wait(.75);e.pose='';
}},
*insect(e){yield* idle(e);for(;;){
  yield* approach(e,48,200,1.8);facePlayer(e);
  if(Math.abs(toP(e))<95){
    e.pose='raise';const a=e.face>0?0:Math.PI;
    yield* tele(e,{type:'fan',r:82,a,half:.85,dur:.75,color:'#c04bff'});
    e.pose='slash';AudioSys.play('clang');hitSector(ex(e),ey(e),82,a,.85,e.dmg);
    part({k:'arc',x:ex(e),y:ey(e),r:82,a,half:.85,life:.2,color:'#c98cff'});
    yield* wait(.3);
  }else{
    e.pose='coil';yield* tele(e,{type:'line',len:400,dur:.95,color:'#ff3b30'});
    e.pose='roll';let hit=false;
    yield* wait(.8,()=>{if(e.ground&&ledge(e,e.face)){e.vx=0;return;}e.vx=e.face*500;if(!hit&&overlap(G.player,body(e)))hit=hurtPlayer(e.dmg,ex(e));});
    e.vx=0;
  }
  e.guard=false;e.pose='tired';yield* wait(1.4);e.guard=true;e.pose='';
}},
*lurker(e){yield* idle(e);for(;;){
  e.noGrav=true;
  yield* wait(3,dt=>{facePlayer(e);const d=toP(e);e.vx=Math.abs(d)>14?sign(d)*190:0;e.vy=(62-e.y)*4;});
  e.vx=e.vy=0;
  const x=ex(e),y=Math.min(GY,floorBelow(x,e.y+40));
  yield* tele(e,{type:'mark',x,y,r:48,dur:.75,color:'#d94bff',from:e});
  e.noGrav=false;e.fly=false;e.vy=520;e.pose='dash';let hit=false,t=0;
  while(!e.ground&&t<1.2){const dt=yield;t+=dt;if(!hit&&overlap(G.player,body(e,4)))hit=hurtPlayer(e.dmg,ex(e));}
  smoke(ex(e),e.y+e.h,8,'#6d5a78',14);quake(5);e.pose='tired';yield* wait(.6);e.pose='';
  for(let i=0;i<2;i++){
    yield* approach(e,160,60,1.6);facePlayer(e);const a=e.face>0?0:Math.PI;
    e.pose='raise';yield* tele(e,{type:'fan',r:66,a,half:1,dur:.5,color:'#c04bff'});
    e.pose='slash';hitSector(ex(e),ey(e),66,a,1,e.dmg*.8);part({k:'arc',x:ex(e),y:ey(e),r:66,a,half:1,life:.18,color:'#c98cff'});
    yield* wait(.25);e.pose='tired';yield* wait(.55);e.pose='';
  }
  e.fly=true;e.noGrav=true;yield* wait(.8,()=>{e.vy=-520;e.vx=0;if(e.y<=62){e.y=62;e.vy=0;}});
}}
};
/* 遭遇の記録、主人公への向き直りと視線、足元の粒子 */
function foePresence(e,dt,wasGround,fall){
  if(e.x+e.w>G.cam&&e.x<G.cam+VW)hooks.Codex.see(e.type);
  const want=sign(toP(e));
  if(e.seen&&!e.tele&&(e.pose===''||e.pose==='tired')&&e.type!=='insect'&&e.type!=='shieldbot'&&e.type!=='aegis'&&want!==e.face){e.turn=(e.turn||0)+dt;if(e.turn>.25){e.face=want;e.turn=0;}}else e.turn=0;
  const look=e.seen?clamp(Math.atan2(py()-(e.y+e.h*.25),Math.max(60,Math.abs(toP(e)))),-.28,.3):0;
  e.look=lerp(e.look||0,look,1-Math.pow(.01,dt));
  if(e.fly||e.fix)return;
  if(e.ground&&!wasGround&&fall>240){smoke(ex(e)-e.w*.35,e.y+e.h,3,'#9a958a',e.w>60?15:8);smoke(ex(e)+e.w*.35,e.y+e.h,3,'#9a958a',e.w>60?15:8);if(e.w>60)quake(5);}
  if(e.ground&&Math.abs(e.vx)>30&&Math.random()<dt*(e.boss?9:4))smoke(ex(e)-sign(e.vx)*e.w*.4,e.y+e.h-(e.metal?e.h*.45:3),1,e.metal?'#cfe0da':'#8f8674',e.metal?7:6);
}
function updateEnemies(dt){
  for(const e of G.enemies){
    if(e.dead)continue;
    e.anim+=dt;e.flash-=dt;e.recoil=Math.max(0,(e.recoil||0)-dt*5);
    updateStatus(e,dt);
    if(e.dead)continue;
    const wasGround=e.ground,fall=e.vy;
    G.lure=G.decoy;e.ai.next(dt*e.haste);G.lure=null;
    if(e.dead)continue;
    if(!e.fix){
      e.kbx*=Math.pow(.001,dt);
      if(e.fly||e.noGrav){e.x=clamp(e.x+(e.vx+e.kbx)*dt,0,G.level.w-e.w);e.y+=e.vy*dt;e.ground=false;}
      else{e.vy=Math.min(900,e.vy+GRAV*dt);moveBody(e,dt);}
    }else{e.kbx=0;e.vy+=GRAV*dt;moveBody(e,dt);}
    foePresence(e,dt,wasGround,fall);
    if(e.y>VH+80){e.y=40;e.x=clamp(e.homeX,40,G.level.w-80);e.vy=0;}
  }
  G.enemies=G.enemies.filter(e=>!e.dead||(e.boss&&e.dying!==undefined));
}
/* ===== 第11層以降などの追加の敵とボス ===== */
/* ----- 雑魚の行動 ----- */
Object.assign(AI,{
*diver(e){yield* idle(e);e.noGrav=true;let side=sign(-toP(e));for(;;){
  yield* wait(rnd(1,1.8),()=>{facePlayer(e);const tx=px()+side*250-e.w/2,ty=clamp(G.player.y+14,90,GY-60)+Math.sin(e.anim*3)*24;
    e.vx=clamp((tx-e.x)*2.4,-260,260);e.vy=clamp((ty-e.y)*2.4,-200,200);});
  e.vx=e.vy=0;facePlayer(e);e.pose='coil';
  yield* tele(e,{type:'line',len:460,dur:.75,color:'#ff3b30',y:ey(e)});
  e.pose='dash';AudioSys.play('dodge');let hit=false;const d=e.face;
  yield* wait(.62,()=>{e.vx=d*740;e.vy=0;if(!hit&&overlap(G.player,body(e)))hit=hurtPlayer(e.dmg,ex(e));
    if(Math.random()<.5)part({k:'smoke',x:ex(e)-d*30,y:ey(e),vx:-d*30,vy:-20,life:.5,color:'#8fd8e8',s:7});});
  e.vx=0;e.pose='tired';yield* wait(.8);e.pose='';side=-d*-1;
}},
*sporeling(e){yield* idle(e);for(;;){
  yield* wait(rnd(1,1.6));while(Math.abs(toP(e))>640)yield;
  facePlayer(e);e.pose='raise';
  if(Math.abs(toP(e))<130){
    yield* tele(e,{type:'circle',x:ex(e),y:e.y+e.h-14,r:120,dur:.85,color:'#d94bff',air:true});
    ring(ex(e),e.y+20,120,'#c8ff60',.5,8);smoke(ex(e),e.y+20,18,'#9ac850',26);AudioSys.play('steam');
    if(dist(ex(e),e.y+e.h-14,realX(),realY())<120)hurtPlayer(e.dmg,ex(e));
  }else{
    const n=G.stage>=14?3:2;
    for(let i=0;i<n;i++){
      const tx=px()+(i?(i===1?-90:90):0),x=ex(e),y=e.y+6,T=1;
      hazard({shape:'circle',x:tx,y:GY-12,r:38,delay:T,dmg:e.dmg,color:'#b8f040',style:'fall',fx:'boom',obj:{kind:'spore',lob:true,x0:x,y0:y,g:900}});
      AudioSys.play('shot');yield* wait(.22);
    }
  }
  e.pose='tired';yield* wait(1.3);e.pose='';
}},
*sniperbot(e){yield* idle(e);for(;;){
  yield* wait(rnd(.5,1),()=>{facePlayer(e);const d=toP(e);if(Math.abs(d)<230)walk(e,-sign(d),130);else if(Math.abs(d)>520)walk(e,sign(d),110);else e.vx=0;});
  e.vx=0;facePlayer(e);e.pose='raise';
  const T={type:'shot',x:ex(e),y:e.y+18,a:0,len:800,dur:1.25,color:'#ff2d5a'};
  yield* tele(e,T,k=>{T.x=ex(e);if(k<.72){facePlayer(e);T.a=Math.atan2(py()-T.y,px()-T.x);}else T.locked=true;});
  shoot(T.x+Math.cos(T.a)*30,T.y+Math.sin(T.a)*30,T.a,980,e.dmg,{color:'#ff5a80',r:6});AudioSys.play('sniper');e.recoil=1;e.vx=-e.face*90;
  yield* wait(.2);e.vx=0;e.pose='tired';yield* wait(1.4);e.pose='';
}},
*bomber(e){yield* idle(e);for(;;){
  yield* approach(e,210,70,6);
  if(Math.abs(toP(e))<95&&Math.abs(py()-ey(e))<90){
    e.pose='coil';AudioSys.play('warn');
    yield* tele(e,{type:'circle',x:ex(e),y:e.y+e.h,r:104,dur:.95,color:'#ff6a20'});
    const x=ex(e),y=e.y+e.h;
    ring(x,y-10,104,'#ff9a40',.4,9);glowP(x,y-10,150,'#ffb060',.3);debris(x,y-8,18,'#8a5a3a',420);smoke(x,y-10,12,'#5a4a40',24);AudioSys.play('boom');quake(11);
    if(dist(x,y-10,realX(),realY())<112)hurtPlayer(e.dmg,x);
    e.dead=true;return;
  }
  yield;
}},
*shieldbot(e){yield* idle(e);e.guard=true;for(;;){
  yield* approach(e,70,120,2.6);facePlayer(e);
  if(Math.random()<.55){
    e.pose='coil';yield* tele(e,{type:'line',len:230,dur:.7,color:'#ff3b30'});
    yield* dash(e,e.face,520,.42,e.dmg);
  }else{
    e.pose='raise';const x=ex(e)+e.face*44;
    yield* tele(e,{type:'circle',x,y:GY,r:74,dur:.85,color:'#ff3b2a'});
    e.pose='slam';AudioSys.play('boom');quake(9);ring(x,GY,74,'#ffb060',.35,7);debris(x,GY-5,10,'#7b7468',320);
    if(dist(x,GY,realX(),G.player.y+56)<74)hurtPlayer(e.dmg,x);
    shoot(x,GY-14,e.face>0?0:Math.PI,330,e.dmg*.7,{r:12,color:'#ff3b2a',k:'quake',life:1});
  }
  e.guard=false;e.pose='tired';yield* wait(1.35);facePlayer(e);e.guard=true;e.pose='';
}},
*chrono(e){yield* idle(e);for(;;){
  yield* wait(rnd(.7,1.2),()=>{facePlayer(e);walk(e,sign(toP(e)),45);});e.vx=0;
  e.pose='coil';const side=Math.random()<.5?-1:1;
  const nx=clamp(px()+side*95,30,G.level.w-60),ny=Math.min(GY,floorBelow(nx,G.player.y));
  if(ny<=GY){
    yield* tele(e,{type:'mark',x:nx,y:ny,r:30,dur:.6,color:'#c98cff'});
    ring(ex(e),ey(e),46,'#c98cff',.35,5);sparks(ex(e),ey(e),14,'#c98cff',260);
    e.x=nx-e.w/2;e.y=ny-e.h;e.vy=0;facePlayer(e);
    ring(ex(e),ey(e),46,'#ffffff',.3,4);AudioSys.play('zap');
  }
  e.pose='raise';const a=e.face>0?0:Math.PI;
  yield* tele(e,{type:'fan',r:92,a,half:1.15,dur:.6,color:'#ff3fa0'});
  e.pose='slash';AudioSys.play('slash');hitSector(ex(e),ey(e),92,a,1.15,e.dmg);part({k:'arc',x:ex(e),y:ey(e),r:92,a,half:1.15,life:.2,color:'#d8a8ff'});
  yield* wait(.25);
  hazard({shape:'circle',x:px(),y:py(),r:62,delay:1.15,dmg:e.dmg*.8,color:'#c98cff',fx:'boom'});
  e.pose='tired';yield* wait(1.5);e.pose='';
}}
});

export {AI, FOE, approach, body, dash, ex, ey, facePlayer, hitP, hitSector, px, py, spawnEnemy, tele,
  updateEnemies, wait};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {ex, ey, px, py});

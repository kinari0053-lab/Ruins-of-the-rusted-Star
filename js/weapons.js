/* 武器の攻撃処理と味方の弾 */
import {hooks} from './core/store.js';
import {sign, rnd, clamp, GY, dist, TAU, pick, overlap, angDiff, VH} from './core/util.js';
import {AudioSys} from './audio.js';
import {G} from './state.js';
import {In} from './input.js';
import {EQUIP, isRanged} from './equipment.js';
import {smoke, part, txt, sparks, debris, ring, quake, screenFlash, bolt, glowP} from './effects.js';
import {floorBelow, solidAt} from './world.js';
import {shoulder, onAttackProcs, deflect, aoe, damageEnemy, sectorHits, swordWave, friend, lv,
  nearestEnemy} from './combat.js';
import {aspdMul} from './skills.js';

function resetWeaponState(P){
  const w=EQUIP[G.run.equip.weapon];
  Object.assign(P,{ammo:w.mag||0,reload:0,fuel:w.fuel||0,heat:0,charge:0,charging:false,pressure:0,sawOn:false,sawTick:0,recoil:0,atkT:-1,cd:0});
  if(G.friend)G.friend=G.friend.filter(x=>!x.main&&x.k!=='mine');
}
function currentAim(){
  const P=G.player,c=shoulder(P);
  if(In.touch){
    if(In.atk.id!==null&&Math.hypot(In.atk.x,In.atk.y)>.3)return Math.atan2(In.atk.y,In.atk.x);
    return P.face>0?0:Math.PI;
  }
  return Math.atan2(In.my-c.y,In.mx+G.cam-c.x);
}
const attackHeld=()=>(!In.touch&&In.mouseDown)||!!In.keys.KeyJ||(In.atk.id!==null&&Math.hypot(In.atk.x,In.atk.y)>.4);
function startSwing(power=1,sizeMul=1){
  const P=G.player,S=P.S,w=S.weapon;
  P.aim=currentAim();if(In.touch&&In.atk.id===null&&w.charge&&P.lastAim!==undefined)P.aim=P.lastAim;P.face=Math.cos(P.aim)>=0?1:-1;
  let dur=.34/(S.aspd*aspdMul());
  P.power=power;P.sizeMul=sizeMul;P.burst=false;
  if(w.kind==='steam'&&P.pressure>=100){P.pressure=0;P.burst=true;P.power=3;P.sizeMul=1.45;dur*=1.3;AudioSys.play('steam');}
  P.atkDur=dur;P.atkT=0;P.cd=dur+(w.kind==='spin'?.06:0);
  if(w.lunge&&power>1.05){const k=Math.min(1,(power-1)/1.4);P.kbx=Math.cos(P.aim)*w.lunge*k;if(!P.ground&&Math.sin(P.aim)<0)P.vy=Math.min(P.vy,Math.sin(P.aim)*w.lunge*.6*k);AudioSys.play('steam');smoke(hooks.px()-P.face*14,P.y+34,10,'#eee6d8',18);}P.hitSet=new Set();P.swing=-P.swing;P.fired=false;P.phase=0;
  AudioSys.play(w.kind==='lance'?'lance':w.kind==='scythe'?'scythe':w.kind==='shield'?'bash':w.heavy?'heave':w.kind==='spin'?'spin':w.kind==='chain'?'chain':'slash');
  onAttackProcs(w.coef);
}
/* 現在の攻撃判定の形 */
function attackShape(){
  const P=G.player,S=P.S,w=S.weapon,c=shoulder(P),m=P.atkT>=0?P.sizeMul||1:P.charging?1+.4*P.charge:1;
  return{x:c.x,y:c.y,R:S.range*m,half:w.kind==='spin'?Math.PI:S.arc/2*(P.burst?1.2:1),aim:P.atkT>=0?P.aim:currentAim()};
}
function activeWindow(w){return w.kind==='hammer'?[.45,.7]:w.kind==='lance'?[.15,.85]:w.kind==='shield'?[.1,.8]:w.kind==='scythe'?[.25,.7]:w.kind==='spin'?[.08,.95]:w.kind==='chain'?[.2,.7]:[.15,.6];}
function meleeCheck(mul){
  const P=G.player,S=P.S,w=S.weapon,s=attackShape();
  for(const e of G.enemies){
    if(e.dead||P.hitSet.has(e)||!sectorHits(s.x,s.y,s.R,s.aim,s.half,e))continue;
    P.hitSet.add(e);
    const hx=clamp(s.x+Math.cos(s.aim)*s.R*.75,e.x,e.x+e.w),hy=clamp(s.y+Math.sin(s.aim)*s.R*.75,e.y,e.y+e.h);
    let sweet=1;
    if(w.sweet){const d=Math.hypot(clamp(s.x,e.x,e.x+e.w)-s.x,clamp(s.y,e.y,e.y+e.h)-s.y);sweet=d>=s.R*w.sweet.from?w.sweet.hit:w.sweet.near;if(sweet>1){txt(hooks.ex(e),e.y-22,'刃先','#c9ff6a',16);sparks(hx,hy,14,'#c9ff6a',420);}}
    damageEnemy(e,S.atk*mul*sweet*rnd(.92,1.08),{primary:true,coef:w.coef,hx,hy,pierceGuard:w.kind==='hammer'||w.pierceGuard||P.burst,dir:w.kind==='spin'?sign(hooks.ex(e)-hooks.px()):undefined});
    if(w.kind==='steam'&&!P.burst){if(P.pressure<100&&(P.pressure=Math.min(100,P.pressure+22))>=100){txt(hooks.px(),P.y-20,'蒸気圧 MAX','#ff9a4a',17);AudioSys.play('ready');}}
    if(P.burst){aoe(hx,hy,90,S.atk*.8,'#ffb066');smoke(hx,hy,14,'#eee6d8',20);}
    if(w.echo&&Math.random()<w.echo){const gx=hooks.ex(e),gy=hooks.ey(e);aoe(gx,gy,110,S.atk*.6,'#38f0c0');part({k:'gear',x:gx,y:gy,vx:0,vy:-60,r:30,a:0,va:14,life:.35});AudioSys.play('clang');}
  }
  if(w.kind!=='flamer')deflect(s.x,s.y,s.R,s.aim,s.half,w.reflect?S.atk*w.reflect:0);
}
/* ハンマーの着弾 */
function hammerImpact(){
  const P=G.player,S=P.S,w=S.weapon,s=attackShape();
  const ix=s.x+Math.cos(s.aim)*s.R*.7,iy=Math.min(s.y+Math.sin(s.aim)*s.R*.7,floorBelow(clamp(ix,0,G.level.w),P.y));
  const onGround=Math.abs(iy-floorBelow(clamp(ix,0,G.level.w),P.y))<34;
  quake(10+(P.power>1.5?8:0));AudioSys.play('hammer');ring(ix,iy,60*(P.sizeMul||1),w.glow,.3,8);
  if(onGround){debris(ix,iy-4,12,'#8a7c6a',380);smoke(ix,iy,8,'#9a9080',18);part({k:'wave',x:ix,y:iy,r:120*(P.sizeMul||1),color:w.glow,life:.4});}
  if(w.groundWave){
    for(const d of [-1,1])friend({k:'ground',x:ix,y:Math.min(iy,GY)-16,vx:d*430,vy:0,life:.6,dmg:S.atk*.55,r:20,pierce:99,color:w.glow});
    aoe(ix,iy,100,S.atk*.4,w.glow);
  }
  swordWave(P.power);
}
/* 遠距離発射 */
function fireRanged(charge=0){
  const P=G.player,S=P.S,w=S.weapon,c=shoulder(P);
  P.aim=currentAim();if(!In.touch||In.atk.id!==null)P.lastAim=P.aim;else if(P.lastAim!==undefined&&w.charge)P.aim=P.lastAim;
  P.face=Math.cos(P.aim)>=0?1:-1;
  const a=P.aim,mx=c.x+Math.cos(a)*24,my=c.y+Math.sin(a)*24,range=S.range;
  P.cd=(w.kind==='cannon'?.5:.34)/(S.aspd*aspdMul());P.atkT=0;P.atkDur=Math.min(.25,P.cd);P.recoil=1;
  onAttackProcs(w.coef);
  if(w.kind==='cannon'){fireBeam(mx,my,a,charge);return;}
  if(w.mag){P.ammo--;if(P.ammo<=0)startReload();}
  if(w.kind==='boomer'){friend({k:'boomer',x:mx,y:my,vx:Math.cos(a)*w.vel,vy:Math.sin(a)*w.vel,out:range/w.vel*1.25,life:4,dmg:S.atk,r:20,pierce:99,color:w.glow,coef:w.coef,kb:w.kb,main:true});AudioSys.play('throw');return;}
  if(w.kind==='mortar'){friend({k:'shell',x:mx,y:my,vx:Math.cos(a)*w.vel,vy:Math.sin(a)*w.vel,g:w.grav,life:3,dmg:S.atk,r:8,pierce:0,color:w.glow,coef:w.coef,kb:w.kb,blast:w.blast*S.rangeMul});AudioSys.play('mortar');quake(4);part({k:'muzzle',x:mx,y:my,a,color:w.glow,life:.09,s:2});smoke(mx,my,6,'#c8c0b0',14);return;}
  if(w.kind==='mine'){const own=G.friend.filter(f=>f.k==='mine');if(own.length>=w.max+lv('pierce'))own[0].life=0;friend({k:'mine',x:mx,y:my,vx:Math.cos(a)*w.vel*S.rangeMul,vy:Math.sin(a)*w.vel*S.rangeMul-120,g:w.grav,life:9,dmg:S.atk,r:11,pierce:0,color:w.glow,coef:w.coef,kb:w.kb,blast:w.blast*S.rangeMul,arm:w.arm});AudioSys.play('throw');return;}
  const pierce=(w.pierce||0)+lv('pierce');
  if(w.kind==='bow'){
    const k=w.charge?charge:0,vel=w.vel*(1+.6*k),pow=w.charge?1+2.2*k:1;
    friend({k:'arrow',x:mx,y:my,vx:Math.cos(a)*vel,vy:Math.sin(a)*vel,g:w.grav*(1-.6*k),life:range*(1+.5*k)/vel,dmg:S.atk*pow,r:5,pierce:pierce+(k>.95?1:0),color:w.glow,coef:w.coef,kb:w.kb*(1+k),crystal:w.crystal});
    AudioSys.play('arrow');if(k>.9){ring(mx,my,30,w.glow,.25,5);quake(5);}
    return;
  }
  const n=w.pellets||1;
  for(let i=0;i<n;i++){
    const sa=a+(n>1?(i/(n-1)-.5)*w.spread+rnd(-.04,.04):w.seek?rnd(-.5,.5):rnd(-.5,.5)*w.spread),vel=w.vel*(n>1?rnd(.9,1.1):1);
    friend({k:w.seek?'orb':'bullet',x:mx,y:my,vx:Math.cos(sa)*vel,vy:Math.sin(sa)*vel,life:w.seek?2.2:range/vel,max:range/vel,dmg:S.atk,r:w.shotSize||(w.seek?7:4),pierce,color:w.glow,coef:w.coef,kb:w.kb,seek:w.seek,falloff:w.falloff,snipe:w.snipe});
  }
  part({k:'muzzle',x:mx,y:my,a,color:w.glow,life:.07,s:w.muzzle||1});
  if(!w.noShell)part({k:'debris',x:c.x,y:c.y,vx:-P.face*rnd(60,140),vy:-rnd(120,220),life:.7,color:'#d9a066',g:900,a:0,va:14,s:5,floor:true});
  AudioSys.play(w.sfx||'gun');
  if(w.recoilKick){quake(6);P.kbx=-Math.cos(a)*90;}
}
function fireBeam(x,y,a,charge){
  const P=G.player,S=P.S,w=S.weapon,k=Math.max(.25,charge),full=S.range;
  let L=0;while(L<full&&!solidAt(x+Math.cos(a)*L,y+Math.sin(a)*L))L+=12;
  P.energy-=w.cost*(.5+.5*k);
  const width=14+24*k,x2=x+Math.cos(a)*L,y2=y+Math.sin(a)*L;
  for(const e of G.enemies){
    if(e.dead)continue;
    const t=clamp((hooks.ex(e)-x)*Math.cos(a)+(hooks.ey(e)-y)*Math.sin(a),0,L),qx=x+Math.cos(a)*t,qy=y+Math.sin(a)*t;
    if(dist(qx,qy,clamp(qx,e.x,e.x+e.w),clamp(qy,e.y,e.y+e.h))<width/2+4)damageEnemy(e,S.atk*k,{primary:true,coef:1,ranged:true,pierceGuard:true,hx:qx,hy:qy,dir:sign(Math.cos(a))});
  }
  for(const s of G.shots){const t=clamp((s.x-x)*Math.cos(a)+(s.y-y)*Math.sin(a),0,L);if(dist(s.x,s.y,x+Math.cos(a)*t,y+Math.sin(a)*t)<width/2+s.r)s.dead=true;}
  part({k:'beam',x,y,x2,y2,w:width,color:w.glow,life:.28});quake(6+10*k);screenFlash(w.glow,.15*k);AudioSys.play('cannon');P.kbx=-Math.cos(a)*220*k;
}
function startReload(){const P=G.player,w=P.S.weapon;if(!w.mag||P.reload>0)return;P.reload=w.reload/P.S.haste;P.reloadMax=P.reload;AudioSys.play('reload');}
/* 雷撃コイル: 扇内の最寄りの敵へ放電し、近くの敵へ連鎖する */
function updateCoil(dt,held,tap){
  const P=G.player,S=P.S,w=S.weapon;
  if(tap)P.sawMin=.2;P.sawMin=(P.sawMin||0)-dt;In.attackTap=false;P.sawTick-=dt;
  P.sawOn=(held||P.sawMin>0)&&P.energy>=w.cost;
  if((held||tap)&&P.energy<w.cost&&P.sawTick<=0){P.sawTick=.6;txt(hooks.px(),P.y-10,'エネルギー不足',w.glow,14);}
  if(!P.sawOn)return;
  P.aim=currentAim();P.face=Math.cos(P.aim)>=0?1:-1;
  if(P.sawTick>0)return;
  P.sawTick=w.tick/S.haste;P.energy-=w.cost;
  const c=shoulder(P),mx=c.x+Math.cos(P.aim)*26,my=c.y+Math.sin(P.aim)*26,half=S.arc/2;
  let best=null,bd=1e9;
  for(const e of G.enemies){if(e.dead||(e.boss&&G.intro>0)||!sectorHits(c.x,c.y,S.range,P.aim,half,e))continue;const d=dist(c.x,c.y,hooks.ex(e),hooks.ey(e));if(d<bd){bd=d;best=e;}}
  AudioSys.play('tesla');onAttackProcs(w.coef);
  if(!best){const a=P.aim+rnd(-half,half),R=S.range*rnd(.35,.6);bolt(mx,my,c.x+Math.cos(a)*R,c.y+Math.sin(a)*R,w.glow);return;}
  const hit=new Set();let x=mx,y=my,t=best,m=1;
  for(let i=0;t&&i<=w.jumps+lv('pierce');i++){
    hit.add(t);bolt(x,y,hooks.ex(t),hooks.ey(t),i?'#cfe0ff':w.glow);x=hooks.ex(t);y=hooks.ey(t);
    damageEnemy(t,S.atk*m*rnd(.92,1.08),{primary:i===0,coef:w.coef,ranged:true,pierceGuard:true,hx:x,hy:y,kb:w.kb,color:w.glow});m*=.65;
    t=null;let nd=170;for(const e of G.enemies){if(e.dead||hit.has(e)||(e.boss&&G.intro>0))continue;const d=dist(x,y,hooks.ex(e),hooks.ey(e));if(d<nd){nd=d;t=e;}}
  }
}
/* 武器ごとの入力処理 */
function updateWeapon(dt){
  const P=G.player,S=P.S,w=S.weapon,held=attackHeld(),tap=In.attackTap;
  P.recoil=Math.max(0,P.recoil-dt*8);
  if(P.reload>0){P.reload-=dt;if(P.reload<=0){P.ammo=w.mag;AudioSys.play('ready');}}
  if(w.kind==='coil'){updateCoil(dt,held,tap);return;}
  /* チェーンソー・火炎放射器: 燃料と冷却 */
  if(w.fuel){
    if(P.heat>0){
      P.heat-=dt;P.sawOn=false;In.attackTap=false;
      if(Math.random()<.5)smoke(hooks.px()+P.face*30,P.y+22,1,'#f0ece0',11);
      if(P.heat<=0){P.fuel=w.fuel;AudioSys.play('ready');}
      return;
    }
    if(tap)P.sawMin=.3;P.sawMin=(P.sawMin||0)-dt;In.attackTap=false;
    P.sawOn=(held||P.sawMin>0);
    if(P.sawOn){
      P.aim=currentAim();P.face=Math.cos(P.aim)>=0?1:-1;P.fuel-=dt;P.sawTick-=dt;
      const s=attackShape(),tx=s.x+Math.cos(P.aim)*s.R*.75,ty=s.y+Math.sin(P.aim)*s.R*.75;
      if(w.kind==='flamer'){
        const mx=s.x+Math.cos(P.aim)*24,my=s.y+Math.sin(P.aim)*24;
        for(let i=0;i<3;i++){const a=P.aim+rnd(-s.half,s.half)*.85,v=s.R*rnd(2.4,3.2);part({k:'glow',x:mx,y:my,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:rnd(7,15),color:pick(['#ff6a1f','#ffb040','#ffd860']),life:rnd(.22,.32)});}
        AudioSys.play('flame');
      }else{
        if(Math.random()<.8)sparks(tx,ty,2,pick(['#ffb040','#fff0a0','#ff6a20']),380,P.aim+Math.PI*.6,1.6);
        if(Math.random()<.15)debris(tx,ty,1,'#b8b8b0',260);
        quake(2.2);AudioSys.play('saw');
      }
      if(P.sawTick<=0){P.sawTick=(w.tick||.1)/S.haste;P.hitSet=new Set();meleeCheck(1);onAttackProcs(w.coef);}
      if(P.fuel<=0){P.fuel=0;P.heat=w.cool;P.sawOn=false;AudioSys.play('overheat');smoke(hooks.px()+P.face*26,P.y+20,18,'#f4f0e6',17);txt(hooks.px(),P.y-16,'過熱！冷却中','#ff8a5a',17);}
    }else P.fuel=Math.min(w.fuel,P.fuel+dt*1.2);
    return;
  }
  /* 溜め武器 */
  if(w.charge){
    const enough=w.kind!=='cannon'||P.energy>=w.cost*.6;
    if((held||tap)&&!P.charging&&P.cd<=0&&P.atkT<0){
      if(enough){P.charging=true;P.charge=0;}else if(tap){txt(hooks.px(),P.y-10,'エネルギー不足','#60ffc8',14);In.attackTap=false;}
    }
    if(P.charging){
      In.attackTap=false;
      if(held){
        P.aim=currentAim();P.lastAim=P.aim;P.face=Math.cos(P.aim)>=0?1:-1;
        const before=P.charge;P.charge=Math.min(1,P.charge+dt*S.haste/w.charge);
        if(before<1&&P.charge>=1){AudioSys.play('ready');ring(hooks.px(),P.y+18,36,w.glow,.3,5);}
        if(Math.random()<.25+P.charge*.5){const a=rnd(TAU),d=40;part({k:'glow',x:hooks.px()+Math.cos(a)*d,y:P.y+20+Math.sin(a)*d,vx:-Math.cos(a)*140,vy:-Math.sin(a)*140,r:6,color:w.glow,life:.26});}
        AudioSys.play('charge');
      }else{
        P.charging=false;const k=P.charge;P.charge=0;
        if(isRanged(w))fireRanged(k);else startSwing(1+((w.chargeMul||2.6)-1)*k,1+(w.lunge?.2:.4)*k);
      }
    }
    return;
  }
  const want=held||tap;
  if(want&&P.cd<=0){
    if(isRanged(w)){if(P.reload<=0&&!(w.kind==='boomer'&&G.friend.some(f=>f.main))){fireRanged();In.attackTap=false;}}
    else{startSwing();In.attackTap=false;}
  }else if(P.cd>.14)In.attackTap=false;
}
function updateAttackAnim(dt){
  const P=G.player,S=P.S,w=S.weapon;
  if(P.atkT<0)return;
  P.atkT+=dt;const k=P.atkT/P.atkDur;
  if(!isRanged(w)&&w.kind!=='saw'){
    const [a,b]=activeWindow(w);
    if(w.kind==='spin'){const ph=Math.floor(k*w.ticks);if(ph!==P.phase){P.phase=ph;P.hitSet=new Set();}}
    if(w.hits===2&&k>.45&&P.phase===0){P.phase=1;P.hitSet=new Set();P.swing=-P.swing;AudioSys.play('slash');}
    const active=w.hits===2?(k>=.1&&k<=.42)||(k>=.55&&k<=.9):k>=a&&k<=b;
    if(active)meleeCheck(P.power);
    if(k>=a&&!P.fired){
      P.fired=true;
      if(w.kind==='hammer')hammerImpact();else swordWave(P.power);
      if(w.kind==='lance')sparks(hooks.px()+Math.cos(P.aim)*S.range*.9,P.y+18+Math.sin(P.aim)*S.range*.9,12,w.glow,420,P.aim,.6);
      if(w.kind==='eblade'){
        if(P.energy>=w.cost){P.energy-=w.cost;const c=shoulder(P);friend({k:'wave',x:c.x,y:c.y,vx:Math.cos(P.aim)*720,vy:Math.sin(P.aim)*720,life:.55*S.rangeMul,dmg:S.atk*.85,r:28,a:P.aim,pierce:2+lv('pierce'),color:'#48ffd0'});AudioSys.play('wave');}
        else txt(hooks.px(),P.y-10,'エネルギー不足','#48ffd0',13);
      }
    }
  }
  if(k>=1)P.atkT=-1;
}
function explode(f){
  f.life=0;const y=Math.min(f.y,GY-6);
  ring(f.x,y,f.blast,f.color,.35,8);glowP(f.x,y,f.blast*1.2,f.color,.22);sparks(f.x,y,22,f.color,520);debris(f.x,y,8,'#8a7c6a',360);smoke(f.x,y,8,'#8a8078',18);quake(8);AudioSys.play('boom');
  for(const e of G.enemies){if(e.dead||(e.boss&&G.intro>0))continue;const hx=clamp(f.x,e.x,e.x+e.w),hy=clamp(y,e.y,e.y+e.h);
    if(dist(f.x,y,hx,hy)<f.blast)damageEnemy(e,f.dmg*rnd(.93,1.07),{primary:true,ranged:true,coef:f.coef,kb:f.kb,hx,hy,pierceGuard:true,dir:sign(hooks.ex(e)-f.x)||1});}
}
function updateMine(f,dt){
  f.arm-=dt;
  if(!f.stuck){
    f.vy+=f.g*dt;const steps=Math.max(1,Math.ceil(Math.hypot(f.vx,f.vy)*dt/10));
    for(let i=0;i<steps&&!f.stuck;i++){
      const nx=f.x+f.vx*dt/steps,ny=f.y+f.vy*dt/steps;
      if(ny>=GY-7){f.x=nx;f.y=GY-7;f.stuck=true;}
      else if(solidAt(nx,ny+6)){if(f.vy>0){f.x=nx;f.stuck=true;}else{f.vx=0;f.vy=0;}}
      else{f.x=nx;f.y=ny;}
    }
  }
  if(f.arm<=0&&G.enemies.some(e=>!e.dead&&!(e.boss&&G.intro>0)&&overlap({x:f.x-34,y:f.y-40,w:68,h:60},e)))explode(f);
}
function updateBoomer(f,dt){
  f.out-=dt;
  if(f.out>0)return;
  if(!f.back){f.back=true;f.hit=new Map();AudioSys.play('throw');}
  const c=shoulder(G.player),a=Math.atan2(c.y-f.y,c.x-f.x),sp=Math.min(900,Math.hypot(f.vx,f.vy)+1400*dt);
  const cur=Math.atan2(f.vy,f.vx),na=cur+clamp(angDiff(a,cur),-14*dt,14*dt);
  f.vx=Math.cos(na)*sp;f.vy=Math.sin(na)*sp;
  if(dist(f.x,f.y,c.x,c.y)<28)f.life=0;
  if(f.life<.6)f.life=0;
}
function updateFriend(dt){
  for(const f of G.friend){
    f.life-=dt;f.age=(f.age||0)+dt;
    if(f.seek&&f.age>.12){
      const t=nearestEnemy(f.x,f.y,380);
      if(t){const want=Math.atan2(hooks.ey(t)-f.y,hooks.ex(t)-f.x),cur=Math.atan2(f.vy,f.vx),na=cur+clamp(angDiff(want,cur),-7*dt,7*dt),sp=Math.min(560,Math.hypot(f.vx,f.vy)+500*dt);f.vx=Math.cos(na)*sp;f.vy=Math.sin(na)*sp;}
      if(Math.random()<.6)part({k:'glow',x:f.x,y:f.y,r:8,color:f.color,life:.2});
    }
    if(f.k==='mine'){updateMine(f,dt);continue;}
    if(f.k==='boomer')updateBoomer(f,dt);
    f.vy+=(f.g||0)*dt;
    if(f.k==='whirl'&&Math.random()<.7)part({k:'spark',x:f.x+rnd(-20,20),y:f.y+rnd(-24,24),vx:rnd(-120,120),vy:-rnd(40,160),life:.3,color:'#bafff0',g:0});
    if(f.k==='ground'){if(!solidAt(f.x,f.y+20))f.life=0;else if(Math.random()<.8)debris(f.x,f.y+10,1,'#b89060',180);}
    const steps=Math.max(1,Math.ceil(Math.hypot(f.vx,f.vy)*dt/14));
    for(let s=0;s<steps&&f.life>0;s++){
      f.x+=f.vx*dt/steps;f.y+=f.vy*dt/steps;
      if(f.k==='shell'){if(solidAt(f.x,f.y)||f.y>=GY-4||G.enemies.some(e=>!e.dead&&!(e.boss&&G.intro>0)&&overlap({x:f.x-f.r,y:f.y-f.r,w:f.r*2,h:f.r*2},e))){explode(f);break;}continue;}
      if((f.k==='arrow'||f.k==='bullet'||f.k==='orb')&&solidAt(f.x,f.y)){f.life=0;sparks(f.x,f.y,5,f.color,180);break;}
      for(const e of G.enemies){
        if(e.dead||(e.boss&&G.intro>0)||!overlap({x:f.x-f.r,y:f.y-f.r,w:f.r*2,h:f.r*2},e))continue;
        const last=f.hit.get(e);
        if(last!==undefined&&((f.k!=='whirl'&&f.k!=='boomer')||last-f.life<.35))continue;
        f.hit.set(e,f.life);
        if(f.k==='arrow'||f.k==='bullet'||f.k==='orb'){
          let dmg=f.dmg;if(f.falloff)dmg*=clamp(1.6-1.3*(f.age/f.max),.35,1.5);
          damageEnemy(e,dmg*rnd(.93,1.07),{primary:true,ranged:true,coef:f.coef,kb:f.kb??.4,hx:f.x,hy:f.y,dir:sign(f.vx),pierceGuard:f.snipe||f.crystal||lv('pierce')>0});
        }else if(f.k==='boomer'){damageEnemy(e,f.dmg*rnd(.93,1.07),{primary:true,ranged:true,coef:f.coef,kb:f.kb,hx:f.x,hy:f.y,dir:sign(f.vx)||1});}
        else{damageEnemy(e,f.dmg,{color:f.color||'#bafff0',hx:f.x,hy:f.y});sparks(f.x,f.y,6,f.color||'#bafff0',220);}
        if(f.hit.size>f.pierce){f.life=0;break;}
      }
    }
  }
  G.friend=G.friend.filter(f=>f.life>0&&f.x>-80&&f.x<G.level.w+80&&f.y>-200&&f.y<VH+40);
  for(const g of G.ghosts){
    g.t+=dt;
    if(!g.done&&g.t>.22){
      g.done=true;const S=G.player.S,cx=g.x+11,cy=g.y+18,l=lv('ghost')||1,R=110*S.rangeMul;
      const best=nearestEnemy(cx,cy,R+100);
      if(best)g.aim=Math.atan2(hooks.ey(best)-cy,hooks.ex(best)-cx);
      g.face=Math.cos(g.aim)>=0?1:-1;g.R=R;AudioSys.play('slash');
      for(const e of G.enemies)if(!e.dead&&sectorHits(cx,cy,R,g.aim,1.2,e))damageEnemy(e,S.atk/S.weapon.atk*(.55+.3*l),{color:'#58ffd8'});
    }
  }
  G.ghosts=G.ghosts.filter(g=>g.t<.55);
}

export {activeWindow, attackShape, currentAim, resetWeaponState, updateAttackAnim, updateFriend,
  updateWeapon};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {resetWeaponState});

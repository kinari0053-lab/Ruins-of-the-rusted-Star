/* プレイヤーの生成・移動・状態 */
import {hooks} from './core/store.js';
import {GY, VH, GRAV, dist, sign, clamp, rnd} from './core/util.js';
import {AudioSys} from './audio.js';
import {G} from './state.js';
import {In} from './input.js';
import {computeStats} from './upgrades.js';
import {txt, quake, smoke, ring, part} from './effects.js';
import {solidAt, moveBody} from './world.js';
import {shieldMax, killPlayer, aoe, lv, heal} from './combat.js';
import {resetSkillState, afterImage, updateSkills} from './skills.js';
import {resetWeaponState, updateAttackAnim, updateWeapon} from './weapons.js';

function makePlayer(){
  const S=computeStats(G.run);
  const P={x:90,y:GY-56,w:22,h:56,vx:0,vy:0,kbx:0,face:1,S,hp:S.maxHp,inv:0,cd:0,atkT:-1,atkDur:.3,aim:0,hitSet:new Set(),
    coyote:0,jbuf:0,airJumps:0,anim:0,land:0,hurtT:0,dead:0,dropT:0,trail:[],safeX:90,ground:true,swing:1,ground2:true};
  resetPlayerTimers(P);resetWeaponState(P);return P;
}
function resetPlayerTimers(P){
  Object.assign(P,{whirlCd:0,regenT:5,armorT:4,shield:shieldMax(),shieldT:0,emergT:0,emergCd:0,accelT:0,accelCd:6,assassinT:0,ghostCd:1,chaseCd:0,homeCd:0,
    combo:0,comboT:0,streak:0,streakT:0,energy:100,cycle:0,slow:1});
  resetSkillState(P);
}
function updatePlayer(dt){
  const P=G.player,S=P.S,L=G.level;
  if(P.dead){P.wire=null;P.dashS=null;G.decoy=null;P.dead+=dt;P.vx*=.9;P.kbx*=.9;P.vy+=GRAV*dt;moveBody(P,dt);if(P.dead>1.8)hooks.gameOver();return;}
  for(const k of ['inv','cd','whirlCd','hurtT','land','dropT','chaseCd','homeCd','emergT','emergCd','assassinT','accelT','comboT','streakT','shieldT','ghostCd'])P[k]-=dt;
  if(P.comboT<=0)P.combo=0;if(P.streakT<=0)P.streak=0;
  P.energy=Math.min(100,P.energy+S.eregen*dt);
  if(lv('shield')&&P.shieldT<=0&&P.shield<shieldMax()){P.shield=shieldMax();ring(hooks.px(),P.y+28,40,'#5ad8ff',.4,4);AudioSys.play('shield');}
  if(lv('regen')){P.regenT-=dt;if(P.regenT<=0){P.regenT=5;healFx(3*lv('regen'));}}
  if(S.regen){P.armorT-=dt;if(P.armorT<=0){P.armorT=4;healFx(S.regen);}}
  if(S.accel){P.accelCd-=dt;if(P.accelCd<=0){P.accelCd=6;P.accelT=2;txt(hooks.px(),P.y-14,'加速','#8ff0ff',16);AudioSys.play('dodge');}}
  let ix=(In.keys.KeyD||In.keys.ArrowRight?1:0)-(In.keys.KeyA||In.keys.ArrowLeft?1:0);
  let down=In.keys.KeyS||In.keys.ArrowDown;
  if(In.move.id!==null){
    if(Math.abs(In.move.x)>.22)ix=clamp(In.move.x*1.5,-1,1);
    if(In.move.y>.8)down=true;
  }
  if(down&&P.ground&&P.plat)P.dropT=.22;
  const forced=updateSkills(dt);
  let spd=S.move*(P.accelT>0||P.hasteT>0?1.6:1)*P.slow;
  if(P.charging)spd*=.55;if(P.sawOn)spd*=.7;if(P.atkT>=0&&S.weapon.heavy&&P.ground)spd*=.35;
  const accel=(P.ground?2600:1500*S.air)*dt,target=ix*spd;
  if(!forced){
    if(P.momT>0&&Math.abs(P.vx)>Math.abs(target)&&(!ix||sign(ix)===sign(P.vx)))P.vx*=Math.pow(.3,dt);
    else P.vx+=clamp(target-P.vx,-accel,accel);
  }
  if(ix&&P.atkT<0&&!P.charging&&!P.sawOn)P.face=sign(ix);
  P.coyote=P.ground?.1:P.coyote-dt;
  if(P.ground)P.airJumps=S.airJump;
  if(In.jump){P.jbuf=.12;In.jump=false;}else P.jbuf-=dt;
  if(P.jbuf>0){
    const air=P.coyote<=0&&P.airJumps>0;
    if(P.coyote>0||air){
      if(air){P.airJumps--;ring(hooks.px(),P.y+56,28,'#7fffe0',.3,3);}
      P.vy=-S.jump;P.jbuf=0;P.coyote=0;AudioSys.play('jump');smoke(hooks.px(),P.y+54,4,'#8a8f86',7);
    }
  }
  const jumpHeld=In.keys.Space||In.keys.KeyW||In.keys.ArrowUp||In.jumpId!==null;
  if(lv('ghost')&&Math.abs(P.vx)>120&&P.ghostCd<=0&&G.enemies.some(e=>dist(hooks.px(),P.y+28,hooks.ex(e),hooks.ey(e))<220))spawnGhost();
  if(!forced){
    P.vy+=GRAV*(P.vy<0&&!jumpHeld&&!(P.liftT>0)?1.9:P.vy>0?S.gravity:1)*dt;P.vy=Math.min(P.vy,920*S.gravity);
  }
  if(P.accelT>0&&Math.abs(P.vx)>60&&Math.random()<.5)afterImage('#48ffd0',.28);
  for(const t of P.trail)t.a-=dt*2.4;P.trail=P.trail.filter(t=>t.a>0);
  P.kbx*=Math.pow(.002,dt);
  const wasGround=P.ground,fall=P.vy;
  if(P.plat&&P.plat.move)P.x+=P.plat.dx;
  moveBody(P,dt,P.dropT>0);
  if(P.ground&&!wasGround&&fall>260){
    P.land=.14;AudioSys.play('land');smoke(hooks.px(),P.y+56,5,'#8a8f86',8);
    if(S.fall&&fall>600){aoe(hooks.px(),P.y+54,70,S.atk/S.weapon.atk*.5,'#d8c8a0');}
    if(fall>860){const d=Math.round(S.maxHp*.05*(1-S.fall));if(d>0){P.hp=Math.max(1,P.hp-d);txt(hooks.px(),P.y,'落下 -'+d,'#ff9a7a',15);quake(8);}}
  }
  if(P.ground&&!P.plat&&solidAt(P.x-24,P.y+P.h+4)&&solidAt(P.x+P.w+24,P.y+P.h+4))P.safeX=P.x;
  if(P.ground)P.anim+=Math.abs(P.vx)*dt*.045;else P.anim+=dt*2;
  if(P.y>VH+60){
    const dmg=Math.round(S.maxHp*.1*(1-S.fall));P.hp-=dmg;P.x=P.safeX;P.y=GY-120;P.vx=P.vy=P.kbx=0;P.inv=1.5;AudioSys.play('hurt');txt(P.x,P.y,'-'+dmg,'#ff6b6b',22);
    if(P.hp<=0)killPlayer();
  }
  if(!P.dead){updateWeapon(dt);updateAttackAnim(dt);}
}
function healFx(v){
  const P=G.player;if(P.hp>=P.S.maxHp)return;heal(v,'#6dff8a');
  for(let i=0;i<10;i++)part({k:'glow',x:P.x+rnd(22),y:P.y+rnd(56),vx:0,vy:-40,r:6,color:'#6dff8a',life:.7});
}
function spawnGhost(){
  const P=G.player;P.ghostCd=3.2-.6*lv('ghost');
  G.ghosts.push({x:P.x,y:P.y,face:P.face,t:0,done:false,aim:P.face>0?0:Math.PI});
}

export {makePlayer, resetPlayerTimers, updatePlayer};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {spawnGhost});

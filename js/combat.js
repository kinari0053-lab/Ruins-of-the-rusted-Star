/* ダメージ・撃破・回復などの戦闘ルール */
import {hooks} from './core/store.js';
import {clamp, angDiff, sign, rnd, dist} from './core/util.js';
import {AudioSys} from './audio.js';
import {G} from './state.js';
import {txt, debris, part, screenFlash, glowP, ring, sparks, quake, smoke, bolt} from './effects.js';

/* ===== プレイヤーと戦闘 ===== */
const shoulder=P=>({x:P.x+P.w/2,y:P.y+18});
const lv=k=>(G.run&&G.run.abil[k])||0;
const shieldMax=()=>22*lv('shield');
/* 扇形と矩形の当たり判定（見た目の攻撃範囲と同じ） */
function sectorHits(cx,cy,R,aim,half,r){
  const test=(px_,py_)=>{const d=Math.hypot(px_-cx,py_-cy);return d<=R&&(half>=3.1||d<14||Math.abs(angDiff(Math.atan2(py_-cy,px_-cx),aim))<=half);};
  if(test(clamp(cx,r.x,r.x+r.w),clamp(cy,r.y,r.y+r.h)))return true;
  const nx=Math.max(2,Math.ceil(r.w/12)),ny=Math.max(2,Math.ceil(r.h/12));
  for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++)if(test(r.x+r.w*i/nx,r.y+r.h*j/ny))return true;
  return false;
}
/* 条件付き攻撃ボーナス（加算・最大+100%） */
function dynBonus(e){
  const P=G.player;let b=0;
  if(lv('combo'))b+=.02*lv('combo')*Math.min(8,P.combo);
  if(lv('streak'))b+=.05*lv('streak')*Math.min(5,P.streak);
  if(P.assassinT>0)b+=P.S.assassin;
  if(P.flowT>0)b+=.35;
  if(e&&e.metal&&lv('resonance'))b+=.15*lv('resonance');
  return Math.min(1,b);
}
const chance=p=>Math.random()<Math.min(.65,p*G.player.S.proc);
/* 攻撃が当たったとき
   o:{primary:直接攻撃, coef:発動係数, kb, ranged, pierceGuard, hx, hy, color, dir} */
function damageEnemy(e,dmg,o={}){
  if(e.dead||(G.intro>0&&e.boss)||e.invuln)return;
  const P=G.player,S=P.S,cx=hooks.ex(e),cy=hooks.ey(e),hx=o.hx??cx,hy=o.hy??cy,coef=o.coef??1,W_=S.weapon;
  let crit=false,guard=false,heavy=false;
  if(!o.dot)dmg*=1+dynBonus(e);
  if(e.broken>0)dmg*=1+.1*lv('break');
  if(o.primary){
    if(Math.random()<S.crit){crit=true;dmg*=S.critd;}
    if(lv('heavy')&&chance((.07+.05*lv('heavy'))*coef)){heavy=true;dmg*=1.5;}
    if(e.guard&&!o.pierceGuard&&!(e.broken>0)&&sign(hooks.px()-cx)===e.face&&Math.sin(P.aim)<.55){guard=true;dmg*=.25;}
  }
  dmg=Math.max(1,Math.round(dmg));e.hp-=dmg;e.seen=true;if(e.gate&&e.hp<e.gate)e.hp=e.gate;
  if(!o.dot)e.flash=.1;
  if(o.primary){
    const dir=o.dir??sign(cx-hooks.px());
    let kb=(o.kb??W_.kb)*(heavy?3:1)*(crit?1.4:1);
    e.kbx=dir*kb*330/e.mass;if(e.mass<=1.5&&!e.fly&&e.ground&&!guard&&kb>0)e.vy=-90*Math.min(2,kb)/e.mass;
    const hw=W_.heavy;
    G.hitstop=Math.max(G.hitstop,(heavy||hw?.09:crit?.08:.045)*Math.max(.15,coef));quake((heavy?11:hw?9:crit?8:3)*Math.max(.3,coef));
    sparks(hx,hy,Math.ceil((crit?24:11)*Math.max(.3,coef)),guard?'#fff':crit?'#fff3a0':W_.glow,crit?560:370,P.aim,crit?2.6:1.7);
    ring(hx,hy,(crit||heavy?52:28)*Math.max(.5,coef),heavy?'#ffcf80':crit?'#ffe27a':W_.glow,.22,crit?6:3);
    glowP(hx,hy,(crit?70:38)*Math.max(.5,coef),crit?'#ffe27a':W_.glow,.13);
    if(crit){screenFlash('#fff4c0',.14*coef);part({k:'cross',x:hx,y:hy,life:.2,color:'#fff6c8'});}
    if(heavy){txt(cx,e.y-24,'重撃','#ffcf80',17);debris(hx,hy,8,'#c8a070',360);AudioSys.play('hammer');}
    AudioSys.play(guard?'clang':crit?'crit':'hit');if(e.metal&&!guard&&Math.random()<.4*coef)AudioSys.play('clang');
  }
  if(coef>.3||crit||Math.random()<.45)txt(cx,e.y-4,guard?`GUARD ${dmg}`:crit?`${dmg}!`:`${dmg}`,o.color||(guard?'#9fb4b0':crit?'#ffe45e':'#f4fffb'),crit?27:guard?14:o.dot?13:18);
  if(o.primary)onHitProcs(e,hx,hy,coef,o);
  if(e.hp<=0&&!e.dead)killEnemy(e);
}
function onHitProcs(e,hx,hy,coef,o){
  const P=G.player,S=P.S,cx=hooks.ex(e),cy=hooks.ey(e),w=S.weapon,base=20*(1+Math.min(2,G.run.bonus.atk))*(w.slot?1:1),atk=Math.max(base,S.atk/w.atk); /* 武器倍率に依らない基準値 */
  P.combo=Math.min(8,P.combo+(coef>=.5?1:Math.random()<coef*2?1:0));P.comboT=1.6;
  if(w.elem==='fire')burn(e,atk*.28);
  if(lv('fire')){burn(e,atk*.22*lv('fire'));if(Math.random()<coef)sparks(hx,hy,7,'#ff7a2e',220);}
  if(lv('poison')){e.poison=e.poison&&e.poison.t>0?e.poison:{n:0,tick:.5,t:0};if(chance(coef))e.poison.n=Math.min(3,e.poison.n+1);e.poison.n=Math.max(1,e.poison.n);e.poison.t=4;e.poison.dmg=atk*.1*lv('poison')*.5;}
  if(lv('break')&&chance(coef*1.5)){if(!(e.broken>0))txt(cx,e.y-22,'破甲','#ff9a8a',14);e.broken=4;}
  if(w.elem==='thunder'&&chance(coef)){bolt(hx,hy-70,hx,hy,'#cfe0ff');chainLightning(e,2,atk*.4);}
  if(lv('bolt')&&chance((.1+.08*lv('bolt'))*coef)){bolt(cx+rnd(-30,30),0,cx,cy,'#a9c6ff');AudioSys.play('zap');screenFlash('#9bb8ff',.1);ring(cx,cy,50,'#a9c6ff',.25,4);damageEnemy(e,atk*.8,{color:'#a9c6ff'});chainLightning(e,1+lv('bolt'),atk*.55);}
  if(lv('blast')&&chance((.08+.07*lv('blast'))*coef)){aoe(hx,hy,74,atk*.7,'#ffb13d');smoke(hx,hy,5,'#5a4a40',14);AudioSys.play('boom');}
  if(lv('cycle')){
    P.cycle+=(8+2*lv('cycle'))*coef;
    if(P.cycle>=100){P.cycle=0;const q=shoulder(P);aoe(q.x,q.y,170,atk*(1.2+.8*lv('cycle')),'#70ffc0');P.energy=100;screenFlash('#70ffc0',.2);AudioSys.play('nova');txt(q.x,q.y-40,'循環解放','#70ffc0',18);}
  }
}
function burn(e,dmg){e.burn={n:3,t:.4,dmg:Math.max(dmg,e.burn?e.burn.dmg:0)};}
function chainLightning(from,n,dmg){
  let cur=from;const done=new Set([from]);
  for(let i=0;i<n;i++){
    let best=null,bd=230;for(const f of G.enemies){if(f.dead||done.has(f))continue;const d=dist(hooks.ex(cur),hooks.ey(cur),hooks.ex(f),hooks.ey(f));if(d<bd){bd=d;best=f;}}
    if(!best)break;done.add(best);bolt(hooks.ex(cur),hooks.ey(cur),hooks.ex(best),hooks.ey(best),'#8fb0ff');damageEnemy(best,dmg,{color:'#a9c6ff'});cur=best;
  }
}
function updateStatus(e,dt){
  e.broken=(e.broken||0)-dt;
  if(e.burn){e.burn.t-=dt;if(Math.random()<.4)part({k:'glow',x:e.x+rnd(e.w),y:e.y+rnd(e.h),vx:0,vy:-70,r:8,color:'#ff6a1f',life:.4});
    if(e.burn.t<=0){const b=e.burn;b.t=.4;b.n--;if(b.n<=0)e.burn=null;damageEnemy(e,b.dmg,{dot:true,color:'#ff9a4a'});}}
  if(e.poison&&e.poison.t>0&&!e.dead){const p=e.poison;p.t-=dt;p.tick-=dt;if(Math.random()<.2)part({k:'glow',x:e.x+rnd(e.w),y:e.y+rnd(e.h),vx:0,vy:-30,r:6,color:'#9ee83a',life:.5});
    if(p.tick<=0){p.tick=.5;damageEnemy(e,p.dmg*p.n,{dot:true,color:'#b8f060'});}if(p.t<=0)p.n=0;}
}
function aoe(x,y,r,dmg,color){
  ring(x,y,r,color,.35,7);glowP(x,y,r*1.1,color,.25);sparks(x,y,16,color,r*5);
  for(const f of G.enemies)if(!f.dead&&dist(x,y,clamp(x,f.x,f.x+f.w),clamp(y,f.y,f.y+f.h))<r)damageEnemy(f,dmg,{color});
}
function killEnemy(e){
  e.dead=true;e.tele=null;const P=G.player,cx=hooks.ex(e),cy=hooks.ey(e);
  G.run.kills++;
  if(lv('streak')){P.streak=Math.min(5,P.streak+1);P.streakT=4;if(P.streak>1)txt(P.x,P.y-20,`連続撃破 ${P.streak}`,'#ffa030',15);}
  if(e.boss){hooks.startBossDeath(e);return;}
  debris(cx,cy,e.metal?18:12,e.metal?'#b07a4a':'#6d8a63',320);sparks(cx,cy,28,e.metal?'#ffb45a':'#8dffb0',420);smoke(cx,cy,6,'#54615e',18);
  ring(cx,cy,70,'#ffffff',.25,4);quake(6);AudioSys.play('kill');G.hitstop=Math.max(G.hitstop,.06);
  if(lv('vamp')&&!P.dead){const v=4*lv('vamp');heal(v,'#ff6f8b');
    for(let i=0;i<8;i++){const t=rnd(.35,.6);part({k:'glow',x:cx,y:cy,vx:(hooks.px()-cx)/t,vy:(P.y+20-cy)/t,r:7,color:'#ff3d63',life:t});}}
  if(lv('explode'))G.hazards.push({shape:'boom',x:cx,y:cy,r:105,delay:.12,dmg:P.S.atk/P.S.weapon.atk*(.5+.3*lv('explode')),t:0,player:true});
}
function heal(v,color){const P=G.player;if(P.hp>=P.S.maxHp)return;P.hp=Math.min(P.S.maxHp,P.hp+v);txt(hooks.px(),P.y-8,'+'+Math.round(v),color);}
function hurtPlayer(dmg,fromX){
  const P=G.player,S=P.S;
  if(P.dead||G.clearT>0||G.finale>0)return false;
  if(P.inv>0){if(P.evT>0&&!P.perfDone)hooks.perfectDodge();return false;}
  if(hooks.tryParry())return true;
  let armor=S.armor;if(P.emergT>0)armor=Math.min(.82,1-(1-armor)*(1-(.18+.1*lv('emergency'))));
  dmg*=(1-armor)*S.vuln*(P.hasteT>0?1.2:1)*(S.weapon.guard&&P.atkT>=0?1-S.weapon.guard:1);
  const q=shoulder(P);
  if(S.reflect&&Math.random()<S.reflect){dmg*=.5;aoe(q.x,q.y,120,dmg*3+S.atk,'#d8f0ff');txt(q.x,q.y-46,'反射','#d8f0ff',17);AudioSys.play('clang');}
  dmg=Math.max(1,Math.round(dmg));
  P.shieldT=8;
  if(P.shield>0){const a=Math.min(P.shield,dmg);P.shield-=a;dmg-=a;ring(q.x,q.y+8,44,'#5ad8ff',.3,6);sparks(q.x,q.y,12,'#5ad8ff',260);AudioSys.play('shield');txt(q.x,P.y-20,`吸収 ${a}`,'#8fe4ff',15);
    if(dmg<=0){P.inv=.6;G.hitstop=Math.max(G.hitstop,.04);return true;}}
  P.hp-=dmg;P.inv=.85;P.hurtT=.25;const kr=1-S.kbres;P.kbx=sign(hooks.px()-fromX)*330*kr;P.vy=-220*kr;P.combo=0;
  G.hitstop=Math.max(G.hitstop,.08);quake(11);screenFlash('#ff2a2a',.26);AudioSys.play('hurt');
  txt(hooks.px(),P.y-6,'-'+dmg,'#ff6262',24);sparks(hooks.px(),P.y+24,16,'#ff7a6a',320);
  const atk=S.atk/S.weapon.atk;
  if(lv('counter')){aoe(q.x,q.y,135,atk*(.8+.6*lv('counter')),'#ffe066');for(const s of G.shots)if(dist(s.x,s.y,q.x,q.y)<150)s.dead=true;AudioSys.play('boom');}
  if(S.steamHit){aoe(q.x,q.y+10,115,atk*1.2,'#e8e0d0');smoke(q.x,q.y,16,'#f0ece0',20);AudioSys.play('steam');}
  if(lv('emergency')&&P.hp>0&&P.hp<S.maxHp*.35&&P.emergCd<=0){P.emergT=5;P.emergCd=15;txt(q.x,q.y-50,'緊急防御','#ffb0b0',18);AudioSys.play('shield');}
  if(P.hp<=0)killPlayer();
  return true;
}
function killPlayer(){
  const P=G.player;P.hp=0;P.dead=.01;P.vy=-320;P.sawOn=false;quake(18);G.hitstop=.25;screenFlash('#ff2a2a',.5);
  debris(hooks.px(),P.y+20,16,'#d9e6df');AudioSys.music(null);AudioSys.play('over');
}
/* ===== 攻撃 ===== */
function friend(o){if(G.friend.length>160)return;G.friend.push(Object.assign({life:1,r:6,pierce:0,g:0,coef:1,hit:new Map()},o));}
function deflect(cx,cy,R,aim,half,back=0){
  for(const s of G.shots){
    if(s.dead||s.k==='quake')continue;
    if(sectorHits(cx,cy,R,aim,half,{x:s.x-s.r,y:s.y-s.r,w:s.r*2,h:s.r*2})){s.dead=true;if(back){const v=Math.max(520,Math.hypot(s.vx,s.vy)*1.3);friend({k:'orb',x:s.x,y:s.y,vx:Math.cos(aim)*v,vy:Math.sin(aim)*v,life:1.2,dmg:back,r:Math.max(7,Math.min(14,s.r)),color:'#8fd0ff'});}sparks(s.x,s.y,10,'#ffe6a0',350);ring(s.x,s.y,24,'#fff',.2,3);AudioSys.play('clang');G.hitstop=Math.max(G.hitstop,.025);}
  }
}
/* 攻撃のたびに発動する能力（連射武器は間隔で制限） */
function onAttackProcs(coef){
  const P=G.player,S=P.S,c=shoulder(P),a=P.aim,atk=S.atk/S.weapon.atk;
  if(lv('whirl')&&P.whirlCd<=0){P.whirlCd=2.4-.4*lv('whirl');friend({k:'whirl',x:c.x,y:c.y,vx:Math.cos(a)*260,vy:Math.sin(a)*120,life:1.3,dmg:atk*(.2+.08*lv('whirl')),r:34,pierce:99});}
  if(lv('chase')&&P.chaseCd<=0){P.chaseCd=1.3-.2*lv('chase');friend({k:'orb',x:c.x-P.face*18,y:c.y-24,vx:Math.cos(a)*200,vy:Math.sin(a)*200-120,life:2,dmg:atk*(.25+.15*lv('chase')),r:7,seek:true,color:'#6ff5ff'});}
  if(lv('homing')&&P.homeCd<=0){P.homeCd=.45;if(chance(.15+.1*lv('homing'))){friend({k:'orb',x:c.x,y:c.y-10,vx:Math.cos(a-.8*P.face)*240,vy:Math.sin(a-.8*P.face)*240,life:2.2,dmg:atk*.6,r:7,seek:true,color:'#ff8ae0'});AudioSys.play('shot');}}
}
function swordWave(power){
  if(!lv('pierce'))return;const P=G.player,c=shoulder(P);
  friend({k:'wave',x:c.x,y:c.y,vx:Math.cos(P.aim)*640,vy:Math.sin(P.aim)*640,life:.55,dmg:P.S.atk/P.S.weapon.atk*(.3+.15*lv('pierce'))*power,r:26,a:P.aim,pierce:99,color:'#d9a6ff'});
}
/* ===== 味方の飛び道具・残像 ===== */
function nearestEnemy(x,y,max){
  let best=null,bd=max;for(const e of G.enemies){if(e.dead||(e.boss&&G.intro>0))continue;const d=dist(x,y,hooks.ex(e),hooks.ey(e));if(d<bd){bd=d;best=e;}}return best;
}

export {aoe, damageEnemy, deflect, friend, heal, hurtPlayer, killPlayer, lv, nearestEnemy, onAttackProcs,
  sectorHits, shieldMax, shoulder, swordWave, updateStatus};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {aoe, hurtPlayer, shieldMax});

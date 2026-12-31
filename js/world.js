/* 地形・移動・敵の弾と範囲攻撃・ギミック */
import {hooks} from './core/store.js';
import {GY, overlap, VH, dist, clamp, rnd, VW, TAU} from './core/util.js';
import {AudioSys} from './audio.js';
import {G} from './state.js';
import {sparks, part, quake, smoke, debris, glowP, ring} from './effects.js';

/* ===== 地形衝突 ===== */
function solidAt(x,y){for(const s of G.level.solids)if(x>=s.x&&x<=s.x+s.w&&y>=s.y&&y<=s.y+s.h)return true;return false;}
function floorBelow(x,y){
  let best=GY+400;
  for(const s of G.level.solids)if(x>=s.x&&x<=s.x+s.w&&s.y>=y-2&&s.y<best)best=s.y;
  for(const p of G.level.plats)if(x>=p.x&&x<=p.x+p.w&&p.y>=y-2&&p.y<best)best=p.y;
  return best;
}
function moveBody(b,dt,drop){
  const L=G.level;b.blocked=0;
  b.x+=(b.vx+(b.kbx||0))*dt;
  for(const s of L.solids)if(overlap(b,s)){
    if(b.x+b.w/2<s.x+s.w/2){b.x=s.x-b.w;b.blocked=1;}else{b.x=s.x+s.w;b.blocked=-1;}
  }
  if(b.x<0){b.x=0;b.blocked=-1;}if(b.x+b.w>L.w){b.x=L.w-b.w;b.blocked=1;}
  const prevBottom=b.y+b.h;
  b.y+=b.vy*dt;b.ground=false;b.plat=null;
  for(const s of L.solids)if(overlap(b,s)){
    if(b.vy>=0&&prevBottom<=s.y+14){b.y=s.y-b.h;b.vy=0;b.ground=true;}
    else if(b.vy<0){b.y=s.y+s.h;b.vy=0;}
  }
  if(b.vy>=0&&!drop)for(const p of L.plats){
    const bot=b.y+b.h;
    if(b.x+b.w>p.x&&b.x<p.x+p.w&&prevBottom<=p.y+6&&bot>=p.y){b.y=p.y-b.h;b.vy=0;b.ground=true;b.plat=p;}
  }
}
/* ===== 敵弾・範囲攻撃・ギミック ===== */
function shoot(x,y,ang,spd,dmg,o={}){
  if(G.shots.length>140)return;
  G.shots.push(Object.assign({k:'bullet',x,y,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,r:7,dmg,g:0,life:4,color:'#ff9a3c'},o));
}
function updateShots(dt){
  const P=G.player;
  for(const s of G.shots){
    if(s.dead)continue;
    if(s.home&&!hooks.updateHoming(s,dt)){s.a=(s.a||0)+dt*9;continue;}
    s.life-=dt;s.vy+=s.g*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.a=(s.a||0)+dt*9;
    if(Math.random()<.5)part({k:'glow',x:s.x,y:s.y,r:s.r*1.3,color:s.color,life:.18});
    if(hooks.shotHits(s)){
      if(hooks.hurtPlayer(s.dmg,s.x-s.vx*.05))s.dead=true;
    }
    if(s.bounce&&s.y>GY-s.r&&s.vy>0){s.y=GY-s.r;s.vy*=-.82;sparks(s.x,GY,5,s.color,220);}
    else if(s.k!=='wave'&&solidAt(s.x,s.y)){s.dead=true;sparks(s.x,s.y,6,s.color,200);}
    if(s.life<=0||s.x<-60||s.x>G.level.w+60||s.y>VH+60||s.y<-300)s.dead=true;
  }
  G.shots=G.shots.filter(s=>!s.dead);
}
/* 範囲攻撃: delay(予告) → active(判定) */
function hazard(h){h.t=0;h.active=h.active??.12;hooks.setupObject(h);G.hazards.push(h);return h;}
function updateHazards(dt){
  const P=G.player;
  for(const h of [...G.hazards]){
    h.t+=dt;
    if(h.t<h.delay){if(h.obj)hooks.updateObject(h);continue;}
    if(h.fake){h.fired=true;h.t=h.delay+h.active+1;h.onFire&&h.onFire(h);continue;}
    if(!h.fired){
      h.fired=true;
      if(h.player){hooks.aoe(h.x,h.y,h.r,h.dmg,'#ffb13d');debris(h.x,h.y,8,'#ffb13d');smoke(h.x,h.y,6,'#5a4a40',20);AudioSys.play('boom');quake(7);}
      else if(h.fx==='boom'){ring(h.x,h.y,h.r,h.color,.35,7);glowP(h.x,h.y,h.r*1.2,h.color,.25);debris(h.x,h.y,10,'#7a6a58');smoke(h.x,h.y,8,'#6a6560',20);sparks(h.x,h.y,16,h.color,420);AudioSys.play('boom');quake(8);}
      else if(h.fx==='steam'){AudioSys.play('steam');quake(3);}
      else if(h.fx==='beam'){AudioSys.play('zap');AudioSys.play('bossAtk');quake(7);}
      h.onFire&&h.onFire(h);
    }
    if(!h.player&&h.t<h.delay+h.active){
      const px=P.x+P.w/2,py=P.y+P.h/2;let hit=false;
      if(h.shape==='circle'){hit=dist(h.x,h.y,clamp(h.x,P.x,P.x+P.w),clamp(h.y,P.y,P.y+P.h))<h.r;}
      else if(h.shape==='rect')hit=overlap(P,h);
      else if(h.shape==='beam'){
        const dx=h.x2-h.x,dy=h.y2-h.y,len=dx*dx+dy*dy;
        for(const off of [8,28,48]){const qy=P.y+off,k=clamp(((px-h.x)*dx+(qy-h.y)*dy)/len,0,1);if(dist(px,qy,h.x+dx*k,h.y+dy*k)<h.width/2+8)hit=true;}
      }
      if(hit)hooks.hurtPlayer(h.dmg,h.shape==='rect'?h.x+h.w/2:h.shape==='beam'?px-P.face:h.x);
    }
  }
  G.hazards=G.hazards.filter(h=>h.t<h.delay+(h.player?0:h.active)||!h.fired);
}
function updateGimmicks(dt){
  const P=G.player,L=G.level,dmg=8+Math.round(G.stage*.8);
  for(const p of L.plats)if(p.move){const nx=p.bx+Math.sin(G.t*.9+p.p*TAU)*p.range;p.dx=nx-p.x;p.x=nx;}
  P.slow=1;
  if(G.clearT>0||G.intro>0||G.finale>0)return;
  for(const g of L.gims){
    if(g.type==='conveyor'){if(P.ground&&P.y+P.h>GY-4&&P.x+11>g.x&&P.x+11<g.x+g.w)P.x+=g.dir*80*dt;}
    else if(g.type==='vent'){
      const c=(G.t*.28+g.p)%1;g.warn=c>.55&&c<.75;g.on=c>=.75;
      if(g.on){
        if(Math.random()<.8)part({k:'smoke',x:g.x+rnd(-16,16),y:GY-6,vx:rnd(-20,20),vy:-rnd(250,480),life:.45,color:'#e8e2d4',s:16});
        if(overlap(P,{x:g.x-22,y:GY-160,w:44,h:160})){if(hooks.hurtPlayer(dmg,g.x))P.vy=-520;}
      }
    }else if(g.type==='pulse'){
      const c=(G.t*.22+g.p)%1;g.warn=c>.6&&c<.82;g.on=c>=.82;
      if(g.on&&overlap(P,{x:g.x,y:GY-16,w:g.w,h:18}))hooks.hurtPlayer(dmg,g.x+g.w/2);
    }else if(g.type==='bounce'){
      g.a=Math.max(0,g.a-dt*4);
      if(P.vy>=0&&overlap(P,{x:g.x-30,y:GY-18,w:60,h:18})){P.vy=-930;P.airJumps=P.S.airJump;g.a=1;AudioSys.play('jump');sparks(g.x,GY-18,14,'#9dff9a',260,-Math.PI/2,2);}
    }else if(g.type==='rocks'){
      g.t-=dt;if(g.t<=0){g.t=rnd(2.2,3.8);const x=P.x+rnd(-170,170),y=floorBelow(x,0);
        if(x>0&&x<L.w&&y<VH)hazard({shape:'circle',x,y:GY-14,r:38,delay:1.05,dmg,color:'#ffcc55',style:'fall',fx:'boom',rock:true});}
    }else if(g.type==='water'){
      if(P.y+P.h>GY-22&&P.x+11>g.x&&P.x+11<g.x+g.w){P.slow=.62;if(Math.abs(P.vx)>40&&Math.random()<dt*14)part({k:'glow',x:hooks.px(),y:GY-rnd(4,18),vx:rnd(-40,40),vy:-rnd(30,90),g:300,r:5,color:'#8fd8ff',life:.4});}
    }else if(g.type==='spores'){
      const c=(G.t*.2+g.p)%1;g.warn=c>.5&&c<.7;g.on=c>=.7;
      if(g.on){if(Math.random()<dt*30)part({k:'smoke',x:g.x+rnd(-70,70),y:GY-rnd(0,90),vx:rnd(-20,20),vy:-rnd(10,40),life:.9,color:'#a8d850',s:18});
        if(overlap(P,{x:g.x-70,y:GY-96,w:140,h:96}))hooks.hurtPlayer(dmg*.7,g.x);}
    }else if(g.type==='wind'){
      const c=(G.t*.13)%2;g.dir=c<1?-1:1;const k=c%1;g.warn=k>.35&&k<.52;g.on=k>=.52&&k<.92;
      if(g.on){P.x=clamp(P.x+g.dir*(P.ground?55:105)*(1-P.S.kbres*.5)*dt,0,L.w-P.w);
        if(Math.random()<dt*26)part({k:'spark',x:G.cam+rnd(VW),y:rnd(60,GY-20),vx:g.dir*rnd(500,800),vy:0,life:.4,color:'#d8f4ff',g:0});}
    }else if(g.type==='time'){
      const c=(G.t*.14+g.p)%1;g.on=c<.7;
      if(g.on&&dist(hooks.px(),hooks.py(),g.x,GY-70)<115){P.slow=.55;if(Math.random()<dt*8)part({k:'glow',x:hooks.px()+rnd(-24,24),y:hooks.py()+rnd(-30,30),vx:0,vy:0,r:8,color:'#c98cff',life:.6});}
    }else if(g.type==='laser'){
      const c=(G.t*.25+g.p)%1;g.warn=c>.5&&c<.7;g.on=c>=.7&&c<.92;
      if(g.on&&overlap(P,{x:g.x-6,y:GY-70,w:12,h:70}))hooks.hurtPlayer(dmg,g.x);
    }
  }
}

export {floorBelow, hazard, moveBody, shoot, solidAt, updateGimmicks, updateHazards, updateShots};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {solidAt});

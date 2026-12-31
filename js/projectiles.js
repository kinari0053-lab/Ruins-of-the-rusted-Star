/* 投擲物・落下物の当たり判定 */
import {DATA, hooks} from './core/store.js';
import {clamp, dist, lerp, TAU, overlap, angDiff} from './core/util.js';
import {AudioSys} from './audio.js';
import {G} from './state.js';

/* ===== 投擲物・落下物の共通判定 =====
   hazard({... obj:{kind,r,x0,y0,lob,g,ease}}) とするだけで、飛行中・落下中の物体に接触判定が付く。
   判定円の半径 obj.r は描画の大きさと同じ。着地後の爆発・衝撃波は hazard 側の判定が受け持つ。 */
const realX=()=>G.player.x+11, realY=()=>G.player.y+28;
function circleHitsPlayer(x,y,r){const P=G.player;return !P.dead&&dist(x,y,clamp(x,P.x,P.x+P.w),clamp(y,P.y,P.y+P.h))<r;}
const OBJ_R=DATA.config.objectRadius;
function setupObject(h){
  if(!h.obj&&(h.rock||h.bomb||h.feather))h.obj={kind:h.rock?'rock':h.bomb?'bomb':'feather',y0:h.from??-30};
  const o=h.obj;if(!o)return;
  o.r=o.r??OBJ_R[o.kind];o.x0=o.x0??h.x;o.y0=o.y0??-30;
}
function objPos(h,t){
  const o=h.obj,T=h.delay,k=clamp(t/T,0,1);
  if(o.lob){const tt=k*T,vy=(h.y-o.y0-.5*o.g*T*T)/T;return{x:lerp(o.x0,h.x,k),y:o.y0+vy*tt+.5*o.g*tt*tt};}
  return{x:lerp(o.x0,h.x,k),y:lerp(o.y0,h.y,Math.pow(k,o.ease||2))};
}
function updateObject(h){
  const o=h.obj,p=objPos(h,h.t);
  if(o.follow){const f=o.follow;f.x=f.tx=p.x;f.y=f.ty=p.y;f.hold=.3;}
  if(!h.objHit&&circleHitsPlayer(p.x,p.y,o.r)&&hooks.hurtPlayer(h.dmg,p.x))h.objHit=true;
}
function drawObject(c,h){
  const o=h.obj,p=objPos(h,h.t),r=o.r;
  /* これから通る軌道 */
  c.save();c.strokeStyle=h.color;c.globalAlpha=.4;c.lineWidth=1.5;c.setLineDash([3,8]);c.beginPath();
  for(let i=0;i<=10;i++){const q=objPos(h,lerp(h.t,h.delay,i/10));i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);}
  c.stroke();c.restore();
  if(o.kind==='hand')return; /* 手はボス側で描く */
  c.save();c.translate(p.x,p.y);hooks.glow(c,0,0,r*2.4,h.color,.75);
  if(o.kind==='rock'){c.rotate(h.t*6);hooks.plate(c,[[-15,-8],[0,-16],[15,-5],[10,13],[-11,12]],'#6a6258');}
  else if(o.kind==='bomb'){hooks.disc(c,0,0,r,'#3a3028');hooks.eye(c,0,0,3.4,Math.floor(G.t*10)%2?'#ff3b30':'#ffdd33');}
  else if(o.kind==='feather')hooks.plate(c,[[0,14],[-6,-4],[0,-19],[6,-4]],'#c8f8ff');
  else if(o.kind==='gear'){c.rotate(h.t*11);hooks.drawGear(c,0,0,r,0,'#7a5536','#ffd21f',9);}
  else if(o.kind==='core'){c.rotate(h.t*5);hooks.drawGear(c,0,0,r,0,'#2f5a54','#aefce8',8);hooks.disc(c,0,0,r*.45,'#48ffd0');}
  else{hooks.disc(c,0,0,r,o.kind==='acid'?'#7ac82a':'#a8d840');hooks.disc(c,-r*.25,-r*.25,r*.35,'#eaffb0',null);}
  c.strokeStyle=h.color;c.globalAlpha=.8;c.lineWidth=1.5;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
  c.restore();
}
/* 敵弾の接触判定（描画の大きさに合わせる） */
function shotHits(s){
  const P=G.player;
  if(s.k==='quake')return overlap(P,{x:s.x-18,y:s.y-15,w:36,h:32});
  return circleHitsPlayer(s.x,s.y,s.k==='saw'?s.r*1.1:s.r);
}
/* 追尾弾：溜め → 発射 → 追尾性能が徐々に落ちて直進 */
function updateHoming(s,dt){
  const h=s.home;h.t+=dt;
  if(h.t<h.delay){s.life+=dt;return false;}
  const L=G.lure||G.player,want=Math.atan2(L.y+28-s.y,L.x+11-s.x);
  if(!h.go){h.go=true;s.vx=Math.cos(want)*h.spd;s.vy=Math.sin(want)*h.spd;AudioSys.play('shot');}
  const k=Math.max(0,1-(h.t-h.delay)/h.dur),cur=Math.atan2(s.vy,s.vx),a=cur+clamp(angDiff(want,cur),-h.turn*k*dt,h.turn*k*dt);
  s.vx=Math.cos(a)*h.spd;s.vy=Math.sin(a)*h.spd;h.k=k;return true;
}

export {circleHitsPlayer, drawObject, realX, realY};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {setupObject, shotHits, updateHoming, updateObject});

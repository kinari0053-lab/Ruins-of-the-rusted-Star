/* 移動スキル */
import {DATA, hooks} from './core/store.js';
import {clamp, angDiff, dist, VH, GY, overlap, rnd, TAU, sign, lerp, VW} from './core/util.js';
import {AudioSys} from './audio.js';
import {G} from './state.js';
import {In} from './input.js';
import {part, glowP, ring, txt, screenFlash, smoke, sparks} from './effects.js';
import {solidAt} from './world.js';
import {lv, shoulder, aoe, nearestEnemy, damageEnemy} from './combat.js';

/* ===== 移動スキル（回避操作はすべてこの2枠で行う） ===== */
const SKILL=DATA.skills.skills;
/* 照準を使わないスキル（スマホは押した瞬間に発動） */
const NOAIM=new Set(DATA.skills.noAim);
/* 開始時に選べるのは、実際に体を動かすスキルのみ */
const STARTERS=DATA.skills.starters;
const skillKey=i=>In.touch?(i?'上のボタン':'下のボタン'):(i?'E':'Shift');
const skillKeyLong=i=>In.touch?(i?'2枠：上のスキルボタン':'1枠：下のスキルボタン'):(i?'2枠：Eキー':'1枠：Shift/K/右クリック');
const evadeExt=()=>.14*lv('evade');
const invText=id=>SKILL[id].inv?`${(SKILL[id].inv+evadeExt()).toFixed(2)}秒`:'なし（受け流し）';
const WIRE_RANGE=DATA.skills.wireRange;
const slv=id=>(G.run&&G.run.skills[id])||0;
const equipped=id=>G.run.slots.includes(id);
const skillCd=id=>SKILL[id].cd*(slv(id)>1?.75:1);
function resetSkillState(P){Object.assign(P,{skCd:{},wire:null,dashS:null,hasteT:0,warpT:0,flowT:0,stanceT:0,momT:0,evT:0,liftT:0,boostUsed:false,leapUsed:false,fxSpd:0,perfDone:true});G.decoy=null;G.lure=null;}
const aspdMul=()=>{const P=G.player;return 1+(P.flowT>0?.2:0)+(P.warpT>0?.25:0)+(P.hasteT>0?.2:0);};
const shuffled=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;};
/* 装備中のスキルは出さない。2枠が埋まった後だけ、装備中1つの強化を混ぜる */
function skillChoices(){
  const slots=G.run.slots,initial=!slots[0]&&!slots[1];
  const fresh=shuffled((initial?STARTERS:Object.keys(SKILL)).filter(id=>!slots.includes(id)));
  const up=slots[0]&&slots[1]?shuffled(slots.filter(id=>slv(id)<2)).slice(0,1):[];
  return shuffled(up.concat(fresh).slice(0,3)).map(id=>{const s=SKILL[id],u=equipped(id);
    return{type:'skill',id,r:s.r,upgrade:u,name:s.name+(u?' 強化':''),desc:u?'装備中のスキルをLv2にする。'+s.desc:s.desc,val:u?'再使用時間 -25%':`再使用 ${s.cd}秒<br>無敵 ${invText(id)}`};});
}
/* slot を指定すると、その枠のスキルと入れ替える */
function gainSkill(id,slot=null){
  const r=G.run;
  if(r.slots.includes(id)){r.skills[id]=2;return true;}
  let i=slot===null?r.slots.indexOf(null):slot;
  if(i<0)return false;
  if(r.slots[i])delete r.skills[r.slots[i]];
  r.slots[i]=id;r.skills[id]=1;return true;
}
function swapSlots(){const s=G.run.slots;if(s[0]&&s[1])s.reverse();}
/* ----- 照準 ----- */
function skillAim(i){
  const P=G.player,c=shoulder(P);
  if(In.skillAim[i]!==null)return In.skillAim[i];
  if(!In.touch)return Math.atan2(In.my-c.y,In.mx+G.cam-c.x);
  if(In.atk.id!==null&&Math.hypot(In.atk.x,In.atk.y)>.3)return Math.atan2(In.atk.y,In.atk.x);
  if(In.move.id!==null&&Math.hypot(In.move.x,In.move.y)>.35)return Math.atan2(In.move.y,In.move.x);
  return P.face>0?0:Math.PI;
}
function findAnchor(a){
  const P=G.player,c=shoulder(P),L=G.level;
  let ring_=null,best=.16;
  for(const q of L.anchors){const d=dist(c.x,c.y,q.x,q.y);if(d>WIRE_RANGE||d<40)continue;const off=Math.abs(angDiff(Math.atan2(q.y-c.y,q.x-c.x),a));if(off<best){best=off;ring_=q;}}
  if(ring_)return{x:ring_.x,y:ring_.y,tx:ring_.x,ty:ring_.y,kind:'ring'};
  const dx=Math.cos(a),dy=Math.sin(a);
  for(let d=34;d<=WIRE_RANGE;d+=6){
    const x=c.x+dx*d,y=c.y+dy*d;
    if(x<0||x>L.w||y<-40)break;
    for(const p of L.plats)if(p!==P.plat&&x>=p.x&&x<=p.x+p.w&&y>=p.y-7&&y<=p.y+13)return{x,y:p.y+4,tx:clamp(x,p.x+14,p.x+p.w-14),ty:p.y-48,kind:'plat'};
    for(const s of L.solids)if(x>=s.x&&x<=s.x+s.w&&y>=s.y&&y<=s.y+s.h){
      if(s.kind!=='block')return null;
      return{x,y,tx:clamp(x,s.x+10,s.x+s.w-10),ty:s.y-48,kind:'block'};
    }
  }
  return null;
}
/* タップで撃った時は、前方上側の一番近い対象を狙う */
function autoAnchor(){
  const P=G.player,c=shoulder(P);let best=null,bs=1e9;
  const cand=a=>{const q=findAnchor(a);if(!q)return;const s=dist(c.x,c.y,q.x,q.y)*(q.kind==='ring'?.7:1)+Math.abs(angDiff(a,P.face>0?-.8:-2.34))*140;if(s<bs){bs=s;best=q;}};
  for(let i=0;i<11;i++)cand(P.face>0?-.1-i*.15:Math.PI+.1+i*.15);
  return best;
}
const wireTarget=i=>In.touch&&In.skillAim[i]===null&&In.atk.id===null?autoAnchor():findAnchor(skillAim(i));
/* 移動先が地形に埋まらない位置を手前に向かって探す */
function safeSpot(a,max,min){
  const P=G.player,L=G.level;
  const free=(x,y)=>!L.solids.some(s=>overlap({x,y,w:P.w,h:P.h},s));
  for(let d=max;d>=min;d-=8){
    const x=clamp(P.x+Math.cos(a)*d,0,L.w-P.w);let y=Math.max(-30,P.y+Math.sin(a)*d);
    if(y+P.h>GY&&solidAt(x+P.w/2,GY+2))y=GY-P.h;
    if(y<VH-P.h&&free(x,y)&&dist(x,y,P.x,P.y)>=min)return{x,y};
  }
  return null;
}
/* 輪郭だけの残像 */
function afterImage(col,a=.55){const P=G.player;if(P.trail.length<40)P.trail.push({x:P.x,y:P.y,face:P.face,a,col});}
function burstAt(x,y,col){ring(x,y,42,col,.3,5);glowP(x,y,60,col,.2);for(let i=0;i<14;i++){const a=rnd(TAU),s=rnd(80,260);part({k:'glow',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,r:rnd(4,8),color:col,life:rnd(.2,.45)});}}
function sayNo(msg){txt(hooks.px(),G.player.y-12,msg,'#b8c8c4',14);AudioSys.play('nope');}
/* 移動入力の向き（なければ後ろ） */
function retreatDir(){
  let ix=(In.keys.KeyD||In.keys.ArrowRight?1:0)-(In.keys.KeyA||In.keys.ArrowLeft?1:0);
  if(In.move.id!==null&&Math.abs(In.move.x)>.22)ix=sign(In.move.x);
  return ix||-G.player.face;
}
function grantInv(t){const P=G.player,d=t+evadeExt();P.inv=Math.max(P.inv,d);P.evT=Math.max(P.evT,d);P.perfDone=false;}
/* 別の移動スキルを重ねた時は、前の移動を打ち切る */
function cancelMove(){const P=G.player;P.wire=null;P.dashS=null;P.momT=0;P.liftT=0;}
function useSkill(i){
  const id=G.run.slots[i];if(!id)return;
  const P=G.player,S=P.S;if((P.skCd[id]||0)>0)return;
  const c=shoulder(P),col=SKILL[id].col;
  let a=skillAim(i);
  if(id==='wire'){
    const q=wireTarget(i);if(!q){sayNo('届かない');return;}
    cancelMove();P.wire=Object.assign({t:0,v:420},q);AudioSys.play('wire');
  }else if(id==='warp'){
    const to=safeSpot(a,230,56);if(!to){sayNo('不発');return;}
    cancelMove();
    for(let k=0;k<5;k++){const t=k/5;P.trail.push({x:lerp(P.x,to.x,t),y:lerp(P.y,to.y,t),face:P.face,a:.25+t*.35,col});}
    burstAt(c.x,c.y+8,col);P.x=to.x;P.y=to.y;P.vy=Math.min(0,P.vy)*.3;P.vx*=.3;
    P.warpT=1.5;P.fxSpd=.25;burstAt(to.x+11,to.y+28,col);AudioSys.play('warp');
    const e=nearestEnemy(to.x+11,to.y+28,210);if(e)P.face=sign(hooks.ex(e)-(to.x+11));
  }else if(id==='dash'){
    cancelMove();
    const vy=P.ground&&Math.sin(a)>0?0:Math.sin(a)*1100;
    P.dashS={vx:Math.cos(a)*1100,vy,t:.18,hit:new Set()};P.face=sign(Math.cos(a))||P.face;burstAt(c.x,c.y+12,col);AudioSys.play('dash');
    for(let k=0;k<9;k++)part({k:'glow',x:c.x+rnd(-12,12),y:c.y+rnd(-10,34),vx:-Math.cos(a)*rnd(240,520),vy:-Math.sin(a)*rnd(240,520),r:rnd(2,4),color:'#ffe0c0',life:rnd(.15,.3)});
  }else if(id==='decoy'){
    const dir=retreatDir(),old={x:P.x,y:P.y,face:P.face},to=safeSpot(dir>0?0:Math.PI,150,30);
    cancelMove();
    G.decoy=Object.assign(old,{w:P.w,h:P.h,t:slv('decoy')>1?2.8:2.2});
    if(to){burstAt(c.x,c.y+8,col);P.x=to.x;P.y=to.y;P.vx=0;P.vy=Math.min(0,P.vy)*.3;}
    AudioSys.play('warp');
  }else if(id==='boost'){
    if(P.ground){sayNo('空中のみ');return;}if(P.boostUsed){sayNo('着地するまで使えない');return;}
    cancelMove();P.boostUsed=true;P.vx=Math.cos(a)*720;P.vy=Math.sin(a)*720-(Math.sin(a)>-.3?190:0);P.momT=.45;P.fxSpd=.3;
    burstAt(hooks.px(),P.y+50,col);smoke(hooks.px(),P.y+50,8,'#d8f4ff',12);AudioSys.play('dash');
  }else if(id==='leap'){
    if(!P.ground&&P.leapUsed){sayNo('着地するまで使えない');return;}
    cancelMove();P.leapUsed=!P.ground;
    aoe(hooks.px(),P.y+50,80,S.atk/S.weapon.atk*(slv('leap')>1?1:.7),col);smoke(hooks.px(),P.y+54,14,'#e8d8c8',14);
    P.vx=Math.cos(a)*430;P.vy=-820+Math.min(0,Math.sin(a))*120;P.ground=false;P.coyote=0;P.momT=.55;P.liftT=.45;P.fxSpd=.3;
    if(Math.abs(P.vx)>60)P.face=sign(P.vx);AudioSys.play('dash');AudioSys.play('jump');
  }else if(id==='haste'){
    P.hasteT=3;burstAt(c.x,c.y+8,col);screenFlash(col,.16);AudioSys.play('haste');
  }else if(id==='stance'){
    P.stanceT=.35+evadeExt()*.5;ring(c.x,c.y+8,40,col,.35,3);AudioSys.play('ready');
  }
  P.skCd[id]=skillCd(id);
  if(SKILL[id].inv)grantInv(SKILL[id].inv);
  /* 回避に連動していた装備・能力は、移動スキルの発動に連動する */
  if(S.assassin){P.assassinT=2.5;txt(hooks.px(),P.y-14,'影撃ち','#d0a8ff',14);}
  if(lv('evade'))ring(hooks.px(),P.y+28,34,'#c0fff0',.35,3);
  if(lv('ghost'))hooks.spawnGhost();
}
/* 見切り（ギリギリ回避・構え成功） */
function grantFlow(t){const P=G.player;P.flowT=Math.max(P.flowT,t);}
function perfectDodge(){
  const P=G.player;P.perfDone=true;
  for(let k=0;k<3;k++)P.trail.push({x:P.x-P.face*k*14,y:P.y,face:P.face,a:.7-k*.18,col:'#fff0a0'});
  burstAt(hooks.px(),P.y+28,'#fff0a0');txt(hooks.px(),P.y-20,'見切り！','#fff0a0',19);AudioSys.play('perfect');G.hitstop=Math.max(G.hitstop,.07);
  if(equipped('stance'))grantFlow(3);
}
function tryParry(){
  const P=G.player;if(!(P.stanceT>0))return false;
  P.stanceT=0;P.inv=.7;grantFlow(4);P.skCd.stance=1;
  const q=shoulder(P);burstAt(q.x,q.y+8,'#fff0a0');ring(q.x,q.y+8,70,'#ffffff',.3,6);txt(hooks.px(),P.y-20,'見切り成功','#fff0a0',20);
  AudioSys.play('perfect');AudioSys.play('clang');G.hitstop=.12;screenFlash('#fff6c0',.18);return true;
}
/* 毎フレーム。移動を支配しているときは true */
function updateSkills(dt){
  const P=G.player,S=P.S;
  for(const k in P.skCd)P.skCd[k]-=dt;
  for(const k of ['hasteT','warpT','flowT','momT','evT','liftT','fxSpd'])P[k]-=dt;
  if(P.stanceT>0){P.stanceT-=dt;if(P.stanceT<=0)P.cd=Math.max(P.cd,.35);}
  if(G.decoy){G.decoy.t-=dt;if(G.decoy.t<=0){burstAt(G.decoy.x+11,G.decoy.y+28,'#58ffd8');G.decoy=null;}}
  if(P.ground){P.boostUsed=false;P.leapUsed=false;}
  for(let i=0;i<2;i++)if(In.skill[i]){In.skill[i]=false;useSkill(i);In.skillAim[i]=null;}
  if(P.hasteT>0){P.fxSpd=Math.max(P.fxSpd,.05);if(Math.abs(P.vx)>60&&Math.random()<.5)afterImage('#c98cff',.3);}
  const w=P.wire;
  if(w){
    w.t+=dt;P.fxSpd=Math.max(P.fxSpd,.08);
    if(In.jump){In.jump=false;P.wire=null;P.vy=-S.jump*.9;P.momT=.45;AudioSys.play('jump');return false;}
    if(w.t<.07){P.vx*=.9;P.vy*=.9;return true;}
    const dx=w.tx-hooks.px(),dy=w.ty-(P.y+18),d=Math.hypot(dx,dy)||1;
    w.v=Math.min(1100,w.v+5200*dt);P.vx=dx/d*w.v;P.vy=dy/d*w.v;P.face=Math.abs(dx)>8?sign(dx):P.face;
    if(Math.random()<.7)afterImage('#ffd66b',.3);
    if(d<Math.max(30,w.v*dt*1.5)||w.t>.75||(w.t>.16&&(P.blocked||(P.ground&&dy>0)))){
      P.wire=null;P.momT=.45;P.airJumps=S.airJump;P.boostUsed=false;P.leapUsed=false;
      if(w.kind==='ring'){P.vx*=.55;P.vy=P.vy*.4-240;}else{P.vx*=.3;P.vy=-430;}
    }
    return true;
  }
  const d=P.dashS;
  if(d){
    d.t-=dt;P.vx=d.vx;P.vy=d.vy;P.fxSpd=Math.max(P.fxSpd,.1);afterImage('#ff9a5a',.4);
    for(const e of G.enemies)if(!e.dead&&!d.hit.has(e)&&overlap({x:P.x-8,y:P.y,w:P.w+16,h:P.h},e)){d.hit.add(e);damageEnemy(e,S.atk/S.weapon.atk*(slv('dash')>1?1.3:.9),{color:'#ff9a5a',hx:hooks.px(),hy:P.y+28});sparks(hooks.px(),P.y+28,14,'#ffb45a',360);AudioSys.play('slash');}
    if(d.t<=0){P.dashS=null;P.vx*=.4;P.vy*=.3;P.momT=.15;}
    return true;
  }
  return false;
}
/* ----- 描画 ----- */
function drawAnchors(c){
  if(!equipped('wire'))return;
  for(const q of G.level.anchors){
    if(q.x<G.cam-30||q.x>G.cam+VW+30)continue;
    c.strokeStyle='#5a4632';c.lineWidth=2;c.beginPath();c.moveTo(q.x,q.y-10);c.lineTo(q.x,q.y-34);c.stroke();
    c.strokeStyle='#d9a066';c.lineWidth=4;c.beginPath();c.arc(q.x,q.y,10,0,TAU);c.stroke();hooks.glow(c,q.x,q.y,16,'#ffd66b',.6);
  }
}
function drawSkillFx(c){
  const P=G.player;if(P.dead||G.intro>0)return;
  const q=shoulder(P);
  const wi=G.run.slots.indexOf('wire');
  if(wi>=0&&!P.wire&&G.state==='play'){
    const ready=!((P.skCd.wire||0)>0),dragging=In.skillPtr[wi]!==null;
    const t=wireTarget(wi);
    if(t){c.save();c.strokeStyle='#ffd66b';c.globalAlpha=ready?(dragging?.95:.7):.25;c.lineWidth=2;
      c.translate(t.x,t.y);c.rotate(G.t*2);for(let k=0;k<4;k++){c.rotate(Math.PI/2);c.beginPath();c.moveTo(15,6);c.lineTo(15,15);c.lineTo(6,15);c.stroke();}c.restore();
      if(dragging||!In.touch){c.save();c.strokeStyle='#ffd66b';c.globalAlpha=.3;c.setLineDash([3,9]);c.beginPath();c.moveTo(q.x,q.y);c.lineTo(t.x,t.y);c.stroke();c.restore();}}
  }
  for(let i=0;i<2;i++){const id=G.run.slots[i];if(!id||!In.skillPtr[i]||NOAIM.has(id)||id==='wire'||In.skillAim[i]===null)continue;
    hooks.dashLine(c,q.x,q.y+8,In.skillAim[i],id==='warp'?230:180,SKILL[id].col,.8);
    if(id==='warp'){const s=safeSpot(In.skillAim[i],230,56);if(s){c.strokeStyle=SKILL[id].col;c.lineWidth=1.5;c.strokeRect(s.x,s.y,P.w,P.h);}}}
  if(P.wire){const w=P.wire,k=clamp(w.t/.07,0,1),x=lerp(q.x,w.x,k),y=lerp(q.y,w.y,k);
    c.strokeStyle='#05100f';c.lineWidth=4;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(x,y);c.stroke();
    c.strokeStyle='#ffe6a0';c.lineWidth=1.8;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(x,y);c.stroke();
    hooks.disc(c,x,y,4,'#ffd66b');hooks.glow(c,x,y,18,'#ffd66b',.9);}
  if(P.stanceT>0){c.strokeStyle='#fff0a0';c.lineWidth=3;c.beginPath();c.arc(q.x,q.y+10,30,0,TAU);c.stroke();hooks.glow(c,q.x,q.y+10,44,'#fff0a0',.5);}
  if(P.flowT>0)hooks.glow(c,q.x,q.y+10,44,'#fff0a0',.35);
  if(P.warpT>0)hooks.glow(c,q.x,q.y+10,36,'#8fb8ff',.35);
}
function drawDecoy(c){
  const d=G.decoy;if(!d)return;
  c.globalAlpha=.45+.2*Math.sin(G.t*14);
  hooks.drawStick(c,d.x+11,d.y+56,d.face,Object.assign(hooks.playerPose(),{color:'#58ffd8',atk:null,run:0,air:false,charging:false,sawOn:false}));
  c.globalAlpha=1;hooks.glow(c,d.x+11,d.y+28,40,'#58ffd8',.5);
}
/* 高速移動中の集中線（画面端だけに描き、予兆は隠さない） */
function drawSpeedLines(c){
  const P=G.player;if(!(P.fxSpd>0)||P.dead)return;
  c.save();c.strokeStyle=P.hasteT>0?'#d8b8ff':'#d8fff4';c.globalAlpha=.22;c.lineWidth=1.5;
  for(let i=0;i<14;i++){const top=i%2,y=top?rnd(70,150):rnd(VH-70,VH-12),x=i%4<2?rnd(0,200):rnd(VW-260,VW-60);c.beginPath();c.moveTo(x,y);c.lineTo(x+rnd(50,110),y);c.stroke();}
  c.restore();
}
function drawSkillIcon(c,id,x,y,s){
  const col=SKILL[id].col;c.save();c.translate(x,y);c.scale(s/32,s/32);
  hooks.glow(c,0,0,15,col,.45);c.strokeStyle=col;c.fillStyle=col;c.lineWidth=2.6;c.lineCap='round';c.lineJoin='round';
  const L=(...p)=>{c.beginPath();p.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.stroke();};
  if(id==='wire'){L([-11,11],[6,-6]);c.beginPath();c.arc(8,-8,5,0,TAU);c.stroke();L([-12,5],[-11,12],[-5,12]);}
  else if(id==='warp'){c.beginPath();c.ellipse(-7,0,4,10,0,0,TAU);c.stroke();c.beginPath();c.ellipse(8,0,4,10,0,0,TAU);c.stroke();c.setLineDash([2,4]);L([-4,0],[5,0]);}
  else if(id==='dash'){L([-2,-9],[9,0],[-2,9]);L([-12,-6],[-5,-6]);L([-13,0],[1,0]);L([-12,6],[-5,6]);}
  else if(id==='decoy'){c.globalAlpha=.4;c.beginPath();c.arc(-6,-7,4,0,TAU);c.fill();L([-6,-2],[-6,6],[-10,12]);c.globalAlpha=1;c.beginPath();c.arc(6,-7,4,0,TAU);c.fill();L([6,-2],[6,6],[2,12]);L([6,6],[10,12]);}
  else if(id==='boost'){L([-9,1],[0,-10],[9,1]);L([-9,9],[0,-2],[9,9]);L([0,6],[0,13]);}
  else if(id==='leap'){L([-8,-4],[0,-13],[8,-4]);L([0,-11],[0,3]);c.beginPath();c.arc(-7,9,4,0,TAU);c.arc(1,11,4,0,TAU);c.arc(8,8,3,0,TAU);c.stroke();}
  else if(id==='haste'){c.beginPath();c.arc(0,0,11,0,TAU);c.stroke();L([0,-6],[0,0],[5,3]);L([-14,-8],[-10,-11]);}
  else{c.beginPath();c.moveTo(-12,0);c.quadraticCurveTo(0,-11,12,0);c.quadraticCurveTo(0,11,-12,0);c.stroke();c.beginPath();c.arc(0,0,3.5,0,TAU);c.fill();}
  c.restore();
}
/* HUD：クールタイム表示（PCは左下、スマホは専用ボタン） */
function skillReadyRatio(id){const t=G.player.skCd[id]||0;return t<=0?1:1-t/skillCd(id);}
function drawSkillButton(c,x,y,r,i,a=1){
  const id=G.run.slots[i],k=skillReadyRatio(id),t=G.player.skCd[id]||0,blocked=(id==='boost'&&(G.player.ground||G.player.boostUsed))||(id==='leap'&&!G.player.ground&&G.player.leapUsed);
  c.save();c.globalAlpha=Math.min(1,(In.skillPtr[i]?1:.85)*a);c.fillStyle='rgba(8,20,20,.75)';c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  c.globalAlpha=Math.min(1,(k<1||blocked?.35:1)*a);drawSkillIcon(c,id,x,y,r*1.35);c.globalAlpha=Math.min(1,a);
  if(k<1){c.fillStyle='rgba(0,0,0,.6)';c.beginPath();c.moveTo(x,y);c.arc(x,y,r,-Math.PI/2+k*TAU,Math.PI*1.5);c.fill();}
  c.strokeStyle=k<1||blocked?'#6a7a76':SKILL[id].col;c.lineWidth=2.5;c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();
  if(t>0)hooks.text(c,t>=1?Math.ceil(t):t.toFixed(1),x,y+r*.25,r*.65,'#fff','center');
  c.restore();
}
function drawSkillHUD(c){
  if(In.touch)return;
  let x=72;
  for(let i=0;i<2;i++){const id=G.run.slots[i];if(!id)continue;
    drawSkillButton(c,x,VH-42,22,i);hooks.text(c,`${i?'E':'Shift'} ${SKILL[id].name}`,x,VH-8,11,'#f0d9ae','center');x+=150;}
}

export {SKILL, afterImage, aspdMul, burstAt, drawAnchors, drawDecoy, drawSkillButton, drawSkillFx,
  drawSkillHUD, drawSkillIcon, drawSpeedLines, equipped, gainSkill, invText, resetSkillState,
  skillCd, skillChoices, skillKeyLong, slv, swapSlots, updateSkills};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {NOAIM, perfectDodge, tryParry});

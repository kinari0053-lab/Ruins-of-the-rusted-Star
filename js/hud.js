/* ゲーム画面の HUD とタッチボタン描画 */
import {hooks} from './core/store.js';
import {TAU, clamp, VW, VH, GY, rnd} from './core/util.js';
import {View, canvas, ctx} from './view.js';
import {G} from './state.js';
import {touchLayout} from './layout.js';
import {In} from './input.js';
import {SLOT_NAME, EQUIP, RARITY, isRanged} from './equipment.js';
import {lv} from './combat.js';
import {SKILL, drawSkillButton, drawSkillHUD, drawSpeedLines, drawSkillFx, drawDecoy, drawAnchors} from './skills.js';
import {ey, ex, FOE, px} from './enemies.js';
import {drawIcon} from './render/icons.js';
import {glow, drawVignette, drawPlatform, Scene, drawForeground, drawBackground} from './render/scenery.js';
import {drawPlayer, drawAttackRange} from './render/actors.js';
import {drawEnemy} from './render/foes.js';
import {drawParts, drawShots, drawHazards, drawTeleFor, drawGimmicks} from './render/fx.js';

/* ===== HUD ===== */
const FONT='"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif';
function brassBox(c,x,y,w,h){
  c.fillStyle='rgba(7,14,15,.74)';c.strokeStyle='#8a5a32';c.lineWidth=2;
  c.beginPath();c.moveTo(x+9,y);c.lineTo(x+w-9,y);c.lineTo(x+w,y+9);c.lineTo(x+w,y+h-9);c.lineTo(x+w-9,y+h);c.lineTo(x+9,y+h);c.lineTo(x,y+h-9);c.lineTo(x,y+9);c.closePath();c.fill();c.stroke();
  c.fillStyle='#d9a066';for(const [dx,dy] of [[8,6],[w-8,6],[8,h-6],[w-8,h-6]]){c.beginPath();c.arc(x+dx,y+dy,1.8,0,TAU);c.fill();}
}
function text(c,s,x,y,size,color,align='left'){c.font=`bold ${size}px ${FONT}`;c.textAlign=align;c.textBaseline='alphabetic';c.lineWidth=3;c.strokeStyle='rgba(0,0,0,.8)';c.strokeText(s,x,y);c.fillStyle=color;c.fillText(s,x,y);}
function drawHUD(c){
  const P=G.player,S=P.S,run=G.run;
  const hs=View.s<.85?1.22:1;c.save();c.scale(hs,hs); /* 小画面では左HUDを拡大 */
  brassBox(c,10,8,262,58);
  text(c,'HP',20,29,14,'#ffb89a');
  c.fillStyle='#190b0b';c.fillRect(46,17,214,14);
  const k=clamp(P.hp/S.maxHp,0,1),g=c.createLinearGradient(0,17,0,31);g.addColorStop(0,k<.3?'#ff8a6a':'#7dffd0');g.addColorStop(1,k<.3?'#a81e1e':'#128a6a');
  c.fillStyle=g;c.fillRect(46,17,214*k,14);
  c.fillStyle='rgba(0,0,0,.35)';for(let i=1;i<10;i++)c.fillRect(46+i*21.4,17,1,14);
  c.strokeStyle='#b9783f';c.lineWidth=1.5;c.strokeRect(46,17,214,14);
  text(c,`${Math.ceil(P.hp)} / ${S.maxHp}`,153,29,12,'#fff','center');
  text(c,`第${G.stage}層`,20,54,15,'#f0d9ae');text(c,`攻撃力 ${Math.round(S.atk)}${S.weapon.pellets?'×'+S.weapon.pellets:''}`,92,54,14,'#8ff5d8');
  text(c,`会心 ${Math.round(S.crit*100)}%`,190,54,12,'#ffe45e');
  if(P.shield>0){c.fillStyle='rgba(110,215,255,.85)';c.fillRect(46,29,214*clamp(P.shield/S.maxHp,0,1),3);}
  let x=10;
  for(const slot of ['weapon','head','body','boots']){
    brassBox(c,x,72,40,40);const id=run.equip[slot];
    if(id){drawIcon(c,'equip',id,x+20,92,34);c.fillStyle=RARITY[EQUIP[id].r].color;c.fillRect(x+8,108,24,2);}
    else text(c,SLOT_NAME[slot],x+20,97,12,'#5d7670','center');
    x+=44;
  }
  drawWeaponGauge(c,186,72,86,40);
  const ids=Object.keys(run.abil),small=ids.length>12,sz=small?24:32,per=small?10:5;
  ids.forEach((id,i)=>{
    const ax=10+(i%per)*(sz+3),ay=118+Math.floor(i/per)*(sz+3);
    brassBox(c,ax,ay,sz,sz);drawIcon(c,'abil',id,ax+sz/2,ay+sz/2,sz-4);
    if(run.abil[id]>1)text(c,run.abil[id],ax+sz-1,ay+sz,small?9:11,'#fff','right');
  });
  const buffs=[];if(P.combo>1&&lv('combo'))buffs.push(`連撃 ${P.combo}`);if(P.streak>0&&lv('streak'))buffs.push(`撃破 ${P.streak}`);if(P.assassinT>0)buffs.push('影撃ち');if(P.accelT>0)buffs.push('加速');if(P.emergT>0)buffs.push('緊急防御');if(P.slow<1)buffs.push('鈍足');
  if(buffs.length)text(c,buffs.join('　'),12,118+Math.ceil(ids.length/per)*(sz+3)+14,12,'#ffd98a');
  c.restore();
  if(G.boss&&G.intro<=0){
    const e=G.boss,bw=hs>1?400:440,bx=(VW-bw)/2+(hs>1?80:40),by=38,r=clamp(e.hp/e.maxHp,0,1);
    text(c,FOE[e.type].name,bx+bw/2,by-9,17,'#ffd9b0','center');
    brassBox(c,bx-10,by-3,bw+20,22);c.fillStyle='#1a0808';c.fillRect(bx,by+2,bw,12);
    e.lag=Math.max(r,(e.lag??1)-.004);c.fillStyle='#ffe0a0';c.fillRect(bx,by+2,bw*e.lag,12);
    const g2=c.createLinearGradient(bx,0,bx+bw,0);g2.addColorStop(0,'#8a1420');g2.addColorStop(1,'#ff6a3a');c.fillStyle=g2;c.fillRect(bx,by+2,bw*r,12);
    c.fillStyle='#d9a066';for(const m of e.ph?[.25,.5,.75]:[.33,.66])c.fillRect(bx+bw*m,by,2,16);
    text(c,`${Math.ceil(r*100)}%${e.ph?`　${e.ph<4?`第${e.ph}段階`:'最終段階'}`:''}`,bx+bw+4,by+32,12,e.ph===4?'#ff8a6a':'#f0d9ae','right');
    const bsx=ex(e)-G.cam;
    if(e.dying===undefined&&(bsx<0||bsx>VW)){const d=bsx<0?-1:1,ax=d<0?22:VW-22,ay=clamp(ey(e),150,400);c.fillStyle='#ff6a4a';c.globalAlpha=.65+.3*Math.sin(G.t*8);c.beginPath();c.moveTo(ax+d*13,ay);c.lineTo(ax-d*8,ay-13);c.lineTo(ax-d*8,ay+13);c.fill();c.globalAlpha=1;}
  }else if(!G.boss&&G.enemies.length){
    brassBox(c,VW/2-62,10,124,28);text(c,`残る敵  ${G.enemies.length}`,VW/2,30,15,'#f0d9ae','center');
    for(const e of G.enemies){const sx=ex(e)-G.cam;if(sx>0&&sx<VW)continue;const d=sx<0?-1:1,ax=d<0?18:VW-18,ay=clamp(ey(e),170,420);
      c.fillStyle='#ff6a4a';c.globalAlpha=.6+.3*Math.sin(G.t*6);c.beginPath();c.moveTo(ax+d*10,ay);c.lineTo(ax-d*6,ay-9);c.lineTo(ax-d*6,ay+9);c.fill();c.globalAlpha=1;}
  }
}
function bar(c,x,y,w,h,k,col){c.fillStyle='rgba(0,0,0,.75)';c.fillRect(x-1,y-1,w+2,h+2);c.fillStyle=col;c.fillRect(x,y,w*clamp(k,0,1),h);}
/* 武器の状態（弾数・燃料・冷却・蒸気圧・チャージ・エネルギー） */
function weaponState(){
  const P=G.player,w=P.S.weapon;
  if(w.fuel)return P.heat>0?{label:'冷却中',val:`${P.heat.toFixed(1)}秒`,k:1-P.heat/w.cool,col:'#8fb0b8',alert:true}:{label:P.sawOn?'稼働中':'燃料',val:`${P.fuel.toFixed(1)}秒`,k:P.fuel/w.fuel,col:P.fuel<1?'#ff5a3a':'#ffb040'};
  if(w.mag)return P.reload>0?{label:'装填中',val:`${P.reload.toFixed(1)}秒`,k:1-P.reload/P.reloadMax,col:'#8fb0b8'}:{label:'残弾',val:`${P.ammo}/${w.mag}`,k:P.ammo/w.mag,col:w.glow};
  if(w.cost)return{label:P.charging?'充填':'エネルギー',val:`${Math.floor(P.energy)}`,k:P.charging?P.charge:P.energy/100,col:P.energy<w.cost*.6?'#ff6a5a':w.glow};
  if(w.kind==='steam')return{label:P.pressure>=100?'解放可':'蒸気圧',val:`${Math.floor(P.pressure)}%`,k:P.pressure/100,col:P.pressure>=100?'#fff0a0':'#ff8a3c'};
  if(w.charge)return{label:P.charging?'圧縮中':'長押しで溜め',val:P.charging?`${Math.round(P.charge*100)}%`:'',k:P.charge,col:w.glow};
  return null;
}
function drawWeaponGauge(c,x,y,w,h){
  const P=G.player,st=weaponState(),cy=lv('cycle');
  if(st){brassBox(c,x,y,w,h);text(c,st.label,x+7,y+15,11,st.alert&&Math.floor(G.t*6)%2?'#ff8a5a':'#f0d9ae');text(c,st.val,x+w-6,y+28,11,'#fff','right');bar(c,x+7,y+31,w-14,5,st.k,st.col);}
  if(cy){const oy=st?y+h+1:y+h-8;bar(c,x+7,oy-1,w-14,4,P.cycle/100,'#70ffc0');}
}
/* 主人公の頭上にも武器の状態を出す */
function drawPlayerGauge(c){
  const P=G.player;if(P.dead)return;
  const w=P.S.weapon,st=weaponState();if(!st)return;
  const show=w.kind==='saw'?P.sawOn||P.heat>0||P.fuel<w.fuel-.05:P.charging||P.reload>0||(w.kind==='steam'&&P.pressure>0);
  if(!show)return;
  const x=px()-24,y=P.y-17;bar(c,x,y,48,5,st.k,st.col);
  if(w.kind==='saw'){text(c,P.heat>0?'冷却中':P.sawOn?'稼働':'回復',px(),y-4,11,P.heat>0?'#ff9a7a':'#ffe0a0','center');}
}
function drawOverlay(c){
  if(G.intro>0&&G.boss){
    const e=G.boss,k=Math.min(1,(3.2-G.intro)*3,G.intro*3);
    c.fillStyle='#000';c.fillRect(0,0,VW,54*k);c.fillRect(0,VH-54*k,VW,54*k);
    c.globalAlpha=clamp(k,0,1);c.fillStyle='rgba(0,0,0,.5)';c.fillRect(0,130,VW,100);c.fillStyle='#b9783f';c.fillRect(0,130,VW,2);c.fillRect(0,228,VW,2);
    text(c,'WARNING',VW/2,154,15,Math.floor(G.t*6)%2?'#ff5a4a':'#ffb45a','center');
    text(c,FOE[e.type].name,VW/2,192,34,'#ffe6c0','center');text(c,FOE[e.type].sub,VW/2,218,14,'#7fe8cf','center');c.globalAlpha=1;
  }else if(G.banner){
    const b=G.banner,a=clamp(Math.min(b.t*2,1),0,1);c.globalAlpha=a;
    const g=c.createLinearGradient(0,0,VW,0);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.5,'rgba(0,10,10,.75)');g.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=g;c.fillRect(0,150,VW,90);text(c,b.text,VW/2,192,34,'#f6e3bd','center');text(c,b.sub,VW/2,223,17,'#7fe8cf','center');c.globalAlpha=1;
  }
  if(G.finale>0&&G.boss&&G.boss.dying>3){
    const k=clamp((G.boss.dying-3)/2,0,1),x=ex(G.boss)-G.cam;c.globalCompositeOperation='lighter';
    const w=20+k*300,g=c.createLinearGradient(x-w,0,x+w,0);g.addColorStop(0,'rgba(80,255,210,0)');g.addColorStop(.5,`rgba(220,255,245,${.75*(1-k*.4)})`);g.addColorStop(1,'rgba(80,255,210,0)');
    c.fillStyle=g;c.fillRect(x-w,0,w*2,VH);c.globalCompositeOperation='source-over';
  }
}
function drawTouch(c){
  if(!In.touch||G.state!=='play')return;
  const L=touchLayout();
  const stick=(s,home,label,col)=>{
    const on=s.id!==null,x=on?s.ox:home.x,y=on?s.oy:home.y,R=home.r;
    c.globalAlpha=Math.min(1,(on?.75:.38)*home.a);c.fillStyle='rgba(8,20,20,.55)';c.beginPath();c.arc(x,y,R,0,TAU);c.fill();c.strokeStyle=col;c.lineWidth=2.5;c.stroke();
    const kx=x+(on?s.x*R:0),ky=y+(on?s.y*R:0);c.fillStyle=col;c.beginPath();c.arc(kx,ky,R*.42,0,TAU);c.fill();
    c.fillStyle='#06100f';c.font=`bold ${15*L.k*home.s}px ${FONT}`;c.textAlign='center';c.textBaseline='middle';c.fillText(label,kx,ky);
    if(on&&s===In.atk&&Math.hypot(s.x,s.y)>.3){const a=Math.atan2(s.y,s.x),w=G.player.S.weapon,h=isRanged(w)?.12:w.kind==='spin'?Math.PI:Math.min(Math.PI,G.player.S.arc/2);c.strokeStyle=col;c.lineWidth=5;c.beginPath();c.arc(x,y,R+7,a-h,a+h);c.stroke();}
    c.globalAlpha=1;
  };
  stick(In.move,L.moveHome,'移動','#7fe8cf');stick(In.atk,L.atkHome,'攻撃','#ffb46a');
  for(const [b,label,on,dim] of [[L.jump,'跳',In.jumpId!==null,false]]){
    c.globalAlpha=Math.min(1,(on?.9:dim?.28:.55)*b.a);c.fillStyle=on?'#2a7a64':'rgba(8,20,20,.7)';c.beginPath();c.arc(b.x,b.y,b.r,0,TAU);c.fill();c.strokeStyle='#d9a066';c.lineWidth=2.5;c.stroke();
    c.fillStyle='#f4e2bd';c.font=`bold ${b.r*.8}px ${FONT}`;c.textAlign='center';c.textBaseline='middle';c.fillText(label,b.x,b.y+1);c.globalAlpha=1;
  }
  c.textBaseline='alphabetic';
  [L.skillA,L.skillB].forEach((b,i)=>{
    if(!G.run.slots[i])return;
    drawSkillButton(c,b.x,b.y,b.r,i,b.a);
    const p=In.skillPtr[i];
    if(p&&In.skillAim[i]!==null){const a=In.skillAim[i];c.strokeStyle=SKILL[G.run.slots[i]].col;c.lineWidth=5;c.beginPath();c.arc(b.x,b.y,b.r+9,a-.35,a+.35);c.stroke();}
  });
}
/* ===== 画面描画 ===== */
function render(){
  const c=ctx,d=View.dpr;
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#030607';c.fillRect(0,0,canvas.width,canvas.height);
  c.save();c.setTransform(d*View.s,0,0,d*View.s,d*View.ox,d*View.oy);
  c.beginPath();c.rect(0,0,VW,VH);c.clip();
  if(!G.level){c.restore();return;}
  const inGame=!['title','help','clear','codex'].includes(G.state);
  const cam=inGame?G.cam:(Math.sin(G.t*.07)*.5+.5)*(G.level.w-VW);
  const sh=G.state==='play'?G.shake:0,sx=rnd(-sh,sh),sy=rnd(-sh,sh);
  c.save();c.translate(sx*.4,sy*.4);drawBackground(c,cam,G.t);c.restore();
  if(inGame){c.fillStyle='rgba(1,6,10,.22)';c.fillRect(0,0,VW,VH);} /* 背景を一段沈めて敵を際立たせる */
  drawForeground(c,cam,G.t);
  c.save();c.translate(-Math.round(cam)+sx,sy);
  c.drawImage(Scene.terrain,0,0);
  for(const p of G.level.plats)drawPlatform(c,p);
  drawGimmicks(c);
  if(inGame){
    drawAnchors(c);
    drawParts(c,true);
    for(const e of G.enemies)drawTeleFor(c,e);
    for(const e of G.enemies){
      if(e.boss&&G.intro>0){const k=clamp(G.intro/2.4,0,1);c.save();c.translate(0,(e.fly?-1:1)*k*k*320);if(!e.fly){c.beginPath();c.rect(e.x-200,-500,e.w+400,GY+500-k*k*320);c.clip();}drawEnemy(c,e);c.restore();}
      else drawEnemy(c,e);
    }
    drawDecoy(c);drawAttackRange(c);drawPlayer(c);drawSkillFx(c);drawHazards(c);drawShots(c);drawParts(c,false);drawPlayerGauge(c);
  }
  c.restore();
  drawVignette(c);
  if(inGame){
    if(G.flash>0){c.globalAlpha=Math.min(.7,G.flash);c.fillStyle=G.flashColor;c.fillRect(0,0,VW,VH);c.globalAlpha=1;}
    if(G.player.hp<G.player.S.maxHp*.3&&G.state==='play'){c.strokeStyle='#ff2a2a';c.globalAlpha=.25+.15*Math.sin(G.t*6);c.lineWidth=14;c.strokeRect(0,0,VW,VH);c.globalAlpha=1;}
    drawSpeedLines(c);drawHUD(c);drawSkillHUD(c);drawOverlay(c);
  }else{c.fillStyle='rgba(2,8,8,.34)';c.fillRect(0,0,VW,VH);
    glow(c,VW/2,VH*.5,330,'#1c8a70',.25);
    if(G.state==='clear'){glow(c,VW/2,80,420,'#ffd98a',.3);for(let i=0;i<50;i++){const y=VH-((G.t*(20+i%7*9)+i*83)%(VH+20));glow(c,(i*197)%VW+Math.sin(G.t+i)*12,y,4+i%4*2,i%3?'#48ffd0':'#ffd66b',.8);}}}
  c.restore();
  c.setTransform(d,0,0,d,0,0);drawTouch(c);
}

export {render};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {text});

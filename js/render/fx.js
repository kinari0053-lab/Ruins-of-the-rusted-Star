/* 予兆・弾・パーティクルの描画 */
import {TAU, GY, rnd, clamp, VW, sign} from '../core/util.js';
import {G} from '../state.js';
import {floorBelow} from '../world.js';
import {drawObject} from '../projectiles.js';
import {ex, ey} from '../enemies.js';
import {glow, drawGear} from './scenery.js';
import {slashFX} from './actors.js';
import {disc, eye, rect, oval, plate} from './foes.js';

/* ===== 予告・弾・エフェクト ===== */
function drawTeleFor(c,e){
  const T=e.tele;if(!T)return;
  const col=T.color,pulse=.5+.5*Math.sin(G.t*(10+T.k*22));
  c.save();c.strokeStyle=col;c.fillStyle=col;c.lineWidth=2.5;
  if(T.type==='line'){
    const d=T.dir||e.face,x0=T.x??(d>0?e.x+e.w:e.x),gy=T.y??(e.boss?GY:Math.min(GY,floorBelow(ex(e),e.y+e.h-6))),h=e.boss?40:16;
    const x=d>0?x0:x0-T.len;
    c.globalAlpha=.14+.1*pulse;c.fillRect(x,gy-h,T.len,h);
    c.globalAlpha=.4;c.fillRect(d>0?x0:x0-T.len*T.k,gy-h,T.len*T.k,h);
    c.globalAlpha=1;c.fillRect(x,gy-3,T.len,3);
    for(let i=(G.t*150)%34;i<T.len;i+=34){const ax=x0+d*i;c.beginPath();c.moveTo(ax,gy-h+2);c.lineTo(ax+d*9,gy-h/2);c.lineTo(ax,gy-4);c.stroke();}
  }else if(T.type==='circle'){
    c.translate(T.x,T.y);if(!T.air)c.scale(1,1);
    c.globalAlpha=.12+.08*pulse;c.beginPath();c.arc(0,0,T.r,T.air?0:Math.PI,TAU);c.fill();
    c.globalAlpha=.34;c.beginPath();c.arc(0,0,T.r*T.k,T.air?0:Math.PI,TAU);c.fill();
    c.globalAlpha=1;c.setLineDash([14,8]);c.lineDashOffset=-G.t*60;c.beginPath();c.arc(0,0,T.r,T.air?0:Math.PI,TAU);c.stroke();
    c.setLineDash([]);c.beginPath();c.ellipse(0,0,T.r,9,0,0,TAU);c.stroke();
  }else if(T.type==='fan'){
    const x=ex(e),y=T.y??(e.y+Math.min(22,e.h/2));
    c.globalAlpha=.13+.09*pulse;c.beginPath();c.moveTo(x,y);c.arc(x,y,T.r,T.a-T.half,T.a+T.half);c.fill();
    c.globalAlpha=.38;c.beginPath();c.moveTo(x,y);c.arc(x,y,T.r*T.k,T.a-T.half,T.a+T.half);c.fill();
    c.globalAlpha=1;c.beginPath();c.moveTo(x,y);c.arc(x,y,T.r,T.a-T.half,T.a+T.half);c.closePath();c.stroke();
  }else if(T.type==='shot'){
    for(const s of T.spread||[0]){
      const a=T.a+s,x2=T.x+Math.cos(a)*T.len,y2=T.y+Math.sin(a)*T.len;
      if(T.wide){c.globalAlpha=.13+.1*pulse;c.lineWidth=T.wide;c.beginPath();c.moveTo(T.x,T.y);c.lineTo(x2,y2);c.stroke();}
      c.globalAlpha=T.locked?.6+.4*pulse:.55;c.lineWidth=T.locked?3:1.5;c.setLineDash(T.locked?[]:[10,8]);c.lineDashOffset=-G.t*80;
      c.beginPath();c.moveTo(T.x,T.y);c.lineTo(x2,y2);c.stroke();c.setLineDash([]);
    }
    c.globalAlpha=1;c.beginPath();c.arc(T.x,T.y,22*(1-T.k)+5,0,TAU);c.stroke();
  }else if(T.type==='mark'){
    drawMarker(c,T.x,T.y,T.r,T.k,col);
    c.globalAlpha=.3;c.setLineDash([4,7]);c.beginPath();c.moveTo(ex(e),ey(e));c.lineTo(T.x,T.y);c.stroke();
  }
  c.restore();
  c.save();c.fillStyle=col;c.font='bold 22px sans-serif';c.textAlign='center';c.globalAlpha=.6+.4*pulse;c.fillText('!',ex(e),Math.max(20,e.y-20));c.restore();
}
function drawMarker(c,x,y,r,k,col){
  c.save();c.translate(x,y);c.strokeStyle=col;c.fillStyle=col;c.lineWidth=2.5;
  c.globalAlpha=.2;c.beginPath();c.ellipse(0,0,r,r*.24,0,0,TAU);c.fill();
  c.globalAlpha=.5;c.beginPath();c.ellipse(0,0,r*k,r*.24*k,0,0,TAU);c.fill();
  c.globalAlpha=1;c.beginPath();c.ellipse(0,0,r,r*.24,0,0,TAU);c.stroke();
  const s=1.6-.6*k;c.beginPath();c.ellipse(0,0,r*s,r*.24*s,0,G.t*4,G.t*4+1.6);c.stroke();c.beginPath();c.ellipse(0,0,r*s,r*.24*s,0,G.t*4+Math.PI,G.t*4+Math.PI+1.6);c.stroke();
  const by=-30-Math.abs(Math.sin(G.t*8))*8;c.beginPath();c.moveTo(-8,by);c.lineTo(8,by);c.lineTo(0,by+12);c.fill();
  c.restore();
}
function drawHazards(c){
  for(const h of G.hazards){
    if(h.player)continue;
    const k=clamp(h.t/h.delay,0,1),on=h.t>=h.delay,fade=on?1-(h.t-h.delay)/h.active:1,pulse=.5+.5*Math.sin(G.t*22);
    c.save();
    if(h.shape==='circle'&&!on){
      const gy=h.y+12;drawMarker(c,h.x,gy,h.r,k,h.color);
      c.strokeStyle=h.color;c.globalAlpha=.55;c.setLineDash([6,6]);c.beginPath();c.arc(h.x,h.y,h.r,0,TAU);c.stroke();c.setLineDash([]);c.globalAlpha=1;
      if(h.obj)drawObject(c,h);
    }else if(h.shape==='circle'&&h.active>.5){
      /* 残り続ける酸だまり（判定と同じ半径） */
      c.fillStyle=h.color;c.globalAlpha=.35*Math.min(1,fade*3);c.beginPath();c.arc(h.x,h.y,h.r,Math.PI,TAU);c.lineTo(h.x+h.r,h.y+12);c.lineTo(h.x-h.r,h.y+12);c.fill();
      c.strokeStyle=h.color;c.globalAlpha=.85;c.lineWidth=2;c.beginPath();c.arc(h.x,h.y,h.r,Math.PI,TAU);c.stroke();
      for(let i=0;i<5;i++){const t=(G.t*1.4+i*.2)%1;disc(c,h.x+Math.sin(i*2.4)*h.r*.7,h.y+8-t*24,3*(1-t)+1,h.color,null);}
    }else if(h.shape==='ray'&&!on){
      c.strokeStyle=h.color;
      for(const s of h.spread){const a=h.a+s;c.beginPath();c.moveTo(h.x,h.y);c.lineTo(h.x+Math.cos(a)*h.len,h.y+Math.sin(a)*h.len);
        c.globalAlpha=.1+.12*k;c.lineWidth=16;c.stroke();c.globalAlpha=.5+.4*pulse*k;c.lineWidth=2;c.setLineDash([10,8]);c.lineDashOffset=-G.t*80;c.stroke();c.setLineDash([]);}
      c.globalAlpha=.9;c.lineWidth=2;c.beginPath();c.arc(h.x,h.y,20*(1-k)+6,0,TAU);c.stroke();glow(c,h.x,h.y,16+k*22,h.color,k);
    }else if(h.shape==='floor'&&!on){
      c.fillStyle=h.color;const len=h.dir>0?G.level.w-h.x:h.x,x0=h.dir>0?h.x:0;c.globalAlpha=.14+.08*pulse;c.fillRect(x0,h.y-32,len,32);c.globalAlpha=.8;c.strokeStyle=h.color;c.lineWidth=2;
      for(let i=40+(G.t*160)%60;i<len;i+=60){const ax=h.x+h.dir*i;c.beginPath();c.moveTo(ax,h.y-26);c.lineTo(ax+h.dir*11,h.y-16);c.lineTo(ax,h.y-6);c.stroke();}
    }else if(h.shape==='rect'){
      c.fillStyle=h.color;
      if(!on){c.globalAlpha=.1+.1*pulse*k;c.fillRect(h.x,h.y,h.w,h.h);c.globalAlpha=.4;c.fillRect(h.x,h.y+h.h*(1-k),h.w,h.h*k);c.globalAlpha=.9;c.strokeStyle=h.color;c.setLineDash([10,7]);c.strokeRect(h.x,h.y,h.w,h.h);
        if(h.num){c.setLineDash([]);c.globalAlpha=1;disc(c,h.x+h.w/2,170,20,'#1a1406');c.fillStyle=h.color;c.font='bold 24px sans-serif';c.textAlign='center';c.fillText(h.num,h.x+h.w/2,179);}}
      else{c.globalCompositeOperation='lighter';c.globalAlpha=fade*.75;c.fillRect(h.x,h.y,h.w,h.h);c.fillStyle='#fff';c.globalAlpha=fade*.7;c.fillRect(h.x+h.w*.3,h.y,h.w*.4,h.h);
        for(let i=0;i<3;i++)glow(c,h.x+h.w/2+rnd(-12,12),rnd(h.y,h.y+h.h),h.w*.7,h.color,fade);}
    }else if(h.shape==='beam'){
      c.strokeStyle=h.color;c.lineCap='butt';
      const line=(w,a)=>{c.globalAlpha=a;c.lineWidth=w;c.beginPath();c.moveTo(h.x,h.y);c.lineTo(h.x2,h.y2);c.stroke();};
      if(!on){if(h.flash&&h.delay-h.t<h.flash){c.strokeStyle='#fff';line(h.width,.45);c.strokeStyle=h.color;}line(h.width,.1+.12*pulse*k);line(h.width*k,.2);line(2,.9);c.globalAlpha=1;c.lineWidth=2;c.beginPath();c.arc(h.x,h.y,30*(1-k)+8,0,TAU);c.stroke();glow(c,h.x,h.y,20+k*30,h.color,k);}
      else{c.globalCompositeOperation='lighter';line(h.width*1.5,fade*.35);line(h.width,fade*.8);c.strokeStyle='#fff';line(h.width*.4,fade);glow(c,h.x,h.y,60,h.color,fade);}
    }
    c.restore();
  }
}
function drawGimmicks(c){
  for(const g of G.level.gims){
    if(g.type==='conveyor'){c.fillStyle='#1c1612';c.fillRect(g.x,GY-6,g.w,8);c.fillStyle='#d9a066';for(let i=((G.t*80*g.dir)%24+24)%24;i<g.w;i+=24){c.beginPath();c.moveTo(g.x+i,GY-6);c.lineTo(g.x+i+6*g.dir,GY-2);c.lineTo(g.x+i,GY+2);c.lineTo(g.x+i+3*g.dir,GY-2);c.fill();}}
    else if(g.type==='vent'){rect(c,g.x-24,GY-8,48,9,'#5a4030');for(let i=-2;i<=2;i++){c.fillStyle='#080808';c.fillRect(g.x+i*9-2,GY-7,4,6);}
      if(g.warn){glow(c,g.x,GY-6,34,'#ff9a3c',.6+.4*Math.sin(G.t*25));drawMarker(c,g.x,GY-2,24,.5,'#ff9a3c');}
      if(g.on){const gr=c.createLinearGradient(0,GY,0,GY-170);gr.addColorStop(0,'rgba(240,235,220,.75)');gr.addColorStop(1,'rgba(240,235,220,0)');c.fillStyle=gr;c.beginPath();c.moveTo(g.x-14,GY-6);c.lineTo(g.x-28,GY-170);c.lineTo(g.x+28,GY-170);c.lineTo(g.x+14,GY-6);c.fill();}}
    else if(g.type==='pulse'){rect(c,g.x,GY-5,g.w,6,'#243432');for(let i=8;i<g.w;i+=28){c.fillStyle=g.on?'#d8fff6':g.warn&&Math.floor(G.t*10)%2?'#3dfbe0':'#1c6a60';c.fillRect(g.x+i,GY-4,14,3);}
      if(g.warn){c.fillStyle='rgba(61,251,224,.14)';c.fillRect(g.x,GY-18,g.w,18);}
      if(g.on){for(let i=0;i<g.w;i+=40){glow(c,g.x+i+20,GY-8,30,'#3dfbe0',1);}c.strokeStyle='#e8fffa';c.lineWidth=2;c.beginPath();c.moveTo(g.x,GY-10);for(let i=12;i<=g.w;i+=12)c.lineTo(g.x+i,GY-10+rnd(-9,7));c.stroke();}}
    else if(g.type==='bounce'){const s=1-g.a*.45;c.fillStyle='#4a6a50';c.fillRect(g.x-6,GY-16*s,12,16*s);c.fillStyle='#7ac86a';c.beginPath();c.ellipse(g.x,GY-16*s,32,13*s,0,Math.PI,TAU);c.fill();c.strokeStyle='#0c200f';c.lineWidth=2;c.stroke();
      for(const d of [-16,0,15])glow(c,g.x+d,GY-22*s,8,'#d0ff9a',.9);}
    else if(g.type==='water'){const gr=c.createLinearGradient(0,GY-22,0,GY+4);gr.addColorStop(0,'rgba(90,200,235,.5)');gr.addColorStop(1,'rgba(20,80,120,.75)');c.fillStyle=gr;c.beginPath();c.moveTo(g.x,GY+4);for(let i=0;i<=g.w;i+=14)c.lineTo(g.x+i,GY-19+Math.sin(G.t*3+i*.08)*3);c.lineTo(g.x+g.w,GY+4);c.fill();
      c.strokeStyle='rgba(200,245,255,.7)';c.lineWidth=1.4;for(let i=20;i<g.w-10;i+=64){const p=(G.t*.6+i*.013)%1;c.globalAlpha=1-p;c.beginPath();c.ellipse(g.x+i,GY-17,4+p*16,1.5+p*2,0,0,TAU);c.stroke();}c.globalAlpha=1;}
    else if(g.type==='spores'){rect(c,g.x-20,GY-7,40,8,'#3a4a20');for(const d of [-13,0,12]){oval(c,g.x+d,GY-11,9,g.on?12:7,'#8a3a7a');glow(c,g.x+d,GY-13,g.warn||g.on?20:8,'#c8ff60',g.warn?.6+.4*Math.sin(G.t*22):.8);}
      if(g.warn||g.on){c.strokeStyle='#c8ff60';c.globalAlpha=g.on?.7:.45;c.setLineDash([5,7]);c.lineWidth=2;c.strokeRect(g.x-70,GY-96,140,96);c.setLineDash([]);c.globalAlpha=1;}}
    else if(g.type==='wind'){if(g.warn||g.on){c.save();c.globalAlpha=g.on?.55:.3+.3*Math.sin(G.t*14);c.fillStyle='#d8f4ff';const x=G.cam+VW/2;for(let i=-1;i<=1;i++){const ax=x+i*46*g.dir;c.beginPath();c.moveTo(ax+g.dir*14,92);c.lineTo(ax-g.dir*8,80);c.lineTo(ax-g.dir*1,92);c.lineTo(ax-g.dir*8,104);c.fill();}c.restore();}}
    else if(g.type==='time'){const x=g.x,y=GY-70;c.save();c.globalAlpha=g.on?1:.25;glow(c,x,y,120,'#8a5aff',g.on?.35:.1);c.strokeStyle='#c98cff';c.lineWidth=1.5;c.setLineDash([3,9]);c.beginPath();c.arc(x,y,115,G.t*.3,G.t*.3+TAU);c.stroke();c.setLineDash([]);
      for(let i=0;i<12;i++){const a=i*TAU/12;c.beginPath();c.moveTo(x+Math.cos(a)*98,y+Math.sin(a)*98);c.lineTo(x+Math.cos(a)*108,y+Math.sin(a)*108);c.stroke();}
      c.lineWidth=3;c.globalAlpha*=.55;const t=g.on?G.t*.25:0;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(t)*56,y+Math.sin(t)*56);c.moveTo(x,y);c.lineTo(x+Math.cos(t*7)*86,y+Math.sin(t*7)*86);c.stroke();c.restore();}
    else if(g.type==='laser'){rect(c,g.x-12,GY-84,24,14,'#4a3036');rect(c,g.x-12,GY-6,24,7,'#4a3036');eye(c,g.x,GY-77,3,g.warn||g.on?'#ff3b6a':'#48ffd0');
      if(g.warn){c.strokeStyle='#ff3b6a';c.setLineDash([4,6]);c.lineWidth=1.5;c.beginPath();c.moveTo(g.x,GY-70);c.lineTo(g.x,GY-6);c.stroke();c.setLineDash([]);}
      if(g.on){c.fillStyle='rgba(255,59,106,.5)';c.fillRect(g.x-7,GY-70,14,64);c.fillStyle='#fff';c.fillRect(g.x-2,GY-70,4,64);glow(c,g.x,GY-38,42,'#ff3b6a',.9);}}
  }
}
function drawShots(c){
  for(const s of G.shots){
    glow(c,s.x,s.y,s.r*3.2,s.color,.9);
    c.save();c.translate(s.x,s.y);
    if(s.k==='quake'){const d=sign(s.vx);plate(c,[[-d*20,16],[-d*4,-2],[d*2,6],[d*8,-16],[d*18,16]],s.color);}
    else if(s.k==='saw'){c.rotate(s.a*2.2);drawGear(c,0,0,s.r*1.15,0,'#8a949a','#ffe0b0',10);disc(c,0,0,s.r*.35,'#a8743c');}
    else if(s.k==='blade'){c.scale(sign(s.vx),1);c.fillStyle='#e8ffff';c.beginPath();c.moveTo(20,0);c.quadraticCurveTo(-4,-18,-16,-14);c.quadraticCurveTo(0,0,-16,14);c.quadraticCurveTo(-4,18,20,0);c.fill();}
    else if(s.k==='orb'){disc(c,0,0,s.r,s.color);disc(c,0,0,s.r*.45,'#fff',null);}
    else if(s.k==='fire'){c.rotate(Math.atan2(s.vy,s.vx));c.fillStyle='#ff6a1f';c.beginPath();c.moveTo(s.r,0);c.quadraticCurveTo(0,-s.r*1.2,-s.r*2.6,0);c.quadraticCurveTo(0,s.r*1.2,s.r,0);c.fill();disc(c,0,0,s.r*.55,'#fff0b0',null);}
    else{disc(c,0,0,s.r,s.color);disc(c,0,0,s.r*.5,'#fff',null);}
    c.restore();
  }
  for(const f of G.friend){
    c.save();c.translate(f.x,f.y);
    if(f.k==='wave'){const k=f.r/26;c.rotate(f.a);c.scale(k,k);c.globalAlpha=clamp(f.life*5,0,1);c.globalCompositeOperation='lighter';glow(c,0,0,44,f.color,.9);c.fillStyle=f.color;c.globalAlpha*=.8;c.beginPath();c.arc(-24,0,40,-.85,.85);c.arc(-44,0,48,.62,-.62,true);c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(-24,0,40,-.8,.8);c.stroke();}
    else if(f.k==='arrow'){c.rotate(Math.atan2(f.vy,f.vx));glow(c,0,0,f.crystal?22:14,f.color,.8);c.strokeStyle=f.color;c.globalAlpha=.45;c.lineWidth=3;c.beginPath();c.moveTo(-34,0);c.lineTo(-8,0);c.stroke();c.globalAlpha=1;
      c.fillStyle=f.crystal?'#dffcff':'#d8c098';c.fillRect(-14,-1.4,22,2.8);c.fillStyle='#fff';c.beginPath();c.moveTo(6,-4.5);c.lineTo(15,0);c.lineTo(6,4.5);c.fill();c.fillStyle=f.color;c.beginPath();c.moveTo(-14,0);c.lineTo(-19,-5);c.lineTo(-11,0);c.lineTo(-19,5);c.fill();}
    else if(f.k==='bullet'){c.rotate(Math.atan2(f.vy,f.vx));const L=f.snipe?62:22;c.globalCompositeOperation='lighter';glow(c,0,0,f.snipe?18:11,f.color,.9);c.strokeStyle=f.color;c.lineWidth=f.snipe?5:3;c.beginPath();c.moveTo(-L,0);c.lineTo(0,0);c.stroke();c.strokeStyle='#fff';c.lineWidth=f.snipe?2:1.3;c.beginPath();c.moveTo(-L*.4,0);c.lineTo(4,0);c.stroke();}
    else if(f.k==='orb'){glow(c,0,0,f.r*3.4,f.color,.9);disc(c,0,0,f.r,f.color,null);disc(c,0,0,f.r*.5,'#fff',null);c.strokeStyle=f.color;c.lineWidth=1.4;c.beginPath();c.ellipse(0,0,f.r*1.8,f.r*.6,G.t*9,0,TAU);c.stroke();}
    else if(f.k==='shell'){c.rotate(Math.atan2(f.vy,f.vx));glow(c,0,0,26,f.color,.9);disc(c,0,0,f.r,'#4a4038');disc(c,2,-1,f.r*.45,f.color,null);c.fillStyle='#c99458';c.fillRect(-f.r-4,-3,5,6);}
    else if(f.k==='mine'){const on=f.arm<=0;glow(c,0,0,on?20:10,f.color,on?.6+.3*Math.sin(G.t*12):.3);drawGear(c,0,0,f.r,f.stuck?0:G.t*12,'#4a2a2a','#c98a6a',8);disc(c,0,0,3.5,on&&Math.floor(G.t*6)%2?'#fff':f.color,null);}
    else if(f.k==='boomer'){glow(c,0,0,f.r*2.4,f.color,.8);c.rotate(G.t*24);drawGear(c,0,0,f.r,0,'#6a4a2a',f.color,9);disc(c,0,0,f.r*.3,'#2a1a0a');}
    else if(f.k==='ground'){const d=sign(f.vx);glow(c,0,6,34,f.color,.8);for(let i=0;i<3;i++){const h=28-i*7+Math.sin(G.t*30+i)*4;plate(c,[[-d*i*16-9,18],[-d*i*16+d*3,18-h],[-d*i*16+9,18]],i?'#8a6a48':f.color);}}
    else{c.globalAlpha=clamp(f.life*2,0,.85);glow(c,0,0,46,'#8ffff0',.55);c.strokeStyle='#c8fff4';c.lineWidth=2.5;for(let i=0;i<5;i++){c.beginPath();c.ellipse(Math.sin(G.t*14+i)*5,24-i*12,9+i*6,4,0,G.t*12+i,G.t*12+i+4.6);c.stroke();}}
    c.restore();
  }
}
function drawParts(c,behind){
  for(const p of G.parts){
    if((p.k==='smoke')!==behind)continue; /* 煙と砂埃は敵の奥に描く */
    const k=p.life/p.max;
    c.globalAlpha=clamp(k*1.5,0,1);
    switch(p.k){
      case'spark':c.globalCompositeOperation='lighter';c.strokeStyle=p.color;c.lineWidth=1+k*2.5;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx*.03,p.y-p.vy*.03);c.stroke();c.globalCompositeOperation='source-over';break;
      case'debris':c.save();c.translate(p.x,p.y);c.rotate(p.a);c.fillStyle=p.color;c.fillRect(-p.s/2,-p.s/3,p.s,p.s*.66);c.fillStyle='rgba(255,255,255,.3)';c.fillRect(-p.s/2,-p.s/3,p.s,1.5);c.restore();break;
      case'smoke':c.globalAlpha=k*.28;c.fillStyle=p.color;c.beginPath();c.arc(p.x,p.y,p.s*(1.7-k),0,TAU);c.fill();break;
      case'glow':glow(c,p.x,p.y,p.r,p.color,1);break;
      case'ring':c.globalCompositeOperation='lighter';c.strokeStyle=p.color;c.lineWidth=p.w*k+1;c.beginPath();c.arc(p.x,p.y,p.r*(1-k*k*.8),0,TAU);c.stroke();c.globalCompositeOperation='source-over';break;
      case'bolt':c.globalCompositeOperation='lighter';for(const [w,col] of [[9,p.color],[2.5,'#fff']]){c.strokeStyle=col;c.lineWidth=w;c.globalAlpha=w>5?k*.45:k;c.beginPath();p.pts.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.stroke();}c.globalCompositeOperation='source-over';break;
      case'muzzle':c.save();c.translate(p.x,p.y);c.rotate(p.a);c.scale(p.s,p.s);c.globalCompositeOperation='lighter';glow(c,8,0,28,p.color,1);c.fillStyle='#fff6d8';c.beginPath();c.moveTo(0,-6);c.lineTo(28,0);c.lineTo(0,6);c.fill();c.beginPath();c.moveTo(2,-3);c.lineTo(12,-15);c.lineTo(10,0);c.lineTo(12,15);c.lineTo(2,3);c.fill();c.restore();break;
      case'beam':{c.save();c.globalCompositeOperation='lighter';c.lineCap='round';for(const [m,col,al] of [[2,p.color,.25],[1,p.color,.7],[.4,'#ffffff',1]]){c.strokeStyle=col;c.globalAlpha=al*k;c.lineWidth=p.w*m*(.5+k*.5);c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x2,p.y2);c.stroke();}glow(c,p.x2,p.y2,p.w*2.2,p.color,k);glow(c,p.x,p.y,p.w*1.6,p.color,k);c.restore();break;}
      case'wave':c.globalCompositeOperation='lighter';c.strokeStyle=p.color;c.lineWidth=2+k*7;c.beginPath();c.ellipse(p.x,p.y,p.r*(1.1-k*k),p.r*(1.1-k*k)*.22,0,0,TAU);c.stroke();c.globalCompositeOperation='source-over';break;
      case'cross':c.globalCompositeOperation='lighter';c.fillStyle=p.color;for(let i=0;i<4;i++){c.save();c.translate(p.x,p.y);c.rotate(i*Math.PI/2+.5);c.beginPath();c.moveTo(0,-5);c.lineTo(90*(1.3-k),0);c.lineTo(0,5);c.fill();c.restore();}c.globalCompositeOperation='source-over';break;
      case'arc':slashFX(c,p.x,p.y,p.r,p.a,p.half,1-k,p.color,Math.cos(p.a)<0?-1:1);break;
      case'gear':drawGear(c,p.x,p.y,p.r,p.a,'#7a5536','#ffd21f',9);break;
      case'text':c.font=`bold ${p.size}px sans-serif`;c.textAlign='center';c.lineWidth=4;c.strokeStyle='#04100d';c.strokeText(p.text,p.x,p.y);c.fillStyle=p.color;c.fillText(p.text,p.x,p.y);break;
    }
    c.globalAlpha=1;
  }
}

export {drawGimmicks, drawHazards, drawParts, drawShots, drawTeleFor};

/* 背景と足場の描画 */
import {DATA, hooks} from '../core/store.js';
import {TAU, lerp, VH, seeded, mkCanvas, VW} from '../core/util.js';
import {G} from '../state.js';

/* ===== 背景の事前描画 ===== */
const THEMES=DATA.themes;
const Scene={layers:[],terrain:null,theme:null,gears:[],vents:[],lamps:[],runes:[]};
const LW=1440;
function gearPath(c,x,y,r,teeth,a){
  c.beginPath();
  for(let i=0;i<teeth*4;i++){const ang=a+i*TAU/(teeth*4),rr=(i%4<2)?r:r*.86;const px_=x+Math.cos(ang)*rr,py_=y+Math.sin(ang)*rr;i?c.lineTo(px_,py_):c.moveTo(px_,py_);}
  c.closePath();
}
function drawGear(c,x,y,r,a,fill,rim,teeth=12){
  c.fillStyle=fill;gearPath(c,x,y,r,teeth,a);c.fill();
  c.strokeStyle=rim;c.lineWidth=2;c.stroke();
  c.save();c.globalCompositeOperation='source-atop';c.restore();
  c.fillStyle='rgba(0,0,0,.45)';
  for(let i=0;i<5;i++){const s=a+i*TAU/5;c.beginPath();c.arc(x,y,r*.66,s+.18,s+TAU/5-.18);c.arc(x,y,r*.3,s+TAU/5-.3,s+.3,true);c.closePath();c.fill();}
  c.beginPath();c.arc(x,y,r*.16,0,TAU);c.fillStyle=rim;c.fill();
  c.beginPath();c.arc(x,y,r*.07,0,TAU);c.fillStyle='#050808';c.fill();
}
function stoneColumn(c,R,x,y,w,h,col,broken){
  c.fillStyle=col;c.beginPath();c.moveTo(x,y+h);
  if(broken){c.lineTo(x,y+R()*24);for(let i=1;i<=5;i++)c.lineTo(x+w*i/5,y+R()*30);}else{c.lineTo(x,y);c.lineTo(x+w,y);}
  c.lineTo(x+w,y+h);c.closePath();c.fill();
  c.strokeStyle='rgba(0,0,0,.35)';c.lineWidth=1.5;
  for(let yy=y+34;yy<y+h;yy+=24){c.beginPath();c.moveTo(x,yy);c.lineTo(x+w,yy);c.stroke();
    for(let xx=x+((yy/24)%2?8:22);xx<x+w;xx+=30){c.beginPath();c.moveTo(xx,yy);c.lineTo(xx,yy+24);c.stroke();}}
  c.fillStyle='rgba(180,255,230,.06)';c.fillRect(x,y+30,3,h-30);
  c.fillStyle='rgba(0,0,0,.28)';c.fillRect(x+w*.72,y+30,w*.28,h-30);
  c.strokeStyle='rgba(0,0,0,.55)';for(let i=0;i<3;i++){let cx=x+R()*w,cy=y+40+R()*(h-80);c.beginPath();c.moveTo(cx,cy);for(let j=0;j<4;j++){cx+=R()*14-7;cy+=R()*16;c.lineTo(cx,cy);}c.stroke();}
}
function vine(c,R,x,y,len,col){
  c.strokeStyle=col;c.lineWidth=2;c.beginPath();c.moveTo(x,y);let cx=x;
  for(let i=1;i<=len/12;i++){cx+=R()*8-4;c.lineTo(cx,y+i*12);}c.stroke();
  cx=x;c.fillStyle=col;for(let i=1;i<len/14;i++){c.beginPath();c.ellipse(x+R()*10-5,y+i*14,4,2.2,R()*3,0,TAU);c.fill();}
}
function pipe(c,x1,y1,x2,y2,w,col){
  c.lineCap='butt';c.strokeStyle='#080a0a';c.lineWidth=w+4;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
  c.strokeStyle=col;c.lineWidth=w;c.stroke();c.strokeStyle='rgba(255,220,180,.16)';c.lineWidth=w*.22;c.stroke();
  const len=Math.hypot(x2-x1,y2-y1),n=Math.floor(len/70);
  for(let i=1;i<=n;i++){const k=i/(n+1),x=lerp(x1,x2,k),y=lerp(y1,y2,k),vert=Math.abs(x2-x1)<Math.abs(y2-y1);
    c.fillStyle='#14100d';vert?c.fillRect(x-w/2-3,y-4,w+6,8):c.fillRect(x-4,y-w/2-3,8,w+6);}
}
function windowsGlow(c,R,x,y,w,h,acc,p){
  for(let yy=y;yy<y+h;yy+=26)for(let xx=x;xx<x+w;xx+=20)if(R()<p){
    c.fillStyle=acc;c.globalAlpha=.12;c.fillRect(xx-3,yy-3,12,18);c.globalAlpha=.55;c.fillRect(xx,yy,5,11);c.globalAlpha=1;}
}
/* 1層分を描画。depth 0=遠景 1=中景 */
function paintLayer(c,R,th,depth){
  const col=depth?th.mid:th.far,base=VH,k=th.kind;
  const wrap=fn=>{for(const o of [-LW,0,LW]){c.save();c.translate(o,0);fn();c.restore();}};
  const items=[];
  const n=depth?6:9;
  for(let i=0;i<n;i++)items.push({x:i*LW/n+R()*60,s:Math.floor(R()*1e6)+1});
  for(const it of items){
    const draw=()=>{
      const Q=seeded(it.s),x=it.x;
      const h=(depth?170:230)+Q()*(depth?170:150),w=(depth?46:70)+Q()*60,top=base-70-h;
      if(k==='arches'){
        stoneColumn(c,Q,x,top,w*.7,h+80,col,Q()<.6);stoneColumn(c,Q,x+150,top+50,w*.7,h+40,col,Q()<.6);
        if(Q()<.6){c.strokeStyle=col;c.lineWidth=26;c.beginPath();c.arc(x+100,top+90,76,Math.PI,Q()<.5?TAU:Math.PI*1.65);c.stroke();}
        if(depth){for(let j=0;j<6;j++)vine(c,Q,x+Q()*200,top+Q()*60,40+Q()*120,'rgba(58,120,70,.65)');
          if(Q()<.5){c.fillStyle=th.acc;c.globalAlpha=.5;for(let j=0;j<5;j++)c.fillRect(x+w*.3,top+90+j*20,3+Q()*8,3);c.globalAlpha=1;}}
      }else if(k==='factory'||k==='reactor'){
        stoneColumn(c,Q,x,top+40,w,h+40,col,false);
        pipe(c,x+w+20,0,x+w+20,base,depth?20:12,depth?'#3b2b20':'#251b15');
        pipe(c,x-10,top+70+Q()*80,x+200,top+70+Q()*80,depth?14:9,depth?'#43301f':'#2a1f17');
        drawGear(c,x+w/2+Q()*80,top+30+Q()*90,28+Q()*(depth?34:54),Q()*6,depth?'#2d231c':'#1b1612','rgba(190,130,80,.3)',10+Math.floor(Q()*8));
        if(k==='reactor'){c.fillStyle=th.acc;c.globalAlpha=.1;c.fillRect(x+w*.3-6,top+60,26,h);c.globalAlpha=.45;c.fillRect(x+w*.3,top+60,14,h);c.globalAlpha=1;
          for(let yy=top+60;yy<base;yy+=34){c.fillStyle='#10191a';c.fillRect(x+w*.3-5,yy,24,8);}}
        windowsGlow(c,Q,x+8,top+70,w-16,h-60,th.acc,depth?.08:.04);
      }else if(k==='city'){
        const tilt=(Q()-.5)*.14;c.save();c.translate(x+w/2,base);c.rotate(tilt);
        stoneColumn(c,Q,-w/2,-h-70,w+20,h+100,col,true);windowsGlow(c,Q,-w/2+8,-h-30,w,h-20,th.acc,depth?.12:.07);
        c.fillStyle=col;c.fillRect(-w/2+10,-h-110,12,60);c.fillRect(-w/2+2,-h-114,28,8);c.restore();
        if(depth)pipe(c,x,base-h*.5,x+210,base-h*.5+Q()*60-30,10,'#3a3330');
      }else if(k==='cave'){
        c.fillStyle=col;c.beginPath();c.moveTo(x-90,0);for(let j=0;j<=8;j++)c.lineTo(x-90+j*26,(j%2?40:12)+Q()*(depth?150:90));c.lineTo(x+125,0);c.fill();
        c.beginPath();c.moveTo(x-100,base);for(let j=0;j<=8;j++)c.lineTo(x-100+j*28,base-60-Q()*(depth?120:200)*Math.sin(j/8*Math.PI));c.lineTo(x+130,base);c.fill();
        if(depth){for(let j=0;j<4;j++){const mx=x+Q()*120-40,my=base-80-Q()*80;c.fillStyle=th.acc;c.globalAlpha=.15;c.beginPath();c.arc(mx,my,15,0,TAU);c.fill();c.globalAlpha=.7;c.beginPath();c.ellipse(mx,my,9,5,0,Math.PI,TAU);c.fill();c.fillRect(mx-1,my,2,12);c.globalAlpha=1;}}
        else{c.strokeStyle='rgba(190,180,200,.13)';c.lineWidth=9;c.lineCap='round';const bx=x+60,by=base-110;c.beginPath();c.moveTo(bx-100,by+60);c.quadraticCurveTo(bx,by-120,bx+120,by-20);c.stroke();for(let j=0;j<6;j++){c.beginPath();c.moveTo(bx-60+j*30,by-28-Math.sin(j/5*3)*20);c.quadraticCurveTo(bx-80+j*30,by+20,bx-50+j*30,by+60);c.stroke();}}
      }else if(k==='sky'){
        const iy=(depth?250:150)+Q()*110;
        c.fillStyle=col;c.beginPath();c.moveTo(x-70,iy);c.lineTo(x+130,iy);c.lineTo(x+80,iy+50+Q()*30);c.lineTo(x+30,iy+110+Q()*40);c.lineTo(x-20,iy+55);c.closePath();c.fill();
        for(let j=0;j<4;j++){const cx=x-50+j*46;c.fillRect(cx,iy-100,16,100);c.fillRect(cx-4,iy-104,24,7);c.fillRect(cx-4,iy-7,24,7);c.fillStyle='rgba(255,230,190,.14)';c.fillRect(cx+2,iy-96,3,88);c.fillStyle=col;}
        c.fillRect(x-64,iy-112,188,14);c.beginPath();c.moveTo(x-64,iy-112);c.lineTo(x+30,iy-150);c.lineTo(x+124,iy-112);c.fill();c.strokeStyle=col;c.lineWidth=4;c.beginPath();c.arc(x+30,iy-130,36,0,TAU);c.stroke();
        if(depth){for(let j=0;j<3;j++)vine(c,Q,x-30+j*55,iy+10,50+Q()*70,'rgba(70,130,100,.5)');}
      }else if(k==='mine'){
        c.fillStyle=col;c.fillRect(x,40,16,base);c.fillRect(x+140,40,16,base);c.fillRect(x-20,top+40,200,16);
        c.strokeStyle=col;c.lineWidth=8;c.beginPath();c.moveTo(x+8,top+100);c.lineTo(x+62,top+48);c.moveTo(x+148,top+100);c.lineTo(x+94,top+48);c.stroke();
        for(let j=0;j<(depth?5:3);j++){const cx=x+30+Q()*90,cy=base-70-Q()*180,s=8+Q()*16;c.fillStyle=th.acc;c.globalAlpha=.1;c.beginPath();c.arc(cx,cy,s*1.6,0,TAU);c.fill();c.globalAlpha=depth?.55:.3;
          c.beginPath();c.moveTo(cx,cy-s);c.lineTo(cx+s*.35,cy);c.lineTo(cx,cy+s*.5);c.lineTo(cx-s*.35,cy);c.fill();c.globalAlpha=1;}
      }else if(k==='fort'){
        stoneColumn(c,Q,x,top+50,w+50,h+40,col,false);
        for(let j=0;j<4;j++){c.fillStyle=col;c.fillRect(x+j*(w+50)/4,top+32,(w+50)/8,20);}
        c.fillStyle='#08060a';c.beginPath();c.arc(x+w/2+25,top+110,18,0,TAU);c.fill();c.fillStyle=th.acc;c.globalAlpha=.6;c.beginPath();c.arc(x+w/2+25,top+110,4,0,TAU);c.fill();c.globalAlpha=1;
        pipe(c,x+w+50,top+90,x+w+150,top+60,depth?22:14,col);
        c.fillStyle='rgba(150,30,45,.45)';c.beginPath();c.moveTo(x+14,top+70);c.lineTo(x+44,top+70);c.lineTo(x+44,top+150);c.lineTo(x+29,top+135);c.lineTo(x+14,top+150);c.fill();
      }else if(k==='arsenal'){
        /* 天井クレーンと吊られた砲身、廃材の山 */
        c.fillStyle=col;c.fillRect(x-60,46,290,12);for(let j=0;j<10;j++){c.beginPath();c.moveTo(x-60+j*29,46);c.lineTo(x-45+j*29,30);c.lineTo(x-31+j*29,46);c.strokeStyle=col;c.lineWidth=3;c.stroke();}
        const cy=110+Q()*130;c.lineWidth=3;c.strokeStyle=col;for(const d of [20,120]){c.beginPath();c.moveTo(x+d,58);c.lineTo(x+d,cy);c.stroke();}
        c.fillRect(x-10,cy,170,30+Q()*16);c.fillRect(x+160,cy+8,46,14);c.fillStyle='rgba(0,0,0,.45)';c.beginPath();c.arc(x+206,cy+15,9,0,TAU);c.fill();c.fillStyle=col;
        c.beginPath();c.moveTo(x-90,base);for(let j=0;j<=8;j++)c.lineTo(x-90+j*30,base-90-Q()*(depth?110:190)*Math.sin((j+.5)/9*Math.PI));c.lineTo(x+170,base);c.fill();
        drawGear(c,x+20+Q()*80,base-110-Q()*60,22+Q()*30,Q()*6,col,'rgba(220,170,90,.3)',10);
        if(depth){for(let j=0;j<8;j++){c.fillStyle=j%2?'rgba(255,190,50,.4)':'rgba(0,0,0,.6)';c.fillRect(x-60+j*36,58,36,7);}}
      }else if(k==='flooded'){
        /* 水に沈むアーチ、柱、水草、差し込む泡 */
        stoneColumn(c,Q,x,top+40,w*.6,h+60,col,true);stoneColumn(c,Q,x+160,top+90,w*.6,h+10,col,true);
        c.strokeStyle=col;c.lineWidth=20;c.beginPath();c.arc(x+100,top+130,80,Math.PI*(Q()<.5?1:1.2),TAU);c.stroke();
        c.strokeStyle=depth?'rgba(60,160,120,.5)':'rgba(40,110,100,.35)';c.lineWidth=depth?6:4;c.lineCap='round';
        for(let j=0;j<6;j++){const wx=x-20+j*34+Q()*12,wh=60+Q()*140;c.beginPath();c.moveTo(wx,base-40);c.bezierCurveTo(wx-22,base-40-wh*.35,wx+22,base-40-wh*.65,wx+Q()*16-8,base-40-wh);c.stroke();}
        c.strokeStyle='rgba(170,240,255,.22)';c.lineWidth=1.2;for(let j=0;j<9;j++){c.beginPath();c.arc(x+Q()*220-20,80+Q()*330,1.5+Q()*4,0,TAU);c.stroke();}
      }else if(k==='furnace'){
        /* 巨大ボイラーと溶けた鉄の流れ */
        const r=54+Q()*(depth?44:66),cy=base-130-Q()*120;
        c.fillStyle=col;c.fillRect(x+r*.4,0,22,cy);c.beginPath();c.arc(x+r*.6,cy,r,0,TAU);c.fill();c.fillRect(x+r*.6-r*.8,cy,r*1.6,base-cy);
        c.strokeStyle='rgba(0,0,0,.55)';c.lineWidth=5;for(const f of [-.45,0,.45]){c.beginPath();c.moveTo(x+r*.6-r*.92,cy+f*r);c.lineTo(x+r*.6+r*.92,cy+f*r);c.stroke();}
        c.fillStyle='#ff7a20';c.globalAlpha=.18;c.beginPath();c.arc(x+r*.6,cy+r*.15,r*.55,0,TAU);c.fill();c.globalAlpha=depth?.75:.4;c.beginPath();c.arc(x+r*.6,cy+r*.15,r*.26,0,TAU);c.fill();c.globalAlpha=1;
        c.strokeStyle=col;c.lineWidth=5;c.beginPath();c.moveTo(x+r*.6-r*.3,cy+r*.15);c.lineTo(x+r*.6+r*.3,cy+r*.15);c.moveTo(x+r*.6,cy-r*.15);c.lineTo(x+r*.6,cy+r*.45);c.stroke();
        pipe(c,x-30,cy+r*.7,x+260,cy+r*.7+Q()*40-20,depth?18:11,depth?'#5a2410':'#361608');
        if(depth){c.fillStyle='#ff8a2a';c.globalAlpha=.55;c.fillRect(x+190,cy+r*.7,7,base-cy-r*.7);c.globalAlpha=.16;c.fillRect(x+182,cy+r*.7,23,base-cy-r*.7);c.globalAlpha=1;}
      }else if(k==='treecity'){
        /* 傾いたビルに絡みつく巨大な幹と葉 */
        stoneColumn(c,Q,x+40,top+30,w,h+70,col,true);windowsGlow(c,Q,x+50,top+80,w-20,h-40,th.acc,depth?.07:.04);
        const bark=depth?'#3a2a16':'#261c10';c.strokeStyle=bark;c.lineCap='round';c.lineWidth=depth?34:48;c.beginPath();c.moveTo(x-20,base);c.bezierCurveTo(x+130,base-130,x-40,base-270,x+90+Q()*60,30);c.stroke();
        c.lineWidth=depth?12:18;for(let j=0;j<3;j++){const by=base-150-j*100;c.beginPath();c.moveTo(x+35,by);c.quadraticCurveTo(x+110,by-20,x+170+Q()*50,by-70-Q()*30);c.stroke();}
        for(let j=0;j<8;j++){c.fillStyle=depth?`rgba(70,${120+Q()*50|0},44,.75)`:'rgba(30,70,30,.8)';c.beginPath();c.ellipse(x-20+Q()*240,20+Q()*110,30+Q()*30,16+Q()*16,Q()*3,0,TAU);c.fill();}
        if(depth)for(let j=0;j<5;j++)vine(c,Q,x+Q()*200,70+Q()*90,50+Q()*130,'rgba(120,170,60,.6)');
      }else if(k==='breeding'){
        /* 培養槽と卵嚢、有機的な肋 */
        c.strokeStyle=col;c.lineWidth=depth?16:24;c.lineCap='round';c.beginPath();c.moveTo(x-30,base);c.quadraticCurveTo(x-60,base-300,x+90,40);c.stroke();c.beginPath();c.moveTo(x+210,base);c.quadraticCurveTo(x+240,base-300,x+90,40);c.stroke();
        const tx=x+40,ty=base-260-Q()*50,th2=150;c.fillStyle=col;c.fillRect(tx-6,ty-18,92,20);c.fillRect(tx-6,ty+th2,92,base-ty-th2);
        c.fillStyle='rgba(255,110,180,.14)';c.fillRect(tx,ty,80,th2);c.strokeStyle='rgba(255,190,220,.25)';c.lineWidth=2;c.strokeRect(tx,ty,80,th2);
        if(Q()<.65){c.fillStyle='rgba(20,4,14,.75)';c.beginPath();c.ellipse(tx+40,ty+th2*.55,22,38,Q()-.5,0,TAU);c.fill();c.beginPath();c.arc(tx+40,ty+th2*.25,13,0,TAU);c.fill();}
        for(let j=0;j<(depth?6:3);j++){const ex_=x-20+Q()*220,ey_=base-80-Q()*50,r=10+Q()*18;c.fillStyle=col;c.beginPath();c.ellipse(ex_,ey_,r*.8,r,0,0,TAU);c.fill();c.fillStyle=th.acc;c.globalAlpha=depth?.3:.16;c.beginPath();c.ellipse(ex_,ey_,r*.4,r*.55,0,0,TAU);c.fill();c.globalAlpha=1;}
      }else if(k==='corridor'){
        /* 途切れた高架回廊とアーチ、浮かぶ瓦礫 */
        const dy=(depth?290:210)+Q()*60;c.fillStyle=col;c.fillRect(x-50,dy,230,22);for(let j=0;j<6;j++)c.fillRect(x-46+j*42,dy-34,8,34);c.fillRect(x-50,dy-40,200-Q()*80,8);
        c.strokeStyle=col;c.lineWidth=14;c.beginPath();c.arc(x+30,dy+92,62,Math.PI,TAU);c.stroke();c.fillRect(x-42,dy+20,20,base);c.fillRect(x+82,dy+20,20,base*(Q()<.5?1:.2));
        c.beginPath();c.moveTo(x+180,dy);c.lineTo(x+196,dy+8);c.lineTo(x+184,dy+14);c.lineTo(x+202,dy+22);c.lineTo(x+180,dy+22);c.fill();
        for(let j=0;j<5;j++){const rx=x+190+Q()*70,ry=dy-70+Q()*170,s=4+Q()*12;c.save();c.translate(rx,ry);c.rotate(Q()*6);c.fillRect(-s,-s*.6,s*2,s*1.2);c.restore();}
        if(depth&&Q()<.6){stoneColumn(c,Q,x+10,dy-190,34,150,col,true);}
      }else if(k==='control'){
        /* 制御盤の塔と表示板、配線 */
        c.fillStyle=col;c.fillRect(x,top,w+50,h+90);c.fillRect(x+10,top-14,w+30,14);
        for(let j=0;j<4;j++){const sy=top+24+j*62,sw=w+22;c.fillStyle='rgba(20,90,140,.3)';c.fillRect(x+14,sy,sw,40);c.strokeStyle=th.acc;c.globalAlpha=depth?.45:.22;c.lineWidth=1.5;c.strokeRect(x+14,sy,sw,40);c.beginPath();c.moveTo(x+18,sy+30);for(let i=1;i<=8;i++)c.lineTo(x+18+i*(sw-8)/8,sy+10+Q()*24);c.stroke();c.globalAlpha=1;}
        c.strokeStyle=col;c.lineWidth=5;for(let j=0;j<3;j++){c.beginPath();c.moveTo(x+w+50,top+40+j*30);c.quadraticCurveTo(x+w+110,top+150+j*40,x+240,top+30+j*20);c.stroke();}
        if(Q()<.5){c.strokeStyle=th.acc;c.globalAlpha=.3;c.lineWidth=2;c.beginPath();c.arc(x+100,90+Q()*50,44,0,TAU);c.arc(x+100,90+Q()*10,28,0,TAU);c.stroke();c.globalAlpha=1;}
      }else if(k==='frozen'){
        /* 三角屋根の家並みと止まった時計塔、街灯 */
        const hh=120+Q()*110,hy=base-80-hh;c.fillStyle=col;c.fillRect(x,hy,110,hh+90);c.beginPath();c.moveTo(x-12,hy);c.lineTo(x+55,hy-60-Q()*30);c.lineTo(x+122,hy);c.fill();c.fillRect(x+84,hy-52,12,40);
        windowsGlow(c,Q,x+14,hy+18,84,hh-20,'#ffd890',depth?.13:.07);
        if(Q()<.55){const cx=x+170,cy=hy-50;c.fillStyle=col;c.fillRect(cx-30,cy-40,60,base);c.beginPath();c.moveTo(cx-38,cy-40);c.lineTo(cx,cy-110);c.lineTo(cx+38,cy-40);c.fill();
          c.fillStyle='rgba(235,225,255,.3)';c.beginPath();c.arc(cx,cy,22,0,TAU);c.fill();c.strokeStyle='#120e20';c.lineWidth=3;c.beginPath();c.moveTo(cx,cy);c.lineTo(cx-9,cy-10);c.moveTo(cx,cy);c.lineTo(cx+17,cy-4);c.stroke();}
        if(depth){const lx=x+138;c.strokeStyle=col;c.lineWidth=5;c.beginPath();c.moveTo(lx,base);c.lineTo(lx,base-190);c.lineTo(lx+22,base-196);c.stroke();c.fillStyle='#ffd890';c.globalAlpha=.16;c.beginPath();c.arc(lx+22,base-184,22,0,TAU);c.fill();c.globalAlpha=.8;c.fillRect(lx+18,base-192,9,12);c.globalAlpha=1;
          for(let j=0;j<8;j++){c.fillStyle=col;c.fillRect(x+Q()*230,100+Q()*240,3+Q()*7,3+Q()*7);}}
      }else if(k==='aegis'){
        /* 重装の隔壁、紋章、並ぶ砲門 */
        c.fillStyle=col;c.fillRect(x,30,120,base);c.fillStyle='rgba(0,0,0,.4)';c.fillRect(x+10,60,100,base);c.fillStyle=col;for(let j=0;j<5;j++)c.fillRect(x+16,80+j*70,88,54);
        const ex_=x+60,ey_=150+Q()*90;c.strokeStyle='#c8a860';c.globalAlpha=depth?.55:.25;c.lineWidth=4;c.beginPath();c.moveTo(ex_,ey_-44);c.lineTo(ex_+34,ey_-26);c.lineTo(ex_+28,ey_+22);c.lineTo(ex_,ey_+46);c.lineTo(ex_-28,ey_+22);c.lineTo(ex_-34,ey_-26);c.closePath();c.stroke();drawGear(c,ex_,ey_,17,0,col,'#c8a860',8);c.globalAlpha=1;
        pipe(c,x+120,110,x+250,110,depth?20:12,col);for(let j=0;j<3;j++){c.fillStyle=th.acc;c.globalAlpha=.5;c.fillRect(x+132+j*36,128,8,3);c.globalAlpha=1;}
        stoneColumn(c,Q,x+170,base-220,40,170,col,false);
      }else if(k==='path'){
        /* 中心へ続く巨大な環と脈打つ導管 */
        const cy=230+Q()*40,r=110+Q()*50;c.strokeStyle=col;c.lineWidth=depth?22:30;c.beginPath();c.arc(x+100,cy,r,0,TAU);c.stroke();
        c.strokeStyle=th.acc;c.globalAlpha=depth?.35:.18;c.lineWidth=2;c.setLineDash([18,14]);c.beginPath();c.arc(x+100,cy,r,0,TAU);c.stroke();c.setLineDash([]);
        for(let j=0;j<3;j++){const yy=base-90-j*34;c.beginPath();c.moveTo(x-60,yy);c.lineTo(x+60,yy);c.lineTo(x+100,yy-26);c.lineTo(x+260,yy-26);c.stroke();c.fillStyle=th.acc;c.fillRect(x+56,yy-4,8,8);}c.globalAlpha=1;
        drawGear(c,x+100,cy,34,Q()*6,col,'rgba(216,176,96,.4)',12);c.fillStyle=col;c.fillRect(x+90,0,20,cy-r);
      }else{
        stoneColumn(c,Q,x,0,w*.6,base,col,false);
        for(let j=0;j<3;j++){const yy=80+Q()*300;c.strokeStyle=th.acc;c.globalAlpha=depth?.4:.2;c.lineWidth=2;c.beginPath();c.moveTo(x+w*.3,yy);c.lineTo(x+w*.3,yy+40);c.lineTo(x+w*.3+60,yy+90);c.lineTo(x+w*.3+160,yy+90);c.stroke();c.fillStyle=th.acc;c.fillRect(x+w*.3+156,yy+86,8,8);c.globalAlpha=1;}
        pipe(c,x+w*.6,100+Q()*200,x+260,100+Q()*200,depth?16:9,col);
      }
    };
    wrap(draw);
  }
  c.fillStyle=col;wrap(()=>{const Q=seeded(77+depth);c.beginPath();c.moveTo(0,VH);for(let x=0;x<=LW;x+=60)c.lineTo(x,VH-(depth?80:120)-(x%LW?Q()*34:0));c.lineTo(LW,VH);c.fill();});
}
function preRenderStage(L){
  const th=Scene.theme=THEMES[L.d.theme],R=seeded(G.stage*101+7);
  Scene.layers=[0,1].map(d=>{const cv=mkCanvas(LW,VH),c=cv.getContext('2d');paintLayer(c,R,th,d);
    if(!d){const g=c.createLinearGradient(0,200,0,VH);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,th.sky[2]+'99');c.globalCompositeOperation='source-atop';c.fillStyle=g;c.fillRect(0,0,LW,VH);}
    return cv;});
  Scene.gears=[];for(let i=0;i<7;i++)Scene.gears.push({x:i*330+R()*180,y:i%2?430+R()*60:80+R()*170,r:40+R()*70,s:(R()-.5)*.6,p:.45});
  Scene.vents=[];for(let i=0;i<6;i++)Scene.vents.push({x:i*420+R()*200,y:350+R()*90,p:R()*9});
  Scene.runes=[];for(let i=0;i<14;i++)Scene.runes.push({x:R()*2400,y:50+R()*260,p:R()*9,g:Math.floor(R()*1e6)+1});
  /* 地形 */
  const cv=mkCanvas(L.w,VH),c=cv.getContext('2d'),Q=seeded(G.stage*55+3);
  for(const s of L.solids){
    const bottom=s.kind==='ground'?VH:s.y+s.h,h=bottom-s.y;
    const g=c.createLinearGradient(0,s.y,0,bottom);g.addColorStop(0,th.stone);g.addColorStop(1,'#0b0e0e');
    c.fillStyle=g;c.fillRect(s.x,s.y,s.w,h);
    c.save();c.beginPath();c.rect(s.x,s.y,s.w,h);c.clip();
    for(let row=0,y=s.y;y<bottom;y+=22,row++)for(let x=s.x-(row%2)*26;x<s.x+s.w;){
      const bw=34+Q()*34;c.fillStyle=`rgba(${Q()<.5?0:255},${Q()<.5?20:255},${Q()<.5?15:230},${Q()*.07})`;c.fillRect(x+1,y+1,bw-2,20);
      c.fillStyle='rgba(0,0,0,.55)';c.fillRect(x,y,bw,2);c.fillRect(x,y,2,22);c.fillStyle='rgba(220,255,240,.09)';c.fillRect(x+2,y+2,bw-3,1.5);
      if(Q()<.12){c.strokeStyle='rgba(0,0,0,.6)';c.lineWidth=1.2;c.beginPath();let cx=x+Q()*bw,cy=y;c.moveTo(cx,cy);for(let j=0;j<3;j++){cx+=Q()*12-6;cy+=8;c.lineTo(cx,cy);}c.stroke();}
      x+=bw;}
    if(s.kind==='ground'){
      for(let x=s.x+60;x<s.x+s.w-40;x+=210+Q()*240){
        if(Q()<.6)drawGear(c,x,s.y+66+Q()*20,20+Q()*22,Q()*6,'#2a241e','#8a5f3a',9+Math.floor(Q()*6));
        else pipe(c,x,s.y+40+Q()*30,x+90,s.y+40+Q()*30,11,'#5a3d28');
      }
    }else{c.strokeStyle='#a46c42';c.lineWidth=3;c.strokeRect(s.x+4,s.y+4,s.w-8,s.h-8);c.beginPath();c.moveTo(s.x+4,s.y+4);c.lineTo(s.x+s.w-4,s.y+s.h-4);c.stroke();}
    c.restore();
    c.fillStyle=th.top;c.fillRect(s.x,s.y,s.w,4);c.fillStyle='rgba(255,255,255,.22)';c.fillRect(s.x,s.y,s.w,1);
    for(let x=s.x+3;x<s.x+s.w-3;x+=7){
      if(Q()<th.moss){c.fillStyle=Q()<.5?'#3f7a3c':'#5a9a4a';c.beginPath();c.ellipse(x,s.y+3,6,2+Q()*4,0,0,TAU);c.fill();
        if(Q()<.18){c.strokeStyle='#62a856';c.lineWidth=1.3;c.beginPath();c.moveTo(x,s.y);c.lineTo(x+Q()*6-3,s.y-4-Q()*6);c.stroke();}
        if(Q()<.06)vine(c,Q,x,s.y+4,14+Q()*40,'#3b6e3c');}
      else if(!th.moss&&x%28<7){c.fillStyle='#d9a066';c.fillRect(x,s.y+6,2.5,2.5);}
    }
    c.fillStyle='rgba(0,0,0,.45)';c.fillRect(s.x,s.y,3,h);c.fillRect(s.x+s.w-3,s.y,3,h);
  }
  Scene.terrain=cv;
}
function drawPlatform(c,p){
  const th=Scene.theme,x=p.x,y=p.y,w=p.w;
  c.fillStyle='rgba(0,0,0,.25)';c.fillRect(x+4,y+15,w,5);
  if(!p.move){c.strokeStyle='#2a1f17';c.lineWidth=3;c.setLineDash([6,3]);for(const cx of [x+10,x+w-10]){c.beginPath();c.moveTo(cx,y);c.lineTo(cx,y-70);c.stroke();}c.setLineDash([]);}
  const g=c.createLinearGradient(0,y,0,y+15);g.addColorStop(0,'#8a6244');g.addColorStop(.4,'#4c3628');g.addColorStop(1,'#1d1510');
  c.fillStyle=g;c.fillRect(x,y,w,13);c.fillStyle=th.top;c.fillRect(x,y,w,3);
  c.strokeStyle='#1a120d';c.lineWidth=2;for(let i=x+4;i<x+w-14;i+=18){c.beginPath();c.moveTo(i,y+12);c.lineTo(i+9,y+4);c.lineTo(i+18,y+12);c.stroke();}
  c.fillStyle='#d9a066';for(let i=x+6;i<x+w;i+=24)c.fillRect(i,y+5,2.5,2.5);
  if(p.move){glow(c,x+w/2,y+18,30,th.acc,.8);c.fillStyle=th.acc;c.fillRect(x+w/2-16,y+13,32,3);}
}
const glowCache={};
function glow(c,x,y,r,color,a=1){
  if(hooks.Art.glows&&c===hooks.Art.buf.body.x){const m=c.getTransform(),q=m.transformPoint(new DOMPoint(x,y));hooks.Art.glows.push({x:q.x,y:q.y,r:r*Math.hypot(m.a,m.b),color,a});return;}
  let s=glowCache[color];
  if(!s){s=glowCache[color]=mkCanvas(64,64);const g=s.getContext('2d');g.fillStyle=color;g.fillRect(0,0,64,64);
    const m=g.createRadialGradient(32,32,0,32,32,32);m.addColorStop(0,'rgba(0,0,0,1)');m.addColorStop(.3,'rgba(0,0,0,.45)');m.addColorStop(1,'rgba(0,0,0,0)');
    g.globalCompositeOperation='destination-in';g.fillStyle=m;g.fillRect(0,0,64,64);}
  const o=c.globalCompositeOperation,al=c.globalAlpha;c.globalCompositeOperation='lighter';c.globalAlpha=al*a;
  c.drawImage(s,x-r,y-r,r*2,r*2);c.globalCompositeOperation=o;c.globalAlpha=al;
}
function drawBackground(c,cam,t){
  const th=Scene.theme;
  const g=c.createLinearGradient(0,0,0,VH);g.addColorStop(0,th.sky[0]);g.addColorStop(.6,th.sky[1]);g.addColorStop(1,th.sky[2]);
  c.fillStyle=g;c.fillRect(0,0,VW,VH);
  /* 遠方の光源と巨大歯車 */
  const lx=VW*.68-cam*.04;
  glow(c,lx,150,260,th.acc,.28);
  c.globalAlpha=.5;drawGear(c,lx,150,120,t*.05,th.far,th.acc+'55',24);drawGear(c,lx+150,240,62,-t*.097,th.far,th.acc+'44',14);c.globalAlpha=1;
  const layer=(img,p,dy)=>{let x=-((cam*p)%LW);for(;x<VW;x+=LW)c.drawImage(img,x,dy);};
  layer(Scene.layers[0],.16,-10);
  if(th.kind==='sky')for(let i=0;i<9;i++){const x=((i*260+t*(6+i%3*4)-cam*.25)%1500+1500)%1500-250,y=300+(i%3)*55;c.fillStyle=`rgba(235,220,205,${.07+i%3*.03})`;for(let j=0;j<6;j++){c.beginPath();c.ellipse(x+j*38,y+Math.sin(j*2+i)*9,56,18+Math.sin(j+i)*7,0,0,TAU);c.fill();}}
  /* 光の筋 */
  c.save();c.globalCompositeOperation='lighter';
  for(let i=0;i<4;i++){const x=((i*370+140-cam*.25)%1500+1500)%1500-250,a=.028+.018*Math.sin(t*.6+i*2);
    c.fillStyle=th.acc;c.globalAlpha=a;c.beginPath();c.moveTo(x,0);c.lineTo(x+60,0);c.lineTo(x+220,VH);c.lineTo(x+90,VH);c.fill();}
  c.restore();
  for(const q of Scene.gears){const x=((q.x-cam*q.p)%2300+2300)%2300-300;if(x>-120&&x<VW+120)drawGear(c,x,q.y,q.r,t*q.s,th.far,'rgba(200,150,100,.2)',Math.round(q.r/6));}
  layer(Scene.layers[1],.42,6);
  /* 吊り鎖とピストン */
  for(let i=0;i<5;i++){
    const x=((i*470+80-cam*.55)%2350+2350)%2350-200;if(x<-60||x>VW+60)continue;
    const sw=Math.sin(t*.8+i)*14,len=90+i*26;
    c.strokeStyle='#10100e';c.lineWidth=4;c.setLineDash([9,4]);c.beginPath();c.moveTo(x,0);c.lineTo(x+sw,len);c.stroke();c.setLineDash([]);
    drawGear(c,x+sw,len+14,15,t+i,'#241c16','#7a5536',8);
    const py_=Math.sin(t*1.6+i*1.7)*30;
    if(!['factory','reactor','city','arsenal','furnace','control'].includes(th.kind))continue;
    c.globalAlpha=.4;c.fillStyle='#171412';c.fillRect(x+190,330,34,130);c.fillStyle='#4a3626';c.fillRect(x+200,290+py_,14,60);c.fillStyle='#6b4a30';c.fillRect(x+188,282+py_,38,14);c.globalAlpha=1;
  }
  drawAmbient(c,cam,t,th);
  /* 蒸気 */
  for(const v of Scene.vents){
    const x=((v.x-cam*.6)%2500+2500)%2500-300;if(x<-80||x>VW+80)continue;
    for(let i=0;i<5;i++){const k=(t*.35+i/5+v.p)%1;c.globalAlpha=(1-k)*.12;c.fillStyle='#cfe0d8';c.beginPath();c.arc(x+Math.sin(k*5+v.p)*14+k*24,v.y-k*130,8+k*30,0,TAU);c.fill();}
    c.globalAlpha=1;
  }
  /* 浮遊する機械文字 */
  for(const r of Scene.runes){
    const x=((r.x-cam*.5)%2400+2400)%2400-200;if(x<-30||x>VW+30)continue;
    const Q=seeded(r.g),y=r.y+Math.sin(t*.7+r.p)*10;
    c.strokeStyle=th.acc;c.globalAlpha=.22+.2*Math.sin(t*1.3+r.p);c.lineWidth=1.6;c.beginPath();c.arc(x,y,9,Q()*3,Q()*3+4);
    for(let i=0;i<3;i++){c.moveTo(x+Q()*16-8,y+Q()*16-8);c.lineTo(x+Q()*16-8,y+Q()*16-8);}c.stroke();glow(c,x,y,18,th.acc,.8);c.globalAlpha=1;
  }
  /* 底の霧 */
  const f=c.createLinearGradient(0,330,0,VH);f.addColorStop(0,'rgba(0,0,0,0)');f.addColorStop(1,'rgba(0,4,6,.6)');c.fillStyle=f;c.fillRect(0,330,VW,VH-330);
}
function drawForeground(c,cam,t){
  const th=Scene.theme;
  for(let i=0;i<5;i++){
    const x=((i*610+240-cam*1.3)%3050+3050)%3050-300;if(x<-80||x>VW+80)continue;
    c.strokeStyle='#030707';c.lineWidth=7;c.beginPath();c.moveTo(x,-5);c.quadraticCurveTo(x+40+Math.sin(t+i)*8,70,x+110,-5);c.stroke();
    if(th.moss>.2){c.fillStyle='#07140e';for(let j=0;j<9;j++){c.beginPath();c.ellipse(x+12+j*11,16+Math.sin(j/8*Math.PI)*24,9,4,j,0,TAU);c.fill();}}
    else{c.fillStyle='#030707';gearPath(c,x+55,-8,42,10,t*.2);c.fill();}
  }
  for(let i=0;i<34;i++){
    const x=((i*137.3+t*(6+i%5*3)-cam*(.6+i%3*.2))%1000+1000)%1000-20,y=(i*91.7+Math.sin(t*.5+i)*26+(th.kind==='fort'||th.kind==='factory'?-t*22:t*7)+10000)%VH;
    glow(c,x,y,3+i%3*2,i%4?th.acc:'#ffb066',.55);
  }
}
let vignette=null;
function drawVignette(c){
  if(!vignette){vignette=mkCanvas(VW,VH);const v=vignette.getContext('2d'),g=v.createRadialGradient(VW/2,VH/2,220,VW/2,VH/2,620);
    g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.62)');v.fillStyle=g;v.fillRect(0,0,VW,VH);}
  c.drawImage(vignette,0,0);
}
/* 場所ごとの動く環境演出 */
function drawAmbient(c,cam,t,th){
  const k=th.kind,wx=(i,p,sp=0)=>((i*137+t*sp-cam*p)%1100+1100)%1100-70;
  c.save();
  if(k==='flooded'){
    c.globalCompositeOperation='lighter';c.strokeStyle='#8fe8ff';c.lineWidth=2;for(let j=0;j<4;j++){c.globalAlpha=.07;c.beginPath();for(let x=0;x<=VW;x+=24)c.lineTo(x,40+j*30+Math.sin(x*.02+t*1.3+j*2)*9+Math.sin(x*.05-t+j)*5);c.stroke();}
    c.globalAlpha=.35;c.lineWidth=1.2;for(let i=0;i<22;i++){const y=VH-((t*(24+i%5*11)+i*71)%VH);c.beginPath();c.arc(wx(i,.5)+Math.sin(t*2+i)*7,y,1.5+i%4,0,TAU);c.stroke();}
    for(let i=0;i<5;i++){const x=wx(i*3,.3,26+i*6),y=130+i*52+Math.sin(t+i)*14;c.globalAlpha=.3;c.fillStyle='#04202a';c.beginPath();c.ellipse(x,y,20,6,0,0,TAU);c.fill();c.beginPath();c.moveTo(x-16,y);c.lineTo(x-30,y-7+Math.sin(t*7+i)*3);c.lineTo(x-30,y+7+Math.sin(t*7+i)*3);c.fill();}
  }else if(k==='furnace'){
    for(let i=0;i<42;i++){const y=VH-((t*(40+i%7*19)+i*97)%VH);glow(c,wx(i,.6)+Math.sin(t*2+i)*16,y,3+i%3*2,i%4?'#ff7a20':'#ffd060',.7);}
    glow(c,VW/2,VH+60,520,'#ff5a10',.22+.05*Math.sin(t*2));
  }else if(k==='treecity'){
    for(let i=0;i<20;i++){const y=(t*(22+i%5*8)+i*89)%VH,x=wx(i,.55,-14)+Math.sin(t*1.4+i)*26;c.fillStyle=i%3?'#8ab84a':'#d8c060';c.globalAlpha=.55;c.beginPath();c.ellipse(x,y,5,2.4,t*2+i,0,TAU);c.fill();}
    for(let i=0;i<10;i++)glow(c,wx(i*5,.4)+Math.sin(t+i*2)*30,140+(i*53)%260+Math.cos(t*.7+i)*20,6,'#c8ff70',.4+.4*Math.sin(t*3+i));
  }else if(k==='breeding'){
    for(let i=0;i<24;i++){const y=VH-((t*(12+i%5*6)+i*61)%VH);glow(c,wx(i,.5)+Math.sin(t+i)*20,y,4+i%3*2,'#ff7ab8',.35);}
    glow(c,VW/2,VH,460,'#ff4a90',.08+.06*Math.max(0,Math.sin(t*2.2)));
  }else if(k==='corridor'){
    c.fillStyle='#fff0e0';for(let i=0;i<10;i++){const x=wx(i*3,.2,30+i%3*14),y=360+(i%4)*32;c.globalAlpha=.08;c.beginPath();c.ellipse(x,y,110,20,0,0,TAU);c.fill();}
    c.strokeStyle='#ffe8d0';c.lineWidth=1.5;c.globalAlpha=.55;for(let i=0;i<6;i++){const x=wx(i*2,.25,48),y=90+i*24+Math.sin(t*1.5+i)*8,f=Math.sin(t*6+i)*5;c.beginPath();c.moveTo(x-8,y-f);c.lineTo(x,y);c.lineTo(x+8,y-f);c.stroke();}
  }else if(k==='control'){
    c.globalCompositeOperation='lighter';c.fillStyle=th.acc;for(let i=0;i<12;i++){const x=wx(i*4,.35),y=(t*(60+i%4*30)+i*131)%VH;c.globalAlpha=.25;c.fillRect(x,y,2,26);c.globalAlpha=.6;c.fillRect(x-1,y+24,4,4);}
    c.globalAlpha=.06;c.fillRect(0,(t*70)%VH,VW,3);
  }else if(k==='frozen'){
    /* 空中で静止した雨と瓦礫 */
    c.strokeStyle='#d8ccff';c.lineWidth=1.2;c.globalAlpha=.3;for(let i=0;i<50;i++){const x=wx(i,.6),y=(i*83)%430;c.beginPath();c.moveTo(x,y);c.lineTo(x-3,y+13);c.stroke();}
    c.fillStyle='#8a80a8';c.globalAlpha=.5;for(let i=0;i<10;i++){const x=wx(i*7,.45),y=120+(i*71)%270;c.save();c.translate(x,y);c.rotate(i);c.fillRect(-7,-4,14,8);c.restore();}
  }else if(k==='arsenal'){
    for(let i=0;i<3;i++){const x=wx(i*9,.3),a=Math.PI/2+Math.sin(t*.7+i*2)*.6;c.globalCompositeOperation='lighter';c.fillStyle=th.acc;c.globalAlpha=.05;c.beginPath();c.moveTo(x,50);c.lineTo(x+Math.cos(a-.13)*440,50+Math.sin(a-.13)*440);c.lineTo(x+Math.cos(a+.13)*440,50+Math.sin(a+.13)*440);c.fill();}
  }else if(k==='aegis'){
    c.globalCompositeOperation='lighter';c.strokeStyle='#ff5a6a';c.lineWidth=1;for(let i=0;i<3;i++){const x=wx(i*9,.4),a=Math.PI/2+Math.sin(t*.9+i*2.4)*.8;c.globalAlpha=.3;c.beginPath();c.moveTo(x,0);c.lineTo(x+Math.cos(a)*520,Math.sin(a)*520);c.stroke();}
  }else if(k==='path'){
    c.globalCompositeOperation='lighter';c.strokeStyle=th.acc;for(let i=0;i<4;i++){const p=(t*.22+i/4)%1;c.globalAlpha=(1-p)*.16;c.lineWidth=2+p*4;c.beginPath();c.arc(VW*.72-cam*.03,170,30+p*380,0,TAU);c.stroke();}
    for(let i=0;i<16;i++){const y=VH-((t*(30+i%4*16)+i*101)%VH);glow(c,wx(i,.5),y,4,'#48ffd0',.55);}
  }
  c.restore();
}

export {Scene, drawBackground, drawForeground, drawGear, drawPlatform, drawVignette, glow,
  preRenderStage};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {drawGear, gearPath, glow, preRenderStage});

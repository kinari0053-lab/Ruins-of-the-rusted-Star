/* 敵とボスの描画 */
import {hooks} from '../core/store.js';
import {TAU, lerp, mkCanvas, clamp, rnd, VH, VW, sign} from '../core/util.js';
import {G} from '../state.js';
import {smoke} from '../effects.js';
import {floorBelow} from '../world.js';
import {ex, FOE, px, ey} from '../enemies.js';
import {phaseOf} from '../bosses.js';
import {STAGES} from '../stages.js';
import {glow, drawGear} from './scenery.js';
import {limb} from './actors.js';

/* ===== 敵の描画（ゲーム本編と図鑑で共有） ===== */
/* col=発光色, box=[左右の半幅, 上, 下]（足元中央が原点） */
const STYLE={
  scout:{col:'#ffab3d',box:[46,56,10]}, soldier:{col:'#3df0c8',box:[66,92,10]},
  golem:{col:'#ffab3d',box:[88,136,12]}, turret:{col:'#3df0c8',box:[52,64,8]},
  drone:{col:'#3df0c8',box:[46,56,14]}, mbeast:{col:'#ffab3d',box:[70,70,10]},
  ptero:{col:'#ffc857',box:[72,72,42]}, beast:{col:'#b8f060',box:[64,68,10]},
  insect:{col:'#b8f060',box:[58,62,14]}, lurker:{col:'#d8f25a',box:[46,56,12]},
  grinder:{col:'#ffcf33',box:[120,178,16]}, forge:{col:'#ff9a1f',box:[150,230,16]},
  zephyr:{col:'#8fe9ff',box:[150,160,44]}, bastion:{col:'#c08bff',box:[150,190,14]},
  archaeon:{col:'#fff3b0',box:[138,218,44]}, hand:{col:'#fff3b0',box:[50,52,48]}
};
const Art={col:'#3df0c8',portrait:false,glows:null,buf:{}};
function plate(c,pts,fill,stroke='#040808'){
  c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=2;c.stroke();
}
function rect(c,x,y,w,h,fill){plate(c,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],fill);}
function disc(c,x,y,r,fill,stroke='#040808'){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke();}}
function oval(c,x,y,rx,ry,fill,stroke='#040808',rot=0){c.beginPath();c.ellipse(x,y,rx,ry,rot,0,TAU);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke();}}
function eye(c,x,y,r,col=Art.col){glow(c,x,y,r*3.6,col,.9);disc(c,x,y,r,col,'#030808');disc(c,x+r*.25,y-r*.25,r*.36,'#fff',null);}
function metalFill(c,h,a='#96a8a4',b='#44524f',d='#1b2323'){const g=c.createLinearGradient(0,-h,0,0);g.addColorStop(0,a);g.addColorStop(.45,b);g.addColorStop(1,d);return g;}
function seam(c,pts,col='rgba(255,235,200,.35)',w=1.2){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.strokeStyle=col;c.lineWidth=w;c.stroke();}
/* 頭部を首の位置で傾け、主人公を見据える */
function head(c,e,x,y,fn){c.save();c.translate(x,y);c.rotate(e.look||0);fn();c.restore();}
const DRAW={
scout(c,e){const t=e.anim*10;c.scale(1,e.pose==='coil'?.76:1);const spin=e.pose==='dash'?G.t*40:(e.x||0)*.1+t*.02;
  drawGear(c,12,-10,7,spin,'#2c2018','#7a5434',8);
  plate(c,[[-20,-12],[-13,-28],[5,-31],[11,-13]],metalFill(c,32,'#c9905a','#7a5030','#2e1d12'));
  plate(c,[[-13,-28],[-23,-37],[-4,-31]],'#5c6c68');seam(c,[[-12,-22],[2,-24]]);
  head(c,e,5,-20,()=>{plate(c,[[-2,-11],[11,-9],[14,9],[0,9]],metalFill(c,12,'#d8a66c','#8a5a34','#3a2416'));
    plate(c,[[11,-9],[19,-4],[20,6],[14,9]],'#4a3020');eye(c,6,-1,4);eye(c,15.5,-1,2.3);});
  drawGear(c,-9,-8,9.5,spin,'#4a3424','#d08a4a',8);},
soldier(c,e){const w=Math.sin(e.anim*8)*(Math.abs(e.vx)>5?7:0);
  limb(c,[[4,-25],[10-w,-13],[10-w,-1],[15-w,0]],'#46524f',5);
  limb(c,[[8,-44],[17,-36],[15,-27]],'#46524f',4.5);
  plate(c,[[4,-50],[13,-50],[15,-41],[8,-40]],'#5c3e28');
  limb(c,[[-4,-24],[-7+w,-12],[-6+w,-1],[1+w,0]],'#8a9c98',6.5);disc(c,-7+w,-12,3,'#c99458');
  plate(c,[[-12,-47],[4,-48],[3,-22],[-8,-23]],metalFill(c,52,'#7a8a86','#394542'));
  plate(c,[[4,-48],[13,-45],[9,-22],[3,-22]],metalFill(c,52,'#b4c4c0','#64746f','#2a3432'));
  seam(c,[[-9,-33],[2,-32]]);eye(c,8,-36,2.8);
  head(c,e,1,-50,()=>{plate(c,[[-9,0],[-10,-10],[-4,-14],[6,-13],[12,-7],[10,0]],metalFill(c,14,'#b4c4c0','#56655f','#283030'));
    plate(c,[[-2,-9],[12,-8],[11,-3],[0,-4]],'#06100e');eye(c,3,-6.3,2.2);eye(c,9.6,-5.8,1.4);
    plate(c,[[-5,-14],[-8,-22],[4,-14]],'#9a6a42');seam(c,[[-7,-9],[-5,-2]]);});
  plate(c,[[-18,-49],[-5,-51],[-6,-40],[-16,-38]],'#a8744a');disc(c,-11,-45,2,'#e8c090',null);
  const a=e.pose==='raise'?-2.3:e.pose==='slash'?.55:e.pose==='tired'?1.25:-.35;
  const hx=9+Math.cos(a)*15,hy=-41+Math.sin(a)*15;limb(c,[[-8,-43],[lerp(-8,hx,.45),lerp(-43,hy,.5)+5],[hx,hy]],'#94a6a2',5.5);
  c.save();c.translate(hx,hy);c.rotate(a);rect(c,-2,-7,4,14,'#c99458');plate(c,[[2,-3.5],[33,-3],[41,0],[33,4],[2,3.5]],'#d4e2de');seam(c,[[5,0],[34,0]],'#6a8a84');c.restore();},
golem(c,e){const w=Math.sin(e.anim*4)*(Math.abs(e.vx)>5?5:0),up=e.pose==='raise',dn=e.pose==='slam';
  const fist=(hx,hy,near)=>{rect(c,hx-13,hy-12,23,25,metalFill(c,30,near?'#b09472':'#6a5844',near?'#5e4c3a':'#382e24'));plate(c,[[hx+10,hy-12],[hx+16,hy-8],[hx+16,hy+10],[hx+10,hy+13]],near?'#7a6248':'#44362a');disc(c,hx-2,hy,4,'#c99458');};
  const fx=up?26:dn?52:46,fy=up?-108:dn?-12:-34;
  limb(c,[[22,-68],[38,up?-84:-52],[fx,fy]],'#3a3028',9);fist(fx,fy,false);
  rect(c,8-w,-25,17,25,metalFill(c,26,'#5a6260','#30383a'));
  rect(c,-29+w,-24,20,24,metalFill(c,26));rect(c,-9+w,-10,7,10,'#2a3230');
  for(const x of [-28,-8]){rect(c,x,-99+Math.sin(G.t*3+x),8,18,'#4a3424');if(!Art.portrait&&Math.random()<.06)smoke(ex(e)+x*e.face,e.y-14,1,'#cfd6d0',8);}
  plate(c,[[-37,-66],[-25,-84],[8,-85],[6,-21],[-28,-23]],metalFill(c,86,'#8a7662','#483b31','#1d1814'));
  plate(c,[[8,-85],[29,-76],[36,-62],[27,-22],[6,-21]],metalFill(c,86,'#b09a80','#665444','#2a221c'));
  seam(c,[[-32,-58],[-4,-56],[-2,-30]],'#c08a58',1.5);for(const y of [-70,-50,-34])disc(c,-26,y,2,'#d9a066',null);
  oval(c,20,-50,11,15,'#141a19');glow(c,20,-50,34,'#ff9a2a',up?1:.6);
  c.save();c.translate(20,-50);c.scale(.72,1);drawGear(c,0,0,11,G.t*(up?9:2),'#ffab3d','#ffe0a0',8);c.restore();
  head(c,e,16,-76,()=>{plate(c,[[-13,4],[-12,-9],[-3,-14],[10,-12],[15,-4],[13,5]],metalFill(c,16,'#8a9894','#3a4644'));
    plate(c,[[0,-8],[15,-6],[14,0],[1,-1]],'#06100e');eye(c,4,-4,3);eye(c,12,-3.5,2);});
  const hx=up?-30:dn?36:-30,hy=up?-106:dn?-10:-28;
  limb(c,[[-22,-68],[up?-48:dn?6:-46,up?-82:-50],[hx,hy]],'#6a5848',12);disc(c,-22,-68,10,'#7a6248');disc(c,-22,-68,3.5,'#e0b070',null);fist(hx,hy,true);},
turret(c,e){const T=e.tele;const a=T?(e.face>0?T.a:Math.PI-T.a):(e.look||0)-.08;
  plate(c,[[-25,0],[-17,-16],[10,-17],[13,0]],metalFill(c,18,'#7a6450','#3d3028'));
  plate(c,[[10,-17],[19,-14],[25,0],[13,0]],'#5a4a3c');
  for(const x of [-16,-4,7])disc(c,x,-5,2.5,'#c99458');
  disc(c,-2,-23,13,metalFill(c,40));
  c.save();c.translate(-1,-30);c.rotate(a);const r=(e.recoil||0)*7;
  rect(c,4-r,-4,30,12,metalFill(c,10,'#b47e50','#6a472e'));oval(c,34-r,2,3.5,9,'#2a3230');oval(c,34-r,2,1.5,4,'#000',null);rect(c,15-r,-6,4,16,'#c99458');
  plate(c,[[-18,-9],[-9,-16],[6,-14],[8,7],[-15,9]],metalFill(c,18,'#a8b8b4','#4a5856'));
  plate(c,[[6,-14],[14,-9],[14,4],[8,7]],'#2c3836');eye(c,0,-6,4.6);eye(c,10.5,-5,2.2);seam(c,[[-14,2],[3,1]]);c.restore();},
drone(c,e){c.translate(0,-16);const s=Math.abs(Math.sin(G.t*30));
  const rotor=(x,y,k,col)=>{rect(c,x-2*k,y,4*k,10*k,col);c.fillStyle='rgba(190,230,225,.55)';c.beginPath();c.ellipse(x,y-1,(14*s+4)*k,2*k,0,0,TAU);c.fill();};
  limb(c,[[0,-2],[20,-12]],'#3a2e24',2.5);rotor(20,-19,.72,'#3a2e24');
  disc(c,-1,0,14,metalFill(c,10,'#8a9a96','#3e4a48'));
  oval(c,6,0,8,12,'#56645f');oval(c,8,0,5,8,'#08100f');eye(c,8.5,0,4.6);eye(c,14,-5,1.9);
  seam(c,[[-12,-4],[-3,-6]]);
  c.strokeStyle='#d9a066';c.lineWidth=2;c.beginPath();c.ellipse(-1,2,20,6,.14+Math.sin(G.t*3)*.15,0,Math.PI);c.stroke();
  limb(c,[[-4,-6],[-20,-9]],'#6a5040',3);rotor(-21,-17,1,'#5a4030');
  plate(c,[[-6,12],[5,12],[3,22]],'#4a5a58');glow(c,2,20,11,Art.col,.6);},
mbeast(c,e){const run=Math.abs(e.vx)>10,p=e.anim*(e.pose==='dash'?22:9),low=e.pose==='coil'?8:0;
  const leg=(i,dx,dy,col,w)=>{const bx=[-24,-12,13,23][i]+dx,s=run?Math.sin(p+i*1.7)*10:0;limb(c,[[bx,-21+low+dy],[bx-6+s*.5,-10+low/2+dy],[bx+s,dy]],col,w);disc(c,bx-6+s*.5,-10+low/2+dy,w*.5,'#c99458');};
  leg(1,7,-3,'#3a2e26',4);leg(3,7,-3,'#3a2e26',4);
  c.save();c.translate(0,low);limb(c,[[-32,-28],[-46,-36],[-50,-24]],'#6a5040',3);
  plate(c,[[-34,-22],[-24,-40],[8,-43],[22,-30],[16,-14],[-26,-14]],metalFill(c,44,'#a9805a','#5a4030','#211610'));
  for(let i=0;i<4;i++)plate(c,[[-22+i*11,-40],[-17+i*11,-51],[-12+i*11,-41]],'#6a7a76');
  drawGear(c,-12,-27,9,G.t*6,'#2a3230','#d9a066',8);seam(c,[[-28,-24],[14,-22]]);
  c.restore();leg(0,0,0,'#8a6a4a',5.5);leg(2,0,0,'#8a6a4a',5.5);c.translate(0,low);
  head(c,e,20,-30,()=>{plate(c,[[-4,-9],[14,-11],[18,9],[0,8]],metalFill(c,12,'#b88c62','#6a4a34','#2a1c14'));
    plate(c,[[14,-11],[27,-5],[27,7],[18,9]],'#4a362a');plate(c,[[-2,-9],[-1,-20],[8,-10]],'#6a7a76');plate(c,[[16,-10],[24,-17],[23,-7]],'#4e5c58');
    plate(c,[[3,9],[25,8],[18,15]],'#5a6a68');for(let i=0;i<4;i++)plate(c,[[6+i*5,8],[8+i*5,13],[10+i*5,8]],'#e8e0d0');
    eye(c,9,-2,3.8);eye(c,21.5,-1,2.6);});},
ptero(c,e){c.translate(0,-15);const dive=e.pose==='dash',f=dive?-.6:Math.sin(e.anim*8);c.rotate(dive?.55:0);
  const wing=(dx,k,col)=>{const tipx=-14+dx,tipy=f*26*k-6;plate(c,[[-4,-4],[-18,tipy-10],[-46*k+dx,tipy],[-28,tipy+2],[tipx-6,tipy+10],[-12,4]],col);
    seam(c,[[-4,-4],[-18,tipy-10],[-46*k+dx,tipy]],'rgba(255,230,180,.45)',1.5);};
  wing(22,.72,'#39442f');
  plate(c,[[-20,2],[-4,-9],[14,-7],[17,6],[-2,11]],'#718258');limb(c,[[-18,2],[-36,8],[-44,4]],'#56654a',3);
  plate(c,[[-4,4],[12,1],[14,7],[-2,10]],'#a0a878');
  head(c,e,14,-4,()=>{plate(c,[[-4,-7],[9,-10],[15,0],[3,7]],'#8a9466');plate(c,[[9,-10],[18,-7],[34,2],[15,0]],'#a8a874');plate(c,[[3,6],[15,1],[30,6]],'#6c7450');
    plate(c,[[0,-8],[-17,-23],[10,-9]],'#b8663c');eye(c,5,-3.5,3);eye(c,13,-5,1.9);});
  wing(0,1,'#62754f');},
beast(c,e){const run=Math.abs(e.vx)>10,p=e.anim*14,low=e.pose==='coil'?7:0;
  const leg=(i,dx,dy,col,w)=>{const bx=[-20,-10,9,18][i]+dx,s=run?Math.sin(p+i*1.6)*9:0;limb(c,[[bx,-18+low+dy],[bx+4+s*.4,-9+low/2+dy],[bx+s,dy],[bx+s+4,dy]],col,w);};
  leg(1,7,-3,'#46301f',4);leg(3,7,-3,'#46301f',4);
  c.save();c.translate(0,low);limb(c,[[-27,-20],[-42,-29],[-48,-17]],'#74503a',4);
  c.fillStyle='#805a40';c.strokeStyle='#040808';c.lineWidth=2;c.beginPath();c.moveTo(-28,-18);c.quadraticCurveTo(-18,-43,8,-35);c.quadraticCurveTo(24,-32,18,-15);c.quadraticCurveTo(-4,-8,-28,-18);c.fill();c.stroke();
  for(let i=0;i<5;i++)plate(c,[[-20+i*7,-34],[-20+i*7,-45+Math.abs(i-2)],[-14+i*7,-35]],'#d8c9a8');
  for(let i=0;i<4;i++)seam(c,[[-14+i*7,-30],[-18+i*7,-18]],'rgba(255,220,170,.4)');
  c.restore();leg(0,0,0,'#9a7050',5.5);leg(2,0,0,'#9a7050',5.5);c.translate(0,low);
  head(c,e,17,-27,()=>{const open=e.pose==='dash'||e.pose==='slash'?7:1;
    plate(c,[[3,4],[24,4+open],[7,11+open]],'#5c3a2c');
    plate(c,[[-5,-9],[11,-11],[15,6],[-1,9]],'#94684a');plate(c,[[11,-11],[23,-5],[25,4],[15,6]],'#6e4a36');
    for(let i=0;i<4;i++)plate(c,[[9+i*4,4],[10.5+i*4,9],[12+i*4,4]],'#fff5e0');
    plate(c,[[-2,-9],[-6,-23],[6,-10]],'#d8c9a8');plate(c,[[13,-11],[19,-20],[20,-7]],'#b8a888');
    eye(c,6,-2,3.3);eye(c,19,-1.5,2.2);});},
insect(c,e){
  if(e.pose==='roll'){c.translate(0,-22);c.rotate(G.t*18);disc(c,0,0,23,'#44665a');for(let i=0;i<7;i++){const a=i*TAU/7;plate(c,[[Math.cos(a-.2)*22,Math.sin(a-.2)*22],[Math.cos(a)*32,Math.sin(a)*32],[Math.cos(a+.2)*22,Math.sin(a+.2)*22]],'#a8c8ae');}disc(c,0,0,9,'#8a5a32');return;}
  const p=Math.sin(e.anim*10)*(Math.abs(e.vx)>5?4:0),up=e.pose==='tired';
  for(let i=0;i<3;i++){const bx=-10+i*13,s=i%2?p:-p;limb(c,[[bx,-16],[bx+6+s,-22],[bx+9+s,-3]],'#382e46',2.6);}
  plate(c,[[-28,-12],[-24,-30],[-8,-41],[9,-39],[18,-24],[15,-12]],up?'#7a6a78':metalFill(c,42,'#a0e0c0','#34745e','#12281f'));
  seam(c,[[-22,-28],[-6,-37],[9,-36]],'rgba(230,255,240,.6)',1.5);
  for(const x of [-14,-1,10]){c.beginPath();c.moveTo(x-6,-13);c.quadraticCurveTo(x,-35,x+3,-37);c.strokeStyle='#0c1c16';c.lineWidth=2;c.stroke();}
  for(let i=0;i<3;i++){const bx=-18+i*14,s=i%2?-p:p;limb(c,[[bx,-13],[bx-7+s,-19],[bx-9+s,0]],'#76648a',3.4);}
  head(c,e,19,-20,()=>{const m=e.pose==='raise'?9:4;plate(c,[[-4,-9],[8,-9],[12,7],[-2,8]],'#5c4c70');plate(c,[[8,-9],[17,-4],[17,6],[12,7]],'#443656');
    plate(c,[[13,3],[25,1-m],[18,8]],'#b8a890');plate(c,[[6,6],[21,8+m*.6],[9,11]],'#e8d8b8');
    eye(c,4,-2,3.4);eye(c,13.5,-1.5,2.4);seam(c,[[5,-8],[10,-18],[18,-21]],'#c8b8d8',1.5);seam(c,[[13,-7],[21,-13],[28,-13]],'#8a7a9a',1.5);});
  if(e.guard&&!Art.portrait){c.strokeStyle='rgba(235,255,245,.6)';c.lineWidth=2;c.beginPath();c.arc(4,-20,31,-.9,.7);c.stroke();}},
lurker(c,e){const ceil=e.noGrav&&e.y<90;if(ceil){c.translate(0,-30);c.scale(1,-1);}
  const p=Math.sin(e.anim*12)*3;
  const leg=(x,kx,ky,fx,col,w)=>limb(c,[[x,-15],[kx,ky],[fx,0]],col,w);
  leg(2,18,-34+p,24,'#3a2e48',2.4);leg(-2,-6,-36-p,-10,'#3a2e48',2.4);leg(6,28,-27-p,34,'#3a2e48',2.4);
  oval(c,-9,-17,17,12.5,'#48385c','#040408',-.12);for(let i=0;i<3;i++){disc(c,-18+i*7,-20+i%2*5,2.4,'#c8a0ff',null);glow(c,-18+i*7,-20+i%2*5,7,'#b86bff',.7);}
  seam(c,[[-22,-22],[-8,-28],[4,-22]],'rgba(220,200,255,.5)');
  leg(-6,-27,-31+p,-32,'#74608c',3.2);leg(0,-15,-29-p,-17,'#74608c',3.2);leg(8,17,-25+p,15,'#74608c',3.2);
  head(c,e,9,-15,()=>{oval(c,3,0,11,9.5,'#64507c');oval(c,9,1,6,7.5,'#4c3c62');
    eye(c,4,-3,3);eye(c,11,-2.5,2.2);eye(c,2,3,1.6);eye(c,9,3.5,1.3);
    plate(c,[[9,7],[14,15],[6,10]],'#e8d8f0');plate(c,[[14,5],[20,11],[11,8]],'#b8a8c8');});},
grinder(c,e){const spin=e.pose==='roll'?G.t*16:G.t*1.2,w=Math.sin(e.anim*5)*(Math.abs(e.vx)>5?8:0),hot=e.hot||Art.col;
  const leg=(s,dx,dy,col,f)=>{limb(c,[[s*34+dx,-50+dy],[s*62+dx+w*s,-28+dy],[s*50+dx+w*s,-6+dy]],col,f?15:11);rect(c,s*50+dx+w*s-18,-13+dy,38,13,f?'#4a382a':'#2a2018');};
  leg(-1,20,-5,'#33261c',0);leg(1,16,-5,'#33261c',0);
  c.save();c.translate(-16,-72);c.scale(.84,1);drawGear(c,0,0,70,spin,'#38261a','#8a6038',16);c.restore();
  c.save();c.translate(-4,-70);c.scale(.86,1);drawGear(c,0,0,72,spin,'#765036','#e0a46a',16);drawGear(c,4,0,48,-spin*1.6,'#404c4a','#a0c0b8',12);c.restore();
  leg(-1,0,0,'#6a5240',1);leg(1,0,0,'#6a5240',1);
  head(c,e,18,-84,()=>{plate(c,[[-22,-18],[2,-30],[30,-22],[28,20],[-16,22]],metalFill(c,30,'#b4c0bc','#4c5854'));
    plate(c,[[30,-22],[48,-8],[46,15],[28,20]],'#38443f');plate(c,[[-4,-12],[46,-9],[44,3],[-2,2]],'#080e0c');
    eye(c,14,-5,e.pose==='raise'?10:7.5,hot);eye(c,37,-4,e.pose==='raise'?6:4.5,hot);seam(c,[[-16,10],[24,11]]);});
  drawGear(c,-52,-114,22,-G.t*3,'#4a3626','#c99458',9);drawGear(c,36,-121,14,G.t*4,'#4a3626','#c99458',8);
  for(const x of [-30,-8]){rect(c,x,-152,9,26,'#2a2a28');if(!Art.portrait&&Math.random()<.12)smoke(ex(e)+x*e.face,e.y-20,1,'#cfd0c8',10);}},
forge(c,e){const w=Math.sin(e.anim*3)*(Math.abs(e.vx)>5?7:0),up=e.pose==='raise'||e.pose==='roar',sl=e.pose==='slash',hot=e.hot||Art.col;
  const fist=(x,y,near)=>{rect(c,x-22,y-20,38,42,metalFill(c,60,near?'#b08e74':'#6a5446',near?'#5c4434':'#382a22'));plate(c,[[x+16,y-20],[x+26,y-13],[x+26,y+17],[x+16,y+22]],near?'#6c5040':'#3a2c22');glow(c,x-2,y,26,'#ff9a2a',near?.7:.4);disc(c,x-3,y,7,near?'#ffab3d':'#8a5a2a');};
  const rx=up?66:sl?128:100,ry=up?-188:sl?-32:-68;
  limb(c,[[40,-140],[78,up?-150:-108],[rx,ry]],'#3a2e26',15);fist(rx,ry,false);
  rect(c,12-w,-56,30,56,metalFill(c,55,'#4e4640','#282220'));rect(c,8-w,-12,40,12,'#1e1814');
  rect(c,-48+w,-55,36,55,metalFill(c,55,'#7a6e64','#3e352e'));rect(c,-52+w,-12,46,12,'#2e261f');
  for(const x of [-52,-22]){rect(c,x,-198,18,40,'#2e2620');if(!Art.portrait&&Math.random()<.15)smoke(ex(e)+(x+9)*e.face,e.y-18,1,'#8a7a70',16);}
  plate(c,[[-64,-145],[-42,-165],[10,-167],[14,-52],[-48,-52]],metalFill(c,168,'#866a56','#453328','#1c130e'));
  plate(c,[[10,-167],[46,-156],[62,-136],[46,-52],[14,-52]],metalFill(c,168,'#aa8a70','#5c4434','#241a12'));
  seam(c,[[-54,-128],[-14,-122],[-12,-66]],'#c08a58',2);for(let i=0;i<5;i++)disc(c,-50,-132+i*17,2.5,'#d9a066',null);
  oval(c,32,-105,21,33,'#120a06');glow(c,30,-105,70,'#ff8a1a',.85+.1*Math.sin(G.t*9));oval(c,33,-105,15,24,'#ff9a1f',null);oval(c,35,-105,7,12+Math.sin(G.t*9)*3,'#fff0b0',null);
  for(const x of [22,33,44])seam(c,[[x,-134],[x-1,-76]],'#1c130e',4);
  head(c,e,16,-164,()=>{plate(c,[[-24,0],[-20,-24],[8,-28],[10,0]],metalFill(c,28,'#98a4a0','#3e4a46'));plate(c,[[8,-28],[30,-18],[30,0],[10,0]],'#57635e');
    plate(c,[[-4,-18],[30,-13],[30,-5],[-3,-8]],'#0a0806');eye(c,8,-12,4.5,hot);eye(c,23,-10,3.2,hot);plate(c,[[-14,-25],[-22,-42],[0,-28]],'#c99458');});
  const hx=up?-70:sl?112:-62,hy=up?-188:sl?-28:-62;
  limb(c,[[-46,-138],[up?-90:sl?34:-92,up?-148:-104],[hx,hy]],'#685244',20);disc(c,-46,-138,17,'#7a5e4a');disc(c,-46,-138,6,'#ffb45a');fist(hx,hy,true);},
zephyr(c,e){const dive=e.pose==='dash',f=dive?-.5:Math.sin(e.anim*(e.pose==='tired'?2:5)),hot=e.hot||Art.col;c.translate(0,-45);
  const wing=(dx,k,a,b)=>{const tx=-84+dx,ty=f*55*k-32;limb(c,[[dx*.2,-8],[-26+dx,ty-22],[tx-30,ty]],'#8a7048',8*k);
    for(let i=0;i<5;i++){const q=i/5;plate(c,[[lerp(-8+dx,tx-20,q),lerp(-6,ty-8,q)],[lerp(-28+dx,tx-44,q),lerp(20,ty+26,q)],[lerp(-30+dx,tx-30,q),lerp(-6,ty,q)]],i%2?a:b);}
    glow(c,tx-30,ty,18,hot,.9);disc(c,tx-30,ty,5*k,hot);};
  wing(46,.72,'#3c525a','#667c7c');
  plate(c,[[-52,0],[-22,-26],[30,-24],[48,-2],[20,22],[-30,18]],metalFill(c,30,'#d0c8a8','#6e6e5c','#2a3032'));
  seam(c,[[-44,2],[-10,8],[36,0]]);drawGear(c,-6,-2,17,G.t*4,'#3a4a4c','#e0c080',10);eye(c,-6,-2,7,hot);
  limb(c,[[34,-12],[54,-30],[64,-30]],'#8a8a72',13);
  head(c,e,66,-30,()=>{plate(c,[[-10,-10],[12,-14],[18,10],[-6,10]],metalFill(c,16,'#e0d8b8','#86866e','#3a3a30'));plate(c,[[12,-14],[42,8],[18,10]],'#a8a48a');
    plate(c,[[-6,10],[34,11],[8,18]],'#5a5e50');for(let i=0;i<4;i++)plate(c,[[8+i*7,10],[11+i*7,16],[14+i*7,10]],'#f0e8d0');
    plate(c,[[-6,-10],[-30,-34],[6,-12]],'#c99458');plate(c,[[10,-13],[2,-28],[18,-9]],'#9a7040');eye(c,4,-2,5,hot);eye(c,18,-1,3.4,hot);});
  limb(c,[[-48,4],[-80,20],[-108,6+Math.sin(G.t*4)*10]],'#7a7a68',7);plate(c,[[-104,6],[-128,-6],[-118,16]],'#c99458');
  wing(0,1,'#6e929a','#c0d4d0');},
bastion(c,e){const hot=e.hot||Art.col,r=(e.recoil||0)*12;
  const leg=(i,dx,dy,col,k)=>{const x=[-76,-42,40,74][i]+dx,w=Math.sin(e.anim*4+i*1.6)*(Math.abs(e.vx)>5?7:0);limb(c,[[x*.6,-55+dy],[x+w,-38+dy],[x+w*1.3,-7+dy]],col,13*k);rect(c,x+w*1.3-14*k,-11+dy,28*k,11,k<1?'#1a1216':'#3a2a30');disc(c,x+w,-38+dy,5*k,'#a87a48');};
  for(let i=0;i<4;i++)leg(i,22,-6,'#342a2e',.75);
  plate(c,[[-80,-52],[-68,-100],[40,-104],[44,-42],[-66,-42]],metalFill(c,105,'#8a747a','#47373d','#1c1216'));
  plate(c,[[40,-104],[78,-88],[88,-68],[70,-46],[44,-42]],metalFill(c,105,'#a88e94','#5e4a52','#261a20'));
  for(let i=0;i<5;i++)disc(c,-58+i*23,-56,3.5,'#c99458');seam(c,[[-70,-80],[30,-84]]);
  rect(c,-72,-134,34,32,'#3a2a30');for(let i=0;i<6;i++)disc(c,-65+(i%3)*10,-126+Math.floor(i/3)*12,3,'#ffcf5a');
  drawGear(c,-8,-74,20,G.t*3,'#2a1a26','#c08bff',10);
  rect(c,-34,-160,4,26,'#8a5a42');eye(c,-32,-162,3,Math.floor(G.t*3)%2?hot:'#5a3a7a');
  head(c,e,8,-112,()=>{plate(c,[[-44,8],[-32,-24],[14,-30],[20,10]],metalFill(c,30,'#ac969a','#55424c'));plate(c,[[14,-30],[38,-12],[38,8],[20,10]],'#44323c');
    plate(c,[[-4,-16],[38,-10],[38,1],[-2,-3]],'#0a060c');eye(c,8,-9,6,hot);eye(c,30,-5,4,hot);seam(c,[[-32,0],[10,2]]);});
  rect(c,42-r,-104,72,24,metalFill(c,110,'#8a787e','#342830'));for(const x of [62,84,104])rect(c,x-r,-108,7,32,'#946248');
  oval(c,114-r,-92,6,14,'#140a18');glow(c,116-r,-92,e.pose==='coil'?34:16,'#b060ff',1);
  for(const i of [0,1,2,3])leg(i,0,0,'#66525a',1);},
archaeon(c,e){const hot=e.hot||Art.col,t=G.t,open=e.pose==='tired'?.45:1;c.translate(0,-75);
  c.strokeStyle='#7a6038';c.lineWidth=5;c.beginPath();c.ellipse(0,0,112,30,-.2+Math.sin(t*.7)*.12,Math.PI,TAU);c.stroke();
  drawGear(c,-18,0,76,t*.5,'#1c2028','#7a6440',20);drawGear(c,-6,0,72,t*.5,'#303844','#d0a868',20);drawGear(c,-2,0,56,-t*.8,'#1c2632','#8aaab0',14);
  plate(c,[[-44,-30],[-8,-64],[18,-52],[8,56],[-30,34]],metalFill(c,60,'#8a8a80','#3c4048','#181c22'));
  plate(c,[[-30,-48],[-72,-72],[-34,-24]],'#8a7048');
  head(c,e,10,-2,()=>{plate(c,[[-20,-46],[24,-50],[50,-16],[46,26],[18,52],[-14,40],[-26,0]],metalFill(c,56,'#e4e0c8','#6a6e78','#262a34'));
    plate(c,[[24,-50],[62,-70],[40,-30]],'#e0b868');plate(c,[[-20,-46],[-26,-72],[0,-48]],'#c09860');
    oval(c,16,-2,23,27,'#05080a');glow(c,18,-2,60,hot,.9);oval(c,19,-2,16*open,20*open,hot,null);oval(c,24,-2+(e.look||0)*18,6*open,9*open,'#10282a',null);disc(c,27,-6+(e.look||0)*18,2.6,'#fff',null);
    seam(c,[[-16,-32],[-2,-22],[-6,18],[-16,30]],hot,2);seam(c,[[40,-14],[42,22],[22,42]],hot,1.5);});
  c.strokeStyle='#d8b070';c.lineWidth=5;c.beginPath();c.ellipse(0,0,112,30,-.2+Math.sin(t*.7)*.12,.12,Math.PI-.55);c.stroke();
  c.strokeStyle=hot;c.lineWidth=2;c.beginPath();c.arc(0,0,95,t,t+1.6);c.stroke();c.beginPath();c.arc(0,0,95,t+Math.PI,t+Math.PI+1.6);c.stroke();},
hand(c,e){c.translate(0,-2);
  drawGear(c,-10,-6,27,G.t*2,'#2a3038','#c09860',10);
  plate(c,[[-32,-18],[14,-20],[16,10],[-36,10]],metalFill(c,30,'#c0bca8','#4e525c'));plate(c,[[14,-20],[34,-10],[36,12],[16,10]],'#444854');
  for(let k=0;k<4;k++)rect(c,-34+k*18,8+(k===3?-2:0),14,26-(k===3?4:0),metalFill(c,30,'#9a9a8e','#383c46'));
  eye(c,2,-5,6);eye(c,24,-3,3);}
};
/* 本体をいったん別キャンバスに描き、暗い縁→ネオン輪郭→本体→発光部の順で合成 */
function buffer(name,w,h){
  let b=Art.buf[name];if(!b){const cv=mkCanvas(1,1);b=Art.buf[name]={cv,x:cv.getContext('2d')};}
  if(b.cv.width<w||b.cv.height<h){b.cv.width=Math.max(b.cv.width,w);b.cv.height=Math.max(b.cv.height,h);}
  b.x.setTransform(1,0,0,1,0,0);b.x.globalCompositeOperation='source-over';b.x.globalAlpha=1;b.x.clearRect(0,0,w+4,h+4);return b;
}
function tinted(name,src,w,h,color){
  const b=buffer(name,w,h);b.x.drawImage(src,0,0,w,h,0,0,w,h);b.x.globalCompositeOperation='source-atop';b.x.fillStyle=color;b.x.fillRect(0,0,w,h);return b.cv;
}
const DIR8=[0,1,2,3,4,5,6,7].map(i=>[Math.cos(i*TAU/8),Math.sin(i*TAU/8)]);
/* c の座標系で (x,y)=足元中央 に敵を描く。o:{silhouette,flash,shake} */
function renderFoe(c,key,e,x,y,o={}){
  const st=STYLE[key],[hw,up,down]=st.box,W=hw*2,H=up+down,m=c.getTransform();
  const S=Math.min(Math.hypot(m.a,m.b),FOE[key]&&FOE[key].boss?1.7:2.4),pw=Math.ceil(W*S),ph=Math.ceil(H*S);
  const body_=buffer('body',pw,ph),g=body_.x;
  Art.col=st.col;Art.glows=[];
  g.save();g.setTransform(S,0,0,S,hw*S,up*S);g.scale(e.face,1);DRAW[key](g,e);g.restore();
  const glows=Art.glows;Art.glows=null;
  const put=(img,dx=0,dy=0)=>c.drawImage(img,0,0,pw,ph,x-hw+dx,y-up+dy,pw/S,ph/S);
  const alpha=c.globalAlpha,small=hw<80;
  if(!o.silhouette)glow(c,x,y-up*.42,hw*(small?1.05:.95),st.col,.2);
  /* 輪郭は低解像度でまとめて作り、本番キャンバスへは1回だけ描く（負荷対策） */
  const L=Math.min(S,1.15),lw=Math.ceil(W*L),lh=Math.ceil(H*L);
  const low=buffer('low',lw,lh);low.x.drawImage(body_.cv,0,0,pw,ph,0,0,W*L,H*L);
  const rim=buffer('rim',lw,lh),r=rim.x;
  const ring8=(img,alphaRim,rad)=>{r.globalAlpha=alphaRim;for(const [dx,dy] of DIR8)r.drawImage(img,0,0,lw,lh,dx*rad*L,dy*rad*L,lw,lh);};
  ring8(tinted('dark',low.cv,lw,lh,'#010507'),.42,4.2);
  ring8(tinted('neon',low.cv,lw,lh,o.silhouette?'#2f8f7c':st.col),o.silhouette?.6:.85,small?1.5:2);
  c.drawImage(rim.cv,0,0,lw,lh,x-hw,y-up,lw/L,lh/L);
  if(o.silhouette){put(tinted('flat',body_.cv,pw,ph,'#04100f'));return;}
  put(body_.cv);
  if(o.flash){c.globalAlpha=alpha*.8;put(tinted('flat',body_.cv,pw,ph,'#ffffff'));c.globalAlpha=alpha;}
  for(const q of glows)glow(c,x-hw+q.x/S,y-up+q.y/S,q.r/S,q.color,q.a*.8);
}
function drawEnemy(c,e){
  const fy=floorBelow(ex(e),e.y+e.h-6),heavy=e.w>=68;
  if(e.x+e.w<G.cam-180||e.x>G.cam+VW+180)return;
  if(fy<VH){const k=clamp(1-(fy-e.y-e.h)/300,.3,1);
    c.fillStyle=`rgba(0,0,0,${(heavy?.55:.42)*k})`;c.beginPath();c.ellipse(ex(e),fy+2,e.w*(heavy?.72:.56)*k,(heavy?9:5)*k,0,0,TAU);c.fill();
    if(heavy){c.fillStyle=`rgba(0,0,0,${.4*k})`;c.beginPath();c.ellipse(ex(e),fy+2,e.w*.42*k,4*k,0,0,TAU);c.fill();}}
  if(e.boss){drawBoss(c,e);return;}
  renderFoe(c,e.type,e,ex(e)+(e.pose==='coil'?rnd(-1.5,1.5):0),e.y+e.h,{flash:e.flash>0});
  if(e.seen&&e.hp<e.maxHp){const w=Math.max(34,e.w),x=ex(e)-w/2,y=e.y-16;c.fillStyle='#050807';c.fillRect(x-1,y-1,w+2,6);c.fillStyle='#ff5a4a';c.fillRect(x,y,w*clamp(e.hp/e.maxHp,0,1),4);}
  if(e.pose==='tired'){for(let i=0;i<3;i++){const a=G.t*5+i*TAU/3;c.fillStyle='#ffe45e';c.fillRect(ex(e)+Math.cos(a)*14-1.5,e.y-24+Math.sin(a)*4,3,3);}}
}
function drawBoss(c,e){
  const d=e.dying,p=phaseOf(e);
  e.hot=p>2?(Math.floor(G.t*8)%2?'#ffffff':STYLE[e.type].col):STYLE[e.type].col;
  c.save();let ox=0,oy=0;
  if(d!==undefined){ox=rnd(-5,5);oy=rnd(-4,4);if(G.stage===STAGES.length&&d>3)c.globalAlpha=clamp(1-(d-3)/2.6,0,1);}
  glow(c,ex(e),ey(e),e.w,STYLE[e.type].col,p>1?.3:.18);
  renderFoe(c,e.type,e,ex(e)+ox,e.y+e.h+oy,{flash:e.flash>0||(d!==undefined&&Math.floor(d*14)%2)});
  c.restore();
  if(e.hands){c.save();if(d!==undefined&&G.stage===STAGES.length&&d>3)c.globalAlpha=clamp(1-(d-3)/2,0,1);
    e.hands.forEach((h,i)=>{const s=i?1:-1;
      c.strokeStyle='rgba(255,243,176,.5)';c.lineWidth=3;c.setLineDash([4,8]);c.beginPath();c.moveTo(ex(e)+s*60,ey(e));c.quadraticCurveTo((ex(e)+h.x)/2,Math.max(ey(e),h.y)+60,h.x,h.y);c.stroke();c.setLineDash([]);
      renderFoe(c,'hand',{face:sign(px()-h.x),look:0},h.x,h.y);});
    c.restore();}
}
/* ----- 描画（原点=足元中央、右向き） ----- */
Object.assign(STYLE,{
  diver:{col:'#5ad8ff',box:[58,52,12],fit:[86,46,0]},
  sporeling:{col:'#d8f25a',box:[52,82,8],fit:[70,76,0]},
  sniperbot:{col:'#ff6a9a',box:[70,88,10],fit:[92,74,0]},
  bomber:{col:'#ff8a3a',box:[46,58,10],fit:[58,46,0]},
  shieldbot:{col:'#ffab3d',box:[62,94,10],fit:[84,82,0]},
  chrono:{col:'#c98cff',box:[60,94,12],fit:[76,82,0]},
  tyrant:{col:'#ffab3d',box:[170,200,16],fit:[260,176,0]},
  serpent:{col:'#ff8a4a',box:[170,160,48],fit:[260,148,20]},
  brood:{col:'#b8f060',box:[160,170,16],fit:[250,150,0]},
  overseer:{col:'#6fe0ff',box:[130,190,44],fit:[210,180,14]},
  aegis:{col:'#a8b8ff',box:[150,220,14],fit:[230,200,0]}
});
const legW=(e,a=8)=>Math.sin(e.anim*a)*(Math.abs(e.vx)>5?6:0);
Object.assign(DRAW,{
diver(c,e){const s=Math.sin(e.anim*(e.pose==='dash'?22:8));c.translate(0,-14);
  plate(c,[[-20,-4],[-38,-16+s*5],[-31,0+s*3],[-40,14+s*5],[-18,6]],'#2a6a78');
  plate(c,[[-24,-2],[-10,-14],[14,-13],[28,-3],[22,8],[2,13],[-18,7]],metalFill(c,26,'#7ac8c8','#2e6a74','#12282e'));
  plate(c,[[-6,-13],[2,-28+s*2],[12,-12]],'#3a8a94');plate(c,[[0,10],[-6,22-s*3],[10,11]],'#3a8a94');
  for(let i=0;i<3;i++)seam(c,[[-14+i*8,-8],[-11+i*8,6]],'rgba(180,255,250,.4)');
  head(c,e,12,-2,()=>{eye(c,6,-4,3.6);plate(c,[[6,3],[17,1],[14,8],[5,8]],'#10282c');for(let i=0;i<4;i++)plate(c,[[7+i*2.5,3],[8+i*2.5,6],[9+i*2.5,3]],'#eafff8','#08181a');
    c.strokeStyle='#8fe8ff';c.lineWidth=1.4;c.beginPath();c.moveTo(6,-10);c.quadraticCurveTo(14,-24,24,-18+s*2);c.stroke();disc(c,24,-18+s*2,2.6,'#dffcff',null);glow(c,24,-18+s*2,10,'#5ad8ff',1);});},
sporeling(c,e){const b=Math.sin(e.anim*3),sw=e.pose==='raise'?1.14:e.pose==='tired'?.9:1;
  for(const [x,d] of [[-16,-1],[-4,0],[10,1]])limb(c,[[x*.6,-8],[x+d*7,-2],[x+d*12,0]],'#5a4a30',5);
  plate(c,[[-10,-4],[-13,-24],[-7,-34],[11,-34],[15,-22],[12,-4]],metalFill(c,34,'#c8b890','#8a7a58','#3a3020'));
  c.save();c.translate(1,-34);c.scale(sw,sw+b*.03);
  plate(c,[[-26,2],[-23,-13],[-12,-23],[4,-26],[18,-20],[27,-8],[27,3],[10,0],[-8,1]],metalFill(c,30,'#c87ac0','#7a3a7a','#2c1430'));
  for(const [x,y,r] of [[-14,-9,4],[2,-17,5.5],[16,-8,3.6]]){disc(c,x,y,r,'#d8f25a');glow(c,x,y,r*3,'#d8f25a',e.pose==='raise'?1:.6);}
  c.restore();
  head(c,e,4,-22,()=>{eye(c,1,0,2.8);eye(c,9,.5,2);seam(c,[[0,8],[4,6],[8,9]],'#1a1008',1.6);});},
sniperbot(c,e){const w=legW(e),a=e.tele?(e.face>0?e.tele.a:Math.PI-e.tele.a):e.pose==='tired'?.5:(e.look||0);
  limb(c,[[3,-24],[11-w,-12],[9-w,-1],[15-w,0]],'#3e4a4a',4.5);limb(c,[[-3,-24],[-9+w,-13],[-7+w,-1],[-1+w,0]],'#8a9c98',5.5);
  plate(c,[[-9,-46],[6,-47],[8,-22],[-6,-22]],metalFill(c,48,'#8a6a7a','#4a3442','#1c1218'));
  plate(c,[[-9,-44],[-19,-18],[-10,-22],[-4,-32]],'#3a2a36');
  head(c,e,0,-49,()=>{plate(c,[[-8,1],[-9,-10],[-1,-14],[9,-10],[10,0]],metalFill(c,14,'#b4a4b0','#5a4a58','#241c24'));
    rect(c,3,-10,12,6,'#20141c');eye(c,15,-7,3);plate(c,[[-6,-13],[-14,-22],[-2,-14]],'#9a6a7a');});
  c.save();c.translate(3,-38);c.rotate(a);const rc=(e.recoil||0)*5;c.translate(-rc,0);
  plate(c,[[-12,-3],[-2,-5],[-2,4],[-14,7]],'#6b4a30');rect(c,-2,-5,20,9,'#56646a');rect(c,18,-2.5,32,4.5,'#9ab0ac');rect(c,48,-4,6,7,'#c99458');rect(c,4,-10,14,5,'#a8743c');eye(c,19,-7.5,2,'#ff6a9a');c.restore();
  limb(c,[[-4,-41],[2,-30],[10,-37]],'#a4b4b0',4);},
bomber(c,e){const t=e.anim*18,hot=e.pose==='coil';c.translate(0,hot?rnd(-1,1):0);
  for(let i=0;i<3;i++){const p=Math.sin(t+i*2)*(Math.abs(e.vx)>5?4:0),x=-12+i*12;
    limb(c,[[x,-12],[x-9+p,-19],[x-13+p,0]],'#5a4434',2.6);limb(c,[[x,-10],[x+9-p,-17],[x+13-p,0]],'#a8784a',3);}
  disc(c,-5,-19,14,metalFill(c,34,'#b0704a','#6a3a24','#26130c'));seam(c,[[-18,-19],[8,-19]],'#e0a060',1.6);
  const on=hot?Math.floor(G.t*14)%2:Math.floor(G.t*2)%2;disc(c,-6,-23,5,on?'#fff2a0':'#ff5a1f');glow(c,-6,-23,hot?30:16,'#ff7a20',1);
  c.strokeStyle='#c9b090';c.lineWidth=1.6;c.beginPath();c.moveTo(-8,-32);c.quadraticCurveTo(-14,-42,-6,-44);c.stroke();glow(c,-6,-44,9,'#ffd060',on?1:.4);
  head(c,e,9,-16,()=>{plate(c,[[-4,-8],[9,-7],[13,3],[6,8],[-4,6]],metalFill(c,16,'#c89868','#7a5434','#2e1e12'));eye(c,4,-2,3);eye(c,10,0,1.8);plate(c,[[7,6],[14,8],[9,11]],'#e8d8b0');});},
shieldbot(c,e){const w=legW(e,5),tired=e.pose==='tired',up=e.pose==='raise';
  rect(c,4-w,-22,13,22,metalFill(c,22,'#5a6260','#30383a'));rect(c,-19+w,-22,14,22,metalFill(c,22));
  plate(c,[[-22,-54],[-10,-66],[10,-64],[14,-22],[-16,-20]],metalFill(c,66,'#9a8a6a','#584a36','#221c12'));
  for(const y of [-52,-40,-30])disc(c,-14,y,2,'#d9a066',null);
  head(c,e,0,-64,()=>{plate(c,[[-10,2],[-10,-10],[0,-15],[11,-9],[11,2]],metalFill(c,16,'#b4c4c0','#56655f','#283030'));rect(c,0,-7,11,4,'#06100e');eye(c,5,-5,2.4);plate(c,[[-2,-15],[-6,-24],[4,-14]],'#c0392b');});
  c.save();c.translate(tired?14:24,tired?-20:up?-52:-34);c.rotate(tired?.85:up?-.25:0);
  plate(c,[[-7,-32],[10,-28],[13,0],[10,28],[-3,34],[-9,22],[-9,-22]],metalFill(c,40,'#c8a860','#8a6a34','#3a2a12'));
  plate(c,[[-3,-23],[6,-20],[8,0],[6,20],[-3,24]],'#4a4030');drawGear(c,2,0,8,G.t*2,'#6a5a30','#ffe0a0',8);eye(c,2,0,2.6,'#ffab3d');c.restore();
  limb(c,[[-6,-50],[4,-36],[tired?12:20,tired?-24:-38]],'#8a7a5a',7);},
chrono(c,e){const f=Math.sin(e.anim*3)*3,a=e.pose==='raise'?-2.2:e.pose==='slash'?.5:e.pose==='tired'?1.3:-.4;
  c.translate(0,f*.6-4);
  plate(c,[[-8,-40],[10,-40],[16,-14],[9,-2],[5,-14],[0,4],[-5,-12],[-11,0],[-16,-16]],'rgba(74,48,110,.92)');
  plate(c,[[-10,-54],[8,-55],[10,-36],[-9,-35]],metalFill(c,56,'#a898c8','#564878','#221a38'));
  disc(c,0,-45,7.5,'#e8e0f8');for(let i=0;i<12;i+=3){const t=i*TAU/12;seam(c,[[Math.cos(t)*5,-45+Math.sin(t)*5],[Math.cos(t)*6.5,-45+Math.sin(t)*6.5]],'#3a2a50',1.4);}
  seam(c,[[0,-45],[Math.cos(G.t*.7)*4,-45+Math.sin(G.t*.7)*4]],'#3a2a50',1.6);seam(c,[[0,-45],[Math.cos(G.t*4)*5.5,-45+Math.sin(G.t*4)*5.5]],'#c0307a',1.2);
  head(c,e,1,-57,()=>{plate(c,[[-9,1],[-11,-9],[-2,-17],[9,-11],[11,1],[1,4]],metalFill(c,18,'#8878b0','#43366a','#17112a'));plate(c,[[0,-9],[10,-7],[9,0],[1,0]],'#0a0614');eye(c,4,-4,2.4);eye(c,8.6,-3.4,1.5);});
  c.save();c.translate(10,-44);c.rotate(a);limb(c,[[-8,2],[4,0]],'#c0b4e0',4);rect(c,2,-1.8,32,3.6,'#d8c8a0');plate(c,[[30,-2],[40,-16],[44,0],[34,9]],'#e8e0ff');glow(c,38,-4,13,'#c98cff',.8);c.restore();},
tyrant(c,e){const w=legW(e,4),up=e.pose==='raise'||e.pose==='roar',sl=e.pose==='slash'||e.pose==='slam',col=e.hot||STYLE.tyrant.col;
  const claw=(x,y,a,near)=>{c.save();c.translate(x,y);c.rotate(a);for(const d of [-1,1])plate(c,[[0,d*8],[28,d*26],[52,d*12],[34,d*12],[18,d*2]],near?metalFill(c,30,'#c0b090','#7a6a52','#332c22'):'#4a4234');disc(c,0,0,13,near?'#a8743c':'#5a3e24');disc(c,0,0,5,col,null);c.restore();};
  const hx=up?44:sl?100:82,hy=up?-164:sl?-32:-66;
  limb(c,[[24,-96],[58,up?-140:-80],[hx,hy]],'#3a3228',13);claw(hx,hy,up?-.9:sl?.5:.1,false);
  for(const x of [-70,28]){const d=x<0?w:-w;plate(c,[[x+d,-34],[x+40+d,-34],[x+52+d,0],[x-8+d,0]],metalFill(c,34,'#6a6a62','#3a3a36','#16160f'));for(let i=0;i<5;i++)disc(c,x+d+i*11,-6,6,'#24241e');}
  plate(c,[[-74,-42],[-84,-92],[-50,-118],[20,-122],[62,-96],[58,-42]],metalFill(c,124,'#a8865a','#6a4e30','#241a10'));
  plate(c,[[-60,-112],[-48,-142],[-30,-117]],'#6a747a');plate(c,[[-34,-118],[-14,-150],[0,-121]],'#8a949a');plate(c,[[-78,-86],[-104,-98],[-80,-64]],'#7a5a40');
  for(let i=0;i<4;i++)seam(c,[[-70+i*28,-106],[-58+i*28,-52]],'#c89a60',2);
  drawGear(c,-34,-78,24,G.t*(e.pose==='raise'?7:1.4),'#2a2218',col,12);
  head(c,e,34,-108,()=>{plate(c,[[-18,8],[-18,-16],[2,-28],[26,-18],[32,4],[14,14]],metalFill(c,34,'#c8b8a0','#6a5c48','#2a2218'));plate(c,[[-2,-14],[28,-10],[27,-1],[0,-4]],'#100804');eye(c,9,-8,4.5);eye(c,22,-6.5,3);for(let i=0;i<4;i++)plate(c,[[4+i*7,8],[8+i*7,18],[11+i*7,8]],'#d8d0c0');});
  const nx=up?-44:sl?78:-20,ny=up?-168:sl?-18:-46;
  limb(c,[[-46,-92],[up?-86:sl?12:-78,up?-140:-58],[nx,ny]],'#7a6448',17);disc(c,-46,-92,15,'#8a7050');disc(c,-46,-92,5,'#ffd090',null);claw(nx,ny,up?-2.2:sl?.4:.35,true);},
serpent(c,e){const t=e.anim*4,col=e.hot||STYLE.serpent.col,op=e.pose==='roar'||e.pose==='dash';
  const seg=[];for(let i=7;i>=0;i--)seg.push([-108+(7-i)*20,-50+Math.sin(t-i*.8)*(e.pose==='coil'?26:16)-(7-i)*3,13+(7-i)*3.2]);
  seg.forEach(([x,y,r],i)=>{plate(c,[[x-4,y-r],[x+4,y-r-14],[x+10,y-r+2]],'#8a4a2a');disc(c,x,y,r,metalFill(c,100,'#d8906a','#8a4630','#341610'));disc(c,x,y,r*.55,'#3a1a10');disc(c,x,y,r*.28,col,null);if(i%2)glow(c,x,y,r*1.5,col,.6);});
  head(c,e,54,-74,()=>{const g=op?.5:.12;
    c.save();c.rotate(-g*.5);plate(c,[[-16,2],[-14,-26],[12,-32],[46,-16],[62,-2],[20,2]],metalFill(c,34,'#e8a878','#9a5034','#3a1810'));
    for(let i=0;i<5;i++)plate(c,[[14+i*9,1],[18+i*9,12],[22+i*9,1]],'#f0e8d8');plate(c,[[-8,-24],[-28,-52],[4,-30]],'#c99458');plate(c,[[6,-28],[-2,-50],[20,-29]],'#c99458');eye(c,14,-17,6);c.restore();
    c.save();c.rotate(g);plate(c,[[-14,4],[22,4],[54,8],[34,20],[-4,20]],metalFill(c,20,'#b06a48','#6a3020','#2a100a'));for(let i=0;i<4;i++)plate(c,[[16+i*9,6],[19+i*9,-3],[23+i*9,7]],'#f0e8d8');c.restore();
    glow(c,30,4,op?46:22,'#ffb040',op?1:.6);});
  for(const x of [-70,-20]){rect(c,x,-82+Math.sin(t+x)*10,9,18,'#4a3020');if(!Art.portrait&&Math.random()<.08)smoke(ex(e)+x*e.face,e.y+10,1,'#f0e8e0',10);}},
brood(c,e){const col=e.hot||STYLE.brood.col,br=Math.sin(e.anim*3)*3,up=e.pose==='raise',w=Math.sin(e.anim*7)*(Math.abs(e.vx)>5?8:1);
  const leg=(x,d,near)=>limb(c,[[x,-54],[x+d*30+(near?w:-w),-88],[x+d*50+(near?w:-w),0]],near?'#6a8a3a':'#38481f',near?9:7);
  leg(-30,-1,false);leg(0,-1,false);leg(30,1,false);
  oval(c,-52,-66-br*.5,56,44+br,metalFill(c,120,'#b8a0c0','#6a4a70','#2a1830'));
  for(const [x,y,r] of [[-80,-64,11],[-56,-92,14],[-44,-52,12],[-72,-36,9],[-26,-76,9]]){disc(c,x,y,r,'#8a9a3a');disc(c,x,y,r*.55,col,null);glow(c,x,y,r*2,col,up?1:.55);}
  plate(c,[[-16,-82],[16,-106],[52,-92],[64,-58],[30,-36],[-8,-44]],metalFill(c,108,'#90b860','#4a6a30','#1a2810'));
  for(let i=0;i<3;i++)plate(c,[[-4+i*18,-98],[2+i*18,-124-i*3],[14+i*18,-98]],'#c8d890');
  head(c,e,58,-70,()=>{plate(c,[[-14,-18],[14,-24],[34,-8],[32,12],[6,18],[-12,8]],metalFill(c,40,'#a0c870','#567838','#1e3012'));
    for(const [x,y,r] of [[8,-12,5],[21,-7,4],[5,-1,3],[16,3,2.6]])eye(c,x,y,r,'#ff5a7a');
    const o=up||e.pose==='slash'?9:2;plate(c,[[20,10-o*.3],[46,4-o],[38,16-o*.4]],'#e8d8a8');plate(c,[[14,16],[38,30+o],[22,28]],'#e8d8a8');});
  leg(-20,-1,true);leg(20,1,true);leg(46,1,true);},
overseer(c,e){const col=e.hot||STYLE.overseer.col,t=G.t,open=e.pose==='tired'?.5:1;c.translate(0,-66);
  c.strokeStyle='#3a5a68';c.lineWidth=8;c.beginPath();c.arc(0,0,86,t*.5,t*.5+4.4);c.stroke();c.strokeStyle=col;c.lineWidth=2;c.stroke();
  for(let i=0;i<4;i++){const a=t*.8+i*TAU/4,x=Math.cos(a)*94,y=Math.sin(a)*78;limb(c,[[Math.cos(a)*50,Math.sin(a)*50],[x*.8,y*.9]],'#2e4a56',6);
    rect(c,x-15,y-11,30,22,metalFill(c,20,'#8aa8b4','#3a5864','#122028'));rect(c,x-11,y-7,22,14,'#06181e');
    for(let j=0;j<3;j++)seam(c,[[x-8,y-4+j*4],[x-8+6+((i*5+j*7+Math.floor(t*6))%10),y-4+j*4]],col,1.4);glow(c,x,y,22,col,.45);}
  drawGear(c,0,0,66,-t*.35,'#1e323c','#5a8a9a',20);
  disc(c,0,0,52,metalFill(c,100,'#c0d8e0','#5a7a86','#182830'));
  plate(c,[[-34,-46],[-20,-74],[-6,-50]],'#6a8a96');plate(c,[[6,-50],[20,-74],[34,-46]],'#6a8a96');
  head(c,e,6,0,()=>{oval(c,8,0,34,34*open,'#041418');oval(c,14,1,21,21*open,col,null);oval(c,18,1,10,13*open,'#062028');disc(c,23,-6*open,4.5,'#fff',null);glow(c,14,0,70,col,e.pose==='roar'?1:.7);});
  for(const d of [-1,1]){plate(c,[[-44,d*26],[-6,d*48],[34,d*38],[10,d*30],[-20,d*26]],'#4a6672');}},
aegis(c,e){const col=e.hot||STYLE.aegis.col,w=legW(e,4),up=e.pose==='raise'||e.pose==='roar',tired=e.pose==='tired',sl=e.pose==='slash';
  plate(c,[[-28,-136],[-72,-30],[-54,-38],[-58,-6],[-32,-28],[-14,-80]],'#3a2a5a');
  for(const x of [-44,8]){const d=x<0?w:-w;plate(c,[[x+d,-60],[x+30+d,-60],[x+34+d,-8],[x+44+d,0],[x-6+d,0],[x+d,-10]],metalFill(c,60,'#a0a8c8','#4a5478','#181c30'));disc(c,x+15+d,-42,7,'#d9b866');}
  plate(c,[[-46,-132],[-10,-152],[40,-134],[34,-62],[4,-52],[-34,-64]],metalFill(c,150,'#d0d8f0','#6a74a0','#222844'));
  seam(c,[[-36,-120],[-4,-106],[30,-122]],'#ffe0a0',2.4);disc(c,0,-92,16,'#141830');drawGear(c,0,-92,13,G.t*3,col,'#fff',10);glow(c,0,-92,44,col,.9);
  head(c,e,4,-148,()=>{plate(c,[[-18,6],[-20,-18],[0,-30],[22,-18],[20,6],[2,12]],metalFill(c,36,'#e0e8ff','#7a84b0','#2a3050'));plate(c,[[0,-14],[22,-12],[21,-5],[1,-6]],'#080a18');eye(c,8,-10,3.6);eye(c,18,-9,2.4);
    plate(c,[[-6,-28],[-14,-56],[2,-40],[12,-52],[8,-28]],'#d9b866');});
  const sa=up?-1.9:sl?0:tired?1.1:-.25;c.save();c.translate(-26,-118);c.rotate(sa);limb(c,[[0,0],[34,8]],'#8a94c0',14);rect(c,30,4,120,7,'#c99458');plate(c,[[146,-6],[186,7],[146,22],[156,7]],'#e8f0ff');glow(c,166,7,28,col,.9);c.restore();
  disc(c,-30,-122,20,metalFill(c,40,'#d0d8f0','#6a74a0','#222844'));disc(c,-30,-122,7,'#d9b866');
  c.save();c.translate(tired?30:58,tired?-42:up?-112:-80);c.rotate(tired?.7:up?-.3:0);
  plate(c,[[-14,-70],[24,-56],[30,0],[20,52],[2,76],[-16,48],[-20,-40]],metalFill(c,80,'#e8d090','#9a7a40','#3a2c14'));
  plate(c,[[-7,-52],[14,-42],[18,0],[11,40],[1,56],[-9,36],[-11,-30]],'#2a3458');drawGear(c,3,-2,15,G.t*.8,'#6a5a30','#ffe8b0',10);eye(c,3,-2,6,col);c.restore();}
});

export {Art, STYLE, disc, drawEnemy, eye, oval, plate, rect, renderFoe};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {Art, disc, eye, plate});

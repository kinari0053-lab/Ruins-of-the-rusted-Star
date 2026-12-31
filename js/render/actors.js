/* 主人公・武器・攻撃範囲の描画 */
import {hooks} from '../core/store.js';
import {clamp, rnd, TAU, lerp, VH, GY} from '../core/util.js';
import {G} from '../state.js';
import {EQUIP, isRanged} from '../equipment.js';
import {floorBelow, solidAt} from '../world.js';
import {lv, shieldMax, shoulder, nearestEnemy} from '../combat.js';
import {currentAim, attackShape, activeWindow} from '../weapons.js';
import {ey, ex} from '../enemies.js';
import {glow, drawGear} from './scenery.js';

/* ===== キャラクター描画 ===== */
function limb(c,pts,col,w){
  c.lineCap='round';c.lineJoin='round';c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));
  c.strokeStyle='#030707';c.lineWidth=w+3.5;c.stroke();c.strokeStyle=col;c.lineWidth=w;c.stroke();
}
function joint(x1,y1,x2,y2,l1,l2,bend){
  let dx=x2-x1,dy=y2-y1,d=Math.hypot(dx,dy)||.01;const m=l1+l2-.1;if(d>m){dx*=m/d;dy*=m/d;d=m;}
  const a=Math.atan2(dy,dx),b=Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1))*bend;
  return[[x1+Math.cos(a+b)*l1,y1+Math.sin(a+b)*l1],[x1+dx,y1+dy]];
}
/* ===== 武器の描画 (x,y)=握り, a=向き, len=長さ(0で標準) ===== */
function drawWeapon(c,x,y,a,id,len,o={}){
  const w=EQUIP[id],k=w.kind,t=G.t;id=w.model||id;c.save();c.translate(x,y);c.rotate(a);
  if(Math.cos(a)<0&&(k==='gun'||k==='cannon'||k==='saw'||k==='steam'||k==='bow'||k==='mortar'||k==='coil'||k==='flamer'||k==='mine'||k==='scythe'))c.scale(1,-1);
  const INK='#030707';
  const box=(bx,by,bw,bh,f)=>{c.fillStyle=INK;c.fillRect(bx-1.2,by-1.2,bw+2.4,bh+2.4);c.fillStyle=f;c.fillRect(bx,by,bw,bh);};
  const poly=(p,f,line=true)=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();if(line){c.strokeStyle=INK;c.lineWidth=2.4;c.stroke();}c.fillStyle=f;c.fill();};
  const dot=(dx,dy,r,f)=>{c.beginPath();c.arc(dx,dy,r,0,TAU);c.fillStyle=f;c.fill();};
  const hilt=()=>{box(-6,-2,10,4,'#6b4a30');box(4,-8,4,16,'#c99458');};
  const blade=(x0,L,wd,col)=>{poly([[x0,-wd],[L-8,-wd*.85],[L,0],[L-8,wd*.85],[x0,wd]],col);c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=1;c.beginPath();c.moveTo(x0+2,-wd*.4);c.lineTo(L-5,0);c.stroke();};
  if(w.r>=2&&!o.spin)glow(c,(len||30)*.6,0,(len||34)*.6,w.glow,.55);
  if(k==='hammer'){
    const L=len||38,s=id==='quake'?1.2:id==='iron'?1:1.08;
    box(-10,-2.5,L+4,5,'#6b4a30');box(-2,-3.5,8,7,'#c99458');
    const head=w.head||{iron:'#8a949a',compress:'#a8744a',quake:'#8a7a5a',gearham:'#5c7a76'}[id]||'#8a949a';
    poly([[L-9*s,-15*s],[L+9*s,-15*s],[L+11*s,-10*s],[L+11*s,10*s],[L+9*s,15*s],[L-9*s,15*s],[L-11*s,10*s],[L-11*s,-10*s]],head);
    box(L-9*s,-3,18*s,6,'#2a2f30');
    c.fillStyle='rgba(255,255,255,.3)';c.fillRect(L-9*s,-13*s,3,26*s);
    if(id==='compress'){box(L-4,-21*s,8,7,'#c99458');dot(L,0,5,'#201408');dot(L,0,3,o.charge>0?`hsl(${30-o.charge*20},100%,${50+o.charge*25}%)`:'#ff8a3c');}
    if(id==='quake'){for(const d of [-1,1])poly([[L-7,d*16],[L,d*26],[L+7,d*16]],'#c8a060');}
    if(id==='gearham'){drawGear(c,L,0,9*s,t*6,'#22403c','#38f0c0',8);}
  }else if(k==='saw'){
    const L=len||50,run=o.run;
    box(-7,-4,12,8,'#4a3626');box(3,-9,13,18,'#a8623a');dot(9,0,4,run?'#ffd060':'#3a2a20');box(6,-13,8,5,'#5a6a68');
    poly([[15,-7],[L-7,-7],[L,0],[L-7,7],[15,7]],'#b8c4c0');box(18,-2,L-26,4,'#3a4442');
    const off=run?(t*170)%7:0;c.fillStyle='#e8f0ec';
    for(let i=16+off;i<L-6;i+=7){poly([[i,-7],[i+3,-11],[i+5,-7]],'#e8f0ec',false);poly([[i+2,7],[i-1,11],[i-3,7]],'#e8f0ec',false);}
    if(run){glow(c,L-5,0,20,'#ffb040',.8);c.globalAlpha=.35;box(14,-11,L-14,22,'#dfeae6');c.globalAlpha=1;}
    if(o.hot)glow(c,L*.6,0,26,'#ff4a20',.9);
  }else if(k==='steam'){
    const L=len||46,p=o.pressure||0;hilt();blade(8,L,5.5,w.blade);box(6,4,17,7,'#8a5a30');box(9,5.5,11*p+1,4,p>=1?'#fff0a0':'#ff8a3c');
    dot(8,-9,4.5,'#d9c49a');c.strokeStyle=INK;c.lineWidth=1.2;c.beginPath();c.moveTo(8,-9);c.lineTo(8+Math.cos(-2.4+p*3.6)*4,-9+Math.sin(-2.4+p*3.6)*4);c.stroke();
    if(p>=1)glow(c,L*.55,0,30,'#ff9a3c',.7+.3*Math.sin(t*12));
  }else if(k==='spin'){
    if(o.spin){const R=len||15;c.rotate(t*(o.run?28:5));
      for(let i=0;i<3;i++){c.rotate(TAU/3);poly([[R*.35,-3],[R*1.15,-R*.55],[R*1.3,R*.1],[R*.45,4]],'#d0e8e4');}
      glow(c,0,0,R*1.8,w.glow,.6);dot(0,0,R*.45,'#2a4a46');dot(0,0,R*.2,w.glow);
    }else{box(-5,-2,9,4,'#6b4a30');c.translate(13,0);drawWeapon(c,0,0,0,w.id,11,{spin:true,run:o.run});}
  }else if(k==='chain'){
    const L=len||22;hilt();
    if(L>30){c.strokeStyle=INK;c.lineWidth=4.5;for(let i=8;i<L-18;i+=7){c.beginPath();c.ellipse(i+3,0,4.5,(i/7)%2<1?3:1.4,0,0,TAU);c.stroke();}
      c.strokeStyle=w.blade;c.lineWidth=2;for(let i=8;i<L-18;i+=7){c.beginPath();c.ellipse(i+3,0,4.5,(i/7)%2<1?3:1.4,0,0,TAU);c.stroke();}
      blade(L-20,L,5.5,w.blade);box(L-23,-6,4,12,'#c99458');}
    else{blade(8,L+2,4.5,w.blade);c.strokeStyle=w.blade;c.lineWidth=1.6;c.beginPath();c.moveTo(-6,0);c.quadraticCurveTo(-12,14,0,12);c.stroke();}
  }else if(k==='bow'){
    const pull=o.pull||0,S_=id==='steambow'?21:id==='rapidbow'?15:19,col=w.body||{bow:'#a8744a',steambow:'#c08050',rapidbow:'#7a9a5a',crystalbow:'#bdf6ff'}[id]||'#a8744a';
    c.translate(14,0);
    c.lineCap='round';for(const [lw,cl] of [[6.5,INK],[3.6,col]]){c.strokeStyle=cl;c.lineWidth=lw;c.beginPath();c.moveTo(-7,-S_);c.quadraticCurveTo(9,-S_*.55,3,0);c.quadraticCurveTo(9,S_*.55,-7,S_);c.stroke();}
    const nx=-7-pull*10;c.strokeStyle='rgba(235,245,240,.85)';c.lineWidth=1.2;c.beginPath();c.moveTo(-7,-S_);c.lineTo(nx,0);c.lineTo(-7,S_);c.stroke();
    if(!o.empty){box(nx,-1,22,2,w.glow);poly([[nx+22,-4],[nx+29,0],[nx+22,4]],'#eef8f4');if(pull>.95||id==='crystalbow')glow(c,nx+25,0,12,w.glow,.9);}
    if(id==='steambow'){box(-1,-9,7,18,'#8a5a30');dot(2.5,0,3,pull>.95?'#fff0a0':'#ff8a3c');}
    if(id==='rapidbow'){drawGear(c,2,0,6,t*(o.run?14:2),'#3a4a30','#c0f0a0',6);}
    if(id==='crystalbow'){for(const d of [-1,1])poly([[-9,d*S_],[-3,d*(S_+9)],[0,d*S_]],'#bdf6ff');}
  }else if(k==='cannon'){
    const ch=o.charge||0;box(-6,-3,10,11,'#4a3626');box(0,-9,26,17,'#3a5a56');box(26,-11,12,21,'#a8743c');box(38,-8,5,15,'#1a2a28');
    for(let i=0;i<3;i++)box(4+i*7,-7,3,13,ch>i/3?w.glow:'#1a3430');
    dot(9,-12,4,'#c99458');if(ch>0)glow(c,43,0,8+ch*22,w.glow,.9);glow(c,13,0,16,w.glow,.35);
  }else if(k==='gun'){
    if(id==='mgun'){box(-5,-2,9,11,'#4a3626');box(0,-6,18,11,'#5a6a68');for(const d of [-4,-1,2])box(18,d,14,1.6,'#9ab0ac');drawGear(c,8,-1,5.5,t*(o.run?22:1),'#3a2a1a','#ffd060',7);box(6,5,7,9,'#a8743c');}
    else if(id==='shotgun'){box(-8,-2,12,9,'#6b4a30');box(2,-6,14,10,'#a8623a');box(16,-6,18,4.5,'#8a949a');box(16,0,18,4.5,'#8a949a');box(31,-7,4,13,'#c99458');dot(9,-10,4,'#c99458');dot(9,-10,1.8,'#ff8a3c');}
    else if(id==='sniper'){box(-12,-2,15,8,'#6b4a30');box(2,-4,16,7,'#4a5a58');box(18,-2.5,34,4,'#9ab0ac');box(50,-4,5,7,'#c99458');box(5,-11,17,5,'#a8743c');dot(22,-8.5,3,'#a0e0ff');glow(c,22,-8.5,9,'#a0e0ff',.8);}
    else{box(-5,-2,9,8,'#4a3626');poly([[2,-9],[18,-9],[24,0],[18,9],[2,9]],'#6a4a6a');dot(12,0,5,'#2a1028');dot(12,0,3,'#ff8ae0');glow(c,12,0,14,'#ff8ae0',.8);
      for(const d of [-1,1]){const a2=t*4*d;dot(14+Math.cos(a2)*4,d*13+Math.sin(a2)*2,3,'#d9c49a');}}
  }else if(k==='scythe'){
    const L=len||46;box(-12,-2.2,L+6,4.4,'#6b4a30');box(-2,-3,9,6,'#c99458');
    poly([[L-10,-4],[L+2,-6],[L+6,4],[L+2,16],[L-12,28],[L-4,14],[L-5,5],[L-14,4]],w.blade);
    drawGear(c,L-4,0,6.5,t*4,'#3a5a3a','#c9ff6a',8);c.strokeStyle='#fff';c.lineWidth=1;c.beginPath();c.moveTo(L+4,2);c.quadraticCurveTo(L+2,18,L-10,26);c.stroke();
  }else if(k==='lance'){
    const L=len||56;box(-10,-2.5,14,5,'#6b4a30');poly([[2,-10],[14,-5],[14,5],[2,10]],'#c99458');box(12,-4.5,L-30,9,'#7a6a58');
    for(let i=20;i<L-24;i+=10)box(i,-5.5,4,11,'#c99458');poly([[L-20,-7],[L+8,0],[L-20,7]],w.blade);box(-2,-12,16,6,'#a8623a');dot(2,-9,2.5,o.charge>0?`hsl(${40-o.charge*30},100%,${55+o.charge*25}%)`:'#ff8a3c');
    if(o.charge>0)glow(c,-4,-9,8+o.charge*16,w.glow,.85);
  }else if(k==='shield'){
    const s=(len||19)/19;box(-7,-2,8,4,'#6b4a30');
    poly([[2,-19*s],[11*s,-13*s],[13*s,0],[11*s,13*s],[2,19*s],[-2,11*s],[-2,-11*s]],w.blade);drawGear(c,5*s,0,8*s,t*(o.run?16:1),'#24404a',w.glow,9);dot(5*s,0,3*s,'#eaf8ff');
  }else if(k==='boomer'){
    if(o.empty){box(-5,-2,10,4,'#6b4a30');}else{box(-4,-2,8,4,'#6b4a30');drawGear(c,13,0,len||13,t*3,'#6a4a2a',w.glow,9);dot(13,0,4,'#2a1a0a');dot(13,0,2,w.glow);}
  }else if(k==='mortar'){
    box(-8,-2,11,10,'#4a3626');box(0,-9,24,18,'#6a5a48');box(22,-11,10,22,'#a8743c');box(31,-8,3,16,'#160d08');for(const bx of [4,13])box(bx,-10.5,3,21,'#c99458');dot(8,0,3.5,w.glow);
  }else if(k==='coil'){
    box(-6,-2,11,9,'#4a3626');box(3,-4,22,8,'#3a4a6a');for(let i=7;i<24;i+=5)box(i,-8,2.5,16,'#c99458');dot(29,0,5.5,'#dfe8ff');glow(c,29,0,o.run?22:12,w.glow,.9);
    if(o.run){c.strokeStyle='#fff';c.lineWidth=1.2;c.beginPath();c.moveTo(29,0);for(let i=1;i<4;i++)c.lineTo(29+i*5,rnd(-7,7));c.stroke();}
  }else if(k==='flamer'){
    box(-9,-2,12,10,'#4a3626');box(-7,-13,18,11,'#a8623a');dot(2,-7.5,2.5,'#ffd060');box(0,-4,22,9,'#5a6a68');box(20,-6,10,13,'#c99458');box(30,-3,7,6,'#2a1a10');
    glow(c,39,0,o.run?20:7,'#ff7a2a',.9);if(o.hot)glow(c,20,0,22,'#ff4a20',.9);
  }else if(k==='mine'){
    box(-6,-2,9,9,'#4a3626');box(1,-6,13,12,'#5a6a68');drawGear(c,20,0,len||9,t*2,'#4a2a2a','#ff8a7a',8);dot(20,0,3,'#ff5a5a');
  }else{ /* 剣 */
    const L=len||({copper:36,machine:44,crystal:40,thunder:44,flame:46,great:58,star:58,twin:28,eblade:44}[id]||40);
    hilt();
    const wd=id==='great'?8.5:id==='star'?7:id==='machine'?5.5:id==='twin'?3.5:4.2;
    if(id==='great'){box(-12,-2.5,8,5,'#6b4a30');blade(8,L,wd,w.blade);box(12,-2,L-28,4,'#6a7868');for(let i=18;i<L-14;i+=12)dot(i,0,2,'#c8e8a0');}
    else if(id==='crystal'){poly([[8,-3],[16,-6.5],[22,-3.5],[30,-6],[L,0],[30,6],[22,3.5],[16,6.5],[8,3]],w.blade);c.strokeStyle='#fff';c.lineWidth=1;c.beginPath();c.moveTo(10,0);c.lineTo(L-3,0);c.stroke();}
    else if(id==='flame'){blade(8,L,wd,w.blade);for(let i=12;i<L;i+=6){const f=6+Math.sin(t*14+i)*3;poly([[i-3,-wd*.6],[i+1,-wd-f],[i+4,-wd*.6]],i%12?'#ff6a1f':'#ffd060',false);}glow(c,L*.6,0,L*.55,'#ff6a1f',.7);}
    else if(id==='eblade'){box(6,-5,8,10,'#4a6a66');c.globalAlpha=.85;blade(13,L,4.5,'#aefff0');c.globalAlpha=1;glow(c,L*.65,0,L*.5,'#48ffd0',.9);}
    else blade(8,L,wd,w.blade);
    if(id==='twin'){box(-10,-6,3,12,'#c99458');poly([[-10,-3],[-26,0],[-10,3]],w.blade);}
    if(id==='machine')drawGear(c,14,0,7,t*5,'#3a5a56','#38f0c0',8);
    if(id==='thunder'){c.strokeStyle='#7fa8ff';c.lineWidth=1.6;c.beginPath();c.moveTo(10,0);for(let i=1;i<6;i++)c.lineTo(10+i*6,rnd(-4,4));c.stroke();}
    if(id==='star'){dot(9,0,4,'#fff6c8');for(let i=0;i<3;i++){const p=(t*1.4+i/3)%1;glow(c,14+p*(L-18),Math.sin(t*5+i*2)*6,6,'#ffe27a',1-p);}}
  }
  c.restore();
}
/* ===== 防具の見た目 ===== */
const BOOT_COL={explorer:'#a8744a',steamboots:'#d08a4a',wind:'#66e0c8',accel:'#7fc8ff',shock:'#9a8a70',beastlegs:'#b0683a',eboots:'#48ffd0',assassin:'#7a5a9a'};
function headGear(c,id,hx,hy,face){
  if(!id)return;const INK='#030707';c.save();c.translate(hx,hy);c.scale(face,1);
  const poly=(p,f)=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.fillStyle=f;c.fill();c.strokeStyle=INK;c.lineWidth=1.4;c.stroke();};
  const dot=(x,y,r,f)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=f;c.fill();};
  const dome=(r,f)=>{c.beginPath();c.arc(0,-1,r,Math.PI,0);c.lineTo(r,2);c.lineTo(-r,2);c.closePath();c.fillStyle=f;c.fill();c.strokeStyle=INK;c.lineWidth=1.6;c.stroke();};
  if(id==='helm'){dome(10.5,'#8c6a50');c.fillStyle='#c99458';c.fillRect(-1.5,-16,3,6);dot(-6,-4,1.4,'#c86a3a');dot(5,-7,1.8,'#c86a3a');}
  else if(id==='observer'){c.strokeStyle='#c99458';c.lineWidth=2;c.beginPath();c.arc(4,-1,4.5,0,TAU);c.stroke();glow(c,4,-1,11,'#6fe8ff',1);c.beginPath();c.moveTo(-6,-6);c.lineTo(-11,-15);c.stroke();glow(c,-11,-15,7,'#6fe8ff',1);}
  else if(id==='goggles'){c.fillStyle='#5a3d28';c.fillRect(-9,-5,18,3);for(const d of [1,6]){dot(d,-3,3.4,'#ffb45a');c.strokeStyle='#2a1a10';c.lineWidth=1.4;c.stroke();}}
  else if(id==='mask'){poly([[0,-8],[10,-7],[11,1],[7,8],[1,6]],'#c8b088');c.fillStyle='#10201a';c.fillRect(3,-3,6,2.4);c.strokeStyle='#8a3020';c.lineWidth=1.4;c.beginPath();c.moveTo(3,2);c.lineTo(9,4);c.stroke();poly([[-4,-8],[-15,-17],[-9,-6]],'#b8402a');poly([[-6,-5],[-16,-8],[-8,-2]],'#c9a060');}
  else if(id==='crown'){poly([[-9,-4],[-9,-13],[-5,-9],[-1,-16],[3,-9],[8,-13],[9,-4]],'#d9a840');drawGear(c,0,-8,4,G.t*3,'#6a4a20','#ffe08a',6);dot(-1,-16,2,'#ff5ad0');glow(c,-1,-16,8,'#ff5ad0',.8);}
  else if(id==='ehelm'){dome(10.5,'#3a5a62');c.fillStyle='#48ffd0';c.fillRect(0,-3.5,10,3);glow(c,6,-2,10,'#48ffd0',1);poly([[-3,-11],[-10,-17],[-8,-8]],'#6f9c97');}
  else if(id==='guardian'){dome(11,'#c8a860');poly([[4,0],[11,0],[9,8],[4,5]],'#a8883a');poly([[-8,-10],[0,-20],[9,-16],[2,-12]],'#c0392b');c.fillStyle='#fff0b0';c.fillRect(-9,-4,17,1.6);}
  c.restore();
}
function bodyGear(c,id,isIcon){
  if(!id)return;const INK='#030707';
  const poly=(p,f)=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.fillStyle=f;c.fill();c.strokeStyle=INK;c.lineWidth=1.6;c.stroke();};
  const dot=(x,y,r,f)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=f;c.fill();};
  const vest=f=>poly([[-9,-9],[9,-9],[7,6],[0,10],[-7,6]],f);
  if(id==='knight'){vest('#8c9a97');c.fillStyle='#d9a066';c.fillRect(-1.5,-7,3,13);c.fillRect(-10,-10,6,4);c.fillRect(4,-10,6,4);}
  else if(id==='cloak'){if(isIcon)poly([[-6,-10],[6,-10],[11,11],[2,7],[-4,12],[-11,9]],'#2c5a5e');poly([[-9,-10],[0,-5],[9,-10],[6,-13],[-6,-13]],'#3a6a6e');drawGear(c,0,-7,3.5,G.t,'#6a4a2a','#e0b070',6);}
  else if(id==='core'){if(isIcon)vest('#1c3430');glow(c,0,-3,18,'#48ffd0',.9+.1*Math.sin(G.t*8));dot(0,-3,4,'#d9fff4');c.strokeStyle='#38c8a8';c.lineWidth=2;c.beginPath();c.arc(0,-3,7,G.t*4,G.t*4+4.5);c.stroke();}
  else if(id==='steamarmor'){vest('#8a5a34');poly([[-12,-8],[-8,-10],[-8,4],[-12,2]],'#6a747a');poly([[8,-10],[12,-8],[12,2],[8,4]],'#6a747a');dot(0,-2,4.5,'#2a1a10');dot(0,-2,2.6,'#ff8a3c');glow(c,0,-2,10,'#ff8a3c',.7);c.fillStyle='#c99458';c.fillRect(-11,-14,3,5);c.fillRect(8,-14,3,5);}
  else if(id==='hunter'){vest('#5a6a38');c.strokeStyle='#3a2414';c.lineWidth=3;c.beginPath();c.moveTo(-8,-9);c.lineTo(6,7);c.stroke();poly([[-9,-10],[-2,-10],[-6,-3]],'#c9a060');dot(1,1,1.8,'#e8d090');}
  else if(id==='regenarmor'){vest('#3a6a4a');for(const y of [-4,1]){c.fillStyle=INK;c.fillRect(-8,y,16,1.2);}c.fillStyle='#8aff9a';c.fillRect(-1.3,-8,2.6,8);c.fillRect(-4,-5.3,8,2.6);glow(c,0,-4,13,'#6dff8a',.5+.4*Math.sin(G.t*3));}
  else if(id==='reflect'){vest('#b8ccd8');poly([[-7,-7],[0,-9],[-1,6],[-6,3]],'#eaf6ff');poly([[2,-6],[7,-8],[5,2]],'#8ab0c8');const s=((G.t*1.2)%2.4)-1;if(s<1)glow(c,s*8,s*7,7,'#ffffff',.9);}
  else if(id==='exo'){c.strokeStyle=INK;c.lineWidth=5;c.beginPath();c.moveTo(-9,-10);c.lineTo(-4,0);c.lineTo(-8,10);c.moveTo(9,-10);c.lineTo(4,0);c.lineTo(8,10);c.moveTo(-9,-9);c.lineTo(9,-9);c.stroke();c.strokeStyle='#d9a840';c.lineWidth=2.6;c.stroke();drawGear(c,0,0,4.5,G.t*5,'#3a2a14','#ffd060',7);for(const x of [-9,9]){dot(x,-10,3,'#ffd060');glow(c,x,-10,8,'#ffd060',.7);}}
}
/* pose: {run,phase,air,vy,atk,aim,hurt,dead,land,dash,charge,charging} */
function drawStick(c,x,feet,face,o){
  const eq=G.run.equip,col=o.color||'#eef8f3',w=EQUIP[eq.weapon],kind=w.kind,P=G.player,look=w.model||eq.weapon;
  const ranged=isRanged(w);
  c.save();c.translate(x,feet);
  if(o.dead){const k=Math.min(1,o.dead*2);c.translate(0,-k*4);c.rotate(-face*k*1.5);}
  let lean=o.run*face*.16,crouch=o.land>0?8:0;
  if(o.atk!==null&&!ranged){const amp=w.heavy?.45:.2;lean=Math.cos(o.aim)*amp*Math.sin(Math.PI*o.atk)+face*.05;crouch+=Math.sin(Math.PI*o.atk)*(w.heavy?8:3);if(w.heavy&&o.atk<.4)lean=-face*.22;}
  if(o.charging){lean=-face*(kind==='hammer'?.28*o.charge:.1);crouch+=3+o.charge*3;}
  if(ranged&&o.recoil>0)lean-=face*.12*o.recoil;
  if(o.hurt)lean=-face*.35;if(o.dash)lean=face*.6;
  const shake=(o.charging&&o.charge>.6)||o.sawOn?rnd(-1,1):0;
  const hipY=-23+crouch+(o.run&&!o.air?Math.abs(Math.sin(o.phase))*-2.5:Math.sin(G.t*2.6)*.6);
  const chX=Math.sin(lean)*18+shake,chY=hipY-Math.cos(lean)*18;
  const hx=chX+Math.sin(lean)*11,hy=chY-Math.cos(lean)*11;
  /* 脚 */
  const foot=i=>{
    if(o.air)return i?[face*(o.vy<0?10:7),o.vy<0?-10:-3]:[-face*(o.vy<0?7:9),o.vy<0?-3:-7];
    if(o.dash)return i?[face*14,-6]:[-face*18,-2];
    if(o.run){const p=o.phase+i*Math.PI;return[Math.cos(p)*13*face,-Math.max(0,-Math.sin(p))*10];}
    if(o.atk!==null||o.charging)return i?[face*11,0]:[-face*11,0];
    return[i?face*7:-face*6,0];
  };
  const boot=eq.boots?BOOT_COL[eq.boots]:null;
  const legs=[0,1].map(i=>{const f=foot(i);return joint(0,hipY,f[0],f[1],12.5,12.5,-face);});
  const leg=i=>{const [k,f]=legs[i];limb(c,[[0,hipY],k,f],i?col:'#aebfba',4);
    limb(c,[f,[f[0]+face*5,f[1]]],boot||col,boot?6:4);
    if(boot){limb(c,[[lerp(k[0],f[0],.5),lerp(k[1],f[1],.5)],f],boot,6);
      const b=eq.boots;
      if(b==='steamboots'||b==='wind'||b==='accel'||b==='eboots')glow(c,f[0],f[1],b==='eboots'?13:10,BOOT_COL[b],.75);
      if(b==='beastlegs'){limb(c,[[f[0]+face*5,f[1]],[f[0]+face*10,f[1]+1]],'#e8d0a0',2);limb(c,[k,[k[0]+face*4,k[1]-3]],boot,3);}
      if(b==='shock'){limb(c,[[f[0]-face*3,f[1]+1],[f[0]+face*7,f[1]+1]],'#3a3228',3);}
    }};
  /* 外套・マフラー */
  if(eq.body==='cloak'){
    const v=o.run*16+(o.air?12:0)+Math.sin(G.t*6)*3;
    c.fillStyle='#24494c';c.strokeStyle='#061012';c.lineWidth=2;c.beginPath();c.moveTo(chX-face*2,chY);c.quadraticCurveTo(-face*(14+v*.6),hipY-10,-face*(14+v),hipY+14-v*.4);
    c.lineTo(-face*(5+v*.3),hipY+10);c.lineTo(chX+face*3,chY+2);c.closePath();c.fill();c.stroke();
  }else{
    const v=o.run*14+(o.air?10:0);c.strokeStyle=eq.boots==='assassin'?'#7a5ac0':'#1fbf98';c.lineWidth=4;c.lineCap='round';c.beginPath();c.moveTo(chX,chY-1);
    c.quadraticCurveTo(chX-face*(9+v*.5),chY+Math.sin(G.t*7)*3,chX-face*(15+v),chY+6-v*.3+Math.sin(G.t*7+1)*4);c.stroke();
  }
  leg(0);
  /* 腕と武器の姿勢 */
  const sx=chX,sy=chY+3;let hand,ang,len=0,other=null,opt={},second=null;
  const fw=face>0?0:Math.PI,atk=o.atk,aim=o.aim,reach=r=>[sx+Math.cos(ang)*r,sy+Math.sin(ang)*r];
  if(kind==='lance'){
    if(o.charging){ang=aim;hand=reach(5-o.charge*7);opt={charge:o.charge};}
    else if(atk!==null){ang=aim;const e=atk<.25?atk/.25:atk<.7?1:1-(atk-.7)/.3;hand=reach(10+11*clamp(e,0,1));len=Math.max(46,(o.R-24)*(.55+.45*clamp(e,0,1)));}
    else{ang=fw+face*.3;hand=[face*9,sy+11];}
    other=[hand[0]-Math.cos(ang)*8,hand[1]-Math.sin(ang)*8];
  }else if(kind==='shield'){
    if(atk!==null){ang=aim;hand=reach(10+13*Math.sin(Math.PI*clamp(atk,0,1)));opt={run:true};}
    else{ang=fw;hand=[face*12,sy+9];}
  }else if(ranged){
    ang=o.color&&atk===null?fw:aim;
    const rc=(o.recoil||0)*(kind==='bow'?2:7);
    hand=reach(kind==='bow'?11:13-rc);
    if(kind==='bow'){opt={pull:o.charging?o.charge:o.cd>0?0:.45,empty:o.cd>.08,run:atk!==null};other=[hand[0]+Math.cos(ang)*(7-(opt.pull||0)*10),hand[1]+Math.sin(ang)*(7-(opt.pull||0)*10)];}
    else{opt={charge:o.charge,run:atk!==null||o.sawOn,hot:o.heat,empty:kind==='boomer'&&G.friend.some(f=>f.main)};other=[hand[0]+Math.cos(ang)*13,hand[1]+Math.sin(ang)*13+4];}
  }else if(kind==='saw'){
    if(o.sawOn){ang=aim+rnd(-.05,.05);hand=reach(14+rnd(-1.5,1.5));opt={run:true};}
    else{ang=o.heat?fw+face*.95:fw+face*.35;hand=[sx+face*11,sy+12];opt={hot:o.heat};}
    other=[hand[0]-Math.sin(ang)*5*face,hand[1]+Math.cos(ang)*5];
  }else if(kind==='hammer'){
    if(o.charging){ang=aim-face*(1.9+o.charge*.7)+shake*.04;hand=reach(14);opt={charge:o.charge};}
    else if(atk!==null){
      const f=atk<.42?lerp(-1.2,-2.6,Math.sin(atk/.42*Math.PI/2)):atk<.6?lerp(-2.6,.5,Math.pow((atk-.42)/.18,2)):lerp(.5,.35,(atk-.6)/.4);
      ang=aim+face*f;hand=reach(atk<.42?13:18);
    }else{ang=fw-face*2.15;hand=[sx+face*9,sy+9];}
    other=[hand[0]-Math.cos(ang)*6,hand[1]-Math.sin(ang)*6];
  }else if(kind==='spin'){
    if(atk!==null){ang=aim+atk*TAU*2*face;hand=reach(17);opt={run:true};}
    else{ang=fw+face*.5;hand=[face*13,sy+12];}
  }else if(kind==='chain'){
    if(atk!==null){const ext=atk<.25?atk/.25:atk<.65?1:1-(atk-.65)/.35;ang=aim;hand=reach(17);len=Math.max(24,(o.R-17)*clamp(ext,0,1));}
    else{ang=fw+face*.65;hand=[face*11,sy+13];}
  }else{
    if(atk!==null){
      const half=Math.min(2.6,o.arc/2),k=clamp((atk-.12)/.5,0,1),e=1-Math.pow(1-k,3);
      ang=aim+(-half+e*half*2)*face*o.swing;hand=reach(18);
      if(look==='twin')second=[[sx+Math.cos(aim-(ang-aim))*14,sy+Math.sin(aim-(ang-aim))*14],aim-(ang-aim)];
    }else{
      hand=[face*11+(o.run?Math.cos(o.phase)*face*5:0),sy+13];ang=fw+face*(o.air?.2:.6);
      if(look==='great'){ang=fw-face*2.3;hand=[face*8,sy+10];}
      if(look==='twin')second=[[-face*10,sy+13],fw+Math.PI-face*.6];
    }
    if(kind==='steam')opt={pressure:o.pressure};
  }
  if(!other)other=second?second[0]:atk!==null?[sx-Math.cos(aim)*11,sy+8]:[-face*10+(o.run?-Math.cos(o.phase)*face*9:0),sy+14-(o.air?8:0)];
  const a2=joint(sx,sy,other[0],other[1],10,10,face);
  if(second)drawWeapon(c,a2[1][0],a2[1][1],second[1],eq.weapon,0,opt);
  limb(c,[[sx,sy],...a2],'#aebfba',3.6);
  limb(c,[[0,hipY],[chX,chY]],col,5);
  if(eq.body){c.save();c.translate(chX/2,(chY+hipY)/2);c.rotate(lean);bodyGear(c,eq.body);c.restore();}
  leg(1);
  /* 頭 */
  c.fillStyle='#030707';c.beginPath();c.arc(hx,hy,9.8,0,TAU);c.fill();c.fillStyle=col;c.beginPath();c.arc(hx,hy,8,0,TAU);c.fill();
  c.fillStyle='#0c6a56';c.fillRect(hx+face*2-1.5,hy-2,3,3.5);
  headGear(c,eq.head,hx,hy,face);
  const a1=joint(sx,sy,hand[0],hand[1],10,10,-face);
  drawWeapon(c,a1[1][0],a1[1][1],ang,eq.weapon,len,opt);
  limb(c,[[sx,sy],...a1],col,3.8);
  c.restore();
}
function playerPose(){
  const P=G.player,S=P.S,s=attackShape();
  return{run:P.ground&&Math.abs(P.vx)/S.move>.1?1:0,phase:P.anim,air:!P.ground,vy:P.vy,atk:P.atkT>=0?clamp(P.atkT/P.atkDur,0,1):null,
    aim:isRanged(S.weapon)?(P.atkT>=0||P.charging?P.aim:currentAim()):P.aim,face:P.face,swing:P.swing,hurt:P.hurtT>0,dead:P.dead,land:P.land,dash:!!P.dashS,
    arc:s.half*2,R:s.R,charge:P.charge,charging:P.charging,sawOn:P.sawOn,heat:P.heat>0,pressure:P.pressure/100,recoil:P.recoil,cd:P.cd};
}
function drawPlayer(c){
  const P=G.player,pose=playerPose;
  if(isRanged(P.S.weapon)&&!P.dead&&(P.charging||P.atkT>=0||P.sawOn))P.face=Math.cos(P.aim)>=0?1:-1;
  for(const t of P.trail){c.globalAlpha=t.a*.7;drawStick(c,t.x+11,t.y+56,t.face,Object.assign(pose(),{color:t.col||'#48ffd0',atk:null,dash:true,charging:false,sawOn:false}));c.globalAlpha=1;}
  for(const g of G.ghosts){c.globalAlpha=clamp(1-g.t/.55,0,1)*.8;drawStick(c,g.x+11,g.y+56,g.face,{run:0,phase:0,air:false,vy:0,atk:g.done?clamp((g.t-.22)/.25,0,1):null,aim:g.aim,face:g.face,swing:1,color:'#58ffd8',arc:2.4,R:g.R||100,charge:0,recoil:0,cd:0,pressure:0});
    if(g.done)slashFX(c,g.x+11,g.y+18,g.R,g.aim,1.2,clamp((g.t-.22)/.3,0,1),'#58ffd8',1);c.globalAlpha=1;}
  if(P.ground||!P.dead){const fy=floorBelow(P.x+11,P.y+P.h-4);if(fy<VH){const k=clamp(1-(fy-P.y-P.h)/220,.25,1);c.fillStyle=`rgba(0,0,0,${.45*k})`;c.beginPath();c.ellipse(P.x+11,fy+1,18*k,4*k,0,0,TAU);c.fill();}}
  glow(c,P.x+11,P.y+28,48,'#2aa88a',.35);
  if(P.inv>0&&!P.dead&&P.hurtT<=0&&!P.dashS&&Math.floor(G.t*18)%2)c.globalAlpha=.55;
  drawStick(c,P.x+11,P.y+56,P.face,Object.assign(pose(),P.hurtT>0?{color:'#ff8a7a'}:{}));
  c.globalAlpha=1;
  const q=shoulder(P);
  if(P.shield>0){const k=P.shield/shieldMax();c.strokeStyle='#5ad8ff';c.lineWidth=1.5;c.globalAlpha=.25+.45*k;c.beginPath();for(let i=0;i<7;i++){const a=i*TAU/6+G.t*.6;const x=q.x+Math.cos(a)*34,y=q.y+10+Math.sin(a)*40;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();c.fillStyle='#5ad8ff';c.globalAlpha=.07;c.fill();c.globalAlpha=1;}
  if(P.emergT>0){c.strokeStyle='#ffb0b0';c.lineWidth=3;c.globalAlpha=.4+.3*Math.sin(G.t*10);c.beginPath();c.arc(q.x,q.y+10,31,0,TAU);c.stroke();c.globalAlpha=1;}
  if(P.accelT>0||P.assassinT>0)glow(c,q.x,q.y+10,40,P.assassinT>0?'#b080ff':'#8ff0ff',.45);
  if(P.streak>1&&lv('streak'))glow(c,q.x,q.y+30,20+P.streak*6,'#ffa030',.35);
}
function slashFX(c,x,y,R,aim,half,k,color,dir){
  const head=-half+Math.min(1,k*1.9)*half*2,tail=-half+clamp(k*1.9-.75,0,1)*half*2;
  const a0=aim+tail*dir,a1=aim+head*dir,fade=clamp(1.6-k*1.6,0,1);
  c.save();c.globalCompositeOperation='lighter';
  const g=c.createRadialGradient(x,y,R*.35,x,y,R);g.addColorStop(0,color+'00');g.addColorStop(.75,color+'66');g.addColorStop(1,color+'dd');
  c.globalAlpha*=fade;c.fillStyle=g;c.beginPath();c.arc(x,y,R,a0,a1,dir<0);c.arc(x,y,R*.45,a1,a0,dir>0);c.closePath();c.fill();
  c.strokeStyle=color;c.lineWidth=7;c.globalAlpha*=.5;c.beginPath();c.arc(x,y,R-3,a0,a1,dir<0);c.stroke();
  c.globalAlpha*=2;c.strokeStyle='#ffffff';c.lineWidth=2.5;c.beginPath();c.arc(x,y,R-2,a0,a1,dir<0);c.stroke();
  c.restore();
}
/* ===== 攻撃範囲・弾道ガイドと攻撃エフェクト（判定と同じ値を使う） ===== */
function dashLine(c,x,y,a,len,col,alpha=.55){
  c.strokeStyle=col;c.globalAlpha=alpha;c.lineWidth=1.6;c.setLineDash([7,9]);c.lineDashOffset=-G.t*40;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len);c.stroke();c.setLineDash([]);c.globalAlpha=1;
}
function drawAttackRange(c){
  const P=G.player;if(P.dead||G.intro>0)return;
  const S=P.S,w=S.weapon,s=attackShape(),{x,y,R,half,aim}=s,col=w.glow,attacking=P.atkT>=0,k=attacking?clamp(P.atkT/P.atkDur,0,1):0;
  if(isRanged(w)){
    const a=attacking||P.charging?P.aim:currentAim(),ch=P.charging?P.charge:0,mx=x+Math.cos(a)*24,my=y+Math.sin(a)*24;
    if(w.kind==='bow'){
      const vel=w.vel*(1+.6*ch),g=w.grav*(1-.6*ch),T=S.range*(1+.5*ch)/vel;c.fillStyle=col;
      for(let i=1;i<=18;i++){const t=T*i/18,px_=mx+Math.cos(a)*vel*t,py_=my+Math.sin(a)*vel*t+.5*g*t*t;if(solidAt(px_,py_))break;c.globalAlpha=.75*(1-i/22);c.beginPath();c.arc(px_,py_,2+ch*1.5,0,TAU);c.fill();}
      c.globalAlpha=1;
    }else if(w.kind==='cannon'){
      let L=0;while(L<S.range&&!solidAt(mx+Math.cos(a)*L,my+Math.sin(a)*L))L+=12;
      if(P.charging){c.save();c.translate(mx,my);c.rotate(a);const wd=14+24*Math.max(.25,ch);c.fillStyle=col;c.globalAlpha=.1+.12*ch;c.fillRect(0,-wd/2,L,wd);c.globalAlpha=.6;c.fillRect(0,-wd/2,L,1.5);c.fillRect(0,wd/2-1.5,L,1.5);c.restore();c.globalAlpha=1;}
      else dashLine(c,mx,my,a,L,col,.45);
    }else if(w.kind==='mortar'||w.kind==='mine'){
      const k=w.kind==='mine'?S.rangeMul:1,vx=Math.cos(a)*w.vel*k,vy=Math.sin(a)*w.vel*k-(w.kind==='mine'?120:0);let lx=mx,ly=my;c.fillStyle=col;
      for(let i=1;i<=34;i++){const t=i*.045,px_=mx+vx*t,py_=my+vy*t+.5*w.grav*t*t;if(py_>=GY-4||solidAt(px_,py_))break;lx=px_;ly=py_;c.globalAlpha=.7*(1-i/44);c.beginPath();c.arc(px_,py_,2,0,TAU);c.fill();}
      c.strokeStyle=col;c.lineWidth=1.5;c.globalAlpha=.45;c.setLineDash([5,6]);c.beginPath();c.arc(lx,Math.min(ly,GY-6),w.blast*S.rangeMul,0,TAU);c.stroke();c.setLineDash([]);c.globalAlpha=1;
    }else if(w.kind==='coil'||w.kind==='flamer'){
      const cool=P.heat>0,on=P.sawOn;c.fillStyle=cool?'#8a9090':col;c.globalAlpha=on?.11:.05;c.beginPath();c.moveTo(x,y);c.arc(x,y,R,aim-half,aim+half);c.closePath();c.fill();
      c.strokeStyle=cool?'#8a9090':col;c.globalAlpha=on?.6:.4;c.lineWidth=1.2;if(!on)c.setLineDash([5,6]);c.stroke();c.setLineDash([]);c.globalAlpha=1;
    }else if(w.kind==='boomer'){
      dashLine(c,mx,my,a,S.range,col,.5);c.strokeStyle=col;c.globalAlpha=.6;c.lineWidth=1.5;c.beginPath();c.arc(mx+Math.cos(a)*S.range,my+Math.sin(a)*S.range,18,0,TAU);c.stroke();c.globalAlpha=1;
    }else if(w.pellets){
      const h=w.spread/2;c.fillStyle=col;c.globalAlpha=.07;c.beginPath();c.moveTo(mx,my);c.arc(mx,my,S.range,a-h,a+h);c.closePath();c.fill();c.globalAlpha=.3;c.beginPath();c.arc(mx,my,S.range*.45,a-h,a+h);c.strokeStyle=col;c.lineWidth=2;c.stroke();c.globalAlpha=1;
      dashLine(c,mx,my,a-h,S.range,col,.4);dashLine(c,mx,my,a+h,S.range,col,.4);
    }else if(w.seek){
      dashLine(c,mx,my,a,120,col,.5);const t=nearestEnemy(x,y,380);
      if(t){c.strokeStyle=col;c.lineWidth=2;c.globalAlpha=.8;const r=Math.max(t.w,t.h)*.6;for(let i=0;i<4;i++){c.beginPath();c.arc(ex(t),ey(t),r,G.t*3+i*TAU/4,G.t*3+i*TAU/4+.7);c.stroke();}c.globalAlpha=1;}
    }else{dashLine(c,mx,my,a,S.range,col,w.snipe?.75:.5);c.fillStyle=col;c.beginPath();c.arc(mx+Math.cos(a)*S.range,my+Math.sin(a)*S.range,3,0,TAU);c.fill();}
    return;
  }
  const strong=w.kind==='saw'?P.sawOn:attacking&&k>=activeWindow(w)[0]&&k<=activeWindow(w)[1];
  const cool=w.kind==='saw'&&P.heat>0;
  c.fillStyle=cool?'#8a9090':col;c.globalAlpha=strong?.18:.05;c.beginPath();if(half<3.1)c.moveTo(x,y);c.arc(x,y,R,aim-half,aim+half);c.closePath();c.fill();
  c.strokeStyle=cool?'#8a9090':col;c.globalAlpha=strong?.85:.42;c.lineWidth=strong?2:1.2;if(!strong)c.setLineDash([5,6]);c.stroke();c.setLineDash([]);
  c.globalAlpha=.8;c.beginPath();c.moveTo(x+Math.cos(aim)*(R+5),y+Math.sin(aim)*(R+5));
  for(const d of [-.06,.06])c.lineTo(x+Math.cos(aim+d)*(R-4),y+Math.sin(aim+d)*(R-4));c.fillStyle='#fff';c.fill();c.globalAlpha=1;
  if(w.kind==='eblade'&&P.energy>=w.cost)dashLine(c,x+Math.cos(aim)*R,y+Math.sin(aim)*R,aim,330*S.rangeMul,col,.3);
  if(w.kind==='saw'&&P.sawOn){
    const tx=x+Math.cos(P.aim)*R*.72,ty=y+Math.sin(P.aim)*R*.72;
    c.save();c.translate(tx,ty);c.globalCompositeOperation='lighter';for(let i=0;i<3;i++){c.strokeStyle=i?'#ffb040':'#fff2c0';c.globalAlpha=.6-i*.15;c.lineWidth=3-i*.6;c.beginPath();c.arc(rnd(-3,3),rnd(-3,3),14+i*8,G.t*30+i*2,G.t*30+i*2+2.6);c.stroke();}c.restore();
  }
  if(w.sweet){c.strokeStyle=col;c.globalAlpha=.5;c.lineWidth=1;c.setLineDash([2,6]);c.beginPath();c.arc(x,y,R*w.sweet.from,aim-half,aim+half);c.stroke();c.setLineDash([]);c.globalAlpha=1;}
  if(w.lunge&&P.charging)dashLine(c,x,y,aim,R+w.lunge*.25*P.charge,col,.6);
  if(!attacking)return;
  const dir=P.face*P.swing,fire=G.run.abil.fire||w.elem==='fire';
  if(w.kind==='hammer'){
    if(k>.42){const q=clamp((k-.42)/.5,0,1);slashFX(c,x,y,R,P.aim,half,q,col,P.face);slashFX(c,x,y,R*.72,P.aim,half,clamp(q*1.2,0,1),'#ffffff',P.face);
      if(q<.45){const hx=x+Math.cos(P.aim)*R*.7,hy=y+Math.sin(P.aim)*R*.7;glow(c,hx,hy,60*(P.sizeMul||1),col,1-q*2);}}
  }else if(w.kind==='spin'){
    c.save();c.globalCompositeOperation='lighter';for(let i=0;i<3;i++){const a0=G.t*22+i*TAU/3;c.strokeStyle=col;c.globalAlpha=.55;c.lineWidth=9;c.beginPath();c.arc(x,y,R-6,a0,a0+1.5);c.stroke();c.strokeStyle='#fff';c.lineWidth=2.5;c.beginPath();c.arc(x,y,R-3,a0+.4,a0+1.6);c.stroke();}c.restore();
    for(let i=0;i<3;i++){const a0=G.t*22+i*TAU/3+1.5;drawWeapon(c,x+Math.cos(a0)*(R-12),y+Math.sin(a0)*(R-12),0,G.run.equip.weapon,9,{spin:true,run:true});}
  }else if(w.kind==='chain'){
    if(k>.18&&k<.8){c.save();c.translate(x,y);c.rotate(P.aim);c.globalCompositeOperation='lighter';c.globalAlpha=.7*(1-(k-.18)/.62);c.fillStyle=col;c.beginPath();c.moveTo(R*.3,0);c.lineTo(R*.85,-10);c.lineTo(R+10,0);c.lineTo(R*.85,10);c.fill();c.restore();}
  }else if(w.kind==='lance'){
    c.save();c.translate(x,y);c.rotate(P.aim);c.globalCompositeOperation='lighter';c.globalAlpha=.8*clamp(1.4-k*1.3,0,1);c.fillStyle=col;c.beginPath();c.moveTo(R*.25,0);c.lineTo(R*.8,-13*(P.sizeMul||1));c.lineTo(R+14,0);c.lineTo(R*.8,13*(P.sizeMul||1));c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.moveTo(R*.3,0);c.lineTo(R,0);c.stroke();c.restore();
  }else if(w.kind==='shield'){
    c.save();c.globalCompositeOperation='lighter';c.strokeStyle=col;c.globalAlpha=.85*(1-k*.7);for(let i=0;i<3;i++){c.lineWidth=6-i*1.8;c.beginPath();c.arc(x,y,R*(.55+i*.22),aim-half*.9,aim+half*.9);c.stroke();}c.restore();
  }else if(w.kind!=='saw'){
    const tw=w.hits===2;const q=tw?(k*2)%1:clamp((k-.1)/.85,0,1);
    if(k>.08){slashFX(c,x,y,R,P.aim,half,q,P.burst?'#ff8a2a':col,tw&&k>.5?-dir*(P.swing*P.face>0?1:1):dir);
      if(fire)slashFX(c,x,y,R*.85,P.aim,half,clamp(q-.08,0,1),'#ff6a1f',dir);
      if(P.burst){slashFX(c,x,y,R*1.08,P.aim,half,q,'#fff0c0',dir);glow(c,x+Math.cos(P.aim)*R*.6,y+Math.sin(P.aim)*R*.6,R*.6,'#ff9a3c',.8*(1-q));}}
  }
}

export {drawAttackRange, drawPlayer, limb, slashFX};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {BOOT_COL, bodyGear, dashLine, drawStick, drawWeapon, headGear, playerPose});

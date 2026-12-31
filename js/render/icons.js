/* アイコン描画 */
import {hooks} from '../core/store.js';
import {TAU} from '../core/util.js';
import {ABILITY} from '../abilities.js';
import {EQUIP, RARITY} from '../equipment.js';
import {drawSkillIcon} from '../skills.js';

/* ===== アイコン描画 ===== */
function drawIcon(c,type,id,x,y,s){
  if(type==='skill'){drawSkillIcon(c,id,x,y,s);return;}
  c.save();c.translate(x,y);c.scale(s/64,s/64);c.lineCap='round';c.lineJoin='round';
  const col=type==='abil'?ABILITY[id].color:type==='equip'?(EQUIP[id].glow||RARITY[EQUIP[id].r].color):'#6ff5cf';
  const g=c.createRadialGradient(0,0,2,0,0,32);g.addColorStop(0,col+'55');g.addColorStop(1,col+'00');
  c.fillStyle=g;c.fillRect(-32,-32,64,64);c.strokeStyle=col;c.fillStyle=col;c.lineWidth=4;
  const path=(p,fill)=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));if(fill){c.closePath();c.fill();}else c.stroke();};
  const circ=(px_,py_,r,fill)=>{c.beginPath();c.arc(px_,py_,r,0,TAU);fill?c.fill():c.stroke();};
  const star=(n,R,r)=>{const p=[];for(let i=0;i<n*2;i++){const a=i*Math.PI/n-Math.PI/2,q=i%2?r:R;p.push([Math.cos(a)*q,Math.sin(a)*q]);}path(p,1);};
  const glyph={
    flame(){path([[0,-26],[12,-6],[18,8],[8,24],[-8,24],[-18,8],[-10,-8],[-4,2]],1);c.fillStyle='#ffe28a';path([[0,0],[8,14],[0,24],[-8,14]],1);},
    bolt(){path([[6,-28],[-14,4],[0,4],[-6,28],[16,-6],[2,-6]],1);},
    drop(){c.beginPath();c.moveTo(0,-26);c.bezierCurveTo(26,6,16,24,0,24);c.bezierCurveTo(-16,24,-26,6,0,-26);c.fill();c.fillStyle='#10280a';circ(-5,8,4,1);circ(7,14,3,1);},
    burst(){star(8,28,11);c.fillStyle='#fff2c0';circ(0,0,7,1);},
    arrow(){path([[-26,0],[22,0]]);path([[10,-12],[24,0],[10,12]]);path([[-8,-20],[-8,20]]);path([[2,-18],[2,18]]);},
    chev(){for(const x0 of [-22,-4,14])path([[x0,-14],[x0+12,0],[x0,14]]);},
    orbit(){circ(0,0,8,1);c.beginPath();c.ellipse(0,0,26,11,-.6,0,TAU);c.stroke();circ(20,-13,5,1);},
    crack(){path([[-18,-20],[18,-20],[18,6],[0,26],[-18,6],[-18,-20]]);path([[4,-20],[-6,-4],[6,6],[-2,24]]);},
    fist(){path([[-18,-10],[14,-14],[22,-2],[18,16],[-10,20],[-20,6]],1);path([[-28,-18],[-20,-12]]);path([[22,-22],[16,-18]]);},
    target(){circ(0,0,20);circ(0,0,8,1);path([[0,-28],[0,-20]]);path([[0,20],[0,28]]);path([[-28,0],[-20,0]]);path([[20,0],[28,0]]);},
    spiral(){for(let i=0;i<5;i++){c.beginPath();c.ellipse((i%2)*4-2,-20+i*10,24-i*4,4,0,0,TAU);c.stroke();}},
    nova(){star(12,28,15);},
    plus(){c.lineWidth=9;path([[0,-18],[0,18]]);path([[-18,0],[18,0]]);c.lineWidth=2;circ(0,0,27);},
    hex(){const p=[];for(let i=0;i<7;i++){const a=i*TAU/6;p.push([Math.cos(a)*24,Math.sin(a)*24]);}path(p);c.globalAlpha=.4;path(p,1);c.globalAlpha=1;circ(0,0,6,1);},
    shield(){path([[0,-26],[22,-16],[18,12],[0,27],[-18,12],[-22,-16],[0,-26]]);path([[0,-14],[0,14]]);},
    rings(){circ(0,0,8,1);circ(0,0,17);c.setLineDash([8,7]);circ(0,0,27);},
    anvil(){path([[-24,-14],[24,-14],[14,0],[6,2],[6,12],[18,22],[-18,22],[-6,12],[-6,2],[-14,0]],1);},
    wing(){path([[-24,14],[-4,-20],[26,-20],[8,-8],[20,-6],[2,4],[12,8],[-24,14]],1);},
    heart(){c.beginPath();c.moveTo(0,22);c.bezierCurveTo(-36,-2,-18,-30,0,-10);c.bezierCurveTo(18,-30,36,-2,0,22);c.fill();},
    gear(){c.fillStyle=col;hooks.gearPath(c,0,0,26,9,0);c.fill();c.fillStyle='#07211c';circ(0,0,8,1);},
    star(){star(5,28,12);},
    fast(){circ(0,0,24);path([[0,-14],[0,0],[12,6]]);path([[-30,-14],[-22,-18]]);path([[-31,0],[-24,0]]);},
    cycle(){c.beginPath();c.arc(0,0,20,.3,2.9);c.stroke();c.beginPath();c.arc(0,0,20,3.45,6);c.stroke();path([[-26,8],[-19,1],[-12,10]]);path([[26,-8],[19,-1],[12,-10]]);},
    skull(){circ(0,-5,19,1);c.fillRect(-10,10,20,13);c.fillStyle='#1a0e04';circ(-7,-5,5,1);circ(7,-5,5,1);},
    ghost(){[[-14,.3],[0,.6],[14,1]].forEach(([dx,a])=>{c.globalAlpha=a;circ(dx,-14,6,1);path([[dx,-8],[dx,8],[dx-7,22]]);path([[dx,8],[dx+7,22]]);});c.globalAlpha=1;},
    grav(){circ(0,-10,11,1);path([[-22,8],[0,20],[22,8]]);path([[-22,18],[0,30],[22,18]]);}
  };
  if(type==='abil')glyph[ABILITY[id].glyph]();
  else if(type==='equip'){
    const it=EQUIP[id];
    if(it.slot==='weapon'){
      const len={bow:0,gun:0,cannon:0,mortar:0,coil:0,flamer:0,mine:0}[it.kind];
      c.save();
      if(it.kind==='bow'){c.rotate(-Math.PI/4);hooks.drawWeapon(c,-8,0,0,id,0,{pull:.6,icon:true});}
      else if(len===0){c.rotate(-.5);c.scale(1.15,1.15);hooks.drawWeapon(c,-18,4,0,id,0,{icon:true});}
      else if(it.kind==='scythe'||it.kind==='lance'){c.rotate(-Math.PI/4);hooks.drawWeapon(c,it.kind==='lance'?-24:-20,it.kind==='lance'?0:-4,0,id,it.kind==='lance'?48:36,{icon:true});}
      else if(it.kind==='shield'){c.scale(1.25,1.25);hooks.drawWeapon(c,-5,0,0,id,0,{icon:true});}
      else if(it.kind==='boomer'){hooks.drawWeapon(c,-13,0,0,id,19,{icon:true});}
      else if(it.kind==='hammer'){c.rotate(-Math.PI/4);c.scale(1.05,1.05);hooks.drawWeapon(c,-22,0,0,id,0,{icon:true});}
      else if(it.kind==='spin'){hooks.drawWeapon(c,0,0,.4,id,0,{icon:true,spin:true});}
      else if(it.kind==='chain'){c.rotate(-Math.PI/4);hooks.drawWeapon(c,-24,0,0,id,48,{icon:true});}
      else{c.rotate(-Math.PI/4);const tw=(it.model||id)==='twin',L=tw?26:48;hooks.drawWeapon(c,tw?0:-22,0,0,id,L,{icon:true});if(tw)hooks.drawWeapon(c,0,0,Math.PI,id,26,{icon:true});}
      c.restore();
    }else if(it.slot==='head'){c.scale(2.5,2.5);hooks.headGear(c,id,0,2,1);if(!['helm','guardian','crown'].includes(id)){c.strokeStyle=col;c.lineWidth=1;circ(0,2,9.5);}}
    else if(it.slot==='body'){c.scale(2.3,2.3);hooks.bodyGear(c,id,true);}
    else{
      const bc=hooks.BOOT_COL[id];c.fillStyle=bc;path([[-14,-22],[2,-22],[2,4],[20,10],[22,22],[-14,22]],1);c.strokeStyle='#0a0806';c.lineWidth=2;path([[-14,6],[2,6]]);c.strokeStyle=col;c.lineWidth=4;
      if(id==='steamboots'){circ(-20,14,4);circ(-24,4,3);}if(id==='wind'){path([[-18,-8],[-28,-14]]);path([[-18,2],[-30,0]]);}
      if(id==='accel'){path([[-28,-12],[-18,-6],[-28,0]]);path([[-24,6],[-18,10],[-24,14]]);}if(id==='shock'){path([[-12,28],[-6,24],[0,28],[6,24],[12,28],[18,24]]);}
      if(id==='beastlegs'){path([[18,22],[24,30]]);path([[10,22],[14,30]]);path([[2,-10],[14,-16]]);}if(id==='eboots'){c.beginPath();c.ellipse(4,28,22,4,0,0,TAU);c.stroke();}
      if(id==='assassin'){path([[20,10],[30,4]]);path([[-20,-16],[-28,-4]]);}
    }
  }else{
    if(id==='hp'||id==='heal'){glyph.heart();c.strokeStyle='#07211c';path([[0,-6],[0,10]]);path([[-8,2],[8,2]]);}
    else if(id==='atk'){c.save();c.rotate(Math.PI/4);hooks.drawWeapon(c,0,12,-Math.PI/2,'copper',38,{icon:true});c.restore();path([[14,8],[14,24]]);path([[8,14],[14,8],[20,14]]);}
    else if(id==='aspd'){path([[-20,-16],[0,0],[-20,16]]);path([[2,-16],[22,0],[2,16]]);}
    else if(id==='move'){path([[-4,-20],[2,2],[20,8]]);path([[2,2],[-8,22]]);path([[-28,-8],[-14,-8]]);path([[-28,4],[-12,4]]);}
    else if(id==='jump'){path([[-18,0],[0,-20],[18,0]]);path([[-18,16],[0,-4],[18,16]]);path([[-18,26],[18,26]]);}
    else if(id==='crit'){glyph.target();}
    else if(id==='critd'){star(4,28,9);}
    else if(id==='range'){c.beginPath();c.arc(-18,18,36,-Math.PI/2,0);c.stroke();path([[-18,18],[6,-6]]);}
    else glyph.shield();
  }
  c.restore();
}

export {drawIcon};

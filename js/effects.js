/* パーティクル・画面演出 */
import {hooks} from './core/store.js';
import {rnd, TAU, lerp, GY} from './core/util.js';
import {G} from './state.js';

/* ===== パーティクル ===== */
function part(p){if(G.parts.length>650)G.parts.splice(0,60);p.max=p.life;G.parts.push(p);return p;}
function sparks(x,y,n,color,spd=320,ang=null,spread=TAU){
  for(let i=0;i<n;i++){const a=ang===null?rnd(TAU):ang+rnd(-spread/2,spread/2),s=rnd(.3,1)*spd;
    part({k:'spark',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rnd(.15,.5),color,g:600});}
}
function debris(x,y,n,color,spd=280){
  for(let i=0;i<n;i++)part({k:'debris',x,y,vx:rnd(-spd,spd),vy:rnd(-spd*1.3,spd*.3),life:rnd(.6,1.3),color,g:900,a:rnd(TAU),va:rnd(-12,12),s:rnd(3,9),floor:true});
}
function smoke(x,y,n,color='#b9c9c4',s=14){
  for(let i=0;i<n;i++)part({k:'smoke',x:x+rnd(-8,8),y:y+rnd(-8,8),vx:rnd(-30,30),vy:rnd(-60,-10),life:rnd(.6,1.4),color,s:rnd(.6,1.4)*s});
}
const ring=(x,y,r,color,life=.3,w=5)=>part({k:'ring',x,y,r,color,life,w});
const glowP=(x,y,r,color,life=.25)=>part({k:'glow',x,y,r,color,life});
const txt=(x,y,text,color,size=18)=>part({k:'text',x:x+rnd(-8,8),y,vx:0,vy:-60,life:.75,text,color,size});
function bolt(x1,y1,x2,y2,color){
  const pts=[[x1,y1]];for(let i=1;i<8;i++)pts.push([lerp(x1,x2,i/8)+rnd(-16,16),lerp(y1,y2,i/8)+rnd(-8,8)]);pts.push([x2,y2]);
  part({k:'bolt',pts,color,life:.18});
}
function updateParts(dt){
  const a=G.parts;
  for(let i=a.length-1;i>=0;i--){
    const p=a[i];p.life-=dt;
    if(p.life<=0){a[i]=a[a.length-1];a.pop();continue;}
    if(p.vx!==undefined){
      p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.g)p.vy+=p.g*dt;if(p.va)p.a+=p.va*dt;
      if(p.floor&&p.y>GY-3&&p.y<GY+12&&hooks.solidAt(p.x,p.y)){p.y=GY-3;p.vy*=-.35;p.vx*=.6;p.va*=.5;}
    }
  }
}
function quake(v){G.shake=Math.max(G.shake,v);}
function screenFlash(c,v=.5){G.flashColor=c;G.flash=Math.max(G.flash,v);}

export {bolt, debris, glowP, part, quake, ring, screenFlash, smoke, sparks, txt, updateParts};

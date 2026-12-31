/* ステージ構成と進行 */
import {DATA, hooks} from './core/store.js';
import {GY, seeded, VW, clamp, lerp, GRAV, rnd} from './core/util.js';
import {AudioSys} from './audio.js';
import {G} from './state.js';
import {In} from './input.js';
import {newRun, computeStats} from './upgrades.js';
import {updateParts, quake, debris} from './effects.js';
import {updateGimmicks, updateHazards, updateShots, moveBody} from './world.js';
import {resetWeaponState, updateFriend} from './weapons.js';
import {makePlayer, resetPlayerTimers, updatePlayer} from './player.js';
import {spawnEnemy, updateEnemies} from './enemies.js';
import {updateBossDeath} from './bosses.js';

/* ===== ステージ定義 ===== */
const STAGES=DATA.stages;
const FLYERS=new Set(DATA.config.flyers);
function buildLevel(n){
  const d=STAGES[n-1],R=seeded(n*7919+13),solids=[],plats=[],gims=[];
  let x=0;
  for(const [px,pw] of (d.pits||[])){solids.push({x,y:GY,w:px-x,h:120,kind:'ground'});x=px+pw;}
  solids.push({x,y:GY,w:d.w-x,h:120,kind:'ground'});
  const metal=['factory','city','reactor','fort','central','temple','arsenal','furnace','corridor','control','frozen','aegis','path'].includes(d.theme);
  if(d.boss){
    plats.push({x:210,y:GY-98,w:170},{x:d.w-380,y:GY-98,w:170});
    if(n!==2&&n!==10)plats.push({x:d.w/2-90,y:GY-192,w:180});
  }else{
    for(let px=360;px<d.w-320;px+=330+R()*90){
      const w=130+R()*80;plats.push({x:px,y:GY-96-R()*10,w});
      if(R()<.6)plats.push({x:px+w+10,y:GY-192,w:110+R()*50});
    }
    for(let px=560;px<d.w-300;px+=520+R()*240){
      const bw=44+R()*40,bh=30+R()*26;
      if((d.pits||[]).every(([a,b])=>px+bw<a-60||px>a+b+60))solids.push({x:px,y:GY-bh,w:bw,h:bh,kind:'block'});
    }
    for(const [a,b] of (d.pits||[]))plats.push({x:a+b/2-40,y:GY-90,w:80});
  }
  if(d.gim==='conveyor')gims.push({type:'conveyor',x:80,w:420,dir:1},{type:'conveyor',x:d.w-500,w:420,dir:-1});
  if(d.gim==='vent')for(const vx of [520,1350,2250])gims.push({type:'vent',x:vx,p:vx*.001});
  if(d.gim==='pulse'){gims.push({type:'pulse',x:100,w:260,p:0},{type:'pulse',x:d.w-360,w:260,p:.5});if(!d.boss)gims.push({type:'pulse',x:1150,w:220,p:.25},{type:'pulse',x:2200,w:220,p:.75});}
  if(d.gim==='water')for(const [wx,ww] of [[260,420],[1000,520],[1950,340]])gims.push({type:'water',x:wx,w:ww});
  if(d.gim==='spores')for(const vx of [560,1500,2450])gims.push({type:'spores',x:vx,p:vx*.0006});
  if(d.gim==='wind')gims.push({type:'wind',p:0});
  if(d.gim==='time')for(const vx of [640,1520,2480])gims.push({type:'time',x:vx,p:vx*.0004});
  if(d.gim==='bounce')for(const vx of [600,1500,2350])gims.push({type:'bounce',x:vx,a:0});
  if(d.gim==='moving'||d.gim==='wind'){
    const list=d.boss?[[d.w/2-330,GY-190,0],[d.w/2+230,GY-190,.5]]:(d.pits.length>3?d.pits.map(([a,b],i)=>[a+b/2-55,GY-150-(i%2)*40,i*.27]):[[980,GY-170,0],[2000,GY-180,.4]]);
    for(const [mx,my,p] of list){const m={x:mx,y:my,w:110,bx:mx,range:90,p,move:true};plats.push(m);}
  }
  if(d.gim==='rocks')gims.push({type:'rocks',t:3});
  if(d.gim==='laser'||d.laser)for(const lx of d.boss?[d.w/2]:[1300,2150])gims.push({type:'laser',x:lx,p:lx*.0007});
  const anchors=d.boss?[{x:d.w*.22,y:GY-250},{x:d.w*.5,y:GY-290},{x:d.w*.78,y:GY-250}]:[];
  if(!d.boss){for(let ax=470;ax<d.w-260;ax+=480)anchors.push({x:ax,y:GY-262});for(const [a,b] of (d.pits||[]))anchors.push({x:a+b/2,y:GY-212});}
  return{d,w:d.w,solids,plats,gims,anchors,metal};
}
function startRun(){
  G.run=newRun();
  G.player=makePlayer();
  G.stage=1;loadStage(1);
}
function loadStage(n){
  G.stage=n;const L=G.level=buildLevel(n),d=L.d,P=G.player;
  G.enemies=[];G.shots=[];G.hazards=[];G.parts=[];G.ghosts=[];G.friend=[];
  G.boss=null;G.clearT=0;G.finale=0;G.intro=0;G.hitstop=0;G.shake=0;G.flash=0;G.cam=0;
  Object.assign(P,{x:90,y:GY-56,vx:0,vy:0,inv:1,atkT:-1,safeX:90,dead:0,face:1,cd:0,kbx:0,trail:[],land:0,hurtT:0,dropT:0});
  P.S=computeStats(G.run);resetPlayerTimers(P);resetWeaponState(P);
  if(d.boss){
    G.boss=spawnEnemy(d.boss,d.w*.72,0);hooks.Codex.see(d.boss);G.intro=3.2;AudioSys.play('bossIn');
  }else{
    const list=[];for(const k in d.foes)for(let i=0;i<d.foes[k];i++)list.push(k);
    const R=seeded(n*331+Math.floor(Math.random()*9999)+1);
    for(let i=list.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
    const span=d.w-620;
    list.forEach((k,i)=>{
      let ex=520+span*i/Math.max(1,list.length-1);
      for(const [a,b] of (d.pits||[]))if(ex>a-60&&ex<a+b+30)ex=a+b+50;
      spawnEnemy(k,ex,0);
    });
  }
  hooks.preRenderStage(L);
  G.banner={text:`STAGE ${n}`,sub:d.name,t:2.6};
  AudioSys.music(d.boss?(n===STAGES.length?'final':'boss'):'stage');
}
/* ===== 更新 ===== */
function update(dt){
  G.t+=dt;if(!G.player.dead&&G.clearT<=0)G.run.time+=dt;
  if(G.banner){G.banner.t-=dt;if(G.banner.t<=0)G.banner=null;}
  if(G.intro>0){
    G.intro-=dt;In.jump=In.attackTap=false;In.skill=[false,false];In.skillAim=[null,null];
    if(Math.random()<.5)debris(rnd(G.level.w),-10,1,'#5d665f',30);
    quake(G.intro>1.6?3:0);updateParts(dt);moveBody(G.player,dt);G.player.vy+=GRAV*dt;
  }else{
    updatePlayer(dt);
    if(G.state!=='play')return;
    updateEnemies(dt);updateFriend(dt);updateShots(dt);updateHazards(dt);updateGimmicks(dt);updateParts(dt);
  }
  const P=G.player;
  let focus=P.x+11+P.face*70;
  if(G.intro>0&&G.boss)focus=G.intro>.7?G.boss.x+G.boss.w/2:focus;
  G.cam=lerp(G.cam,clamp(focus-VW/2,0,G.level.w-VW),1-Math.pow(P.fxSpd>0?.0004:.004,dt));
  if(G.boss&&G.boss.dying!==undefined)updateBossDeath(dt);
  if(!P.dead&&G.clearT<=0&&G.enemies.length===0){
    G.clearT=2;G.shots=[];G.hazards=[];AudioSys.play('clear');AudioSys.music(null);
    G.banner={text:'STAGE CLEAR',sub:G.stage===STAGES.length?'中枢は沈黙した':'遺構の奥への道が開いた',t:2.2};
  }
  if(G.clearT>0){G.clearT-=dt;if(G.clearT<=0){if(G.stage>=STAGES.length)hooks.gameClear();else hooks.stageCleared();}}
}

export {STAGES, buildLevel, loadStage, startRun, update};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {STAGES});

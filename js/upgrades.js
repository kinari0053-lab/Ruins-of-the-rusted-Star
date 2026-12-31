/* 能力値の計算と3択の抽選 */
import {DATA, hooks} from './core/store.js';
import {lerp, clamp, pick} from './core/util.js';
import {G} from './state.js';
import {ABILITY, STAT} from './abilities.js';
import {isRanged, EQUIP} from './equipment.js';

function newRun(){
  return{bonus:{hp:0,atk:0,aspd:0,move:0,jump:0,crit:0,critd:0,range:0,armor:0},
    abil:{},skills:{},slots:[null,null],equip:{weapon:'copper',head:null,body:null,boots:null},owned:new Set(['copper']),kills:0,time:0,taken:[]};
}
/* 倍率は加算でまとめ、上限を設けて暴走を防ぐ */
function computeStats(run){
  const b=run.bonus,ab=run.abil,L=k=>ab[k]||0,e={hp:0,armor:0,crit:0,critd:0,range:0,atkPct:0,aspd:0,move:0,jump:0,air:0,airJump:0,ranged:0,proc:0,eregen:0,regen:0,reflect:0,fall:0,kbres:0,assassin:0};
  let steamHit=false,accel=false;
  for(const s of ['head','body','boots']){const it=EQUIP[run.equip[s]];if(!it)continue;for(const k in e)if(it[k])e[k]+=it[k];steamHit=steamHit||!!it.steamHit;accel=accel||!!it.accel;}
  const w=EQUIP[run.equip.weapon],bl=.05*L('blessing');
  const range=1+Math.min(.7,b.range+e.range+bl);
  return{
    maxHp:Math.round((DATA.config.player.hp+b.hp+e.hp+22*L('steel'))*(1+bl)),
    atk:DATA.config.player.atk*w.atk*(1+Math.min(2,b.atk+e.atkPct+bl))*(isRanged(w)?1+e.ranged:1),
    aspd:w.spd*Math.min(2.2,1+b.aspd+e.aspd+.25*L('overclock')+bl),
    haste:Math.min(2.2,1+b.aspd+e.aspd+.25*L('overclock')+bl),
    move:DATA.config.player.move*(1+Math.min(.8,b.move+e.move+bl)),
    jump:DATA.config.player.jump*Math.sqrt(1+Math.min(.7,b.jump+e.jump+bl)),
    crit:Math.min(.75,DATA.config.player.crit+b.crit+e.crit+bl*.6),
    critd:Math.min(3.5,DATA.config.player.critDamage+b.critd+e.critd+bl),
    range:w.range*(isRanged(w)?range:Math.min(1.55,range)),
    rangeMul:range,
    arc:w.arc*Math.PI/180,
    armor:Math.min(.72,1-(1-Math.min(.45,b.armor))*(1-Math.min(.55,e.armor+.04*L('steel')+bl*.5))),
    vuln:1+.1*L('overclock'),
    air:1+e.air+.4*L('gravity'),airJump:e.airJump,gravity:1-.07*L('gravity'),
    proc:1+e.proc,eregen:DATA.config.player.energyRegen*(1+e.eregen),regen:e.regen,reflect:e.reflect,fall:e.fall,kbres:e.kbres,assassin:e.assassin,steamHit,accel,
    weapon:w
  };
}
/* ===== 3択抽選 ===== */
function rollRarity(stage){
  const t=clamp((stage-1)/19,0,1),w=[lerp(44,14,t),lerp(30,24,t),lerp(18,32,t),lerp(6.5,21,t),lerp(1.5,9,t)];
  let r=Math.random()*w.reduce((a,b)=>a+b);for(let i=0;i<5;i++){r-=w[i];if(r<=0)return i;}return 0;
}
function nearestPool(pool,rar){
  for(let d=0;d<5;d++){const p=pool.filter(k=>Math.abs(k.r-rar)===d&&(k.r<=rar||d<2));if(p.length)return p;}
  return pool;
}
function makeOption(cat,stage,used){
  const run=G.run;
  if(cat==='stat'){
    const ids=Object.keys(STAT).filter(id=>!used.has('stat'+id)&&!(id==='heal'&&G.player.hp>=G.player.S.maxHp*.85));
    const id=pick(ids),rr=rollRarity(stage),mul=DATA.config.upgrades.statRarityMultiplier[rr],v=STAT[id].base*mul;
    const o={type:'stat',id,r:rr,v:id==='hp'?Math.round(v):v,name:STAT[id].name,desc:STAT[id].desc};o.val=STAT[id].fmt(o.v);return o;
  }
  if(cat==='abil'){
    const pool=Object.keys(ABILITY).filter(id=>(run.abil[id]||0)<3&&!used.has('abil'+id)).map(id=>({id,r:ABILITY[id].r}));
    if(!pool.length)return null;
    const id=pick(nearestPool(pool,rollRarity(stage))).id,a=ABILITY[id],l=(run.abil[id]||0)+1;
    return{type:'abil',id,r:a.r,name:a.name+(l>1?` Lv${l}`:''),desc:a.desc,val:a.val(l),cat:a.cat};
  }
  const slot=pick(Object.entries(DATA.config.upgrades.equipSlotWeights).flatMap(([s,n])=>Array(n).fill(s)));
  const pool=Object.keys(EQUIP).filter(k=>EQUIP[k].slot===slot&&!run.owned.has(k)&&!used.has('equip'+k)).map(id=>({id,r:EQUIP[id].r}));
  if(!pool.length)return null;
  const seen=run.offered||(run.offered={}),recent=run.recent||(run.recent=[]);
  const fresh=pool.filter(o=>!recent.includes(o.id)),cand=nearestPool(fresh.length?fresh:pool,rollRarity(stage));
  const min=Math.min(...cand.map(o=>seen[o.id]||0));
  const id=pick(cand.filter(o=>(seen[o.id]||0)===min)).id,it=EQUIP[id];
  seen[id]=(seen[id]||0)+1;recent.push(id);while(recent.length>DATA.config.upgrades.recentEquipMemory)recent.shift();
  return{type:'equip',id,r:it.r,name:it.name,desc:it.desc,val:it.val,slot:it.slot};
}
function makeChoices(stage){
  const out=[],used=new Set();
  /* 装備・アビリティ・ステータスを基本に、時々重複。3枚が同系統にはならない */
  let cats=['equip','abil','stat'];
  if(Math.random()<.4)cats[Math.floor(Math.random()*3)]=pick(['equip','abil','equip','abil','stat']);
  if(cats[0]===cats[1]&&cats[1]===cats[2])cats[2]=cats[0]==='stat'?'abil':'stat';
  cats.sort(()=>Math.random()-.5);
  for(const cat of cats){
    let o=makeOption(cat,stage,used)||makeOption('stat',stage,used);
    used.add(o.type+o.id);out.push(o);
  }
  return out;
}
function applyChoice(o){
  const P=G.player,run=G.run,before=computeStats(run).maxHp;
  if(o.type==='stat'){
    if(o.id==='heal')P.hp+=computeStats(run).maxHp*o.v;else run.bonus[o.id]+=o.v;
  }else if(o.type==='abil')run.abil[o.id]=Math.min(3,(run.abil[o.id]||0)+1);
  else{run.equip[o.slot]=o.id;run.owned.add(o.id);}
  P.S=computeStats(run);
  if(P.S.maxHp>before)P.hp+=P.S.maxHp-before;
  P.hp=clamp(P.hp,1,P.S.maxHp);
  if(o.slot==='weapon')hooks.resetWeaponState(P);
  if(o.id==='shield')P.shield=hooks.shieldMax();
  run.taken.push(o.name);
}

export {applyChoice, computeStats, makeChoices, newRun};

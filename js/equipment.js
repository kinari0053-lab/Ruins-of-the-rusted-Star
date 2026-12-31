/* 装備データ（data/weapons.json, equipment.json） */
import {DATA} from './core/store.js';

/* ===== レアリティ・装備・アビリティ ===== */
const RARITY=DATA.config.rarity;
const SLOT_NAME=DATA.config.slotNames;
/* 武器は data/weapons.json、防具は data/equipment.json で定義する */
const EQUIP=buildEquip();
function buildEquip(){
  const out={},{defaults,weapons}=DATA.weapons;
  for(const [id,w] of Object.entries(weapons))out[id]=Object.assign({slot:'weapon'},defaults,w);
  for(const [id,a] of Object.entries(DATA.equipment))out[id]=Object.assign({},a);
  return out;
}
const WEAPON_TYPE={scythe:'特殊近接',lance:'特殊近接',shield:'特殊近接',boomer:'銃・機械兵器',mortar:'銃・機械兵器',coil:'特殊遠距離',flamer:'特殊遠距離',mine:'特殊遠距離',slash:'剣',hammer:'ハンマー',saw:'特殊近接',steam:'特殊近接',spin:'特殊近接',chain:'特殊近接',eblade:'特殊近接',bow:'弓',gun:'銃・機械兵器',cannon:'銃・機械兵器'};
const RANGED_KINDS=new Set(['bow','gun','cannon','boomer','mortar','coil','flamer','mine']);
const isRanged=w=>RANGED_KINDS.has(w.kind);
for(const k in EQUIP){const it=EQUIP[k];it.id=k;if(it.slot==='weapon')it.val=`威力×${it.atk.toFixed(2)} / ${isRanged(it)?'遠距離':'近接'}・${WEAPON_TYPE[it.kind]}`;}

export {EQUIP, RARITY, SLOT_NAME, WEAPON_TYPE, isRanged};

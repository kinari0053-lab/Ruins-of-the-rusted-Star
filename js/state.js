/* ゲーム全体の状態 G */
import {hooks} from './core/store.js';

const G={state:'title',stage:1,run:null,player:null,level:null,enemies:[],shots:[],hazards:[],parts:[],ghosts:[],friend:[],
  cam:0,t:0,hitstop:0,shake:0,flash:0,flashColor:'#fff',intro:0,clearT:0,finale:0,boss:null,banner:null};

export {G};
/* 先に読み込まれるモジュールから呼ばれる関数 */
Object.assign(hooks, {G});

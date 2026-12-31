/* 初期化とメインループ */
import {AudioSys} from './audio.js';
import {G} from './state.js';
import {updateHands} from './bosses.js';
import {update} from './stages.js';
import {codexTick, codexSetup} from './codex.js';
import {render} from './hud.js';
import {toTitle} from './ui.js';
import {initControlEditor} from './control-editor.js';
import './core/util.js';
import './view.js';
import './settings.js';
import './layout.js';
import './input.js';
import './abilities.js';
import './equipment.js';
import './upgrades.js';
import './effects.js';
import './world.js';
import './projectiles.js';
import './combat.js';
import './skills.js';
import './weapons.js';
import './player.js';
import './enemies.js';
import './bosses/early.js';
import './bosses/late.js';
import './bosses/archaeon.js';
import './render/icons.js';
import './render/scenery.js';
import './render/actors.js';
import './render/foes.js';
import './render/fx.js';

/* ===== メインループ（固定ステップ） ===== */
const STEP=1/60;let lastT=0,acc=0;
const portrait=window.matchMedia('(orientation:portrait) and (pointer:coarse)');
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.1,(now-lastT)/1000||0);lastT=now;
  acc+=dt;let n=0;
  while(acc>=STEP&&n<5){
    acc-=STEP;n++;
    if(G.state==='play'&&!portrait.matches){
      G.shake*=.86;if(G.shake<.3)G.shake=0;G.flash=Math.max(0,G.flash-STEP*2.2);
      if(G.hitstop>0)G.hitstop-=STEP;
      else{update(STEP);const e=G.boss;if(e&&e.hands)updateHands(e,STEP);}
    }else if(G.state!=='pause'&&G.state!=='ctledit')G.t+=STEP;
  }
  if(n===5)acc=0;
  AudioSys.tick();
  codexTick();
  render();
}
initControlEditor();
codexSetup();
toTitle();
requestAnimationFrame(frame);

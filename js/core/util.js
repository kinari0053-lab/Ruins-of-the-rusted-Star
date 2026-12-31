/* 共通の定数と数学関数 */

/* ===== 基本ユーティリティ ===== */
const VW=960, VH=540, TAU=Math.PI*2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const sign=v=>v<0?-1:1;
const angDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const dist=(ax,ay,bx,by)=>Math.hypot(ax-bx,ay-by);
const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
function seeded(s){return()=>((s=(s*16807)%2147483647)-1)/2147483646;}
function mkCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
/* ===== ゲーム状態 ===== */
const GY=460, GRAV=1700;

export {GRAV, GY, TAU, VH, VW, angDiff, clamp, dist, lerp, mkCanvas, overlap, pick, rnd, seeded, sign};

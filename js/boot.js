/* 起動処理：JSON データを読み込んで検査してから、ゲーム本体を読み込む */
import {DATA} from './core/store.js';

const FILES = ['config', 'weapons', 'equipment', 'skills', 'enemies', 'stages', 'themes', 'codex'];
const WEAPON_KINDS = ['slash', 'hammer', 'saw', 'steam', 'spin', 'chain', 'eblade', 'scythe', 'lance', 'shield',
  'bow', 'gun', 'cannon', 'boomer', 'mortar', 'coil', 'flamer', 'mine'];

const $ = id => document.getElementById(id);
function fail(title, error) {
  console.error(error);
  $('boot').hidden = false;
  $('bootTitle').textContent = title;
  $('bootText').textContent = 'ページを再読み込みしてください。直らない場合は、下の内容を確認してください。';
  $('bootDetail').textContent = String((error && error.message) || error);
}

async function loadJSON(name) {
  /* このファイルの場所を基準にするので、サブディレクトリに置いても読み込める */
  const url = new URL(`../data/${name}.json`, import.meta.url);
  const res = await fetch(url, {cache: 'no-cache'}).catch(() => {
    throw new Error(`data/${name}.json を取得できません（通信を確認してください）`);
  });
  if (!res.ok) throw new Error(`data/${name}.json が読み込めません（HTTP ${res.status}）`);
  try {
    return await res.json();
  } catch (e) {
    throw new Error(`data/${name}.json の書式に誤りがあります: ${e.message}`);
  }
}

/* 追加・編集時によく起きる間違いを、起動時に分かる形で知らせる */
function validate(d) {
  const need = (ok, msg) => { if (!ok) throw new Error(msg); };
  need(d.weapons.defaults && d.weapons.weapons && d.weapons.weapons.copper, 'weapons.json: defaults と weapons（copper を含む）が必要です');
  for (const [id, w] of Object.entries(d.weapons.weapons)) {
    need(WEAPON_KINDS.includes(w.kind), `weapons.json: ${id} の kind「${w.kind}」は未対応です`);
    need(w.name && d.config.rarity[w.r], `weapons.json: ${id} に name と r（0〜4）が必要です`);
    /* 色は後ろに透明度を付け足して使うため、6桁で書く必要がある */
    need(/^#[0-9a-f]{6}$/i.test(w.glow), `weapons.json: ${id} の glow は #rrggbb（6桁）で指定してください`);
  }
  for (const [id, a] of Object.entries(d.equipment)) {
    need(['head', 'body', 'boots'].includes(a.slot) && a.name && d.config.rarity[a.r], `equipment.json: ${id} に slot・name・r が必要です`);
  }
  need(d.skills.skills && d.skills.starters.every(id => d.skills.skills[id]), 'skills.json: starters は skills にある ID を指定してください');
  need(Array.isArray(d.stages) && d.stages.length > 0, 'stages.json: ステージがありません');
  d.stages.forEach((s, i) => {
    need(d.themes[s.theme], `stages.json: ${i + 1}番目の theme「${s.theme}」が themes.json にありません`);
    for (const id of [s.boss, ...Object.keys(s.foes || {})].filter(Boolean)) {
      need(d.enemies[id], `stages.json: ${i + 1}番目の敵「${id}」が enemies.json にありません`);
    }
  });
}

async function boot() {
  if (location.protocol === 'file:') return;
  try {
    const results = await Promise.all(FILES.map(loadJSON));
    FILES.forEach((name, i) => { DATA[name] = results[i]; });
    validate(DATA);
  } catch (e) {
    fail('ゲームデータを読み込めませんでした', e);
    return;
  }
  try {
    await import('./main.js');
    $('boot').hidden = true;
  } catch (e) {
    fail('ゲームを起動できませんでした', e);
  }
}
boot();

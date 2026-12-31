# 錆星の遺構

静的ファイルだけで動く 2D ローグライクアクションです（ビルド不要・外部通信なし）。

## ローカルで遊ぶ
`index.html` を直接開くと起動しません（ブラウザが file:// での読み込みを禁止しているため）。
このフォルダで次を実行し、http://localhost:8000/ を開いてください。

    python -m http.server 8000

## GitHub Pages で公開する
1. GitHub で新しいリポジトリを作る（無料プランでは Public にする）。
2. このフォルダの**中身**（index.html / css / js / data / README.md）をリポジトリ直下にアップロードしてコミットする。
3. Settings → Pages → Build and deployment の Source を「Deploy from a branch」、Branch を `main` と `/ (root)` にして Save。
4. 数分後、`https://ユーザー名.github.io/リポジトリ名/` で公開される。

更新後に古いままの場合は、少し待ってから再読み込みしてください。

## 何を直すときに、どこを触るか
| やりたいこと | ファイル |
|---|---|
| 武器の追加・調整（既存の攻撃タイプ） | data/weapons.json |
| 新しい攻撃タイプの武器 | data/weapons.json、js/weapons.js、js/render/actors.js、js/boot.js の WEAPON_KINDS、js/equipment.js（分類名・遠距離判定） |
| 防具の数値 | data/equipment.json（新しい防具の見た目は js/render/actors.js と icons.js） |
| スキルの数値・説明 | data/skills.json（動きは js/skills.js） |
| 敵の数値・出現ステージ | data/enemies.json、data/stages.json |
| 新しい敵 | 上記 + js/enemies.js（AI）、js/render/foes.js（描画）、data/codex.json |
| ボスの行動 | js/bosses.js（共通）、js/bosses/*.js |
| 初期能力・抽選・敵の強化率・ボスの間隔 | data/config.json |

### weapons.json の主な項目
`kind`（攻撃タイプ）, `name`, `r`（レアリティ 0〜4）, `atk`, `spd`, `range`, `arc`, `kb`, `coef`（追加効果の発動係数）,
`glow`, `desc`, `how`。見た目を既存の武器から借りるときは `"model": "既存の武器ID"` を指定します。
`atk` `spd` `range` `arc` `kb` `coef` は省略すると `defaults` の値になります。`glow` は必須で、`#rrggbb` の6桁で書きます。

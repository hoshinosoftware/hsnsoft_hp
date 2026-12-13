# hsnsoft_hp

hoshinosoftware のブログ兼ポートフォリオサイトです。[Astro](https://astro.build/) で作り、GitHub Pages(独自ドメイン)で公開しています。

公開 URL: https://hsnsoft.io/

## 主なコマンド

パッケージマネージャーは pnpm を使います。

| コマンド      | 内容                                                                   |
| :------------ | :--------------------------------------------------------------------- |
| `pnpm dev`    | 開発サーバーを起動する(http://localhost:4321/)                         |
| `pnpm verify` | lint → format:check → 型チェック → build → テスト(unit・e2e)を順に実行 |

## 開発の流れ

1. 人間が Issue を書き、着手してよいものに `ready` のラベルを付ける
2. ボット(Claude Code)が `feat/番号-名前` のブランチで作業し、`pnpm verify` を通してから、`Closes #番号` を書いた PR を作る
3. 人間が PR をレビューしてマージする

## メンテナンスモード

サイトを止めて作業するときは、メンテナンスモードでビルドします。トップ、記事、連載、タグ、404 など、すべてのページがメンテナンス画面になります(RSS や robots.txt など、HTML でないファイルはそのまま残ります)。

- 本番: `package.json` の `config.maintenance` を `true` にして main に入れると、次のデプロイからメンテナンス画面になります。戻すときは `false` にします
- 手元: `HSNSOFT_MAINTENANCE=1 pnpm build` でメンテナンスモード、`HSNSOFT_MAINTENANCE=0` で通常のビルドになります(環境変数は `package.json` より優先します)

```json
"config": {
  "maintenance": true
}
```

メンテナンス画面は `src/pages/maintenance.astro` です。通常のビルドでは公開しません。

## 記事の書き方

記事は `src/content/blog/`、連載は `src/content/series/` に置きます。見本として、下書きの記事 `src/content/blog/sample-build-log/` と連載 `src/content/series/sample-series/` があります。

### フォルダの作り方

1 本の記事を 1 つのフォルダにし、本文(`index.md` または `index.mdx`)と画像を同じフォルダに置きます。フォルダ名が URL になります。

```text
src/content/blog/
└── solar-panel-1/          ← https://hsnsoft.io/magazine/solar-panel-1/
    ├── index.md
    ├── hero.jpg            ← アイキャッチ画像
    └── wiring.jpg          ← 本文の画像
```

本文の画像は、相対パスで書きます。

```md
![配線のようす](./wiring.jpg)
```

### 画像について

- 記事の画像は、記事と同じフォルダに置きます。**`public/` には置きません**。`public/` の画像は Astro の画像処理を通らず、そのまま公開されるためです
- 記事と同じフォルダの画像は、Astro が WebP などに変換するときに、位置情報(EXIF の GPS)を含むメタデータが取り除かれます
- 変換に使われなかった元の画像(下書きの記事の画像など)は、ビルドの最後に `dist/` から消えます(`src/integrations/image-privacy.ts`)
- `dist/` の画像に GPS の情報が残っていないことは、`tests/e2e/image-privacy.spec.ts` で確かめています
- 注意: このリポジトリは公開されているため、**`src/content/` に置いた画像は、元のファイルのまま GitHub から見えます**。スマートフォンで撮った写真は、位置情報を消してからコミットしてください

### frontmatter

```yaml
---
title: ソーラーパネルを屋根に載せる
description: 記事のリード文。一覧と記事の冒頭、検索結果の説明文に使います。
pubDate: 2026-12-07
heroImage: ./hero.jpg
heroAlt: 屋根に並んだ 4 枚のソーラーパネル
kind: build
series: off-grid
seriesOrder: 1
status: in-progress
tags:
  - ソーラー
  - DIY
---
```

| 項目          | 必須                       | 内容                                                                                                                  |
| :------------ | :------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| `title`       | 必須                       | 記事のタイトル                                                                                                        |
| `description` | 必須                       | リード文。一覧と記事の冒頭、meta description に使う                                                                   |
| `pubDate`     | 必須                       | 公開日(例 `2026-12-07`)。一覧は新しい順に並ぶ                                                                         |
| `updatedDate` | 任意                       | 更新日                                                                                                                |
| `heroImage`   | 必須                       | アイキャッチ画像。`index.md` からの相対パス(例 `./hero.jpg`)。og:image にも使う                                       |
| `heroAlt`     | 必須                       | アイキャッチ画像の代替テキスト(画像に何が写っているか)                                                                |
| `kind`        | 必須                       | 記事の種類。`build`(制作記)、`review`(レビュー・商品紹介)、`column`(コラム)のどれか                                   |
| `series`      | 任意                       | 連載の ID(`src/content/series/` のフォルダ名)。存在しない ID を書くとビルドが失敗する                                 |
| `seriesOrder` | `series` があるときは必須  | 連載の中での順番(1 から)。前の回・次の回のリンクはこの順番で作る                                                      |
| `status`      | `kind: build` のときは必須 | 制作の進み具合。`planning`(計画中)、`in-progress`(進行中)、`done`(完成)のどれか                                       |
| `tags`        | 任意                       | タグの一覧                                                                                                            |
| `featured`    | 任意                       | 特集の記事にするとき `true`(既定は `false`)。今は一覧に使っていない(特集を始めるときのために残している)               |
| `recommended` | 任意                       | 読んでほしい記事にするとき `true`(既定は `false`)。トップの「ピックアップ」タブに、新しい順に並ぶ                     |
| `draft`       | 任意                       | `true` にすると、本番のビルド(一覧、記事ページ、RSS、sitemap)に出ない。開発サーバーでは「下書き」の印を付けて表示する |
| `sponsored`   | 任意                       | 広告・PR を含む記事は `true`。一覧に「PR」の印、記事の冒頭に「広告・PR を含みます」と出す                             |

### 連載

1 つの連載を 1 つのフォルダにし、`index.md` とカバー画像を置きます。フォルダ名が、記事の `series` に書く ID になります。

```text
src/content/series/
└── off-grid/
    ├── index.md
    └── cover.jpg
```

```yaml
---
name: オフグリッド化計画
description: 自宅の電気を、ソーラーパネルと蓄電池でまかなうまでの記録。
genre: off-grid
cover: ./cover.jpg
coverAlt: 屋根のソーラーパネルと、物置の蓄電池
---
```

| 項目          | 必須 | 内容                                                                                                                                                                                                                                                                                                                           |
| :------------ | :--- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | 必須 | 連載の名前                                                                                                                                                                                                                                                                                                                     |
| `description` | 必須 | 連載の説明                                                                                                                                                                                                                                                                                                                     |
| `genre`       | 必須 | ジャンル。`internet`(インターネット)、`pc`(PC)、`network`(ネットワーク)、`off-grid`(オフグリッド)、`column`(コラム)、`pr`(PR)、`review`(レビュー)のどれか。連載の一覧ページで、ジャンルごとに分けて並べる。ジャンルを足すときは、`src/content.config.ts` の `SERIES_GENRES` と `src/consts.ts` の `SERIES_GENRE_LABELS` に足す |
| `cover`       | 必須 | カバー画像。`index.md` からの相対パス                                                                                                                                                                                                                                                                                          |
| `coverAlt`    | 必須 | カバー画像の代替テキスト                                                                                                                                                                                                                                                                                                       |

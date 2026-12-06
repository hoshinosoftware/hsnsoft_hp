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

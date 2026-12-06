@AGENTS.md

## プロジェクト

hoshinosoftware/hsnsoft_hp のブログ兼ポートフォリオ。Astro で作り、GitHub Pages(https://hoshinosoftware.github.io/hsnsoft_hp/)に公開する。base は `/hsnsoft_hp` なので、内部リンクは必ず `src/utils/url.ts` の `withBase()` を通す。

## コマンド(pnpm のみ使う)

- `pnpm dev`: 開発サーバーを起動する(0.0.0.0 で待ち受ける)
- `pnpm build`: `dist/` に静的サイトをビルドする
- `pnpm lint`: ESLint で静的解析する
- `pnpm format`: Prettier で整形する
- `pnpm check`: `astro check` で型チェックする
- `pnpm test:unit`: Vitest で単体テスト(`src/**/*.test.ts`)を実行する
- `pnpm test:e2e`: Playwright でビルド済みのサイトを E2E テスト(`tests/e2e/`)する。事前に build が必要
- `pnpm verify`: lint → format:check → check → build → test を順に実行する

## 完了の条件

コミット前に `pnpm verify` が通ること。

## Git の運用

- 必ず `feat/` などのブランチで作業し、main には push しない
- 作業が終わったら push して `gh pr create` で PR を作る。マージは人間が行う
- force push はしない

## 触らない場所

`.github/`、`.claude/`、`package.json` の scripts、ESLint と Prettier の設定は、依頼がない限り変更しない。変更が必要なら、PR の説明に理由を書く。

## 秘密情報

`.env` と認証情報は読まない、書かない、コミットしない。

## 言語

会話、コミットメッセージ、PR の説明は日本語。コードの識別子は英語。

# E2E テスト用の記事

`tests/e2e/article.spec.ts` と `tests/e2e/magazine.spec.ts` が使う記事と連載です。本番のサイトには出ません。

Playwright が `HSNSOFT_E2E_FIXTURES=1` を付けてビルドすると、`src/content/` の代わりにこのフォルダを読み、`dist-e2e/` に出力します(`src/content.config.ts`、`astro.config.mjs`、`playwright.config.ts`)。

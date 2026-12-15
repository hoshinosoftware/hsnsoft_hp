# E2E テスト用の記事

`tests/e2e/article.spec.ts` と `tests/e2e/magazine.spec.ts` が使う記事と連載です。本番のサイトには出ません。

Playwright が `HSNSOFT_E2E_FIXTURES=1` を付けてビルドすると、`src/content/` の代わりにこのフォルダを読み、`dist-e2e/` に出力します(`src/content.config.ts`、`astro.config.mjs`、`playwright.config.ts`)。

`fixture-series` 以外の連載(11 個)と、その記事は、連載の棚に連載がたくさん並んだときの表示を確かめるためのものです。回数、種類、進み具合、連載名の長さを、連載ごとに変えています。公開日は、ほかのテスト用の記事より前にしています。

`signed-download` の記事と `pgp-keys.json` は、署名付きの zip の配布(`tests/e2e/signed-download-article.spec.ts`)を確かめるためのものです。2025 年と 2027 年の鍵はテスト用のもので、フィンガープリントは架空です。ビルドするときの今日の日付を 2026-06-01 に固定しているので(`playwright.config.ts`)、2025 年は期限切れ、2026 年は現行、2027 年は次期として表示されます。

`tests/fixtures/public/` には、テスト用の記事でビルドするときだけ配信するファイル(テスト用の zip と、その署名)を置きます。`public/` に置くと本番にも出てしまうので分けています。テスト用の記事でビルドすると、`public/` のファイルに重ねて配信します(`src/integrations/fixtures-public.ts`)。

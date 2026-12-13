---
# 記事の書き方の見本。draft: true なので、本番のビルドには出ない(開発サーバーでは表示する)
title: サンプル記事:制作記の書き方
description: 記事の書き方の見本です。この文章はリード文として、一覧と記事の冒頭に表示されます。
pubDate: 2026-12-07
heroImage: ./hero.jpg
heroAlt: 「SAMPLE ARTICLE」と書かれた紫から水色のグラデーションの画像
kind: build
series: sample-series
seriesOrder: 1
status: in-progress
tags:
  - sample
  - how-to
featured: false
draft: true
sponsored: false
---

## 画像の置き方

本文の画像も、この記事と同じフォルダに置き、相対パスで書きます。Astro の画像処理を通るので、位置情報(EXIF の GPS)は公開されるファイルから取り除かれます。

![「STEP 1」と書かれた灰色の画像](./step-1.jpg)

## 見出し

本文は Markdown で書きます。書き方の詳しい説明は README を見てください。

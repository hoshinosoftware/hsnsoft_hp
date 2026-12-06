#!/usr/bin/env bash
# PostToolUse (Edit|Write): 編集されたファイルを Prettier で整形する
set -u
file=$(jq -r '.tool_input.file_path // empty')
[ -z "$file" ] || [ ! -f "$file" ] && exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0
# 対応していない拡張子や .prettierignore 対象は --ignore-unknown / ignore で自動的にスキップされる
pnpm exec prettier --write --ignore-unknown --log-level warn "$file" >&2 || true
exit 0

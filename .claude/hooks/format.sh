#!/usr/bin/env bash
# review check
# PostToolUse (Edit|Write): 編集されたファイルを Prettier で整形する
set -u
file=$(jq -r '.tool_input.file_path // empty')
[ -z "$file" ] && exit 0
[ -n "${CLAUDE_PROJECT_DIR:-}" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0

# プロジェクト外のファイルは整形しない(シンボリックリンクや .. を解決したうえで判定する)
project_dir=$(realpath -- "$CLAUDE_PROJECT_DIR") || exit 0
file_path=$(realpath -- "$file" 2>/dev/null) || exit 0
case "$file_path" in
"$project_dir"/*) ;;
*) exit 0 ;;
esac
[ -f "$file_path" ] || exit 0

# 対応していない拡張子や .prettierignore 対象は --ignore-unknown / ignore で自動的にスキップされる
pnpm exec prettier --write --ignore-unknown --log-level warn -- "$file_path" >&2 || true
exit 0

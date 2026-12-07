#!/usr/bin/env bash
# Stop: pnpm verify を実行し、失敗したら終了を止めて Claude に修正を続けさせる
set -u
input=$(cat)
# Stop フックで続行中の再停止ではループを避けるためにブロックしない
if [ "$(jq -r '.stop_hook_active // false' <<<"$input")" = "true" ]; then
	exit 0
fi
cd "$CLAUDE_PROJECT_DIR" || exit 0
if [ -z "$(git status --porcelain)" ] && [ "$(git rev-list --count origin/main..HEAD 2>/dev/null || echo 0)" = "0" ]; then
	exit 0
fi
if output=$(pnpm verify 2>&1); then
	exit 0
fi
{
	echo "pnpm verify が失敗しました。原因を修正してください。出力(末尾):"
	tail -n 60 <<<"$output"
} >&2
exit 2

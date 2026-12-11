#!/bin/bash
# 2026-12-12 11:55 JST: 1月の出店申し込みを終了する（launchd から実行）。
# 二重実行しない（すでに受付終了なら何もしない）。DRY_RUN=1 で書き換え・push・通知をしない。
set -uo pipefail
REPO="/Users/awaashima/Projects/heian-nominoichi-site"
NOTICE='１月１９日（火）の出店募集は終了しました。'
LOG="$REPO/scripts/close_apply_job.log"
cd "$REPO" || exit 1
{
  echo "==== $(date '+%Y-%m-%d %H:%M:%S %Z') start DRY_RUN=${DRY_RUN:-0} ===="
  if ! grep -q 'apply-notice__label">受付開始</p>' apply.html; then
    echo "already closed or not open; nothing to do"
    exit 0
  fi
  if [[ "${DRY_RUN:-0}" == "1" ]]; then
    python3 scripts/close_apply_form.py --closed-notice "$NOTICE" --dry-run
    echo "dry-run finished (no write/push/notify)"
    exit 0
  fi
  python3 scripts/close_apply_form.py --closed-notice "$NOTICE" || { echo "close script failed"; exit 1; }
  git add apply.html
  git commit --trailer "Co-authored-by: Cursor <cursoragent@cursor.com>" -m "Close January stallholder applications at 11:55 on December 12." || { echo "commit failed"; exit 1; }
  if git push origin main; then
    echo "pushed ok"
    "$HOME/.config/heian-notify/notify.sh" "1月の出店申し込みを終了しました（12/12 11:55）"
  else
    echo "WARN: push failed"
    "$HOME/.config/heian-notify/notify.sh" "締め切りの push に失敗しました。確認してください"
    exit 2
  fi
  echo "done $(date '+%Y-%m-%d %H:%M:%S %Z')"
} >>"$LOG" 2>&1

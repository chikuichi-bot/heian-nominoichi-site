#!/bin/bash
# 2026-12-17 08:00 JST: HOME の次回を１月１９日へ移し、１２月１６日の行を消す（開催翌日）。
# 二重実行しない。DRY_RUN=1 で書き換え・push・通知をしない。
set -uo pipefail
REPO="/Users/awaashima/Projects/heian-nominoichi-site"
LOG="$REPO/scripts/roll_next_event_job.log"
cd "$REPO" || exit 1
{
  echo "==== $(date '+%Y-%m-%d %H:%M:%S %Z') start DRY_RUN=${DRY_RUN:-0} ===="
  if grep -q 'next-event__date">１月１９日（火）</p>' index.html \
    && ! grep -q 'schedule-day">１６日</span>' index.html; then
    echo "already rolled; nothing to do"
    exit 0
  fi
  if [[ "${DRY_RUN:-0}" == "1" ]]; then
    python3 scripts/roll_next_event_to_january.py --dry-run
    echo "dry-run finished (no write/push/notify)"
    exit 0
  fi
  python3 scripts/roll_next_event_to_january.py || { echo "roll script failed"; exit 1; }
  git add index.html
  git commit --trailer "Co-authored-by: Cursor <cursoragent@cursor.com>" \
    -m "Move the next market on the homepage to January 19." || { echo "commit failed"; exit 1; }
  if git push origin main; then
    echo "pushed ok"
    "$HOME/.config/heian-notify/notify.sh" "次回開催予定日を１月１９日（火）へ更新しました"
  else
    echo "WARN: push failed"
    "$HOME/.config/heian-notify/notify.sh" "次回開催日の更新 push に失敗しました。確認してください"
    exit 2
  fi
  echo "done $(date '+%Y-%m-%d %H:%M:%S %Z')"
} >>"$LOG" 2>&1

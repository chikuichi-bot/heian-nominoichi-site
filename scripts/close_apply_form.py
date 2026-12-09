#!/usr/bin/env python3
"""Close the stallholder application on apply.html (structural match, no sleep jobs).

Usage:
  python3 scripts/close_apply_form.py --closed-notice '１月１９日（火）の出店募集は終了しました。' [--dry-run]

Changes only:
  - apply-notice__label 受付開始 → 受付終了
  - the first apply-notice__date → closed notice
  - the apply CTA (btn--apply link to Google Form) → plain closed button (no link)
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APPLY = ROOT / "apply.html"

CLOSED_BUTTON = (
    '<div class="btn btn--center"><span class="btn__item u-btn-bg-clr u-btn-clr u-font btn__item--m">'
    "{label}</span></div>"
)


def close_apply(html: str, closed_notice: str, button_label: str) -> str:
    if 'apply-notice__label">受付開始</p>' not in html:
        raise SystemExit("apply.html is not in the open state (label 受付開始 not found); abort")

    html2, n = re.subn(
        r'<p class="apply-notice__label">受付開始</p>',
        '<p class="apply-notice__label">受付終了</p>',
        html,
        count=1,
    )
    if n != 1:
        raise SystemExit("failed to flip label; abort")

    html3, n = re.subn(
        r'(<span class="apply-notice__date">)[^<]*(</span>)',
        lambda m: f"{m.group(1)}{closed_notice}{m.group(2)}",
        html2,
        count=1,
    )
    if n != 1:
        raise SystemExit("failed to replace notice date; abort")

    btn_re = re.compile(
        r'<div class="btn btn--center(?:\s+btn--apply)?"><a [^>]*docs\.google\.com/forms[^>]*>[^<]*</a></div>',
        re.DOTALL,
    )
    html4, n = btn_re.subn(CLOSED_BUTTON.format(label=button_label), html3, count=1)
    if n != 1:
        raise SystemExit("failed to replace apply button; abort")
    return html4


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--closed-notice", required=True)
    ap.add_argument("--button-label", default="１月１９日（火）の出店申し込みを終了しました。")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    html = APPLY.read_text(encoding="utf-8")
    new = close_apply(html, args.closed_notice, args.button_label)
    if args.dry_run:
        print("dry-run ok (apply.html not written)")
        return 0
    APPLY.write_text(new, encoding="utf-8")
    print("apply.html closed")
    return 0


if __name__ == "__main__":
    sys.exit(main())

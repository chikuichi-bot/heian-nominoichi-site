#!/usr/bin/env python3
"""Roll HOME next-event from Dec 16 to Jan 19 and drop the past Dec 16 rows.

Usage:
  python3 scripts/roll_next_event_to_january.py [--dry-run]
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"

NEXT_BLOCK = """            <p class="next-event__label">次回開催予定日</p>
            <p class="next-event__date">１月１９日（火）</p>
            <p class="next-event__date next-event__date--en">Tue. January 19th</p>"""

JA_DEC16 = (
    '            <div class="schedule-row" role="listitem">'
    '<span class="schedule-month">１２月</span>'
    '<span class="schedule-day">１６日</span>'
    '<span class="schedule-wday">（水）</span></div>\n'
)
EN_DEC16 = (
    '            <div class="schedule-row" role="listitem">'
    '<span class="schedule-month">December</span>'
    '<span class="schedule-day">16th</span>'
    '<span class="schedule-wday">Wed.</span></div>\n'
)
JA_YEAR_2026 = (
    '            <p class="schedule-year-band" role="presentation">２０２６年</p>\n'
)
EN_YEAR_2026 = (
    '            <p class="schedule-year-band" role="presentation">2026</p>\n'
)


def roll(html: str) -> str:
    if 'next-event__date">１月１９日（火）</p>' in html and JA_DEC16 not in html and EN_DEC16 not in html:
        raise SystemExit("already rolled to January 19; abort")

    if "１２月１６日（水）" not in html:
        raise SystemExit("December 16 next-event/schedule markers missing; abort")

    html2, n = re.subn(
        r'<p class="next-event__label">[^<]*</p>\s*'
        r'<p class="next-event__date">[^<]*</p>\s*'
        r'<p class="next-event__date next-event__date--en">[^<]*</p>',
        NEXT_BLOCK,
        html,
        count=1,
    )
    if n != 1:
        raise SystemExit("failed to replace next-event block; abort")

    if JA_DEC16 not in html2:
        raise SystemExit("JA December 16 schedule row missing; abort")
    html3 = html2.replace(JA_DEC16, "", 1)
    if EN_DEC16 not in html3:
        raise SystemExit("EN December 16 schedule row missing; abort")
    html4 = html3.replace(EN_DEC16, "", 1)

    # Drop empty 2026 year bands if no December rows remain under them.
    if "schedule-month\">１２月" not in html4 and JA_YEAR_2026 in html4:
        html4 = html4.replace(JA_YEAR_2026, "", 1)
    if "schedule-month\">December" not in html4 and EN_YEAR_2026 in html4:
        html4 = html4.replace(EN_YEAR_2026, "", 1)

    if 'next-event__date">１月１９日（火）</p>' not in html4:
        raise SystemExit("January 19 next-event not present after edit; abort")
    return html4


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    html = INDEX.read_text(encoding="utf-8")
    new = roll(html)
    if args.dry_run:
        print("dry-run ok (index.html not written)")
        return 0
    INDEX.write_text(new, encoding="utf-8")
    print("index.html rolled to January 19")
    return 0


if __name__ == "__main__":
    sys.exit(main())

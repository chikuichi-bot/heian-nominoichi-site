# 平安蚤の市（静的サイト）

Ameba Ownd 終了に伴う移転用の静的ホームページ。

- 本番ドメイン: https://www.heiannominoichi.jp/
- GitHub: https://github.com/chikuichi-bot/heian-nominoichi-site
- **公開先（決定 2026-11-02）:** Cloudflare Pages
- 元データの控え: 同マシン `../heian-nominoichi-ownd-backup/`

## ローカル確認

`index.html` をブラウザで開く。

## Cloudflare Pages 公開

ビルド不要（静的 HTML のみ）。

1. [Cloudflare Dashboard](https://dash.cloudflare.com/) にログイン（なければ無料登録）
2. **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
3. GitHub の `chikuichi-bot/heian-nominoichi-site` を選ぶ
4. 設定:
   - **Framework preset:** None
   - **Build command:** （空）
   - **Build output directory:** `/` （リポ直下）
5. **Save and Deploy**
6. 仮URL（`*.pages.dev`）で表示を確認
7. **Custom domains** で `heiannominoichi.jp` と `www.heiannominoichi.jp` を追加
8. お名前.com の DNS を、Cloudflare が表示する内容に付け替え（Ownd 向け CNAME を外す）

DNS 切替後、SSL は Cloudflare 側で自動発行されます。

## 毎月の文言更新（運用）

Cursor に日付を伝えて「更新して → github」でよい。編集箇所は次の3つ。

| # | いつ | 何を | ファイル |
|---|---|---|---|
| 1 | **開催日の前日** | 「次回開催予定日」を **中止** または **決定（開催）** に差し替え | `index.html` |
| 2 | **開催日の翌日** | HOME の次回を一覧の次の日へ移す。過ぎた行は一覧から消す。まだ決定していない日のラベルは **次回開催予定日** | `index.html` |
| 3 | **毎月9日の夜** | 出店申し込みボタン／終了・開始の文言 | `apply.html` |
| 4 | **毎月9日の夜** | 「出店募集のお知らせ」（開始した旨を伝える） | `apply.html` |

2026-12-09 23:30 は、1月19日（火）の出店予約受付を開始する回（当初は12月10日 0:00）。Googleフォームの URL が揃ってから `scripts/open_apply_form.py` で切り替える。

**ロールは開催日の翌日。** 2026-12-16 7:00 の早送りは誤りだったので、開催当日中は「開催決定／１２月１６日」に戻した。翌日ロールは 2026-12-17 8:00（launchd `jp.lagado.heian-roll-next` → `scripts/roll_next_event_job.sh`）。Mac 側の StartCalendarInterval も 12/17 8:00 に合わせること。

開催日の翌日は、和文・英文の両方を直して `git push origin main` までやる。

## 更新の iPhone 通知（運用）

`git push origin main` のあと、`~/.config/heian-notify/notify.sh "<更新内容>"` で iPhone（ntfy）へ知らせる。トピックはリポジトリに置かない。

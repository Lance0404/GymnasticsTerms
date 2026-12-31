# Gymnastics Terms · 體操英語

[Open the live dictionary](https://lance0404.github.io/GymnasticsTerms/) · [Flashcards](https://lance0404.github.io/GymnasticsTerms/#/cards) · [Coach review](https://lance0404.github.io/GymnasticsTerms/#/coach)

A mobile English vocabulary tutor for Taiwanese MAG and WAG athletes. The static site runs on GitHub Pages. Coaches can submit corrections through an optional Apps Script relay without a GitHub account.

## Learn at the gym

- Switch between 繁體中文 and English. Search both languages, aliases, abbreviations and Code of Points numbers. Combine filters for discipline, apparatus, term type, difficulty and review status.
- Hear English terms at 1× or pitch-preserved 0.75×. Missing or failed clips use the device’s English speech engine.
- Load a YouTube video on demand, slow it down, replay or loop it. If embedding fails, try another clip or open the timestamped YouTube link. Terms without clips offer an Olympic video search.
- Practice Chinese to English, English to Chinese or listening with Leitner cards. Correct answers schedule reviews after 1, 3, 7, 14 and 30 days. Misses return after 10 minutes. Progress stays in this browser. Export JSON before changing devices or clearing site data. Import replaces existing progress after confirmation.
- Take ten multiple-choice or listening questions and review mistakes. Small apparatus pools may repeat a term.

## 教練審詞 · Coach contributions

1. 在「教練審詞」搜尋並展開詞條，修改中英文名稱、別名、發音與雙語備註。可直接貼上 YouTube 網址（例如含 `?t=25&end=40` 的分享連結），核對後點「確認通過」。
2. 修改會自動保留在這個瀏覽器，並立即套用到詞庫與練習。點「分享給管理員」將完整訊息傳到 LINE 或 Teams，或點「下載審核檔」後把檔案傳給管理員。分享後仍保留本機修改，可逐筆或全部還原。請勿提供私人影片或學員個資。

### 線上送審 / Automated coach reviews

Follow the [relay setup guide](relay/google-apps-script/SETUP.md) to enable **送出審核 / Submit Corrections**. Until activation, use Share or Download. Use a nickname and public material only. The relay checks the PIN and writes submissions to `review-inbox/pending/` on the isolated `review-inbox` branch. Successful submissions clear local edits and leave a receipt on the device.

At 21:00 Asia/Taipei daily (13:00 UTC), or via **Actions → Sync coach reviews → Run workflow**, automation applies submissions in filename order, verifies clips, validates, tests and builds. It opens or updates a `coach-review` PR for @Lance0404 and archives processed files in `review-inbox/applied/` after the PR is ready. Only merging the PR publishes corrections. Failed batches remain pending.

### Admin import

On an up-to-date main branch with dependencies installed, run **one** import command. Use the downloaded file or pipe the complete shared message from the macOS clipboard.

```sh
npm run apply-review -- ~/Downloads/gymnastics-terms-review-YYYY-MM-DD.json
# Or
pbpaste | npm run apply-review -- --stdin
```

The importer merges changed fields by stable ID, keeps alternate videos, reports skipped IDs and validates before writing. New videos need internet access for YouTube oEmbed and thumbnail checks. Review the titles, channels, actual movements, timestamps and translations before publishing. Coach verification is independent of CoP verification. Check scores against the official 2025–2028 publication before marking `cop.source` verified.

```sh
git diff -- src/data/elements.json
npm run validate && npm test && npm run build
git add src/data/elements.json
git commit -m "Apply coach review"
git push origin main
```

After Pages deploys, refresh the dictionary. Changes matching the published values drop out of the unsynced count.

## Development

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
npm run validate
npm run test
npm run build
node scripts/check-youtube-links.mjs
```

Open the local URL printed by Vite. The default base is `/GymnasticsTerms/`. Set `VITE_BASE_PATH=/` for a root deployment. Hash routes support direct links and refreshes.

The Pages workflow validates, tests, builds and deploys `dist` on pushes to main or manual dispatch. Set the Pages source to GitHub Actions. The weekly video workflow uses oEmbed without a key. For duration, privacy, embedding and Taiwan region checks, configure the repository Actions secret `YOUTUBE_API_KEY` with YouTube Data API v3 access. Keep it out of client code. Both workflows can be launched from the Actions tab.

## English pronunciation

With Node 24 and [uv](https://docs.astral.sh/uv/) installed, run `npm run generate-audio` to generate missing or changed English terms with free Edge TTS (`en-US-AndrewMultilingualNeural`). Only the spoken English term goes to Microsoft. Edit `scripts/pronunciation-overrides.json` for names and combinations. Commit the MP3s and manifest in `public/audio/` together.

Replace any `public/audio/<id>.mp3` with a coach recording and rerun the command to refresh byte counts. Unchanged terms keep their recordings. A spoken-text or voice change regenerates the affected clips. `npm run generate-audio -- --force` overwrites all recordings.

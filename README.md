# Gymnastics Terms · 體操英語

[Open the live dictionary](https://lance0404.github.io/GymnasticsTerms/) · [Flashcards](https://lance0404.github.io/GymnasticsTerms/#/cards) · [Coach review](https://lance0404.github.io/GymnasticsTerms/#/coach)

A mobile English vocabulary tutor for Taiwanese MAG and WAG athletes. The static site runs on GitHub Pages. It has no account system or backend.

## Learn at the gym

- Switch between 繁體中文 and English. Search both languages, aliases, abbreviations and Code of Points numbers. Combine filters for discipline, apparatus, term type, difficulty and review status.
- Hear English terms at normal or reduced speed using the device's speech engine. Listening activities need an available English voice.
- Load a YouTube video on demand, slow it down, replay or loop it. If embedding fails, try another clip or open the timestamped YouTube link. Terms without clips offer an Olympic video search.
- Practice Chinese to English, English to Chinese or listening with Leitner cards. Correct answers schedule reviews after 1, 3, 7, 14 and 30 days. Misses return after 10 minutes. Progress stays in this browser. Export JSON before changing devices or clearing site data. Import replaces existing progress after confirmation.
- Take ten multiple-choice or listening questions and review mistakes. Small apparatus pools may repeat a term.

## 教練審詞 · Coach contributions

1. Open **教練審詞** and filter drafts by missing clips, translation or CoP review. Every draft currently needs translation review.
2. Expand the term. Edit the English, Taiwan Traditional Chinese or technical notes. Include a public video URL with start and end seconds or an official CoP reference for any score correction. Keep athlete records and private links out of public issues.
3. Copy the JSON proposal or open a prefilled GitHub issue and submit it. Draft edits are temporary and disappear when leaving the view. Suggestion fields are for human review.
4. Maintainers apply reviewed changes to [elements.json](src/data/elements.json). Preserve stable IDs used in learner backups. Keep alternate names in `aliases` and acronyms in `abbr`. Use `BOTH` for shared terms. The eight apparatus are FX, PH, SR, VT, PB, HB, UB and BB.
5. Verify the term and translation before marking `reviewStatus` as `verified`. Check each CoP code, group, letter and value against the relevant 2025–2028 official publication before changing `cop.source` to `verified`. Initial CoP data is unverified and unsuitable for judging. Use `cop: null` when no data is available.
6. For each clip, check YouTube title, channel and relevance. Include the 11-character `videoId`, channel, title and `checkedAt` date. Optional integer `startSec` and `endSec` are seconds from video start. Leave `clips: []` until verified.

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

# 教練送審設定 / Coach Review setup

## 1. 建立權杖 / Create a scoped token

In [GitHub fine-grained tokens](https://github.com/settings/personal-access-tokens/new), choose Lance0404, set an expiration and select **Only select repositories** → **Lance0404/GymnasticsTerms**. Grant **Contents → Read and write** only (Metadata read is automatic). Generate and copy the token. Rotate it before expiry.

## 2. 設定指令碼 / Configure Apps Script

At [Apps Script](https://script.google.com), create a new project, replace Code.gs with [this file](Code.gs) and save. In Project Settings → Script Properties add and save four values.

| Property | Value |
| --- | --- |
| GITHUB_TOKEN | The fine-grained token |
| GITHUB_REPO | Lance0404/GymnasticsTerms |
| INBOX_BRANCH | review-inbox |
| COACH_PIN | A long random code shared privately with coaches |

Keep project access private. Never put the token or PIN in GitHub variables, source code or the site. 教練稱呼及修改內容會公開，請使用暱稱，勿填個資。Use a nickname. Submissions enter public Git history.

## 3. 部署 / Deploy

Select Deploy → New deployment → Web app. Choose **Execute as Me** and **Who has access Anyone**. Deploy, authorize and copy the URL ending in `/exec`. Open it in a private window and check for `"ok":true` and the relay name. This checks public access only. After code changes, edit the deployment and select a new version.

## 4. 啟用網站 / Activate Pages

Under Lance0404/GymnasticsTerms → Settings → Secrets and variables → Actions → Variables, create repository variable `VITE_REVIEW_SUBMIT_URL` containing the full URL. Alternatively run

```sh
gh variable set VITE_REVIEW_SUBMIT_URL --body 'https://script.google.com/macros/s/REPLACE_ME/exec' --repo Lance0404/GymnasticsTerms
```

Run **Actions → Deploy Pages → Run workflow** on main. In Settings → Actions → General ensure GitHub Actions can create pull requests. Test one genuine correction and check its receipt against review-inbox/pending on the review-inbox branch. **Sync coach reviews** runs daily at 21:00 Taiwan time or manually. Review the PR and merge when ready. If validation fails, correct the pending file on the inbox branch and rerun. An archived submission is in a PR and may still await merge.

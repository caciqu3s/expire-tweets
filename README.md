# expire-tweets

Delete old tweets from your X account using your downloaded Twitter/X archive plus the X API.

## How it works

1. You download your Twitter/X data archive once (X Settings → Your account → Download an archive of your data) and commit `data/tweets.js` to this repo.
2. A manually-triggered GitHub Action runs the script: it parses the archive, picks the IDs created before a cutoff date that haven't already been deleted, and calls `DELETE /2/tweets/:id` for each.
3. After every run the action commits an updated `state/deleted-ids.json`, so re-triggering the workflow continues where the last run stopped (rate limits will likely force several runs to clear a backlog).

The archive avoids paying the X API's read endpoints — only the cheap delete endpoint is used.

## Setup

### 1. Twitter/X archive

In X: Settings → Your account → Download an archive of your data. Wait for the email, download the zip, extract, and copy `data/tweets.js` (or all `tweets*.js` parts for big archives) into `./data/` in this repo. Commit it.

### 2. X API credentials

You need a developer app with **OAuth 1.0a** user-context credentials and **Read and write** permissions:

- API key (`X_API_KEY`)
- API key secret (`X_API_SECRET`)
- Access token (`X_ACCESS_TOKEN`)
- Access token secret (`X_ACCESS_SECRET`)

Bearer tokens won't work — `DELETE /2/tweets/:id` requires user-context auth, and the free tier does not allow writes. You need at minimum X API Basic or pay-per-use credits.

### 3. GitHub Secrets

Add the four credentials above as repository secrets: Settings → Secrets and variables → Actions.

### 4. Run the workflow

Actions tab → **Expire tweets** → **Run workflow**. Optional inputs:

- `cutoff_date` — ISO date, default `2023-01-01`. Tweets strictly before this are eligible.
- `max_deletes` — per-run cap, default `50`.

If the run hits the cap or rate limits, it logs how many remain. Trigger the workflow again to continue.

## Local usage

```bash
cp .env.example .env   # fill in credentials
npm install
npm start
```

Environment variables:

| Var | Default | Description |
| --- | --- | --- |
| `X_API_KEY` / `X_API_SECRET` / `X_ACCESS_TOKEN` / `X_ACCESS_SECRET` | — | OAuth 1.0a user-context creds |
| `CUTOFF_DATE` | `2023-01-01T00:00:00Z` | Delete tweets created before this |
| `MAX_DELETES_PER_RUN` | `50` | Hard cap per run |
| `ARCHIVE_PATH` | `./data/tweets.js` | File or directory containing `tweets*.js` |
| `STATE_PATH` | `./state/deleted-ids.json` | Persisted list of deleted IDs |

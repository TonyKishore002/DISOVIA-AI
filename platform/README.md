# Disovia

AI career guidance for students in Tamil Nadu choosing engineering, medical, or arts and science. Students follow five stages: know yourself, careers, course, college, then applying. AI writes the assessment questions, career report, fit checks, comparisons and personal plan. Facts come from official records.

Built with Next.js, TypeScript, PostgreSQL (Drizzle) and the Claude API.

## Run it on your computer

Needs Node.js 22 or newer.

```sh
npm install
npm run admin:create  # asks for an email, name and password
npm run build
npm start             # http://localhost:3000
```

Use `npm run dev` instead of the last two lines while changing code. The database is created, filled and updated by itself when the site starts; the first start takes about half a minute. The built-in database allows one program at a time, so stop the server before running the database commands.

## Connect the AI

Without a connection the site still works, but students get the fixed-method results only, and the help page runs a plain search. The site says so. To connect, do one of these on the server and restart:

```sh
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

Or sign in as an administrator, open `/admin/ai` and paste an API key. It is tested first, then stored encrypted, and no restart is needed. A hosted site needs a key. The key is read only on the server. The model is Claude Opus 5.6 (`src/lib/server/ai-client.ts`), which needs an Anthropic organisation with 30-day data retention. `AI_COUNSELLOR=off` switches it off.

## Put it online

Copy `.env.example` to `.env.local` and set:

| Setting | Why |
| --- | --- |
| `DATABASE_URL` | A PostgreSQL server. The built-in database is for one computer only. |
| `DATA_ENCRYPTION_KEY` | Encrypts optional eligibility details. Keep a safe copy: without it they cannot be read again. |
| `APP_URL` | The public `https://` address. Used for secure cookies, reset links and cross-site protection. |
| `SMTP_URL`, `MAIL_FROM` | Sends password-reset emails. Without them an administrator makes the links. |
| `TRUST_PROXY=true` | Only behind a proxy that sets `X-Forwarded-For`. Without it, all visitors share one sign-in rate limit. |

Then run `npm run db:setup`, `npm run admin:create`, `npm run build` and `npm start`.

## How facts are handled

- Every important fact has a row in `fact_sources` with its source, the date it was read and a status: official source, checked by an administrator, written by Disovia, not confirmed, or may be out of date.
- Changing an official fact in the admin area needs a source. The fact is then marked as checked by that administrator.
- Empty values show as "Information unavailable".
- AI guidance is checked before it is shown: careers, colleges and pages that are not in our records are dropped.
- The assistant reads our records, and searches a fixed list of official websites for newer dates and notices (`OFFICIAL` in `src/lib/server/ai-client.ts`). Links it writes are removed unless a lookup or search returned them. Anthropic charges for each search on top of the usual cost. `AI_WEB_SEARCH=off` keeps it to our records. If the Claude account has web search switched off, answers use our records.
- The first data load is in `data/`, produced by `scripts/ingest/`. `db:setup` never overwrites existing records. The built-in database updates itself; for a hosted database run it after each update.

## Live updates

While the server runs, it reads scholarship dates, the National Scholarship Portal list and the official pages about every 6 hours (`LIVE_UPDATES`, `LIVE_UPDATE_HOURS`). Changes appear on `/updates`.

- A changed scholarship date goes on the site by itself, unless an administrator has checked that date. Then it waits.
- A new scheme on the national portal is added by itself. A new company or trust scholarship stays hidden until an administrator approves it at `/admin/updates`.
- Exam dates read by AI, and new notices on official pages, wait for an administrator.
- If your host puts the site to sleep, set `CRON_SECRET` and call `/api/cron/update` on a schedule (see `.env.example`).

## Regular admin work

1. **Live updates:** open `/admin/updates` and decide what is waiting there.
2. **Reviews:** nothing is published until an administrator approves it.
3. **Sources:** run "Check the 8 oldest" to see which official pages changed, then update the records by hand.
4. **Records, then a college:** "Update from AICTE" refreshes its programmes. Raise the year in `src/lib/server/college-data.ts` when AICTE opens a new one.
5. **Cut-off import:** upload a CSV of past TNEA closing marks. The official page blocks automated reading.
6. **Students:** create a one-time password reset link. Only needed when email is not set up.

## Not connected yet

- Newsletter emails: sign-ups are stored, nothing is sent
- Fees for most colleges, accreditation, facilities and closing marks
- Law, agriculture and veterinary colleges, and seats at deemed medical universities

## Checks

```sh
npm run check   # types and tests
```

The assessment is a transparent scoring method in `src/lib/assessment.ts`. Students pick real pieces of work, and each piece is linked to careers in our records. It is not a validated psychological test, and marks never change a score.

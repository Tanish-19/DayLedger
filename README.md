# DayLedger

DayLedger is a single-admin expense ledger with password-free family viewing. Financial records live in Supabase PostgreSQL. The Next.js application serves the admin workspace and read-only viewer, including receipts, forecasts and reports. Dates and times use Asia/Kolkata and amounts use Indian rupee formatting.

## Run locally

1. Install Node.js 22 or newer. From the DayLedger directory, run:

   ```sh
   npm ci
   cp .env.example .env.local
   openssl rand -hex 32
   ```

   Save the generated value as `RATE_LIMIT_SECRET` in `.env.local`.
2. Create a Supabase project. In **SQL Editor → New query**, execute the complete [ledger migration](supabase/migrations/202612250001_ledger.sql) once. This also creates the private `receipts` bucket. Use a separate Supabase project for development and browser integration tests.
3. In **Authentication → Providers**, enable email/password and disable **Allow new users to sign up**. Disable any unused authentication providers. In **Authentication → Users**, use **Add user → Create new user** to create and confirm your own admin account. Use a unique password of at least 12 characters. Copy the user UUID to `DAYLEDGER_ADMIN_ID`. Leave Supabase session lifetime and inactivity limits unset or at 30 days or longer. DayLedger keeps an HTTP-only session cookie for 30 days, renewed when the session refreshes.
4. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` for local development, and add `http://localhost:3000/auth/confirm` to **Redirect URLs**. Use the same host in the browser and `APP_URL`, since the app checks the exact request origin.
5. In **Authentication → Email Templates → Reset password**, set the link to the following. The confirmation screen requires an explicit click before DayLedger redeems the email token.

   ```html
   <p>Use this link to reset your DayLedger password.</p>
   <p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}">Continue password reset</a></p>
   ```

   For the built-in Supabase email service, use an admin email belonging to your Supabase project team and check delivery with one recovery attempt. For other recipients, configure custom SMTP. Keep template link tracking off. [Supabase SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp)
6. Fill in the remaining environment variables and run:

   ```sh
   npm run dev
   ```

   Open [http://localhost:3000/admin](http://localhost:3000/admin). Your first admin visit provisions empty ledger settings and the ten default categories. Under **Settings**, enter your opening balance and create the family viewing link. Set this month’s limit in **Budgets**.

### Environment variables

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL, such as `https://your-project.supabase.co`. |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key. A legacy anon key also works. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key or legacy service-role key. Server only. |
| `DAYLEDGER_ADMIN_ID` | Confirmed Supabase admin user’s UUID. |
| `APP_URL` | Exact canonical browser origin, including scheme and port if used. Use HTTPS on Vercel. |
| `RATE_LIMIT_SECRET` | At least 32 random characters, used to derive rate limit keys. |

The optional seed is intended for a dedicated development database. Its records persist and affect totals.

```sh
DAYLEDGER_DEV_SEED=yes npm run seed
```

## Deploy to Vercel

1. Create a dedicated GitHub repository containing this project directory as the repository root. Import it in Vercel and select the **Next.js** framework and **Node.js 22.x**. The included configuration places functions in Dublin, near DayLedger’s Supabase database in Ireland. If you use a different Supabase region, set the nearest Vercel function region in `vercel.json`.
2. In the production Supabase project, apply the migration, create the confirmed admin user, and configure password recovery as above. Set **Site URL** to the canonical HTTPS site and add `https://YOUR_DOMAIN/auth/confirm` to the exact redirect allowlist. Leave production seed data disabled.
3. Set all six variables from the table in **Vercel → Project → Settings → Environment Variables** for Production. Use the same canonical HTTPS origin as `APP_URL`. For preview testing, use a separate Supabase project and the exact preview origin.
4. Deploy or redeploy. Sign in, enter a test expense, preview a receipt, and open a family link in a separate private browser window. Verify that a CSV and PDF can be downloaded, then rotate the link and confirm the original stops working. Remove the test records.
5. To install the app, open **Settings → Install DayLedger**. For a family device, open the full shared link in its ordinary browser before installing. With Safari, use **Share → Add to Home Screen**. Keep the original link for reopening or reauthorizing the viewer.

## How the ledger works

- Admin requests validate a Supabase session and the configured admin UUID. PostgreSQL RLS scopes authenticated data access to the record owner. Service-only provisioning establishes which account has a ledger. No public signup flow is exposed.
- The link format is `/view#TOKEN`. The browser sends the secret in a same-origin POST, and DayLedger stores only its SHA-256 hash in PostgreSQL. The address fragment stays out of HTTP request URLs. The viewer cookie is HTTP-only and validated against the active hash on each private request. Rotation and revocation apply to existing viewer sessions immediately. Copy the link at creation time, since the hash cannot reproduce it.
- The viewer backend mediates read-only ledger queries and receipt downloads. Receipt storage remains private, and the browser receives a streamed preview after the server authorizes it and obtains a 60-second signed URL. Receipt replacement takes an optimistic metadata lock. If storage cleanup fails after a replacement or deletion, remove the superseded object in the Storage dashboard.
- Balances include the opening amount and all income and expenses through the selected cutoff. Monthly budgets only constrain spending for the selected month. Income has its own records and summaries.
- Forecasts divide recorded spending by elapsed calendar days, including days with zero expenses. Month-end projections apply the non-recurring spending pace to remaining days and add future dated expenses and remaining scheduled commitments. Recommended limits protect both cash and budget after commitments. The balance-days estimate uses the overall spending rate. The current month forecast appears after three elapsed days or at month-end.
- Recurring expenses are reconciled on authenticated admin page access. Occurrence keys make concurrent retries idempotent and keep deleted occurrences from being recreated. An existing manually entered expense with the same date, name, amount, category and payment method can satisfy one occurrence. Family visits only read existing records, so due items appear after an admin visit.
- Reminders run while the admin app is open. This build uses in-app reminders and does not need push infrastructure. The service worker only caches the public offline page and app icons. Reconnect and retry an interrupted form before leaving the page.
- Receipts accept JPEG, PNG, WebP and PDF up to 4,000,000 bytes. Larger supported photos are compressed in capable browsers. This leaves room under the Vercel request size limit. Supabase Free projects may pause with inactivity, and database and storage quotas still apply. [Vercel function limits](https://vercel.com/docs/functions/limitations) [Supabase Free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)

## Project structure and schema

| Path | Responsibility |
| --- | --- |
| `app/admin`, `app/view` | Protected admin and read-only viewer routes, with independent PWA manifests. |
| `app/api`, `app/auth` | Auth, mutations, link exchange, receipt streaming and exports. |
| `components` | Responsive shell, forms, calendar, charts and report views. |
| `lib` | Supabase access, typed database model, validation, IST dates, financial calculations and report formatting. |
| `supabase/migrations` | PostgreSQL schema, RLS, recurrence and private Storage configuration. |
| `tests` | Calculation, database, PDF, receipt and browser tests. |
| `.github/workflows/ci.yml` | Lint, type checks, tests, production build and browser checks. |

`profiles` and `user_settings` hold owner details, the opening balance and reminder time. `expenses`, `income_transactions` and `categories` hold the ledger. `budgets` and `category_budgets` hold monthly limits. `recurring_expenses`, `recurring_expense_occurrences` and `expense_templates` manage repeated entry. `receipts` points to private objects. `viewer_tokens` and `rate_limits` are server-controlled authorization metadata. Dashboard alerts are derived from actual records rather than stored as a notification feed.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Vitest applies the migration to an isolated in-memory PostgreSQL instance and exercises real SQL constraints and RLS. Playwright uses the production Next.js build with a dedicated local Supabase HTTP fixture. It checks the viewer and admin sessions, mobile calendar, access revocation, receipt and report routes, and rejection of direct financial write requests.

A separate browser test targets a live deployment. Use a disposable Supabase project or test deployment because the test rotates and revokes its viewing link and creates temporary financial records.

```sh
DAYLEDGER_TEST_URL=https://YOUR_TEST_DEPLOYMENT \
DAYLEDGER_TEST_EMAIL=YOUR_TEST_ADMIN_EMAIL \
DAYLEDGER_TEST_PASSWORD=YOUR_TEST_ADMIN_PASSWORD \
npm run test:e2e
```

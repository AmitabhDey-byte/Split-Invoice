# SplitInvoice

SplitInvoice helps independent teams agree on how a client payment is divided before work starts. Each milestone has a split, an approval record for the current revision, and one Stellar testnet receipt once the payment settles.

## Quick start

Install **Node.js 22.12+**, **Python 3.12**, and **uv**. Run these commands from the repository root.

```sh
npm ci
uv sync --directory backend --locked --python 3.12
npm run build
npm start
```

Open [the local site](http://127.0.0.1:4317/). Choose **Open workspace**, then **Try a sample project**. Development uses SQLite and an in-process rate limiter by default. The app creates `.data/app.sqlite3` and a local encryption key at `.data/app.key` on first start. Keep the key with the database backup. For hot reload, keep FastAPI running and start `npm run dev` in another terminal. Vite proxies `/api` requests to FastAPI.

### Demo the approval gate

1. Open **Orbit launch film**, then **Production deposit**. The sample starts with one approval.
2. Select **Edit split**. Set Maya to **550**, Arjun to **300**, and Sofia to **150**. Save. The total is still 1,000 test USD, and revision 2 needs three new approvals.
3. Open each **Review** link and approve the amount and receiving wallet. The link also works in a separate browser session. The workspace refreshes when you return.
4. Open **Client checkout** and click **Pay $1,000.00 test USD**. Initial checkout may take time while Stellar creates and funds the demo accounts.
5. Open **View transaction** to see the three transfers in one transaction. The workspace shows the settlement under **Activity** and **Receipts**.

Use **New project** to create a plan for two to eight collaborators and up to ten milestones. Use **Share links** to copy individual review links or replace a batch of links that expired or were forwarded.

### Bring over data from the original prototype

Create a regular account in the local UI. Then import the old JSON from the repository root, using the email you registered.

```sh
uv run --directory backend --locked python -m app.data.import_prototype ../.data/projects.json --owner your-address@example.com
```

The importer preserves project IDs, splits, approval history, pending transactions, and receipts. It encrypts the existing test keys and issues new share links. Re-running the command skips imported project IDs. It leaves the original file in place. The operation is available for local SQLite only.

## Architecture

```text
src/
  components/         Shared buttons, dialogs, and error states
  features/
    auth/             Session and onboarding
    checkout/         Collaborator review and client checkout
    site/             Landing page, scroll effects, and guides
    workspace/        Projects, splits, activity, and receipts
  lib/                API client, routes, and shared formatting
  styles/             Design tokens and feature styles
backend/
  app/
    api/              FastAPI routes and request dependencies
    core/             Settings, middleware, encryption, and rate limits
    data/             SQLAlchemy models, session handling, and import
    domain/           Split rules, payment state, and the Stellar gateway
  migrations/         Versioned Alembic schema changes
  tests/              API, authorization, and payment regression tests
tests/browser/        Playwright workflows
.github/workflows/    Build, test, audit, and deploy
```

FastAPI serves the Vite build and the API on the same origin. Deep links work on refresh. Review and checkout capability tokens stay in URL fragments until the browser makes an authenticated API request. Browser routes include the landing page, workflow guide, security and help pages, sign-in, the workspace, and individual review and checkout screens.

| Component | Responsibility |
|---|---|
| React and Vite | Marketing site, project workspace, and external links |
| FastAPI and Pydantic | Identity, input validation, permissions, and payment orchestration |
| Neon PostgreSQL | Accounts, sessions, projects, approvals, share metadata, attempts, receipts, and activity |
| Upstash Redis | Shared IP and account-identifier rate limits across workers |
| Stellar testnet | Atomic settlement of a milestone using classic Stellar payment operations |
| SQLite | Local development and browser tests |

The workflow shares one transactional data store. The audit event and its associated state change commit together. MongoDB was evaluated and omitted because there is no independent document workload.

### Payment guarantees

- An edit must preserve the milestone total. Amounts are converted to integer cents before comparison.
- Each write verifies the requested revision. Changing an amount clears the approvals for that milestone.
- Checkout waits for all collaborators. A transaction uses the approved amounts and wallets from the database.
- The app takes a PostgreSQL project row lock while constructing an attempt. The signed envelope and its hash commit before submission to Horizon. A duplicate request reuses that envelope.
- A retry looks up the existing transaction. An expired attempt is cleared only after Horizon has ingested a ledger beyond the envelope’s time bounds and a second lookup finds no transaction. A confirmed receipt remains stable on repeat checkout requests.
- The payer and recipients are generated demo accounts. The app issues **SPLITUSD** on Stellar testnet. No real funds are involved.

### API

The development API exposes a generated schema at [`/api/openapi.json`](http://127.0.0.1:4317/api/openapi.json). API writes send `X-Split-Request: 1` and a JSON body when required. Owner endpoints use the session cookie. Share endpoints use `Authorization: Bearer <capability>`.

| Method and path | Purpose |
|---|---|
| `GET /api/session` | Current session and enabled onboarding options |
| `POST /api/session/{register,login,demo,logout}` | Session lifecycle |
| `GET, POST /api/projects` | List or create projects in the signed-in workspace |
| `GET /api/projects/{project_id}` | Project, milestones, share links, and activity |
| `PATCH /api/projects/{project_id}/milestones/{milestone_id}` | Edit the amounts in a specific revision |
| `POST /api/projects/{project_id}/milestones/{milestone_id}/rotate-links` | Replace that milestone’s links |
| `GET /api/share` | Open the milestone attached to a review or checkout token |
| `POST /api/share/{approve,pay}` | Approve a revision or submit and reconcile its payment |
| `GET /api/help` | Public help library and assistant mode |
| `POST /api/help/ask` | Retrieve relevant articles and optionally generate an answer with Gemini |
| `GET /api/health/{live,ready}` | Process health and database/schema readiness |

Errors include a stable code and request ID. Collect the ID and the time of the request when diagnosing an error. Avoid copying a share URL or credentials into a support ticket.

## Deployment

### Runtime environment

Copy the values you need from `.env.example` for local development. Put hosted credentials in the deployment environment. The frontend needs no credentials.

| Variable | Value for a hosted deployment |
|---|---|
| `ENVIRONMENT` | `production` |
| `PUBLIC_ORIGIN` | The canonical HTTPS origin, such as `https://split.example.com` |
| `DATABASE_URL` | Neon PostgreSQL connection string with TLS. Use the direct endpoint for migrations. |
| `APP_ENCRYPTION_KEY` | A persistent Fernet key used for test-wallet encryption and capability signing |
| `UPSTASH_REDIS_REST_URL` | The HTTPS Redis REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | Its write-capable REST token |
| `ENABLE_DEMO` | Set to `true` for a testnet demo deployment. Defaults to `false` in production. |
| `ENABLE_SIGNUP` | Controls whether the registration endpoint is open. Defaults to `true`. |
| `LINK_DAYS` | Share link lifetime in days. Defaults to 30. |
| `SESSION_HOURS` | Account session lifetime. Defaults to 24 hours. Demo sessions last 4 hours. |
| `FORWARDED_ALLOW_IPS` | Uvicorn’s trusted ingress IPs or CIDRs. Set it from the host’s trusted proxy configuration. |
| `RELEASE_SHA` | Optional build identifier. On Render, the app uses `RENDER_GIT_COMMIT` by default. |
| `LEGAL_OPERATOR_NAME` | Public legal name of the person or organization operating SplitInvoice |
| `PRIVACY_CONTACT_EMAIL` | Monitored inbox for privacy questions and requests |
| `SUPPORT_CONTACT_EMAIL` | Optional public support inbox. Defaults to the privacy inbox when omitted. |

The site provides About, Contact, Privacy Policy, and Terms of Use pages. Before a public launch, set the operator name and contact details, then review the policy text against the operator’s jurisdiction, active providers, retention practices, and support process. The policy text lives in `src/features/site/policies.js`. When the contact settings are absent, the website identifies the missing information as part of the preview.

### Help Assistant and Gemini

Open [Help](http://127.0.0.1:4317/help) to try the assistant. Without a key, it returns the most relevant help excerpt with source links. To enable generation, set `GEMINI_API_KEY` in the root `.env` or the FastAPI host’s secret settings, then restart FastAPI. `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`. See [Google's model catalog](https://ai.google.dev/gemini-api/docs/models) and [Gemini API terms](https://ai.google.dev/gemini-api/terms) for model availability and deployment requirements.

The help library is `backend/app/domain/help/articles.json`. FastAPI ranks title, keyword, and body matches from that library and sends up to three excerpts to Gemini. Each citation must resolve to a retrieved article ID, and the backend assigns all citation URLs. If Gemini is unavailable or produces an unsupported citation, the assistant shows the best matching help excerpt. Questions are capped at 400 characters. The route allows 10 questions per minute per client IP and up to 120 generation requests per day per rate limiter. Chat remains in page memory. The app stores no chat transcript and sends no workspace records to Gemini.

The site follows the system color scheme by default. Use the sun or moon button in the header to switch themes. The cookie banner offers equally visible choices. The choice cookie lasts 180 days. Accepting lets SplitInvoice remember your theme and the assistant’s open or minimized state for up to 30 days. Rejecting clears both optional cookies. Theme switching, sign-in, and Help work with either choice. Visitors can reopen Cookie settings from the footer or Privacy Policy.

Generate a hosted key in a private terminal.

```sh
uv run --directory backend --locked python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

The app uses Argon2id password hashes, digested session tokens, HTTP-only cookies, a same-origin write gate, project ownership checks, expiring signed capabilities, CSP, and request size limits. Hosted rate limits use Upstash and fail closed if the service is unavailable. In production the session cookie is Secure and scoped to the origin host. Configure the ingress to preserve the client address safely, or rate limits will apply to proxy traffic as a group. Use named test accounts in a controlled pilot. Registration does not verify email ownership or offer password recovery. Checkout stays testnet-only.

### Container and migrations

```sh
docker build -t splitinvoice .
docker run --rm -p 10000:10000 -e PUBLIC_ORIGIN=http://127.0.0.1:10000 splitinvoice
```

For a hosted environment, run `alembic upgrade head` from `backend/` before pointing traffic at the release. The production app checks the schema through `/api/health/ready`. Development can bootstrap local tables automatically. Run new migrations against a fresh development database when validating the migration history. To undo an application release, redeploy the previous commit with a compatible schema. Treat database rollback as a separate, reviewed operation.

### GitHub Actions and Render

1. Create a Render **Docker Web Service** from the repository root. Keep port **10000** and set the health check to `/api/health/ready`. Enter the runtime variables in Render and set the pre-deploy command to `alembic upgrade head`. If the chosen service plan has no pre-deploy command, apply migrations against Neon before enabling CD.
2. Disable Render auto-deploys. The workflow will deploy the exact Git commit that passed CI.
3. Create a GitHub Actions environment named **production**. Save the Render hook URL as its `RENDER_DEPLOY_HOOK_URL` secret and the deployed origin as its `PRODUCTION_URL` variable. Set the repository variable `RENDER_DEPLOY_ENABLED=true` when the service is ready.
4. A pull request runs checks only. A verified `main` push can request a Render deployment and wait for the readiness endpoint to report the same commit SHA. The environment can require approval before the deployment job begins.

The verify job installs locked dependencies, checks Python formatting and lint, runs Alembic and the API tests against PostgreSQL, audits dependencies, builds the frontend, runs Chromium tests, and smoke-tests the container.

## Verification

```sh
uv run --directory backend --locked ruff check app migrations tests
uv run --directory backend --locked ruff format --check app migrations tests
uv run --directory backend --locked pytest
npm run build
npx playwright install chromium
npm test
```

Set `TEST_DATABASE_URL` to a **disposable PostgreSQL database** to run the backend tests against PostgreSQL locally. The browser suite creates its own local SQLite state and uses no external payments. For live settlement, run the demo walkthrough and inspect the resulting Stellar transaction.

## Design

The supplied Fernhollow brief informed the full-screen composition, cream typography, and opt-in audio. The [original night-valley image](public/night-valley.webp) is served as WebP and layered with cursor-reactive fireflies and scroll parallax. Scroll reveals and transitions respect the browser’s reduced-motion preference. The workflow preview illustrates the product with the same sample milestone that the demo opens.

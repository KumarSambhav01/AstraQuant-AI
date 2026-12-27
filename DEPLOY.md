# Deploying AstraQuant AI

Frontend on **Vercel**, backend on **Render**, data on **MongoDB Atlas** (including document vectors, via Atlas Vector Search) and **Upstash Redis**. No Qdrant account is needed.
Never commit a real value: `.env` is git-ignored, `render.yaml` holds variable names only.

## Variables

| Variable | Service | Required | Where to get it |
|---|---|---|---|
| `NODE_ENV` | Render | yes | `production` (set by `render.yaml`) |
| `PORT` | Render | auto | Set by Render; the API listens on it at `0.0.0.0` |
| `CORS_ORIGINS` | Render | yes | Your Vercel URL(s), comma-separated, e.g. `https://astraquant.vercel.app` |
| `MONGODB_URI` | Render | yes | Atlas → Cluster → Connect → Drivers (`mongodb+srv://…`). Any Atlas cluster is a replica set, so transactions work |
| `REDIS_URL` | Render | yes | Upstash → Redis database → Connect → ioredis/TCP URL (`rediss://default:…@…upstash.io:6379`) |
| `VECTOR_PROVIDER` | Render | no | `atlas` (default, set by `render.yaml`) or `qdrant` |
| `QDRANT_URL` | Render | only with `qdrant` | Qdrant Cloud → Cluster → Endpoint (`https://…cloud.qdrant.io:6333`). Leave blank with Atlas |
| `QDRANT_API_KEY` | Render | with Qdrant Cloud | Qdrant Cloud → Cluster → API Keys |
| `FINNHUB_API_KEY` | Render | yes | finnhub.io → Dashboard → API key |
| `GEMINI_API_KEY` | Render | for AI | Google AI Studio → Get API key |
| `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `GEMINI_EMBEDDING_MODEL` | Render | no | Leave blank for the defaults |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Render | yes | Two different random strings, 32+ chars (`render.yaml` generates them) |
| `NODE_VERSION` | Render | yes | `22` (set by `render.yaml`) |
| `AUTH_PROXY_SECRET` | Render **and** Vercel | recommended | One random string, 32+ chars, the same on both: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Without it all visitors share one sign-in limit (10 per minute) |
| `BREVO_API_KEY` or `RESEND_API_KEY` | Render | for email | See "Email" below |
| `MAIL_FROM` | Render | with email | Verified sender, e.g. `AstraQuant AI <you@example.com>` |
| `FRONTEND_URL` | Render | no | Website address in email links. Blank = first `CORS_ORIGINS` entry |
| `NEXT_PUBLIC_API_URL` | Vercel | yes | Render service URL + `/api`, e.g. `https://astraquant-backend.onrender.com/api` |

Only `NEXT_PUBLIC_*` reaches the browser. `AUTH_PROXY_SECRET` is read on Vercel's server only: never rename it to `NEXT_PUBLIC_…`.
A missing or invalid backend variable stops startup with its **name** (never its value).

## 1. Data services
1. **Atlas**: create a cluster, a database user, and allow Render's outbound IPs (or `0.0.0.0/0`) under Network Access.
2. **Upstash**: create a Redis database (TLS on) in a region close to Render; copy the `rediss://` URL.
3. **Document vectors (Atlas Vector Search)**: nothing to sign up for. On first start the backend creates the
   `document_chunks` collection and the vector search index `document_chunks_vector` (768 dimensions, cosine,
   `userId` and `documentId` as filter fields). It works on the free M0 tier, which allows **3 search indexes**
   per cluster: this uses one. The database user needs `readWrite` (it includes `createSearchIndexes`).
   - The index takes about a minute to build: until it is queryable, document routes answer 503
     and the log says why. Uploads become "ready" only when search finds their chunks (up to 90 s).
   - If the log says the index could not be created (e.g. a non-Atlas MongoDB), only document features are off.
     You can create it by hand in Atlas → Search & Vector Search → Create index → Vector Search → JSON editor,
     on collection `document_chunks`, named `document_chunks_vector`:
     ```json
     { "fields": [
       { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
       { "type": "filter", "path": "userId" },
       { "type": "filter", "path": "documentId" } ] }
     ```
   - **Qdrant instead** (optional): set `VECTOR_PROVIDER=qdrant` and `QDRANT_URL` (+ `QDRANT_API_KEY` for Qdrant Cloud).
     Startup fails with the variable name if `QDRANT_URL` is missing. A Qdrant that is down never blocks startup.
   - **Switching provider**: documents indexed with the other provider show "Please upload again";
     uploading the same file again replaces them, deleting removes them.

## 2. Backend on Render
1. New → Blueprint → pick this repo: Render reads `render.yaml`.
2. Fill every `sync: false` variable above. Leave `CORS_ORIGINS` as a placeholder until Vercel gives you a URL.
3. Build: `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm run build:backend`
   (Turbo builds `packages/shared-config` first). Start: `node apps/backend/dist/main.js`.
4. Health check: `GET /api/health/live` (calls no outside service).

In production Swagger is off, errors carry no stack traces, security headers are set,
and login / register / refresh / email routes are rate-limited per IP in Redis. SIGTERM shuts down cleanly.

**Deploy only after the checks pass**: `render.yaml` sets this. If Render still deploys at once, open the
service → Settings → Build & Deploy → Auto-Deploy → **After CI Checks Pass**.

### Email (optional)
Used by "Forgot password" and the email check. It is sent over HTTPS, because Render's free plan blocks SMTP.
- **Brevo**: create a free account, verify one sender address, create an API key, then set `BREVO_API_KEY` and `MAIL_FROM`.
- **Resend**: set `RESEND_API_KEY` and `MAIL_FROM`. Without your own domain it only delivers to your own address.

## 3. Frontend on Vercel
1. Import the repo, set **Root Directory** to `apps/frontend` (framework: Next.js).
2. `apps/frontend/vercel.json` sets install `pnpm install --frozen-lockfile` and build `cd ../.. && pnpm run build:frontend`.
3. Add `NEXT_PUBLIC_API_URL` (Production and Preview). The build fails on purpose if it is missing.
4. Add `AUTH_PROXY_SECRET` with the same value as on Render (not needed for the first try).
5. Deploy, then put the Vercel URL in Render's `CORS_ORIGINS` and redeploy the backend.

## 4. Check
- `https://<backend>/api/health/live` → `{"success":true,…,"data":{"status":"alive"}}`
- Open the Vercel URL, register, add a stock to the watchlist, upload a PDF, ask the Copilot.

## Notes
- Render's free plan sleeps after 15 min idle: the first request takes ~30 s, and price alerts
  are only checked while the service is awake. `.github/workflows/keep-awake.yml` opens the health page about
  every 10 minutes, and the backend checks alerts 10 s after each start. This reduces the problem but does not
  remove it: GitHub often runs schedules hours late and stops them after 60 days without a commit. Another backend address:
  repository → Settings → Secrets and variables → Actions → Variables → `BACKEND_URL`. For a reliable wake-up,
  let a free monitor (e.g. UptimeRobot) open `/api/health/live` every 5 minutes. A paid plan never sleeps.
- The browser gets its session as an HttpOnly cookie from the website's own `/api/auth/*` routes, which call the
  backend. Cookies set by `onrender.com` would be third-party cookies and blocked.
- The document processing queue is in memory: a restart marks documents still processing as failed (re-upload them).
- Rotate any key that was ever pasted into a chat, an issue or a commit.

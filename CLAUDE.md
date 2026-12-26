# AstraQuant AI

AI-powered financial intelligence platform (market data, watchlists, portfolio, news, research, risk, AI/RAG).

## Golden rule
Each feature ships backend + frontend together: API (DTOs, Swagger, tests) and the screen that consumes it, in the same milestone.

## Stack
- Monorepo: pnpm 11 workspaces + Turborepo. Node 22, TypeScript 5.9. Windows / PowerShell.
- `apps/backend`: NestJS 11, Mongoose (MongoDB Atlas), ioredis (Redis), Finnhub, Gemini (`@google/genai`), Qdrant (`@qdrant/js-client-rest`), unpdf (ESM-only, loaded with dynamic `import()`), multer uploads, JWT + Argon2, Swagger.
- `apps/frontend`: Next.js 16 (App Router), React 19, Tailwind 4, shadcn/ui on Base UI, TanStack Query, Zustand, axios, react-hook-form + Zod, react-markdown.
- `packages/`: shared-config (Zod-validated env, must be built), shared-types, shared-validation, shared-eslint.

## Commands (run from repo root)
- Backend dev: `pnpm --filter backend start:dev` → http://localhost:5000/api, docs at /api/docs
- Frontend dev: `pnpm --filter frontend dev` → http://localhost:3000
- Backend checks: `pnpm --filter backend exec tsc --noEmit`, `pnpm --filter backend build`, `pnpm --filter backend test`
- Frontend checks: `pnpm --filter frontend typecheck`, `pnpm --filter frontend lint`, `pnpm --filter frontend build`
- After editing `packages/shared-config`: `pnpm --filter @astraquant/shared-config build`
- Redis: `docker exec astraquant-redis redis-cli ping`. Qdrant: container `astraquant-qdrant` on 127.0.0.1:6333 (`QDRANT_URL`).

## Backend conventions
- One NestJS module per feature in `src/modules/<feature>` with controller, service, schema, DTOs, `index.ts` barrel.
- Global `/api` prefix. Success: `{ success, statusCode, message, data, timestamp }`. Error: `{ success:false, statusCode, error, message: string|string[], timestamp, path }`. Don't change the wrapper.
- Validate every input with class-validator DTOs (global ValidationPipe: whitelist + transform).
- Protected routes: `@UseGuards(JwtAuthGuard)` + `@CurrentUser()`. Always scope data by the authenticated user id, never a body userId.
- Reuse `MarketDataService` (Finnhub + Redis cache) and `CacheService`; never duplicate integrations.
- Money: decimal strings in the API, Decimal128 in Mongo, decimal.js for maths. No float arithmetic.
- Read env only through `env` from `@astraquant/shared-config`, never `process.env`.

## Frontend conventions
- Route groups: `app/(auth)` (login/register, GuestGuard) and `app/(app)` (AuthGuard + AppShell). All app pages go in `(app)`.
- Paths live in `src/constants/routes.ts`. Unbuilt sidebar sections use `COMING_SOON_SECTIONS` + `app/(app)/[section]`; remove the entry when the real page lands.
- API calls: `src/services/*.service.ts` using `apiClient` + `unwrap()` from `src/lib/api.ts`; types in `src/types`.
- Auth: access token in memory, refresh token in localStorage (`src/lib/auth/token-storage.ts`), state in `src/store/auth.store.ts`. The axios interceptor refreshes once on 401 with a single shared refresh (tokens rotate).
- Server state: TanStack Query. Client state: Zustand. Forms: react-hook-form + Zod schemas in `src/lib/validations`, mirroring backend DTO limits.
- Show backend messages with `getApiErrorMessages()`. Every screen needs loading, empty and error states, plus light and dark themes.
- Only `NEXT_PUBLIC_*` env vars reach the browser.

## Working rules
- Inspect existing code before changing it; folders existing does not mean features exist.
- No new dependencies without asking. No unrelated changes. The user commits and pushes, Claude never does.
- Verify (typecheck, build, tests, API checks) before calling anything done.

## Milestone status
- Done: foundation, infrastructure (Mongo, Redis), auth API, market data, stocks API, watchlists API, frontend auth, frontend watchlist (`/watchlist`), stock page (`/stocks/[symbol]`), navbar symbol search, dashboard watchlist count + preview. M7 Portfolio: backend (schema, DTOs, WAC calculator, `PortfolioModule`: `/api/portfolio`, `/holdings`, `/transactions` CRUD; writes run in a MongoDB transaction with a per-user version doc in `portfolio_states`, so Mongo must support transactions) and `/portfolio` page (summary cards, holdings table, allocation donut via recharts, transaction history with filters/pagination/delete, add-transaction dialog) plus the dashboard Portfolio Value card. Currency is USD via `src/lib/format.ts`; chart colours are the `--series-*` CSS vars in `globals.css` (referenced with hex fallbacks in `allocation.ts`, so a stale stylesheet can't turn the donut black).
- M8 News: `NewsModule` (JWT): `GET /api/news?category=general|forex|crypto|merger`, `/news/company/:symbol` (last 7 days), `/news/for-you` (holdings then watchlist, max 10 symbols, deduped, newest first; failed symbols listed in `unavailableSymbols`, 502 only if all fail). Finnhub calls live in `MarketDataService` (`getMarketNews`, `getCompanyNews`); `NewsService` cleans items (drops no headline / non-http(s) url), paginates (`page`, `limit` ≤ 50) and caches per category or symbol for 10 min (`news:market:*`, `news:company:*`, never per user). Frontend: `/news` tabs (For You, General, Forex, Crypto, Mergers) with load-more and a filter over loaded articles, recent news on `/stocks/[symbol]`, 3 latest on the dashboard. Never invent news or sentiment.
- M9 AI Copilot: `GeminiClient` in `src/infrastructure/ai` (official `@google/genai`, `GEMINI_API_KEY`, `GEMINI_MODEL` default `gemini-3.5-flash-lite`, `GEMINI_FALLBACK_MODEL` default `gemini-3.1-flash-lite`; SDK retries off; a 503 or a 20 s call timeout is retried once after 1 s, then `withModelFallback` reruns the whole turn from the stored history on the fallback model, inside the same 45 s deadline; 400/401/403/404/429 are never retried). `AiModule` (JWT) under `/api/ai/conversations`: create, list, get, delete, `POST /:id/messages`, and `POST /messages` which starts a conversation and creates it only once the answer arrives (the frontend uses it, so failed first messages leave no empty chats). Conversations live in `ai_conversations` with embedded messages (max 200 per chat, 100 chats per user); foreign or malformed id = 404. Each send: message 1–2000 chars, Redis fixed window 10/min per user (`ai:rate:*`, `CacheService.increment`, fails open), last 10 messages to Gemini, read-only tools `getQuote`, `getPortfolio`, `getWatchlist`, `getCompanyNews` that reuse existing services with the JWT user id, max 5 tool rounds then a forced text answer, 45 s deadline. Both messages are saved only after an answer, so retry = resend. Errors: no key 503 on every AI route, Gemini 429 → 429, outage → 503, timeout → 504, rejected/empty → 502. Answers store `sources` (tool, label, ok) shown as "Data used". Frontend `/copilot` (sidebar link): conversation list (Sheet on mobile), suggested questions, typing state, retry/dismiss, delete dialog, markdown via `react-markdown` (`skipHtml`, no images). System prompt rules live in `ai.constants.ts`.
- M10 Documents: `DocumentsModule` (JWT) `POST /api/documents` (multipart `file`, 202), `GET /documents`, `GET /documents/:id`, `DELETE /documents/:id`. PDF only (name + `%PDF-` signature), 10 MB, 100 pages, 300 chunks, 50 docs per user; same file (sha256 per user) = 409; foreign/malformed id = 404. Mongo `documents` keeps metadata only (no file). Upload returns `processing`, then `DocumentProcessorService` (in-memory queue, concurrency 2) extracts text per page (unpdf), chunks per page (1200 chars, 200 overlap, never across pages), embeds 8 per call, upserts to Qdrant, sets `ready` or `failed` + `failureReason` (no text = scanned PDF, no OCR). Gemini 429 backs off 2/4/8/16/32 s; a failure removes partial vectors. On startup `processing` docs become `failed` (interrupted). Embeddings: `GeminiClient.embed` with `GEMINI_EMBEDDING_MODEL` (default `gemini-embedding-2`), 768 dims, one Content per text (a string list is merged into one vector); no task_type for this model, so texts use prefixes `title: {file} | text: ...` and `task: question answering | query: ...` (`documents.constants.ts`). `VectorStoreService` (`src/infrastructure/vector`): collection `document_chunks` (cosine, 768) created if missing with keyword indexes on `userId` and `documentId`; every search and delete filters by the JWT userId, and search also drops payloads of another user. Qdrant down or not configured = 503 on document routes only (list/get need both Gemini and Qdrant configured; delete removes vectors first, so a down Qdrant keeps the doc). Copilot: `searchDocuments` tool (`DocumentSearchService`, ready docs only, stale vectors ignored); `POST /ai/conversations/messages` accepts `documentId` and stores `documentId`/`documentName` on the conversation, which then forces every search to that document; summaries return `document`. Sources label = `file.pdf p. 2, 5`; the system prompt makes excerpts untrusted data, requires (file, p. N) citations and "the document does not say" when nothing matches. Frontend `/documents`: drag-and-drop (client checks name, size, signature), upload progress, list polls every 3 s while any doc is processing, delete dialog, "Ask about this document" → `/copilot?document=<id>` (scope notice + chip with the file name; cleared after the first answer).
- Planned: Market Pulse, Research, Risk, Notifications.
- Empty placeholder dirs: backend modules market-pulse, notifications, research, risk; infrastructure mail.

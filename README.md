<div align="center">

# AstraQuant AI

### AI-powered financial intelligence platform

Track markets, manage a portfolio, read the news, research companies, set price alerts
and ask an AI copilot about your holdings and your own PDF reports.

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react)
![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?style=for-the-badge&logo=nestjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb)
![Redis](https://img.shields.io/badge/Redis-Cache-DC382D?style=for-the-badge&logo=redis)
![Atlas Vector Search](https://img.shields.io/badge/Atlas-Vector%20Search-00ED64?style=for-the-badge)
![Gemini](https://img.shields.io/badge/Gemini-AI-4285F4?style=for-the-badge&logo=google)

</div>

---

## Screenshots

> Replace these placeholders with real captures (put the images in `docs/screenshots/`).

| Dashboard | Portfolio |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Portfolio](docs/screenshots/portfolio.png) |
| **AI Copilot** | **Research** |
| ![Copilot](docs/screenshots/copilot.png) | ![Research](docs/screenshots/research.png) |
| **Markets** | **Documents** |
| ![Markets](docs/screenshots/markets.png) | ![Documents](docs/screenshots/documents.png) |

---

## Features

- **Accounts**: register and sign in (JWT access + rotating refresh tokens, Argon2), profile, password change, light/dark/system theme, an 8-step guided tour, a get-started checklist, "?" tips and a one-time "What's new" card (English and Hindi).
- **Market data**: live quotes for US stocks (Finnhub) and Indian NSE/BSE stocks (Yahoo Finance), with Redis caching and a stale fallback when a provider is down.
- **Markets**: US market status, major ETFs, NIFTY 50 and SENSEX, top movers and an earnings calendar.
- **Stocks and research**: symbol search, stock pages with charts, company profile, key metrics, analyst ratings, peers, next earnings and an AI-written research brief.
- **Watchlist**: add and remove symbols with live prices.
- **Portfolio**: buy/sell transactions with weighted average cost, holdings, profit and loss, allocation chart, transaction history.
- **Risk**: largest-position scenario, concentration (HHI), industry exposure and portfolio beta.
- **Multi-currency**: show every amount in your chosen currency using daily exchange rates.
- **News**: personalised feed from your holdings and watchlist, plus general, forex, crypto and merger news.
- **AI Copilot (Gemini)**: chat that can read your portfolio, watchlist, quotes, news, risk and company reports through read-only tools, and shows which data it used.
- **Documents (RAG)**: upload PDFs, which are chunked, embedded and stored in MongoDB Atlas Vector Search (or Qdrant, with `VECTOR_PROVIDER=qdrant`); ask the Copilot about them and get answers with page citations.
- **Price alerts and notifications**: above/below targets checked every 5 minutes, with an in-app notification bell.
- **Voice assistant** (browser Web Speech API, no extra service): a named assistant with a glowing orb that opens pages, explains the page you are on, searches stocks and answers questions with live data. Language **Auto** (default) answers in the language of the question (English or Hindi, also mixed; "answer in English" switches one answer), or fixed English or Hindi. Voice forms ("I bought 10 Apple at 180", "Tesla 250 के ऊपर जाए तो अलर्ट लगाओ") fill the form and read it back; you always tap Save. Optional hands-free mode ("Answer when I say its name", off by default) listens only for the name, shows a "Listening for …" sign and pauses while speaking, when the tab is hidden and after 10 idle minutes. Voice help reads pages and buttons aloud with larger text.

---

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui (Base UI), TanStack Query, Zustand, react-hook-form + Zod, Recharts |
| Backend | NestJS 11, Mongoose, ioredis, class-validator, Swagger, `@nestjs/schedule` |
| Data | MongoDB Atlas (+ Atlas Vector Search), Redis (Upstash in production), optional Qdrant |
| AI | Google Gemini (`@google/genai`) for chat, briefs and embeddings |
| Providers | Finnhub, Yahoo Finance, ExchangeRate-API (open.er-api.com) |
| Monorepo | pnpm workspaces, Turborepo, TypeScript 5.9 |

```text
apps/
  backend/     NestJS API (one module per feature in src/modules)
  frontend/    Next.js app (route groups (auth) and (app))
packages/
  shared-config/      Zod-validated environment (built to dist/)
  shared-types/       Shared TypeScript types
  shared-validation/  Shared validation helpers
  shared-eslint/      Shared ESLint config
```

---

## Local setup

**Requirements**: Node.js 22+, pnpm 11+, Docker (for local Redis), a MongoDB Atlas
cluster (transactions need a replica set; document vectors use its Vector Search, free M0 works),
a Finnhub API key and optionally a Gemini API key.

```bash
git clone https://github.com/KumarSambhav01/AstraQuant-AI.git
cd AstraQuant-AI
pnpm install

# Local Redis
docker run -d --name astraquant-redis -p 6379:6379 redis:7
# Only with VECTOR_PROVIDER=qdrant (default atlas needs nothing extra):
# docker run -d --name astraquant-qdrant -p 127.0.0.1:6333:6333 qdrant/qdrant

# Environment
cp .env.example .env                          # backend values (repo root)
echo NEXT_PUBLIC_API_URL=http://localhost:5000/api > apps/frontend/.env.local

# Shared config must be built once (and after every change to it)
pnpm --filter @astraquant/shared-config build

# Run (two terminals)
pnpm --filter backend start:dev    # http://localhost:5000/api, docs at /api/docs
pnpm --filter frontend dev         # http://localhost:3000
```

See [`.env.example`](.env.example) and [DEPLOY.md](DEPLOY.md) for every variable.

### Checks

```bash
pnpm --filter backend exec tsc --noEmit
pnpm --filter backend test
pnpm --filter frontend typecheck
pnpm --filter frontend lint
pnpm run build:backend
pnpm run build:frontend
```

---

## Deployment

Frontend on Vercel, backend on Render (`render.yaml`), MongoDB Atlas (data and document vectors) and Upstash Redis. No Qdrant account needed.
Step-by-step guide and the full variable list: **[DEPLOY.md](DEPLOY.md)**.

---

## API

All routes are under `/api`. Responses use one envelope:
`{ success, statusCode, message, data, timestamp }` (errors: `{ success: false, statusCode, error, message, timestamp, path }`).
Interactive Swagger docs run at `/api/docs` in development (disabled in production).

---

## Disclaimer

AstraQuant AI is an educational project. Market data may be delayed, and nothing in the app,
including AI answers, is investment advice.

---

## License

**UNLICENSED**. The source is public for learning and portfolio purposes and may not be copied,
modified or redistributed without the author's permission.

## Author

**Kumar Sambhav**: [GitHub](https://github.com/KumarSambhav01) · [LinkedIn](https://www.linkedin.com/in/kumar-sambhav-965866301/)

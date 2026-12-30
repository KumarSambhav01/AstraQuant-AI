/**
 * Fake backend for the browser tests: in-memory accounts, sessions, trades and
 * Copilot answers in the real response format. No real service is contacted.
 */
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

export const RESET_TOKEN = "R".repeat(43);
const PORT = 5055;
const now = () => new Date().toISOString();

let state;

function reset() {
  state = {
    password: "correct-horse-1",
    deleted: false,
    emailVerified: false,
    access: new Set(),
    refresh: new Map(), // token → "active" | "used"
    transactions: [],
    resetUsed: false,
  };
}
reset();

const profile = () => ({
  id: "u1",
  name: "Test User",
  email: "test@example.com",
  displayCurrency: "USD",
  tourStatus: "completed",
  checklistHidden: true,
  assistantName: "Astra",
  voiceHelp: false,
  voiceWelcomeSeen: true,
  whatsNewSeen: "9999-12",
  isActive: true,
  emailVerified: state.emailVerified,
  emailAvailable: true,
  createdAt: now(),
  updatedAt: now(),
});

function issue() {
  const tokens = { accessToken: `a-${randomUUID()}`, refreshToken: `r-${randomUUID()}` };

  state.access.add(tokens.accessToken);
  state.refresh.set(tokens.refreshToken, "active");

  return tokens;
}

function summary() {
  const held = state.transactions.length > 0;
  const zero = "0";

  return {
    currency: "USD",
    holdings: state.transactions.map((t) => ({
      symbol: t.symbol,
      currency: "USD",
      quantity: t.quantity,
      averageCost: t.price,
      costBasis: t.grossAmount,
      price: t.price,
      marketValue: t.grossAmount,
      unrealizedPnl: zero,
      unrealizedPnlPercent: zero,
      realizedPnl: zero,
      allocationPercent: "100",
      usdRate: "1",
      costBasisUsd: t.grossAmount,
      marketValueUsd: t.grossAmount,
      unrealizedPnlUsd: zero,
      realizedPnlUsd: zero,
    })),
    pricesComplete: true,
    unpricedSymbols: [],
    unconvertedSymbols: [],
    exchangeRates: null,
    currencyNote: null,
    asOf: now(),
    totals: {
      investedAmount: held ? state.transactions[0].grossAmount : zero,
      currentValue: held ? state.transactions[0].grossAmount : zero,
      unrealizedPnl: zero,
      realizedPnl: zero,
      totalPnl: zero,
      capitalDeployed: zero,
      totalReturnPercent: zero,
    },
    holdingsCount: state.transactions.length,
  };
}

const conversation = (title) => ({
  id: "c1",
  title,
  messageCount: 2,
  document: null,
  createdAt: now(),
  updatedAt: now(),
});

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function handle(method, path, body, headers) {
  const route = `${method} ${path}`;

  switch (route) {
    case "GET /health":
      return { status: "ok" };
    // Test helpers (not in the real API).
    case "POST /test/reset":
      reset();
      return {};
    case "POST /test/expire-access":
      state.access.clear();
      return {};
    case "POST /auth/login":
      if (state.deleted || body.email !== "test@example.com" || body.password !== state.password) {
        throw new HttpError(401, "Invalid email or password");
      }
      return issue();
    case "POST /auth/refresh":
      if (state.refresh.get(body.refreshToken) !== "active") {
        throw new HttpError(401, "Refresh token has been revoked");
      }
      state.refresh.set(body.refreshToken, "used");
      return issue();
    case "POST /auth/logout":
      state.refresh.delete(body.refreshToken);
      return { message: "Logged out successfully" };
    case "POST /auth/forgot-password":
      return { message: "If an account uses this email, a reset link is on its way." };
    case "POST /auth/reset-password":
      if (body.token !== RESET_TOKEN || state.resetUsed) {
        throw new HttpError(400, "This reset link is no longer valid. Ask for a new one.");
      }
      state.resetUsed = true;
      state.password = body.newPassword;
      return { message: "Password changed. You can log in now." };
    case "POST /auth/verify-email":
      state.emailVerified = true;
      return { message: "Email confirmed. Thank you." };
    case "GET /currency/rates":
      return {
        base: "USD",
        rates: { USD: "1", INR: "85" },
        updatedAt: now(),
        nextUpdateAt: now(),
        stale: false,
        attribution: { name: "Rates By Exchange Rate API", url: "https://www.exchangerate-api.com" },
      };
  }

  if (!state.access.has((headers.authorization ?? "").replace("Bearer ", ""))) {
    throw new HttpError(401, "Unauthorized");
  }

  switch (route) {
    case "GET /auth/me":
      return profile();
    case "DELETE /auth/me":
      if (body.password !== state.password) throw new HttpError(400, "Password is incorrect");
      state.deleted = true;
      return { message: "Your account and all its data were deleted." };
    case "GET /portfolio":
      return summary();
    case "GET /portfolio/transactions":
      return {
        items: state.transactions,
        pagination: {
          page: 1,
          limit: 10,
          total: state.transactions.length,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
    case "POST /portfolio/transactions": {
      const amount = String(Number(body.quantity) * Number(body.price));
      const saved = {
        id: randomUUID(),
        fees: "0",
        notes: null,
        executedAt: now(),
        ...body,
        grossAmount: amount,
        netAmount: amount,
        currency: "USD",
        createdAt: now(),
        updatedAt: now(),
      };

      state.transactions.push(saved);
      return saved;
    }
    case "GET /research/search":
      return {
        query: "jio",
        results: [
          { symbol: "JPL.NS", name: "Jio Platforms Limited", type: "Equity", exchange: "NSE", currency: "INR" },
          { symbol: "JIOFIN.NS", name: "Jio Financial Services Limited", type: "Equity", exchange: "NSE", currency: "INR" },
        ],
        stale: false,
        unavailableMarkets: [],
      };
    case "GET /research/india/JPL.NS":
      return {
        symbol: "JPL.NS",
        name: "Jio Platforms Limited",
        exchange: "NSE",
        currency: "INR",
        sector: "Technology",
        industry: "Software—Infrastructure",
        firstTradeDate: "2026-10-28",
        week52High: 1489.7,
        week52Low: 1343,
        averageVolume: 12500000,
        returns: { m1: -2.1, m3: null, m6: null, y1: null },
        stale: false,
        fetchedAt: now(),
      };
    case "GET /stocks/JPL.NS":
      return {
        symbol: "JPL.NS", price: 1358.1, change: -13.8, changePercent: -1.01, high: 1373.4, low: 1343,
        open: 1371.9, previousClose: 1371.9, timestamp: 1798624803, currency: "INR", exchange: "NSE",
      };
    case "GET /stocks/JPL.NS/history":
      return {
        symbol: "JPL.NS", currency: "INR", range: "6M", interval: "1d", stale: false, fetchedAt: now(),
        points: Array.from({ length: 40 }, (_, i) => ({ time: 1795168803 + i * 86400, close: 1400 - i + (i % 5) * 4 })),
      };
    case "GET /ai/conversations":
      return [];
    case "GET /notifications/unread-count":
      return { unreadCount: 0 };
    case "POST /ai/conversations/messages": {
      const message = (role, content, sources = []) => ({ id: randomUUID(), role, content, sources, createdAt: now() });

      return {
        conversation: conversation(body.content),
        userMessage: message("user", body.content),
        assistantMessage: message("assistant", "Your **largest holding** is AAPL.", [
          { tool: "getPortfolio", label: "Your portfolio", ok: true },
        ]),
        language: "en-IN",
      };
    }
    default:
      // Everything else shows its own "unavailable" state.
      throw new HttpError(503, "Not part of this test");
  }
}

createServer(async (request, response) => {
  let text = "";

  for await (const chunk of request) text += chunk;

  const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname).replace(/^\/api/, "");
  const send = (status, payload) => {
    response.writeHead(status, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": request.headers.origin ?? "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE",
    });
    response.end(payload && JSON.stringify({ ...payload, statusCode: status, timestamp: now() }));
  };

  if (request.method === "OPTIONS") return send(204);
  // A real name search is slower than typing: Enter must wait for it.
  if (path === "/research/search") await new Promise((resolve) => setTimeout(resolve, 700));

  try {
    send(200, {
      success: true,
      message: "OK",
      data: handle(request.method, path, text ? JSON.parse(text) : {}, request.headers),
    });
  } catch (error) {
    send(error.status ?? 500, { success: false, error: "Error", message: error.message, path });
  }
}).listen(PORT, () => console.log(`Fake backend on ${PORT}`));

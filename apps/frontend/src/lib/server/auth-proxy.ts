import { env } from "@/config/env";

/**
 * Server side of the sign-in flow. The refresh token lives in an HttpOnly
 * cookie on this site, so page scripts can never read it: these helpers add it
 * to backend calls and strip it from every answer. (A cookie set by the API
 * itself would be a third-party cookie, which browsers block.)
 */
export const REFRESH_COOKIE = "aq_refresh";
const COOKIE_PATH = "/api/auth";
/** Backend refresh tokens live 7 days. */
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60;
/** A sleeping free backend needs up to a minute to wake up. */
const BACKEND_TIMEOUT_MS = 55_000;
const MAX_BODY_CHARS = 10_000;

export type AuthAction = "login" | "register" | "refresh" | "logout" | "change-password";

const ACTIONS: readonly string[] = ["login", "register", "refresh", "logout", "change-password"];

export const isAuthAction = (value: string): value is AuthAction => ACTIONS.includes(value);

function cookie(value: string, maxAge: number): string {
  return [
    `${REFRESH_COOKIE}=${value}`,
    `Path=${COOKIE_PATH}`,
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Strict",
    ...(process.env.NODE_ENV === "production" ? ["Secure"] : []),
  ].join("; ");
}

function readRefreshToken(request: Request): string | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, ...value] = part.trim().split("=");

    if (name === REFRESH_COOKIE) return value.join("=") || null;
  }

  return null;
}

/** Same envelope as the backend, so the browser code handles one format. */
function failure(status: number, message: string, headers?: HeadersInit): Response {
  return Response.json(
    {
      success: false,
      statusCode: status,
      error: "Error",
      message,
      timestamp: new Date().toISOString(),
      path: COOKIE_PATH,
    },
    { status, headers: { "Cache-Control": "no-store", ...headers } },
  );
}

/** CSRF: browsers always send Origin with a POST, and scripts can't fake it. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");

  if (!origin || !host) return false;

  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** The host platform sets these; the backend believes them only with the secret. */
function visitorHeaders(request: Request): Record<string, string> {
  const secret = process.env.AUTH_PROXY_SECRET?.trim();
  const ip =
    request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

  return secret && ip ? { "X-Auth-Proxy-Secret": secret, "X-Client-IP": ip } : {};
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;

  const text = await request.text();

  if (text.length > MAX_BODY_CHARS) return null;

  try {
    const body: unknown = text ? JSON.parse(text) : {};

    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export async function handleAuthAction(request: Request, action: AuthAction): Promise<Response> {
  if (!isSameOrigin(request)) return failure(403, "Request not allowed");

  const body = await readBody(request);

  if (!body) return failure(400, "Invalid request");

  const refreshToken = readRefreshToken(request);
  const usesCookie = action === "refresh" || action === "logout";
  const cleared = { "Set-Cookie": cookie("", 0) };

  if (usesCookie && !refreshToken) {
    return action === "logout"
      ? Response.json({ success: true, statusCode: 200, message: "Logged out", data: null }, { headers: cleared })
      : failure(401, "Not signed in");
  }

  const authorization = request.headers.get("authorization");
  let answer: Response;
  let payload: { data?: Record<string, unknown> | null };

  try {
    answer = await fetch(`${env.apiUrl}/auth/${action}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(action === "change-password" && authorization ? { Authorization: authorization } : {}),
        ...visitorHeaders(request),
      },
      body: JSON.stringify(usesCookie ? { refreshToken } : body),
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
    payload = (await answer.json()) as typeof payload;
  } catch {
    // Logging out must always work on this device, even with the server down.
    return failure(
      503,
      "The server is not answering yet. It may be waking up: please try again in a minute.",
      action === "logout" ? cleared : undefined,
    );
  }

  const headers = new Headers({ "Cache-Control": "no-store" });
  const retryAfter = answer.headers.get("retry-after");

  if (retryAfter) headers.set("Retry-After", retryAfter);

  if (action === "logout" || (action === "refresh" && (answer.status === 401 || answer.status === 400))) {
    headers.set("Set-Cookie", cleared["Set-Cookie"]);
  } else if (answer.ok && typeof payload.data?.refreshToken === "string") {
    headers.set("Set-Cookie", cookie(payload.data.refreshToken, COOKIE_MAX_AGE));
  }

  if (payload.data && typeof payload.data === "object") {
    delete payload.data.refreshToken;
  }

  return Response.json(payload, { status: answer.status, headers });
}

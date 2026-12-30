import { expect, test, type Page } from "@playwright/test";

const API = "http://localhost:5055/api";
const PASSWORD = "correct-horse-1";
const RESET_TOKEN = "R".repeat(43);

async function login(page: Page, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
}

async function loginToDashboard(page: Page) {
  await login(page);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("main")).toBeVisible();
}

const sessionCookie = async (page: Page) =>
  (await page.context().cookies("http://localhost:3100/api/auth")).find((c) => c.name === "aq_refresh");

test.beforeEach(async ({ page, request }) => {
  await request.post(`${API}/test/reset`);
  // Nothing outside this computer is contacted.
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
});

test("a wrong password shows an error and no session", async ({ page }) => {
  await login(page, "wrong-password-1");
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
  expect(await sessionCookie(page)).toBeUndefined();
});

test("login keeps the session in a cookie scripts cannot read, across a reload", async ({ page }) => {
  await loginToDashboard(page);

  const cookie = await sessionCookie(page);

  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Strict", path: "/api/auth" });

  const visible = await page.evaluate(() => JSON.stringify({ ...localStorage }) + document.cookie);

  expect(visible).not.toContain(cookie!.value);

  await page.reload();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("main")).toBeVisible();
  expect((await sessionCookie(page))!.value).not.toBe(cookie!.value);
});

test("an expired access token is renewed without the user noticing", async ({ page, request }) => {
  await loginToDashboard(page);
  await request.post(`${API}/test/expire-access`);
  await page.getByRole("link", { name: "Portfolio" }).first().click();
  await expect(page.getByRole("heading", { name: "Portfolio", level: 1 })).toBeVisible();
  await expect(page).toHaveURL("/portfolio");
});

test("two tabs restore the session at the same time", async ({ page, context }) => {
  await loginToDashboard(page);

  const second = await context.newPage();

  await Promise.all([page.reload(), second.goto("/")]);
  await expect(page.getByRole("main")).toBeVisible();
  await expect(second.getByRole("main")).toBeVisible();
  await expect(second).toHaveURL("/");
});

test("logging out in one tab signs out the other", async ({ page, context }) => {
  await loginToDashboard(page);

  const second = await context.newPage();

  await second.goto("/");
  await expect(second.getByRole("main")).toBeVisible();
  await page.evaluate(() => localStorage.removeItem("astraquant.session"));
  await expect(second).toHaveURL(/\/login/);
});

test("another website cannot use the session cookie routes", async ({ request }) => {
  const foreign = await request.post("/api/auth/refresh", { data: {}, headers: { Origin: "https://evil.example" } });
  const missing = await request.post("/api/auth/refresh", { data: {} });

  expect(foreign.status()).toBe(403);
  expect(missing.status()).toBe(403);
});

test("adding a trade shows it in the portfolio", async ({ page }) => {
  await loginToDashboard(page);
  await page.goto("/portfolio");
  await page.getByRole("button", { name: "Add transaction" }).first().click();

  const dialog = page.getByRole("dialog");

  await dialog.getByLabel("Symbol").fill("AAPL");
  await dialog.getByLabel("Quantity").fill("10");
  await dialog.getByLabel(/Price per share/).fill("180");
  await dialog.locator('button[type="submit"]').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("AAPL").first()).toBeVisible();
  await expect(page.getByRole("cell").filter({ hasText: "$1,800.00" }).first()).toBeVisible();
});

test("the Copilot answers a question and names its data", async ({ page }) => {
  await loginToDashboard(page);
  await page.goto("/copilot");
  await page.getByLabel("Message AI Copilot").fill("What is my largest holding?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("largest holding", { exact: true })).toBeVisible();
  await expect(page.getByText("Your portfolio").first()).toBeVisible();
});

test("a forgotten password can be reset once", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await page.getByLabel("Email", { exact: true }).fill("test@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText(/a reset link is on its way/)).toBeVisible();

  const setPassword = async (value: string) => {
    await page.goto("/login");
    await page.goto(`/reset-password#token=${RESET_TOKEN}`);
    await page.getByLabel("New password", { exact: true }).fill(value);
    await page.getByLabel("Confirm new password").fill(value);
    await page.getByRole("button", { name: "Save new password" }).click();
  };

  await setPassword("brand-new-pass-1");
  await expect(page.getByText("Password changed. You can log in now.")).toBeVisible();
  expect(page.url()).not.toContain("token");

  await setPassword("another-pass-1");
  await expect(page.getByText(/no longer valid/)).toBeVisible();

  await login(page, "brand-new-pass-1");
  await expect(page).toHaveURL("/");
});

test("an emailed link confirms the email", async ({ page }) => {
  await page.goto(`/verify-email#token=${"V".repeat(43)}`);
  await expect(page.getByText("Email confirmed. Thank you.")).toBeVisible();
  await loginToDashboard(page);
  await page.goto("/settings");
  await expect(page.getByText("Email confirmed", { exact: true })).toBeVisible();
});

test("deleting the account needs the password and signs out", async ({ page }) => {
  await loginToDashboard(page);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Delete my account" }).click();

  const dialog = page.getByRole("dialog");

  await dialog.getByLabel("Password", { exact: true }).fill("wrong-password-1");
  await dialog.getByRole("button", { name: "Delete forever" }).click();
  await expect(dialog.getByText("Password is incorrect")).toBeVisible();

  await dialog.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await dialog.getByRole("button", { name: "Delete forever" }).click();
  await expect(page).toHaveURL(/\/login/);

  await login(page);
  await expect(page.getByText("Invalid email or password")).toBeVisible();
});

test("a question typed on the dashboard opens in the Copilot, ready to send", async ({ page }) => {
  await loginToDashboard(page);
  await page.getByLabel("Your question for the Copilot").fill("What is my largest holding?");
  await page.getByRole("button", { name: "Open in Copilot" }).click();
  await expect(page).toHaveURL("/copilot");
  // Filled in, not sent: the user checks it first.
  await expect(page.getByLabel("Message AI Copilot")).toHaveValue("What is my largest holding?");
});

test("a phone shows the new dashboard without sideways scrolling, and can log out", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await loginToDashboard(page);
  await expect(page.getByText("Portfolio value")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("searching an Indian company by name opens its research page", async ({ page }) => {
  await loginToDashboard(page);
  await page.goto("/research");

  const search = page.getByPlaceholder("e.g. Apple, Jio or Kross");

  // Enter right after typing, before the suggestions arrive.
  await search.fill("jio");
  await search.press("Enter");
  await expect(page).toHaveURL("/research/JPL.NS");
  await expect(page.getByRole("heading", { name: "Jio Platforms Limited" })).toBeVisible();
  await expect(page.getByText("Technology", { exact: true })).toBeVisible();
  await expect(page.getByText("−2.10%")).toBeVisible();
  await expect(page.getByText("Not listed that long")).toHaveCount(3);
});

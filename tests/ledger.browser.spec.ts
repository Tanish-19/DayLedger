import { expect, test } from "@playwright/test";

const token = "p".repeat(43);
const expense = "969725fe-dad6-4722-ba71-8e0507c07c13";
const origin = "http://127.0.0.1:3100";
const fixture = "http://127.0.0.1:3101";

test("parent viewer works on mobile, reads a receipt and rejects every write intent", async ({ page, request }) => {
  await request.post(fixture + "/test/enable");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/view#" + token);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(page.getByText("₹1,075", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add expense" })).toHaveCount(0);
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();
  await expect(page.getByText("Breakfast", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "More" }).click();
  await page.getByRole("navigation", { name: "More ledger pages" }).getByRole("link", { name: "Money received" }).click();
  await expect(page.getByRole("heading", { name: "Money received" })).toBeVisible();
  const receipt = await page.request.get("/api/receipt?scope=viewer&id=" + expense);
  expect(receipt.status()).toBe(200);
  expect(receipt.headers()["cache-control"]).toContain("no-store");
  expect(receipt.headers()["content-type"]).toBe("application/pdf");
  const report = await page.request.get("/api/report?scope=viewer&from=2020-01-01&to=2099-12-31&format=csv");
  expect(report.status()).toBe(200);
  expect(await report.text()).toContain("Breakfast");
  const pdf = await page.request.get("/api/report?scope=viewer&from=2020-01-01&to=2099-12-31&format=pdf");
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
  const actions = [
    "expense", "expense-delete", "receipt", "receipt-delete", "income", "income-delete",
    "budget", "budget-delete", "category-budget", "category-budget-delete", "profile", "opening", "reminder",
    "category", "category-delete", "template", "template-delete", "recurring", "recurring-delete",
    "viewer-renew", "viewer-revoke", "password",
  ];
  for (const intent of actions) {
    const response = await page.request.post("/api/actions", { headers: { origin }, form: { intent, id: expense } });
    expect(response.status(), intent).toBe(401);
  }
  expect((await request.get("/api/receipt?scope=viewer&id=" + expense)).status()).toBe(404);
  await request.post(fixture + "/test/revoke");
  expect((await page.request.get("/api/receipt?scope=viewer&id=" + expense)).status()).toBe(404);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Family viewing access" })).toBeVisible();
});

test("admin cookie survives browser restart and cross-origin writes are rejected", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: origin });
  const page = await context.newPage();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Admin sign in" })).toBeVisible();
  await page.getByLabel("Email").fill("admin@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  const storage = await context.storageState();
  expect(storage.cookies.some(cookie => cookie.name.startsWith("sb-") && cookie.httpOnly && cookie.expires > Date.now() / 1000 + 7 * 86400)).toBe(true);
  await context.close();
  const restored = await browser.newContext({ baseURL: origin, storageState: storage });
  const next = await restored.newPage();
  await next.goto("/admin/settings");
  await expect(next.getByRole("heading", { name: "Settings" })).toBeVisible();
  const response = await next.request.post("/api/actions", { headers: { origin: "https://another.example" }, form: { intent: "opening", opening_paise: "1" } });
  expect(response.status()).toBe(403);
  await next.getByRole("button", { name: "Sign out" }).click();
  await expect(next.getByRole("heading", { name: "Admin sign in" })).toBeVisible();
  await restored.close();
});

test("recovery GET stages the token and requires explicit confirmation", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=fixture-recovery-token");
  await expect(page).toHaveURL(/\/recover\/confirm$/);
  await expect(page.getByRole("heading", { name: "Continue password reset" })).toBeVisible();
  expect((await page.context().cookies()).some(cookie => cookie.name.startsWith("sb-"))).toBe(false);
  await page.getByRole("button", { name: "Continue to password reset" }).click();
  await expect(page.getByRole("heading", { name: "Set a new password" })).toBeVisible();
  expect((await page.context().cookies()).some(cookie => cookie.name === "dayledger-recovery")).toBe(false);
});

test("separate install manifests and no-store headers are served", async ({ request }) => {
  for (const scope of ["/admin", "/view"]) {
    const response = await request.get(scope + "/manifest.webmanifest");
    expect(response.ok()).toBe(true);
    const manifest = await response.json();
    expect(manifest.start_url).toBe(scope);
    expect(manifest.display).toBe("standalone");
  }
  const response = await request.get("/view");
  expect(response.headers()["x-robots-tag"]).toContain("noindex");
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["referrer-policy"]).toBe("no-referrer");
});

test("the service worker serves an offline fallback and only caches public assets", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  const assets = await page.evaluate(async () => (await (await caches.open("dayledger-offline-v1")).keys()).map(key => new URL(key.url).pathname).sort());
  expect(assets).toEqual(["/icon-192.png", "/icon-512.png", "/icon-maskable.png", "/offline.html"]);
  await context.setOffline(true);
  await page.goto("/view");
  await expect(page.getByRole("heading", { name: "You’re offline" })).toBeVisible();
});

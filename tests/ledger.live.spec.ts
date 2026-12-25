import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("real Supabase sign-in, CRUD, private receipts, link rotation and revocation", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const liveExpect = expect.configure({ timeout: 25_000 });
  const email = process.env.DAYLEDGER_TEST_EMAIL;
  const password = process.env.DAYLEDGER_TEST_PASSWORD;
  test.skip(!email || !password || !baseURL, "Use a dedicated DayLedger test deployment and admin account.");
  const origin = new URL(baseURL!).origin;
  const header = { origin };
  const admin = await browser.newContext({ baseURL });
  const parent = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  const page = await admin.newPage();
  const parentPage = await parent.newPage();
  const label = "Test expense " + randomUUID();
  let expenseId: string | undefined;
  let viewerCreated = false;
  try {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email!);
    await page.getByLabel("Password", { exact: true }).fill(password!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await liveExpect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    const action = (form: Record<string, string>) => page.request.post("/api/actions", { headers: header, form });
    await page.getByRole("button", { name: "Add expense" }).filter({ visible: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Expense name").fill(label);
    await dialog.getByLabel("Amount (₹)").fill("1.19");
    const saved = page.waitForResponse(response => response.url().endsWith("/api/actions") && response.request().method() === "POST");
    await dialog.getByRole("button", { name: "Save expense" }).click();
    const payload = await (await saved).json();
    expect(payload.ok).toBe(true);
    expenseId = payload.id;
    const receipt = await page.request.post("/api/actions", {
      headers: header, multipart: { intent: "receipt", id: expenseId!, file: { name: "test.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n") } },
    });
    expect(receipt.ok()).toBe(true);
    await page.goto("/admin/expenses");
    await page.getByRole("button", { name: "Edit " + label }).click();
    await dialog.getByLabel("Amount (₹)").fill("2.19");
    await dialog.getByRole("button", { name: "Save expense" }).click();
    await liveExpect(page.getByText("₹2.19", { exact: true }).first()).toBeVisible();
    const shared = await action({ intent: "viewer-renew" });
    expect(shared.ok()).toBe(true);
    viewerCreated = true;
    await parentPage.goto((await shared.json()).url);
    await liveExpect(parentPage.getByRole("heading", { name: "Overview" })).toBeVisible();
    await liveExpect(parentPage.getByText(label, { exact: true })).toBeVisible();
    expect((await parentPage.request.get("/api/receipt?scope=viewer&id=" + expenseId)).ok()).toBe(true);
    expect((await parentPage.request.post("/api/actions", { headers: header, form: { intent: "expense-delete", id: expenseId! } })).status()).toBe(401);
    expect((await action({ intent: "viewer-revoke" })).ok()).toBe(true);
    viewerCreated = false;
    expect((await parentPage.request.get("/api/receipt?scope=viewer&id=" + expenseId)).status()).toBe(404);
    expect((await action({ intent: "expense-delete", id: expenseId! })).ok()).toBe(true);
    expenseId = undefined;
  } finally {
    if (expenseId) await page.request.post("/api/actions", { headers: header, form: { intent: "expense-delete", id: expenseId } });
    if (viewerCreated) await page.request.post("/api/actions", { headers: header, form: { intent: "viewer-revoke" } });
    await admin.close();
    await parent.close();
  }
});

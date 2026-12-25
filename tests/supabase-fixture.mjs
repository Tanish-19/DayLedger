import { createHash, createHmac } from "node:crypto";
import { createServer } from "node:http";

const owner = "7d987ae6-99f2-4b97-adab-f4bc2c328c10";
const viewerToken = "p".repeat(43);
const category = "6fb17f35-f56e-44b1-82a9-76df009517e8";
const id = "969725fe-dad6-4722-ba71-8e0507c07c13";
const user = { id: owner, email: "admin@example.test", aud: "authenticated", role: "authenticated", created_at: "2026-01-01T00:00:00Z", user_metadata: {}, app_metadata: {} };
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
const month = today.slice(0, 7) + "-01";
const base = { owner_id: owner };
const expectedHash = createHash("sha256").update(viewerToken).digest("hex");
const events = [
  { ...base, id, name: "Breakfast", amount_paise: 3000, category_id: category, spent_on: today, spent_at: "08:15:00", payment_method: "UPI", notes: "Test receipt", request_id: id, recurring_id: null, occurs_on: null, generated: false },
  { ...base, id: "96b2a41b-f551-4ebd-ba57-f9f916625e75", name: "Lunch", amount_paise: 9500, category_id: category, spent_on: today, spent_at: "12:30:00", payment_method: "Cash", notes: "", recurring_id: null, occurs_on: null, generated: false },
];
const models = {
  profiles: [{ ...base, display_name: "Test account" }],
  user_settings: [{ ...base, opening_paise: 20000, reminder_time: null }],
  expenses: events,
  categories: [{ ...base, id: category, name: "Food", icon: "food" }],
  budgets: [{ ...base, month, amount_paise: 300000 }],
  receipts: [{ ...base, expense_id: id, filename: "test.pdf", mime_type: "application/pdf", object_path: owner + "/" + id + "/test.pdf" }],
  category_budgets: [], recurring_expenses: [], recurring_expense_occurrences: [], expense_templates: [],
  income_transactions: [{ ...base, id, source: "Test stipend", received_on: today, amount_paise: 100000, notes: "" }],
};
let active = true;

const encoded = value => Buffer.from(JSON.stringify(value)).toString("base64url");
function session() {
  const now = Math.floor(Date.now() / 1000);
  const message = encoded({ alg: "HS256", typ: "JWT" }) + "." + encoded({ sub: owner, aud: "authenticated", role: "authenticated", email: user.email, iat: now, exp: now + 3600, aal: "aal1", session_id: id });
  const signature = createHmac("sha256", "browser-fixture-test-secret").update(message).digest("base64url");
  return { access_token: message + "." + signature, refresh_token: "fixture-refresh", token_type: "bearer", expires_in: 3600, user };
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1:3101");
  const reply = (body, status = 200) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (url.pathname === "/ready") return reply(true);
  if (url.pathname === "/test/revoke") { active = false; return reply(true); }
  if (url.pathname === "/test/enable") { active = true; return reply(true); }
  if (url.pathname === "/auth/v1/token") {
    const pieces = [];
    for await (const piece of request) pieces.push(piece);
    const values = JSON.parse(Buffer.concat(pieces).toString());
    if (values.email !== user.email || values.password !== "fixture-password") return reply({ msg: "Invalid credentials" }, 400);
    return reply(session());
  }
  if (url.pathname === "/auth/v1/verify") {
    const pieces = [];
    for await (const piece of request) pieces.push(piece);
    const values = JSON.parse(Buffer.concat(pieces).toString());
    if (values.token_hash !== "fixture-recovery-token" || values.type !== "recovery") return reply({ msg: "Expired recovery" }, 400);
    return reply(session());
  }
  if (url.pathname === "/auth/v1/user") {
    return request.headers.authorization?.split(".").length === 3 ? reply(user) : reply({ msg: "No session" }, 401);
  }
  if (url.pathname === "/auth/v1/logout") { response.writeHead(204).end(); return; }
  if (url.pathname.endsWith("/rpc/hit_rate_limit")) return reply(true);
  if (url.pathname.endsWith("/rpc/provision_ledger")) return reply(null);
  if (url.pathname.endsWith("/rpc/reconcile_recurring")) return reply(0);
  if (url.pathname.startsWith("/storage/v1/object/sign/") && request.method === "POST") {
    return reply({ signedURL: "/object/sign/receipts/test.pdf?token=fixture" });
  }
  if (url.pathname === "/storage/v1/object/sign/receipts/test.pdf") {
    response.writeHead(200, { "Content-Type": "application/pdf" }).end("%PDF-1.4\n");
    return;
  }
  if (url.pathname.startsWith("/rest/v1/") && request.method === "GET") {
    const name = url.pathname.split("/").at(-1);
    let rows = name === "viewer_tokens" ? active ? [{ ...base, token_hash: expectedHash, created_at: today }] : [] : models[name] ?? [];
    for (const [key, value] of url.searchParams) {
      if (value.startsWith("eq.")) rows = rows.filter(row => String(row[key]) === value.slice(3));
    }
    const single = request.headers.accept?.includes("application/vnd.pgrst.object");
    return reply(single ? rows[0] ?? null : rows);
  }
  return reply({ message: "Fixture route unavailable." }, 404);
});
server.listen(3101, "127.0.0.1");

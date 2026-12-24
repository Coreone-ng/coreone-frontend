import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { handleAdmin, verifyStaff } from "../src/features/admin/server.ts";
import { canView, sections } from "../src/features/admin/model.ts";
import {
  minor,
  buildChange,
  subscriptionStatus,
  businessMetrics,
  auditTarget,
  permissions,
  planBody,
  invoiceAmount,
  protectedRole,
  canConfirm,
  growthRows,
} from "../src/features/admin/platform.ts";
const origin = "https://coreone.example";
const staff = "coreone_staff_access=staff; coreone_staff_refresh=refresh";
const id = "12345678-1234-1234-1234-123456789abc";
test("protected pages require a verified staff profile and a section grant", async (t) => {
  const cookies = (cookie = "") =>
    new NextRequest(origin + "/admin", { headers: { cookie } }).cookies;
  const network = t.mock.method(globalThis, "fetch", async () =>
    Response.json({}, { status: 401 }),
  );
  assert.equal(await verifyStaff(cookies()), "denied");
  assert.equal(
    await verifyStaff(
      cookies("coreone_access=normal; coreone_refresh=business"),
    ),
    "denied",
  );
  assert.equal(network.mock.callCount(), 0);
  assert.equal(
    await verifyStaff(cookies("coreone_staff_access=invalid")),
    "denied",
  );
  assert.equal(await verifyStaff(cookies(staff)), "renew");
  network.mock.mockImplementation(async () =>
    Response.json({}, { status: 403 }),
  );
  assert.equal(await verifyStaff(cookies(staff)), "denied");
  network.mock.mockImplementation(async () =>
    Response.json({
      id,
      email: "user@example.test",
      role: "Admin",
      permissions: "*",
    }),
  );
  assert.equal(await verifyStaff(cookies(staff)), "denied");
  network.mock.mockImplementation(async () =>
    Response.json({
      id,
      email: "staff@example.test",
      role: "Billing",
      permissions: ["platform.payments.read"],
      access_token: "never expose",
    }),
  );
  const profile = await verifyStaff(cookies(staff));
  const [url, options] = network.mock.calls.at(-1).arguments;
  assert.ok(url.endsWith("/admin/v1/auth/me"));
  assert.equal(options.cache, "no-store");
  assert.equal(options.headers.Authorization, "Bearer staff");
  assert.equal(profile.access_token, undefined);
  assert.deepEqual(
    Object.keys(sections).filter((section) =>
      canView(section, (p) => profile.permissions.includes("platform." + p)),
    ),
    ["payments", "plans"],
  );
  assert.ok(
    Object.keys(sections).every((section) => !canView(section, () => false)),
  );
});
function call(
  path,
  { body, method = body ? "POST" : "GET", cookie = "", from = origin } = {},
) {
  const req = new NextRequest(origin + "/admin/api/" + path, {
    method,
    headers: {
      "content-type": "application/json",
      host: "coreone.example",
      origin: from,
      cookie,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return handleAdmin(req, path.split("?")[0].split("/"));
}
test("staff routes deny business credentials, wrong verbs and cross-site writes", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () =>
    Response.json({}),
  );
  assert.equal(
    (await call("overview", { cookie: "coreone_access=business" })).status,
    401,
  );
  assert.equal(
    (
      await call("staff", {
        body: {},
        cookie: staff,
        from: "https://other.example",
      })
    ).status,
    403,
  );
  assert.equal(
    (await call("auth/me", { body: {}, cookie: staff })).status,
    404,
  );
  assert.equal(
    (await call("plans/other", { method: "PATCH", body: {}, cookie: staff }))
      .status,
    404,
  );
  assert.equal(
    (await call("auth/invitations/accept", { body: { token: "../invalid" } }))
      .status,
    400,
  );
  assert.equal(network.mock.callCount(), 0);
});
test("direct login and TOTP completion isolate staff tokens in HTTP-only cookies", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      {
        totp_required: false,
        session: { access_token: "access", expires_in: 600 },
      },
      {
        headers: {
          "Set-Cookie":
            "coreone_staff_refresh=rotation; Path=/admin/v1/auth; Max-Age=86400; HttpOnly; Secure",
        },
      },
    ),
  );
  for (const path of ["auth/login", "auth/login/totp"]) {
    const res = await call(path, {
      cookie: "coreone_staff_challenge=challenge",
      body: { code: "000000" },
    });
    assert.deepEqual(await res.json(), { totp_required: false });
    for (const name of ["access", "refresh"]) {
      const cookie = res.cookies.get("coreone_staff_" + name);
      assert.equal(cookie.httpOnly, true);
      assert.equal(cookie.secure, true);
      assert.equal(cookie.path, "/admin");
      assert.equal(cookie.value, name === "access" ? "access" : "rotation");
    }
  }
  assert.deepEqual(JSON.parse(network.mock.calls[1].arguments[1].body), {
    challenge_id: "challenge",
    code: "000000",
  });
  network.mock.mockImplementation(async () =>
    Response.json({ totp_required: true, challenge_id: "challenge" }),
  );
  const response = await call("auth/login", { body: {} });
  assert.deepEqual(await response.json(), { totp_required: true });
  assert.equal(
    response.cookies.get("coreone_staff_challenge").value,
    "challenge",
  );
});
test("staff refresh rotates only the staff cookie and logout clears it", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      { access_token: "replacement", expires_in: 300 },
      { headers: { "set-cookie": "coreone_staff_refresh=next; HttpOnly" } },
    ),
  );
  const response = await call("auth/refresh", { cookie: staff, body: {} });
  assert.equal(response.cookies.get("coreone_staff_refresh").value, "next");
  assert.equal(
    response.cookies.get("coreone_staff_access").value,
    "replacement",
  );
  assert.equal(
    network.mock.calls[0].arguments[1].headers.Cookie,
    "coreone_staff_refresh=refresh",
  );
  network.mock.mockImplementation(
    async () => new Response(null, { status: 204 }),
  );
  const logout = await call("auth/logout", { cookie: staff, body: {} });
  assert.equal(logout.cookies.get("coreone_staff_access").maxAge, 0);
  assert.equal(logout.cookies.get("coreone_staff_refresh").maxAge, 0);
});
test("admin reads and writes use only published paths and propagate permission errors", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ detail: "Permission denied" }, { status: 403 }),
  );
  for (const path of [
    "auth/me",
    "overview",
    "businesses",
    "businesses/" + id,
    "audit-logs",
    "roles",
    "plans",
    "staff",
    "payments",
    "system-health",
  ]) {
    const res = await call(path + "?unexpected=1", { cookie: staff });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).message, "Permission denied");
    const [url, options] = network.mock.calls.at(-1).arguments;
    assert.equal(url.pathname, "/admin/v1/" + path);
    assert.equal(url.search, "");
    assert.equal(options.headers.Authorization, "Bearer staff");
    assert.equal(options.cache, "no-store");
  }
  network.mock.mockImplementation(
    async () => new Response(null, { status: 200 }),
  );

  const note = { reason: "Test account status" };
  const role = { id, name: "Analyst", permissions: ["platform.overview.read"] };
  const catalog = {
    data: [role],
    permissions: [
      { key: "platform.overview.read" },
      { key: "platform.audit.read" },
    ],
  };
  assert.deepEqual(permissions(catalog.permissions), [
    "platform.overview.read",
    "platform.audit.read",
  ]);
  const plan = {
    name: "Basic",
    code: "basic",
    currency: "NGN",
    monthly: "4500.00",
    trial_days: "14",
    status: "draft",
    limits: '{"users":2}',
    features: '{"ocr":true}',
  };
  const invite = {
    email: "test@example.test",
    full_name: "Test Staff",
    role_id: id,
  };
  for (const [kind, name, row, values, path, expected] of [
    [
      "businesses",
      "Suspend Business",
      { id, status: "active" },
      note,
      "businesses/" + id + "/suspend",
      note,
    ],
    [
      "businesses",
      "Reactivate Business",
      { id, status: "suspended" },
      note,
      "businesses/" + id + "/reactivate",
      note,
    ],
    [
      "payments",
      "Confirm Transfer",
      { id, status: "awaiting_transfer" },
      { ...note, verified: "on" },
      "subscription-invoices/" + id + "/confirm-transfer",
      note,
    ],
    [
      "administration",
      "Invite Team Member",
      {},
      invite,
      "staff",
      { ...invite, job_title: null },
    ],
    [
      "administration",
      "Edit Member",
      { id, status: "active", role_id: id },
      { status: "inactive", role_id: id, job_title: "Accountant" },
      "staff/" + id,
      { status: "inactive", job_title: "Accountant" },
    ],
    [
      "roles",
      "Edit Permissions",
      role,
      { permissions: "platform.audit.read" },
      "roles/" + id + "/permissions",
      { permissions: ["platform.audit.read"] },
    ],
    ["settings", "Add Plan", {}, plan, "plans"],
    ["settings", "Edit Plan", { id }, plan, "plans/" + id],
  ]) {
    const fields = new FormData();
    for (const [key, value] of Object.entries(values)) fields.set(key, value);
    const change = buildChange({ kind, name, row }, fields, catalog);
    const method =
      path.endsWith(id) || path.endsWith("permissions") ? "PATCH" : "POST";
    assert.equal(change.path, path);
    assert.equal(change.method, method);
    assert.deepEqual(
      change.body,
      expected ?? {
        name: "Basic",
        code: "basic",
        currency: "NGN",
        price_monthly: 450000,
        price_annual: null,
        trial_days: 14,
        status: "draft",
        limits: { users: 2 },
        features: { ocr: true },
        description: null,
      },
    );
    const response = await call(path, { cookie: staff, ...change });
    assert.equal(response.status, 200);
    const [url, options] = network.mock.calls.at(-1).arguments;
    assert.equal(url.pathname, "/admin/v1/" + path);
    assert.equal(options.method, method);
    assert.deepEqual(JSON.parse(options.body), change.body);
  }
});
test("live overview, business and audit fields retain zero counts and human labels", () => {
  assert.deepEqual(
    businessMetrics({
      total: 5,
      active: 5,
      onboarding: 0,
      suspended: 0,
      new_this_week: 1,
    }),
    [
      ["Total Businesses", "5"],
      ["Active Businesses", "5"],
      ["New This Week", "1"],
      ["Onboarding", "0"],
      ["Suspended Businesses", "0"],
    ],
  );
  assert.equal(
    subscriptionStatus({ subscription_status: "trialing" }),
    "Trialing",
  );
  assert.equal(
    auditTarget({ target_type: "staff", target_label: "Example Admin" }),
    "Example Admin",
  );
  assert.deepEqual(growthRows([{ month: "2026-12", new_businesses: 3 }]), [
    { date: "2026-12", count: "3" },
  ]);
});
test("invalid status changes, unchecked transfers and protected role edits stay local", () => {
  const fields = new FormData();
  fields.set("reason", "short");
  assert.throws(() =>
    buildChange(
      { kind: "businesses", name: "Suspend Business", row: { id } },
      fields,
    ),
  );
  fields.set("reason", "Checked test");
  assert.throws(() =>
    buildChange(
      {
        kind: "payments",
        name: "Confirm Transfer",
        row: { id, status: "awaiting_transfer" },
      },
      fields,
    ),
  );
  fields.set("verified", "on");
  assert.throws(() =>
    buildChange(
      {
        kind: "payments",
        name: "Confirm Transfer",
        row: { id, status: "paid" },
      },
      fields,
    ),
  );
  assert.throws(() =>
    buildChange(
      {
        kind: "roles",
        name: "Edit Permissions",
        row: { id, name: "Platform Administrator", permissions: [] },
      },
      fields,
      { permissions: [{ key: "platform.audit.read" }] },
    ),
  );
});
test("staff invitation acceptance exchanges the token only on the admin route", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ next_step: "setup_totp" }),
  );
  const body = { token: "example-token", password: "only a fixture" };
  await call("auth/invitations/accept", { body });
  const [url, request] = network.mock.calls[0].arguments;
  assert.equal(url.pathname, "/admin/v1/auth/invitations/example-token/accept");
  assert.deepEqual(JSON.parse(request.body), { password: body.password });
  const credentials = {
    email: "fixture@example.test",
    password: body.password,
  };
  network.mock.mockImplementation(async () =>
    Response.json({ secret: "sample", qr_png: "fixture" }),
  );
  const setup = await call("auth/totp/setup", { body: credentials });
  assert.equal((await setup.json()).qr_png, "fixture");
  network.mock.mockImplementation(
    async () => new Response(null, { status: 204 }),
  );
  const enable = await call("auth/totp/enable", {
    body: { ...credentials, code: "000000" },
  });
  assert.equal(enable.status, 200);
  assert.deepEqual(JSON.parse(network.mock.calls.at(-1).arguments[1].body), {
    ...credentials,
    code: "000000",
  });
});
test("plan inputs use minor units, optional annual billing and bounded trials", () => {
  assert.equal(minor("1050.29"), 105029);
  assert.equal(minor("0.1"), 10);
  for (const bad of ["1.001", "-1", "1e10", ""])
    assert.throws(() => minor(bad));
  const fields = new FormData();
  for (const [key, value] of Object.entries({
    code: "basic",
    name: "Basic",
    currency: "ngn",
    monthly: "1.23",
    trial_days: "14",
    status: "draft",
  }))
    fields.set(key, value);
  const data = planBody(fields);
  assert.equal(data.price_annual, null);
  assert.equal(data.currency, "NGN");
  assert.equal(data.price_monthly, 123);
  fields.set("trial_days", "366");
  assert.throws(() => planBody(fields));
  assert.match(invoiceAmount({ amount: 105029, currency: "NGN" }), /1,050\.29/);
});
test("protected roles and settled transfers cannot be changed through the action menu", () => {
  assert.equal(protectedRole({ name: "Platform Administrator" }), true);
  assert.equal(protectedRole({ code: "platform_admin" }), true);
  assert.equal(
    canConfirm({ status: "paid", transfer_status: "claimed" }),
    false,
  );
  assert.equal(canConfirm({ status: "awaiting_transfer" }), true);
  assert.equal(canConfirm({ status: "draft" }), false);
  assert.deepEqual(growthRows([{ date: "2026-12-22", count: 0 }]), [
    { date: "2026-12-22", count: "0" },
  ]);
});

test("concurrent staff requests share a refresh and retry once", async (t) => {
  const { admin } = await import("../src/features/admin/client.ts");
  let count = 0;
  const seen = new Set();
  t.mock.method(globalThis, "fetch", async (path) => {
    if (path === "/admin/api/auth/refresh") {
      count++;
      return Response.json({});
    }
    if (!seen.has(path)) {
      seen.add(path);
      return Response.json({}, { status: 401 });
    }
    return Response.json({ ok: true });
  });
  const responses = await Promise.all(
    ["overview", "audit-logs", "businesses"].map((path) => admin(path)),
  );
  assert.equal(count, 1);
  assert.ok(responses.every((r) => r.ok));
});

import test, { afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import {
  destination,
  pendingAfterVerification,
  trialDaysRemaining,
} from "../src/features/auth/model.ts";
import { loadSessionAfterAuth } from "../src/features/auth/client.ts";
import {
  invitationStep,
  invitationNames,
} from "../src/features/auth/invitation.ts";

const require = createRequire(import.meta.url);
const { NextRequest } = require("next/server");
const ts = require("typescript");
const serverUrl = new URL("../src/features/auth/server.ts", import.meta.url);
const serverRequire = createRequire(serverUrl);
// Exercise the actual BFF using the repository's existing TypeScript compiler.
const code = ts.transpileModule(readFileSync(serverUrl, "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const module = { exports: {} };
new Function("require", "module", "exports", code)(
  (name) => serverRequire(name.startsWith("./") ? `${name}.ts` : name),
  module,
  module.exports,
);
const { handleAuth } = module.exports;
const emailStep = {
  email: "signup@example.test",
  phone: "+2348012345678",
  next_step: "verify_email",
  destination: "s***@example.test",
  resendAt: 123456,
};
const encode = (pending) =>
  Buffer.from(JSON.stringify(pending)).toString("base64url");
const decode = (value) =>
  JSON.parse(Buffer.from(value, "base64url").toString());
function request(
  action = "verify-code",
  pending = emailStep,
  input = { code: "123456" },
  extraCookie = "",
) {
  return new NextRequest(`http://localhost:3105/api/auth/${action}`, {
    method: action === "session" ? "GET" : "POST",
    headers: {
      host: "localhost:3105",
      origin: "http://localhost:3105",
      "content-type": "application/json",
      cookie: `${pending ? `coreone_pending=${encode(pending)}` : ""}; ${extraCookie}`,
    },
    ...(action === "session" ? {} : { body: JSON.stringify(input) }),
  });
}
afterEach(() => mock.restoreAll());

test("trial countdown rounds up partial days and ends at expiry", () => {
  const now = Date.parse("2026-12-23T10:00:00Z");
  assert.equal(trialDaysRemaining(Date.parse("2027-01-06T10:00:00Z"), now), 14);
  assert.equal(trialDaysRemaining(now + 1, now), 1);
  for (const end of [now, now - 1, undefined, NaN, Infinity])
    assert.equal(trialDaysRemaining(end, now), 0);
});

test("session scopes trial dates to eligible businesses in this membership", async () => {
  const previous = process.env.COREONE_TRIAL_ENDS;
  const future = "2099-01-01T00:00:00Z";
  const data = ["trial", "standard", "expired", "suspended", "invalid"].map(
    (id) => ({
      id,
      legal_name: id,
      status: id === "suspended" ? "suspended" : "active",
    }),
  );
  mock.method(globalThis, "fetch", async (url) =>
    Response.json(
      new URL(url).pathname === "/v1/me" ? { email_verified: true } : { data },
    ),
  );
  async function load() {
    const response = await handleAuth(
      request("session", null, {}, "coreone_access=test"),
      "session",
    );
    assert.equal(response.status, 200);
    return response.json();
  }
  try {
    process.env.COREONE_TRIAL_ENDS = JSON.stringify({
      trial: future,
      expired: "2000-01-01T00:00:00Z",
      suspended: future,
      other: future,
      invalid: "2099-02-31T00:00:00Z",
    });
    const session = await load();
    assert.deepEqual(
      session.organizations.map((o) => o.trialEndsAt),
      [Date.parse(future), undefined, undefined, undefined, undefined],
    );
    assert.ok(!JSON.stringify(session).includes("other"));
    for (const config of ["", "{", "[]", "null"]) {
      process.env.COREONE_TRIAL_ENDS = config;
      assert.deepEqual((await load()).organizations, data);
    }
  } finally {
    if (previous === undefined) delete process.env.COREONE_TRIAL_ENDS;
    else process.env.COREONE_TRIAL_ENDS = previous;
  }
});

const complete = {
  ...emailStep,
  next_step: "create_business",
  emailVerified: true,
  destination: undefined,
  resendAt: 0,
};
const session = {
  access_token: "test-only-token",
  expires_in: 900,
  next_step: "create_business",
  user: { email_verified: true, phone_verified: false },
};

const invite = {
  email: "invitee@example.test",
  full_name: "Ada Grace Okafor",
  inviter_name: "Team Admin",
  organization_name: "Test Ltd",
  role: { name: "Accountant" },
  expires_at: "2099-01-02T00:00:00Z",
};
const invitationRequest = (action, token = "a-test_token.123", cookie = "") =>
  handleAuth(request(action, null, { token }, cookie), action);

test("invitation preview validates tokens and sends no credentials upstream", async () => {
  const fetch = mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(new URL(url).pathname, "/v1/invitations/a-test_token.123");
    assert.equal(init.method, "GET");
    assert.equal(init.cache, "no-store");
    assert.equal(init.headers.Authorization, undefined);
    assert.equal(init.headers.Cookie, undefined);
    return Response.json({ ...invite, private_field: "omit" });
  });
  for (const token of [
    "",
    "..",
    "../me",
    "%2e%2e",
    "a?b",
    "a/b",
    "x".repeat(129),
  ]) {
    assert.equal(
      (await invitationRequest("preview-invitation", token)).status,
      404,
    );
  }
  const res = await invitationRequest(
    "preview-invitation",
    undefined,
    "coreone_access=test",
  );
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await res.json(), invite);
  assert.equal(fetch.mock.callCount(), 1);
});

test("invitation errors preserve closed states without returning the upstream token", async () => {
  let status = 404;
  mock.method(globalThis, "fetch", async () =>
    Response.json(
      status === 200
        ? { ...invite, expires_at: "2020-01-02T00:00:00Z" }
        : { instance: "/v1/invitations/a-test_token.123" },
      { status },
    ),
  );
  for (status of [404, 409, 410, 429, 500, 200]) {
    const res = await invitationRequest("preview-invitation");
    assert.equal(
      res.status,
      status === 200 ? 410 : status === 500 ? 502 : status,
    );
    assert.doesNotMatch(await res.text(), /a-test_token/);
  }
});

test("acceptance requires an explicit same-origin request and a matching verified session", async () => {
  const action = "accept-invitation";
  const cookie = "coreone_access=test";
  let identity = { email: "other@example.test", email_verified: true };
  let accepted = 0;
  mock.method(globalThis, "fetch", async (url, init) => {
    const path = new URL(url).pathname;
    if (path === "/v1/invitations/a-test_token.123")
      return Response.json(invite);
    assert.equal(init.headers.Authorization, "Bearer test");
    if (path === "/v1/me") return Response.json(identity);
    assert.equal(path, "/v1/invitations/a-test_token.123/accept");
    assert.equal(init.method, "POST");
    assert.equal(init.body, undefined);
    accepted++;
    return Response.json({ id: "joined", legal_name: "Test Ltd" });
  });
  const foreign = request(action, null, { token: "a-test_token.123" }, cookie);
  foreign.headers.set("origin", "https://other.example");
  assert.equal((await handleAuth(foreign, action)).status, 403);
  assert.equal((await invitationRequest(action)).status, 401);
  assert.equal(
    (await invitationRequest(action, undefined, cookie)).status,
    403,
  );
  identity = { email: invite.email, email_verified: false };
  assert.equal(
    (await invitationRequest(action, undefined, cookie)).status,
    403,
  );
  assert.equal(accepted, 0);
  identity = { email: invite.email.toUpperCase(), email_verified: true };
  const res = await invitationRequest(action, undefined, cookie);
  assert.deepEqual(await res.json(), { organizationId: "joined" });
  assert.equal(accepted, 1);
});

test("invited accounts return to acceptance after email verification or sign-in", () => {
  const step = (snapshot, path) => invitationStep(snapshot, invite.email, path);
  assert.deepEqual(invitationNames(invite.full_name), {
    first: "Ada",
    last: "Grace Okafor",
  });
  assert.equal(step({}), "setup");
  assert.equal(step({}, "/sign-in"), "sign-in");
  assert.equal(step({ totp: true }, "/sign-in/totp"), "totp");
  assert.equal(step({ pending: { email: invite.email } }), "verify");
  assert.equal(
    step({ user: { email: invite.email, email_verified: false } }),
    "verify",
  );
  assert.equal(
    step({ user: { email: "other@example.test", email_verified: true } }),
    "different-account",
  );
  assert.equal(
    step(
      {
        user: { email: invite.email, email_verified: true },
        next_step: "create_business",
      },
      "/onboarding/account-type",
    ),
    "accept",
  );
});

test("email alone completes verification; phone status is not required", () => {
  assert.equal(
    pendingAfterVerification(emailStep, {
      email_verified: true,
      phone_verified: false,
    }),
    null,
  );
  assert.equal(
    pendingAfterVerification(emailStep, { email_verified: true }),
    null,
  );
  assert.equal(
    pendingAfterVerification(emailStep, {
      email_verified: false,
      phone_verified: true,
    }).next_step,
    "verify_email",
  );
  assert.throws(
    () => pendingAfterVerification(emailStep, { phone_verified: true }),
    /did not confirm/,
  );
  assert.equal(
    destination({ user: session.user, next_step: "create_business" }),
    "/onboarding/account-type",
  );
  assert.equal(
    destination({ user: session.user, next_step: "dashboard" }),
    "/dashboard",
  );
  assert.equal(
    destination({ user: { email_verified: false, phone_verified: true } }),
    "/onboarding/verify",
  );
});

test("email verification starts a genuine HttpOnly session without requiring phone verification", async () => {
  let calls = 0;
  mock.method(globalThis, "fetch", async (url, options) => {
    calls++;
    assert.equal(new URL(url).pathname, "/v1/auth/otp/verify");
    assert.deepEqual(JSON.parse(options.body), {
      email: emailStep.email,
      purpose: "verify_email",
      code: "123456",
    });
    return Response.json(
      { email_verified: true, phone_verified: false, session },
      {
        headers: {
          "set-cookie":
            "coreone_refresh=test-only-refresh; Path=/; HttpOnly; Max-Age=1000",
        },
      },
    );
  });
  const result = await handleAuth(request(), "verify-code");
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { ok: true });
  assert.equal(result.cookies.get("coreone_access").value, "test-only-token");
  assert.equal(
    result.cookies.get("coreone_refresh").value,
    "test-only-refresh",
  );
  assert.equal(result.cookies.get("coreone_pending").value, "");
  assert.match(result.headers.get("set-cookie"), /HttpOnly/i);
  assert.match(result.headers.get("set-cookie"), /Path=\/api\/auth/i);
  assert.equal(calls, 1);
});

test("the legacy backend's missing session shows verified recovery, never SMS or fabricated authentication", async () => {
  mock.method(globalThis, "fetch", async () =>
    Response.json({
      email_verified: true,
      phone_verified: false,
      next_step: "verify_phone",
    }),
  );
  const result = await handleAuth(request(), "verify-code");
  assert.equal(result.status, 200);
  const body = await result.json();
  assert.equal(body.pending.emailVerified, true);
  assert.equal(body.pending.next_step, "create_business");
  assert.equal(body.pending.destination, undefined);
  assert.equal(result.cookies.get("coreone_access"), undefined);
  assert.deepEqual(
    decode(result.cookies.get("coreone_pending").value),
    body.pending,
  );
  const loaded = await handleAuth(request("session", body.pending), "session");
  assert.equal((await loaded.json()).pending.emailVerified, true);
  globalThis.fetch.mock.restore();
  mock.method(globalThis, "fetch", async () => {
    throw Error("Must not refetch after accepted verification");
  });
  assert.deepEqual(await loadSessionAfterAuth("verify-code", body), {
    pending: body.pending,
  });
});

test("resend and resume can only send email codes, including manipulated phone-purpose input", async () => {
  mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(new URL(url).pathname, "/v1/auth/otp/send");
    assert.equal(JSON.parse(options.body).purpose, "verify_email");
    return Response.json({
      destination: "new***@example.test",
      resend_available_in: 60,
    });
  });
  let result = await handleAuth(request("send-code"), "send-code");
  assert.equal(result.status, 200);
  assert.equal(
    decode(result.cookies.get("coreone_pending").value).next_step,
    "verify_email",
  );
  result = await handleAuth(
    request("resume", complete, {
      email: "new@example.test",
      purpose: "verify_phone",
    }),
    "resume",
  );
  const pending = decode(result.cookies.get("coreone_pending").value);
  assert.equal(pending.email, "new@example.test");
  assert.equal(pending.emailVerified, undefined);
  assert.equal(pending.next_step, "verify_email");
});

test("old SMS pending cookies migrate to email-verified recovery without a network call", async () => {
  mock.method(globalThis, "fetch", async () => {
    throw Error("No SMS requests");
  });
  const legacy = {
    ...emailStep,
    next_step: "verify_phone",
    destination: "+234***5678",
  };
  const loaded = await handleAuth(request("session", legacy), "session");
  const body = await loaded.json();
  assert.equal(body.pending.emailVerified, true);
  assert.equal(body.pending.destination, undefined);
  for (const action of ["send-code", "verify-code"])
    assert.equal(
      (await handleAuth(request(action, legacy), action)).status,
      409,
    );
  assert.equal(
    (await handleAuth(request("change-phone", legacy), "change-phone")).status,
    410,
  );
});

test("invalid OTP and malformed responses never complete verification", async () => {
  mock.method(globalThis, "fetch", async () =>
    Response.json({ code: "auth.otp_invalid" }, { status: 422 }),
  );
  let result = await handleAuth(request(), "verify-code");
  assert.equal(result.status, 422);
  assert.equal(result.cookies.getAll().length, 0);
  globalThis.fetch.mock.restore();
  mock.method(globalThis, "fetch", async () =>
    Response.json({ next_step: "create_business" }),
  );
  result = await handleAuth(request(), "verify-code");
  assert.equal(result.status, 502);
  assert.equal(result.cookies.getAll().length, 0);
});

test("an unverified email or invalid session cannot create authenticated cookies", async () => {
  let data = { email_verified: false, session };
  mock.method(globalThis, "fetch", async () => Response.json(data));
  let result = await handleAuth(request(), "verify-code");
  assert.equal(result.cookies.get("coreone_access"), undefined);
  assert.equal((await result.json()).pending.next_step, "verify_email");
  for (const invalid of [
    {},
    { access_token: "" },
    { access_token: "test-only-token", user: { email_verified: false } },
  ]) {
    data = { email_verified: true, session: invalid };
    result = await handleAuth(request(), "verify-code");
    assert.equal(result.status, 502);
    assert.equal(result.cookies.get("coreone_access"), undefined);
  }
});

test("successful completion still checks the authenticated session before business setup", async () => {
  const snapshot = { user: session.user, next_step: "create_business" };
  mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url, "/api/auth/session");
    return Response.json(snapshot);
  });
  assert.deepEqual(
    await loadSessionAfterAuth("verify-code", { ok: true }),
    snapshot,
  );
  assert.deepEqual(
    await loadSessionAfterAuth("verify-code", {
      pending: { ...emailStep, next_step: "create_business" },
    }),
    snapshot,
  );
});

test("signup always starts with email verification", async () => {
  mock.method(globalThis, "fetch", async (url) => {
    assert.equal(new URL(url).pathname, "/v1/auth/signup");
    return Response.json({
      email: emailStep.email,
      phone: emailStep.phone,
      next_step: "verify_phone",
      resend_available_in: 60,
    });
  });
  const result = await handleAuth(
    request("signup", null, {
      first_name: "Ada",
      last_name: "Obi",
      email: emailStep.email,
      phone: emailStep.phone,
      password: "StrongPass1!",
      accept_terms: true,
    }),
    "signup",
  );
  assert.equal(result.status, 200);
  assert.equal(
    decode(result.cookies.get("coreone_pending").value).next_step,
    "verify_email",
  );
});

test("business creation authorizes email-verified users even when phone is unverified", async () => {
  const values = {
    legal_name: "Example Limited",
    industry: "tech",
    business_structure: "company",
    owner_role: "owner",
    employee_range: "small",
    goals: [],
  };
  const options = {
    industries: [{ value: "tech" }],
    business_structures: [{ value: "company" }],
    owner_roles: [{ value: "owner" }],
    employee_ranges: [{ value: "small" }],
    goals: [],
  };
  let created = false;
  mock.method(globalThis, "fetch", async (url, init) => {
    const path = new URL(url).pathname;
    if (path === "/v1/me") return Response.json(session.user);
    if (path === "/v1/onboarding/options") return Response.json(options);
    if (path === "/v1/orgs" && init.method === "GET")
      return Response.json({ data: [] });
    assert.equal(path, "/v1/orgs");
    assert.equal(init.method, "POST");
    assert.equal(init.headers.Authorization, "Bearer test-only-token");
    assert.deepEqual(JSON.parse(init.body), values);
    created = true;
    return Response.json({ id: "test-business" }, { status: 201 });
  });
  const result = await handleAuth(
    request("create-business", null, values, "coreone_access=test-only-token"),
    "create-business",
  );
  assert.equal(result.status, 200);
  assert.equal(created, true);
});

test("business creation still rejects missing authentication and unverified email", async () => {
  mock.method(globalThis, "fetch", async () =>
    Response.json({ email_verified: false, phone_verified: true }),
  );
  assert.equal(
    (await handleAuth(request("create-business", null), "create-business"))
      .status,
    401,
  );
  assert.equal(
    (
      await handleAuth(
        request("create-business", null, {}, "coreone_access=test-only-token"),
        "create-business",
      )
    ).status,
    403,
  );
});

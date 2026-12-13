import test, { afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { destination, pendingAfterVerification } from "../src/features/auth/model.ts";
import { loadSessionAfterAuth } from "../src/features/auth/client.ts";

const require = createRequire(import.meta.url);
const { NextRequest } = require("next/server");
const ts = require("typescript");
const serverUrl = new URL("../src/features/auth/server.ts", import.meta.url);
const serverRequire = createRequire(serverUrl);
// Exercise the actual BFF using the repository's existing TypeScript compiler.
const code = ts.transpileModule(readFileSync(serverUrl, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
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
const encode = (pending) => Buffer.from(JSON.stringify(pending)).toString("base64url");
const decode = (value) => JSON.parse(Buffer.from(value, "base64url").toString());
function request(action = "verify-code", pending = emailStep) {
  return new NextRequest(`http://localhost:3105/api/auth/${action}`, {
    method: action === "session" ? "GET" : "POST",
    headers: {
      host: "localhost:3105",
      origin: "http://localhost:3105",
      "content-type": "application/json",
      cookie: `coreone_pending=${encode(pending)}`,
    },
    ...(action === "session" ? {} : { body: JSON.stringify({ code: "123456" }) }),
  });
}
afterEach(() => mock.restoreAll());

test("accepted email verification advances by verified flags and clears the email destination", () => {
  const next = pendingAfterVerification(emailStep, { email_verified: true, phone_verified: false, next_step: "verify_email" });
  assert.deepEqual(next, { ...emailStep, next_step: "verify_phone", destination: undefined, resendAt: 0 });
  assert.equal(pendingAfterVerification(emailStep, { email_verified: false, phone_verified: true }).next_step, "verify_email");
  assert.equal(pendingAfterVerification(emailStep, { email_verified: true, phone_verified: true }), null);
  assert.throws(() => pendingAfterVerification(emailStep, { next_step: "verify_phone" }), /did not confirm/);
});

test("email OTP response immediately supplies the phone step and persists it for reload", async () => {
  let calls = 0;
  mock.method(globalThis, "fetch", async (url, options) => {
    calls++;
    assert.equal(new URL(url).pathname, "/v1/auth/otp/verify");
    assert.deepEqual(JSON.parse(options.body), { email: emailStep.email, purpose: "verify_email", code: "123456" });
    return Response.json({ email_verified: true, phone_verified: false, next_step: "verify_phone" });
  });
  const result = await handleAuth(request(), "verify-code");
  assert.equal(result.status, 200);
  const body = await result.json();
  assert.equal(body.pending.next_step, "verify_phone");
  assert.equal(body.pending.phone, emailStep.phone);
  assert.equal(body.pending.destination, undefined);
  assert.equal(body.pending.resendAt, 0);
  const cookie = result.cookies.get("coreone_pending");
  assert.deepEqual(decode(cookie.value), body.pending);
  assert.match(result.headers.get("set-cookie"), /HttpOnly/i);
  assert.match(result.headers.get("set-cookie"), /Path=\/api\/auth/i);
  assert.equal(result.cookies.get("coreone_access"), undefined);
  assert.equal(result.headers.get("cache-control"), "no-store");
  const loaded = await handleAuth(request("session", body.pending), "session");
  assert.equal((await loaded.json()).pending.next_step, "verify_phone");
  assert.equal(calls, 1);
});

test("the accepted phone step is available without a follow-up request that could stall or restore the email step", async () => {
  mock.method(globalThis, "fetch", async () => { throw Error("Session network unavailable"); });
  const pending = pendingAfterVerification(emailStep, { email_verified: true, phone_verified: false });
  assert.deepEqual(await loadSessionAfterAuth("verify-code", { pending }), { pending });
});

test("resending after email verification requests a phone code", async () => {
  const pending = pendingAfterVerification(emailStep, { email_verified: true, phone_verified: false });
  mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(new URL(url).pathname, "/v1/auth/otp/send");
    assert.deepEqual(JSON.parse(options.body), { email: emailStep.email, purpose: "verify_phone" });
    return Response.json({ destination: "+234***5678", retry_after_seconds: 60 });
  });
  const result = await handleAuth(request("send-code", pending), "send-code");
  assert.equal(result.status, 200);
  assert.equal(decode(result.cookies.get("coreone_pending").value).next_step, "verify_phone");
});

test("invalid OTP and malformed verification responses cannot advance or create session cookies", async () => {
  mock.method(globalThis, "fetch", async () => Response.json({ code: "auth.otp_invalid" }, { status: 422 }));
  let result = await handleAuth(request(), "verify-code");
  assert.equal(result.status, 422);
  assert.equal(result.cookies.getAll().length, 0);
  assert.match((await result.json()).message, /incorrect/);
  globalThis.fetch.mock.restore();
  mock.method(globalThis, "fetch", async () => Response.json({ next_step: "verify_phone" }));
  result = await handleAuth(request(), "verify-code");
  assert.equal(result.status, 502);
  assert.equal(result.cookies.getAll().length, 0);
});

test("partial verification cannot start a session even if an unexpected session is returned", async () => {
  mock.method(globalThis, "fetch", async () => Response.json({ email_verified: true, phone_verified: false, next_step: "verify_phone", session: { access_token: "test-only-token" } }));
  const result = await handleAuth(request(), "verify-code");
  assert.equal(result.status, 200);
  assert.equal(result.cookies.get("coreone_access"), undefined);
  assert.equal((await result.json()).session, undefined);
});

test("phone OTP starts a session only when both channels are verified, without exposing credentials", async () => {
  const pending = { ...emailStep, next_step: "verify_phone" };
  mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(JSON.parse(options.body).purpose, "verify_phone");
    return Response.json({ email_verified: true, phone_verified: true, next_step: "create_business", session: { access_token: "test-only-token", expires_in: 900, next_step: "create_business", user: { email_verified: true, phone_verified: true } } }, { headers: { "set-cookie": "coreone_refresh=test-only-refresh; Path=/; HttpOnly; Max-Age=1000" } });
  });
  const result = await handleAuth(request("verify-code", pending), "verify-code");
  assert.equal(result.status, 200);
  assert.equal(result.cookies.get("coreone_access").value, "test-only-token");
  assert.equal(result.cookies.get("coreone_refresh").value, "test-only-refresh");
  assert.equal(result.cookies.get("coreone_pending").value, "");
  assert.deepEqual(await result.json(), { ok: true });
});

test("completion still loads the authenticated business destination and never trusts an unauthenticated pending completion", async () => {
  let calls = 0;
  const snapshot = { user: { email_verified: true, phone_verified: true }, next_step: "create_business" };
  mock.method(globalThis, "fetch", async (url) => { calls++; assert.equal(url, "/api/auth/session"); return Response.json(snapshot); });
  assert.deepEqual(await loadSessionAfterAuth("verify-code", { ok: true }), snapshot);
  assert.equal(destination(snapshot), "/onboarding/account-type");
  assert.deepEqual(await loadSessionAfterAuth("verify-code", { pending: { ...emailStep, next_step: "create_business" } }), snapshot);
  assert.equal(calls, 2);
});

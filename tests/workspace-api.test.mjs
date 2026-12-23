import test from "node:test";
import assert from "node:assert/strict";
import {
  toMinor,
  formatMoney,
  journalInputErrors,
  workspaceRoute,
  uploadCompletionPath,
  validMoneyTree,
  isLiveWorkspacePath,
} from "../src/features/workspace/model.ts";
test("API money uses integer minor units and rejects imprecise inputs", () => {
  assert.equal(toMinor("1075.01"), 107501);
  assert.equal(toMinor("0.29"), 29);
  assert.match(formatMoney({ amount: 107500, currency: "NGN" }), /1,075/);
  for (const value of ["1.005", "1e5", "-1", "NaN", "9007199254740992"])
    assert.throws(() => toMinor(value));
  assert.equal(
    validMoneyTree({ balance: { amount: 9007199254740992, currency: "NGN" } }),
    false,
  );
});
test("journal drafts may be unbalanced but posting must balance without negative or fractional minor units", () => {
  const draft = {
    entry_date: "2026-11-29",
    title: "Adjustment",
    memo: "",
    lines: [{ account_id: "one", description: "", debit: 100, credit: 0 }],
  };
  assert.equal(journalInputErrors(draft), "");
  assert.match(journalInputErrors(draft, true), /equal/);
  assert.equal(
    journalInputErrors(
      {
        ...draft,
        lines: [
          ...draft.lines,
          { account_id: "two", description: "", debit: 0, credit: 100 },
        ],
      },
      true,
    ),
    "",
  );
  assert.match(
    journalInputErrors({
      ...draft,
      lines: [
        { ...draft.lines[0], debit: Number.MAX_SAFE_INTEGER },
        { ...draft.lines[0], debit: Number.MAX_SAFE_INTEGER },
      ],
    }),
    /precision/,
  );
  assert.match(
    journalInputErrors({
      ...draft,
      lines: [{ ...draft.lines[0], debit: 1.5 }],
    }),
    /valid/,
  );
});
test("same-origin proxy only exposes supported methods and paths", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  assert.equal(
    workspaceRoute(["orgs", id, "journals"], "POST"),
    `/v1/orgs/${id}/journals`,
  );
  assert.equal(
    workspaceRoute(["me", "totp", "setup"], "POST"),
    "/v1/me/totp/setup",
  );
  assert.equal(workspaceRoute(["me", "totp", "other"], "POST"), null);
  assert.equal(workspaceRoute(["orgs", id, "roles"], "POST"), null);
  assert.equal(workspaceRoute(["https:", "evil.test"], "GET"), null);
  assert.equal(workspaceRoute(["orgs", id, "accounts"], "DELETE"), null);
});
test("administration limits team changes and keeps audit history read-only", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const route = (path, method) =>
    workspaceRoute(["orgs", id, ...path.split("/")], method);
  for (const [path, method] of [
    ["members", "GET"],
    ["roles", "GET"],
    ["invitations", "GET"],
    ["invitations", "POST"],
    [`members/${id}`, "PATCH"],
    [`invitations/${id}`, "DELETE"],
    ["audit-logs", "GET"],
    ["audit-logs/42", "GET"],
  ])
    assert.equal(route(path, method), `/v1/orgs/${id}/${path}`);
  for (const [path, method] of [
    ["members", "POST"],
    [`members/${id}`, "DELETE"],
    [`roles/${id}`, "PATCH"],
    ["members/me", "PATCH"],
    ["invitations/42", "DELETE"],
    ["audit-logs", "POST"],
    ["audit-logs/42", "DELETE"],
    ["audit-logs/-1", "GET"],
    ["audit-logs/../roles", "GET"],
  ])
    assert.equal(route(path, method), null);
  assert(isLiveWorkspacePath("/dashboard/administration/teams"));
  assert(isLiveWorkspacePath("/dashboard/administration/audit-logs"));
});
test("live labels identify connected pages and keep unsupported financial screens in demo mode", () => {
  assert(isLiveWorkspacePath("/dashboard/reporting/trial-balance"));
  assert(isLiveWorkspacePath("/dashboard/settings/security"));
  assert(isLiveWorkspacePath("/dashboard/invoicing"));
  assert(isLiveWorkspacePath("/dashboard/expenses/transactions"));
  assert(isLiveWorkspacePath("/dashboard/reporting/payables"));
  assert(!isLiveWorkspacePath("/dashboard/bank-transactions"));
  assert(!isLiveWorkspacePath("/dashboard/reporting/profit-loss"));
});

test("commerce proxy accepts exact document actions and keeps unrelated writes inaccessible", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  for (const [parts, method] of [
    [["contacts", id], "PATCH"],
    [["invoices", id, "send"], "POST"],
    [["invoices", id, "pdf"], "GET"],
    [["bills", id, "approve"], "POST"],
    [["expenses", id, "void"], "POST"],
    [["payments", id, "void"], "POST"],
    [["payout-account"], "PUT"],
    [["reports", "ar-aging"], "GET"],
    [["uploads", id, "complete"], "POST"],
  ])
    assert.equal(
      workspaceRoute(["orgs", id, ...parts], method),
      `/v1/orgs/${id}/${parts.join("/")}`,
    );
  for (const [parts, method] of [
    [["invoices", id, "pay"], "POST"],
    [["invoices", id, "pdf"], "POST"],
    [["bills", id, "approve"], "GET"],
    [["payout-account"], "DELETE"],
    [["uploads", "../other", "complete"], "POST"],
  ])
    assert.equal(workspaceRoute(["orgs", id, ...parts], method), null);
  assert.equal(workspaceRoute(["banks"], "GET"), "/v1/banks");
  assert.equal(workspaceRoute(["banks"], "POST"), null);
});

test("upload completion preserves opaque tokens as one segment and keeps attachment IDs UUID-only", () => {
  const org = "11111111-1111-4111-8111-111111111111";
  const route = (token, method = "POST") =>
    workspaceRoute(["orgs", org, "uploads", token, "complete"], method);
  const token = "signed.part-2_file+/value==";
  const path = `orgs/${org}/uploads/signed.part-2_file%2B%2Fvalue%3D%3D/complete`;
  assert.equal(uploadCompletionPath(org, token), path);
  assert.equal(route(token), `/v1/${path}`);
  assert.equal(route(token, "GET"), null);
  assert.equal(
    route("x".repeat(1000)),
    `/v1/orgs/${org}/uploads/${"x".repeat(1000)}/complete`,
  );
  for (const invalid of ["", ".", "..", "a/../b", "a\\b", "x".repeat(1001)])
    assert.equal(route(invalid), null);
  assert.equal(
    workspaceRoute(["orgs", org, "attachments", token], "GET"),
    null,
  );
  assert.equal(
    workspaceRoute(["orgs", org, "attachments", org], "GET"),
    `/v1/orgs/${org}/attachments/${org}`,
  );
});

test("checkout and attachment links reject executable, credential-bearing and insecure destinations", async () => {
  const { safeLink } = await import("../src/features/workspace/model.ts");
  assert.equal(
    safeLink("https://checkout.example.test/pay?ref=1"),
    "https://checkout.example.test/pay?ref=1",
  );
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,test",
    "http://checkout.example.test/pay",
    "https://user:secret@example.test/pay",
    "//example.test/pay",
    "/relative",
  ])
    assert.equal(safeLink(url), undefined);
  assert.equal(
    safeLink("http://127.0.0.1:8796/file"),
    "http://127.0.0.1:8796/file",
  );
});
test("document quantities reject zero, exponent notation and unsupported precision", async () => {
  const { validQuantity } = await import("../src/features/workspace/model.ts");
  for (const q of ["1", "0.0001", "9999999999.9999"]) assert(validQuantity(q));
  for (const q of ["0", "-1", "1e2", "0.00001", "10000000000", "NaN", "1."])
    assert(!validQuantity(q));
});

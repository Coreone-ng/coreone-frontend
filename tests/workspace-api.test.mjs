import test from "node:test";
import assert from "node:assert/strict";
import {
  toMinor,
  formatMoney,
  journalInputErrors,
  workspaceRoute,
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
  assert.equal(workspaceRoute(["orgs", id, "invitations"], "POST"), null);
  assert.equal(workspaceRoute(["https:", "evil.test"], "GET"), null);
  assert.equal(workspaceRoute(["orgs", id, "accounts"], "DELETE"), null);
});
test("live labels identify connected pages and keep unsupported financial screens in demo mode", () => {
  assert(isLiveWorkspacePath("/dashboard/reporting/trial-balance"));
  assert(isLiveWorkspacePath("/dashboard/settings/security"));
  assert(!isLiveWorkspacePath("/dashboard/invoicing"));
  assert(!isLiveWorkspacePath("/dashboard/reporting/profit-loss"));
});

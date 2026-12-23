import test from "node:test";
import assert from "node:assert/strict";
import {
  createRecords,
  filterRows,
  planTransactions,
  changeRecord,
  sections,
  navigation,
  href,
} from "../src/features/admin/model.ts";

test("plan report periods select transactions relative to the sample date", () => {
  const { payments } = createRecords();
  assert.deepEqual(planTransactions(payments, 3), payments.slice(0, 1));
  assert.deepEqual(planTransactions(payments, 2), payments.slice(0, 7));
  assert.deepEqual(planTransactions(payments, 1), payments);
  assert.deepEqual(planTransactions(payments, 0), payments);
});

test("admin navigation covers each isolated preview route", () => {
  const pages = navigation.flatMap((group) => group.pages);
  assert.deepEqual(pages.toSorted(), Object.keys(sections).sort());
  for (const page of pages) assert.match(href(page), /^\/admin(\/|$)/);
});
test("approving a device updates only preview data, records activity, and resets on a fresh preview", () => {
  const data = createRecords();
  const device = data.devices[0];
  const next = changeRecord(
    data,
    "devices",
    { ...device, status: "Approved" },
    "Approve",
    "",
    "2026-12-23",
  );
  assert.equal(device.status, "Pending");
  assert.equal(next.devices[0].status, "Approved");
  assert.equal(next.audit.length, data.audit.length + 1);
  assert.equal(next.audit[0].target, device.user);
  assert.deepEqual(createRecords(), data);
});
test("directory filtering combines search, options and status", () => {
  const data = createRecords();
  assert.equal(
    filterRows(data.businesses, " DREAM ", {
      status: "Active",
      plan: "Starter",
    }).length,
    1,
  );
  assert.equal(
    filterRows(data.businesses, " DREAM ", { status: "Suspended" }).length,
    0,
  );
  assert.equal(
    filterRows(data.regions, "", { services: "Expenses" }).length,
    2,
  );
  const member = {
    name: "Example",
    id: "new",
    email: "demo@example.test",
    date: "2026-12-23",
    status: "Pending Invite",
  };
  const next = changeRecord(
    data,
    "administration",
    member,
    "Invite Team Member",
    "",
    "2026-12-23",
  );
  assert.deepEqual(
    filterRows(next.administration, "demo@example.test", {
      status: "Pending Invite",
    }),
    [member],
  );
});

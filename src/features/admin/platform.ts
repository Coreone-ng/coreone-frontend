import type { Json } from "./client";
export const record = (value: unknown): Json =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Json)
    : {};
export const list = (value: unknown): Json[] =>
  Array.isArray(value) ? value.map(record) : [];
export function text(row: Json, ...keys: string[]) {
  for (const key of keys) {
    const value = key
      .split(".")
      .reduce<unknown>((obj, k) => record(obj)[k], row);
    if (
      typeof value === "number" ||
      (typeof value === "string" && value.trim())
    )
      return String(value);
  }
  return "";
}
export const label = (value: string) =>
  value.replace(/[_-]+/g, " ").replace(/\b\w/g, (x) => x.toUpperCase());
export const dateOf = (row: Json) =>
  text(
    row,
    "created_at",
    "registered_at",
    "issued_at",
    "occurred_at",
    "date",
    "timestamp",
  ).slice(0, 10);
export function currency(amount: unknown, unit = "NGN") {
  if (
    amount == null ||
    amount === "" ||
    !Number.isSafeInteger(Number(amount)) ||
    !/^[A-Z]{3}$/.test(unit)
  )
    return "—";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: unit,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) / 100);
}
export function minor(input: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(input))
    throw Error("Enter a non-negative price with at most two decimal places.");
  const [whole, fraction = ""] = input.split(".");
  const result = Number(whole + fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(result)) throw Error("Price is too large.");
  return result;
}
export function planBody(fields: FormData) {
  const value = (key: string) => String(fields.get(key) ?? "").trim();
  const body: Json = {
    name: value("name"),
    code: value("code"),
    currency: value("currency").toUpperCase(),
    description: value("description") || null,
    status: value("status"),
    price_monthly: minor(value("monthly")),
    price_annual: value("annual") ? minor(value("annual")) : null,
    trial_days: Number(value("trial_days")),
  };
  if (
    !body.name ||
    !/^[a-z0-9][a-z0-9_-]{1,49}$/.test(value("code")) ||
    !/^[a-zA-Z]{3}$/.test(value("currency"))
  )
    throw Error("Check the name, plan code and currency.");
  if (
    !value("trial_days") ||
    !Number.isInteger(body.trial_days) ||
    Number(body.trial_days) < 0 ||
    Number(body.trial_days) > 365
  )
    throw Error("Enter a trial length from 0 to 365 days.");
  for (const key of ["features", "limits"]) {
    try {
      const obj = JSON.parse(value(key) || "{}");
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw Error();
      body[key] = obj;
    } catch {
      throw Error("Enter a valid JSON object for " + key + ".");
    }
  }
  return body;
}
export const businessName = (row: Json) =>
  text(
    row,
    "business_name",
    "business.name",
    "organization_name",
    "org_name",
    "display_name",
    "legal_name",
    "name",
  );
export const planName = (row: Json) =>
  text(
    row,
    "plan_name",
    "plan.name",
    "plan_code",
    "plan",
    "subscription.plan_name",
    "subscription.plan_code",
  );
export const subscriptionStatus = (row: Json) =>
  label(text(row, "subscription_status", "subscription.status"));
export const auditTarget = (row: Json) =>
  text(
    row,
    "target_label",
    "target",
    "target_type",
    "resource_type",
    "entity_type",
  );
export function businessMetrics(value: unknown) {
  const counts = record(value);
  const fields = [
    ["total", "Total Businesses"],
    ["active", "Active Businesses"],
    ["new_this_week", "New This Week"],
    ["onboarding", "Onboarding"],
    ["suspended", "Suspended Businesses"],
  ];
  return fields.flatMap(([key, title]) =>
    typeof counts[key] === "number" ? [[title, String(counts[key])]] : [],
  );
}
export const roleName = (row: Json) =>
  text(row, "role_name", "role.name", "role", "role_code");
export const paymentStatus = (row: Json) =>
  text(row, "status", "invoice_status", "payment_status", "state");
export const invoiceAmount = (row: Json) =>
  currency(
    text(
      row,
      "amount.amount",
      "total.amount",
      "amount",
      "total_amount",
      "amount_due",
      "total_due",
      "total",
      "amount_minor",
    ),
    text(row, "currency", "amount.currency", "total.currency") || "NGN",
  );
export function canConfirm(row: Json) {
  const status = paymentStatus(row).toLowerCase();
  const transfer = text(
    row,
    "transfer_status",
    "transfer.status",
    "bank_transfer_status",
    "claim_status",
  ).toLowerCase();
  if (
    ["paid", "void", "cancelled", "canceled", "expired", "refunded"].includes(
      status,
    ) ||
    ["confirmed", "rejected"].includes(transfer)
  )
    return false;
  return (
    [
      "awaiting_transfer",
      "transfer_claimed",
      "awaiting_confirmation",
      "pending_confirmation",
      "awaiting_transfer_confirmation",
      "transfer_pending",
      "pending_verification",
    ].includes(status) ||
    ["claimed", "pending", "awaiting_confirmation"].includes(transfer) ||
    !!row.transfer_claimed_at
  );
}
export function permissions(value: unknown) {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .map((v) =>
          typeof v === "string"
            ? v
            : text(record(v), "code", "key", "permission", "name"),
        )
        .filter(Boolean),
    ),
  ];
}
export function protectedRole(row: Json) {
  return [row.name, row.code, row.slug, row.role].some(
    (name) =>
      typeof name === "string" && /^platform[ _-]admin(istrator)?$/i.test(name),
  );
}
export function growthRows(value: unknown) {
  return list(value)
    .map((row) => ({
      date: text(
        row,
        "date",
        "day",
        "month",
        "period",
        "bucket",
        "created_at",
      ).slice(0, 10),
      count: text(
        row,
        "count",
        "signups",
        "businesses",
        "new_businesses",
        "registrations",
        "total",
        "value",
      ),
    }))
    .filter(
      (item) =>
        item.date && item.count !== "" && Number.isFinite(Number(item.count)),
    );
}

export type Action = { kind: string; name: string; row: Json };
export function buildChange(
  { kind, name, row }: Action,
  fields: FormData,
  catalog: Json = {},
): { method: "POST" | "PATCH"; path: string; body: Json } {
  const value = (key: string) => String(fields.get(key) ?? "").trim();
  const id = text(row, "id");
  if (kind === "settings" && (name === "Add Plan" || name === "Edit Plan")) {
    if (name === "Edit Plan" && !id) throw Error("Missing plan ID.");
    return {
      path: id ? "plans/" + id : "plans",
      method: id ? "PATCH" : "POST",
      body: planBody(fields),
    };
  }
  if (kind === "administration" && name === "Invite Team Member") {
    if (!value("role_id") || !value("full_name") || !value("email"))
      throw Error("Enter a name, email and role.");
    return {
      path: "staff",
      method: "POST",
      body: {
        email: value("email"),
        full_name: value("full_name"),
        role_id: value("role_id"),
        job_title: value("job_title") || null,
      },
    };
  }
  if (!id) throw Error("Missing record ID.");
  if (kind === "payments" || kind === "businesses") {
    const reason = value("reason");
    if (reason.length < 8 || reason.length > 1000)
      throw Error("Enter a reason of 8 to 1,000 characters.");
    if (kind === "payments" && name === "Confirm Transfer") {
      if (!canConfirm(row) || !fields.has("verified"))
        throw Error("Verify receipt before confirming this transfer.");
      return {
        path: "subscription-invoices/" + id + "/confirm-transfer",
        method: "POST",
        body: { reason },
      };
    }
    if (
      kind === "businesses" &&
      ["Suspend Business", "Reactivate Business"].includes(name)
    ) {
      const operation = name === "Suspend Business" ? "suspend" : "reactivate";
      return {
        path: "businesses/" + id + "/" + operation,
        method: "POST",
        body: { reason },
      };
    }
  }
  if (kind === "administration" && name === "Edit Member") {
    const changes: Json = {};
    if (
      value("role_id") &&
      value("role_id") !== text(row, "role_id", "role.id")
    )
      changes.role_id = value("role_id");
    if (
      fields.has("job_title") &&
      value("job_title") !== text(row, "job_title")
    )
      changes.job_title = value("job_title") || null;
    if (value("status") && value("status") !== row.status)
      changes.status = value("status");
    if (!Object.keys(changes).length) throw Error("Choose a change to save.");
    return { path: "staff/" + id, method: "PATCH", body: changes };
  }
  if (kind === "roles" && name === "Edit Permissions") {
    const available = permissions(
      catalog.permissions ??
        catalog.permission_catalog ??
        catalog.available_permissions,
    );
    const assigned = permissions(row.permissions);
    if (
      protectedRole(row) ||
      !available.length ||
      !Array.isArray(row.permissions) ||
      assigned.length !== row.permissions.length
    )
      throw Error("This role cannot be edited.");
    const selected = fields.getAll("permissions");
    if (
      selected.some(
        (key) =>
          typeof key !== "string" ||
          (!available.includes(key) && !assigned.includes(key)),
      )
    )
      throw Error("Invalid permission.");
    return {
      path: "roles/" + id + "/permissions",
      method: "PATCH",
      body: { permissions: selected },
    };
  }
  throw Error("This action is unavailable.");
}

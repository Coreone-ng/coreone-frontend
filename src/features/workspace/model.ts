export type Money = { amount: number; currency: string };
export type LiveUser = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string | null;
  email_verified: boolean;
  phone_verified: boolean;
  totp_enabled: boolean;
  locale: string;
  theme: "light" | "dark" | "system";
  notify_email: boolean;
  notify_in_app: boolean;
  marketing_opt_in: boolean;
};
export type Organization = {
  id: string;
  legal_name: string;
  country: string;
  base_currency: string;
  tin?: string | null;
  industry?: string | null;
  business_structure?: string | null;
  employee_range?: string | null;
  street?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
};
export type Account = {
  id: string;
  code: string;
  name: string;
  account_type: string;
  account_subtype: string;
  detail_type?: string | null;
  description?: string | null;
  parent_id?: string | null;
  balance: Money;
  is_system: boolean;
  is_bank: boolean;
  archived_at?: string | null;
  currency?: string | null;
};
export type AccountRef = { id: string; code: string; name: string };
export type Journal = {
  id: string;
  entry_date: string;
  entry_number?: string | null;
  title?: string | null;
  memo?: string | null;
  source_type: string;
  status: "draft" | "posted" | "reversed";
  balanced?: boolean;
  total: Money;
  posted_at?: string | null;
  lines: {
    line_no: number;
    account: AccountRef;
    description?: string | null;
    currency: string;
    debit: Money;
    credit: Money;
    base_debit: Money;
    base_credit: Money;
  }[];
};
export type JournalInput = {
  entry_date: string;
  title: string;
  memo: string;
  lines: {
    account_id: string;
    description: string;
    debit: number;
    credit: number;
    contact_id?: string;
  }[];
};
export type TrialBalance = {
  as_of: string;
  currency: string;
  balanced: boolean;
  total_debit: Money;
  total_credit: Money;
  rows: {
    account: AccountRef;
    account_type: string;
    debit: Money;
    credit: Money;
  }[];
};
export type DeviceSession = {
  id: string;
  device_name?: string | null;
  browser?: string | null;
  os?: string | null;
  location?: string | null;
  ip?: string | null;
  current: boolean;
  last_active_at: string;
  created_at: string;
  expires_at: string;
};
export type Page<T> = {
  data: T[];
  page_info: { has_more: boolean; next_cursor?: string | null };
};
export const accountSubtypes: Record<string, string[]> = {
  asset: ["bank", "current_asset", "fixed_asset"],
  liability: ["current_liability", "tax_payable"],
  equity: ["equity"],
  income: ["income", "other_income"],
  expense: ["cost_of_sales", "expense", "other_expense"],
};
export const humanize = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());
export function formatMoney(money: Money) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: money.currency,
  }).format(money.amount / 100);
}
export function toMinor(value: string) {
  if (!/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(value))
    throw new Error(
      "Enter a non-negative amount with at most two decimal places.",
    );
  const [whole, fraction = ""] = value.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(amount))
    throw new Error("This amount is too large.");
  return amount;
}
export function journalInputErrors(input: JournalInput, posting = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.entry_date))
    return "Choose a journal date.";
  if (!input.lines.length || input.lines.length > 500)
    return "A draft needs between 1 and 500 lines.";
  if (
    input.lines.some(
      (line) =>
        !line.account_id ||
        ![line.debit, line.credit].every(
          (value) => Number.isSafeInteger(value) && value >= 0,
        ) ||
        (line.debit > 0 && line.credit > 0),
    )
  )
    return "Each line needs an account and a valid debit or credit amount.";
  if (
    ![
      input.lines.reduce((sum, line) => sum + line.debit, 0),
      input.lines.reduce((sum, line) => sum + line.credit, 0),
    ].every(Number.isSafeInteger)
  )
    return "Journal totals are too large for supported integer precision.";
  if (
    posting &&
    (input.lines.length < 2 ||
      input.lines.reduce((s, l) => s + l.debit - l.credit, 0) !== 0 ||
      input.lines.reduce((s, l) => s + l.debit, 0) <= 0)
  )
    return "Posting requires at least two lines with equal, positive debit and credit totals.";
  return "";
}
export function todayInLagos() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function workspaceRoute(parts: string[], method: string) {
  const p = parts.join("/");
  if (p === "orgs" && method === "GET") return "/v1/orgs";
  const uuid = "[0-9a-fA-F-]{36}";
  if (p === "onboarding/options" && method === "GET")
    return "/v1/onboarding/options";
  if (
    (p === "me" && ["GET", "PATCH"].includes(method)) ||
    (p === "me/preferences" && method === "PATCH") ||
    (p === "me/password" && method === "POST") ||
    (p === "me/sessions" && ["GET", "DELETE"].includes(method)) ||
    (new RegExp(`^me/sessions/${uuid}$`).test(p) && method === "DELETE") ||
    (/^me\/totp\/(setup|enable|disable)$/.test(p) && method === "POST") ||
    (p === "orgs" && method === "GET")
  )
    return `/v1/${p}`;
  if (!new RegExp(`^orgs/${uuid}`).test(p)) return null;
  if (new RegExp(`^orgs/${uuid}$`).test(p) && ["GET", "PATCH"].includes(method))
    return `/v1/${p}`;
  if (
    new RegExp(`^orgs/${uuid}/accounts$`).test(p) &&
    ["GET", "POST"].includes(method)
  )
    return `/v1/${p}`;
  if (
    new RegExp(`^orgs/${uuid}/accounts/${uuid}$`).test(p) &&
    ["GET", "PATCH"].includes(method)
  )
    return `/v1/${p}`;
  if (
    new RegExp(`^orgs/${uuid}/accounts/${uuid}/archive$`).test(p) &&
    method === "POST"
  )
    return `/v1/${p}`;
  if (
    new RegExp(`^orgs/${uuid}/journals$`).test(p) &&
    ["GET", "POST"].includes(method)
  )
    return `/v1/${p}`;
  if (
    new RegExp(`^orgs/${uuid}/journals/${uuid}$`).test(p) &&
    ["GET", "PATCH", "DELETE"].includes(method)
  )
    return `/v1/${p}`;
  if (
    new RegExp(`^orgs/${uuid}/journals/${uuid}/(post|reverse)$`).test(p) &&
    method === "POST"
  )
    return `/v1/${p}`;
  if (
    new RegExp(`^orgs/${uuid}/reports/trial-balance$`).test(p) &&
    method === "GET"
  )
    return `/v1/${p}`;
  return null;
}

export function isLiveWorkspacePath(path: string) {
  return [
    "/dashboard/chart-of-accounts",
    "/dashboard/journal-entries",
    "/dashboard/reporting/trial-balance",
    "/dashboard/reporting/journal-entries",
    "/dashboard/settings/account",
    "/dashboard/settings/security",
    "/dashboard/settings/preferences",
  ].includes(path);
}

export function validMoneyTree(value: unknown): boolean {
  if (!value || typeof value !== "object") return true;
  if (Array.isArray(value)) return value.every(validMoneyTree);
  const item = value as Record<string, unknown>;
  if (
    "amount" in item &&
    "currency" in item &&
    (!Number.isSafeInteger(item.amount) || typeof item.currency !== "string")
  )
    return false;
  return Object.values(item).every(validMoneyTree);
}

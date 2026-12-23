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
export type BillingStatus = {
  status:
    | "none"
    | "trialing"
    | "pending_payment"
    | "active"
    | "past_due"
    | "cancelled"
    | "expired";
  plan_name: string | null;
  plan_code: string | null;
  is_trial: boolean;
  trial_expired: boolean;
  days_remaining: number;
  trial_ends_at: string | null;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean;
};
export function trialLabel(plan?: BillingStatus, now = Date.now()) {
  if (
    !plan?.is_trial ||
    plan.status !== "trialing" ||
    plan.trial_expired ||
    (plan.trial_ends_at && Date.parse(plan.trial_ends_at) <= now)
  )
    return "";
  const days = plan.days_remaining;
  return days === 0
    ? "Ends today"
    : `${days} ${days === 1 ? "day" : "days"} remaining`;
}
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
  default_payment_terms_days?: number;
  invoice_reminders?: boolean;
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
    contact_id?: string | null;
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
const uuidPattern =
  "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
export const isWorkspaceId = (value: unknown): value is string =>
  typeof value === "string" && new RegExp(`^${uuidPattern}$`).test(value);

// Upload IDs are opaque tokens. Only the completed attachment has a UUID.
export function uploadCompletionPath(orgId: string, uploadId: string) {
  if (
    !isWorkspaceId(orgId) ||
    typeof uploadId !== "string" ||
    !uploadId.trim() ||
    uploadId.length > 1000 ||
    /[\\\x00-\x1f\x7f]/.test(uploadId) ||
    uploadId.split("/").some((part) => part === "." || part === "..")
  )
    return null;
  return `orgs/${orgId}/uploads/${encodeURIComponent(uploadId)}/complete`;
}

export function workspaceRoute(parts: string[], method: string) {
  if (parts[0] === "orgs" && parts[2] === "uploads" && parts.length === 5) {
    if (method !== "POST" || parts[4] !== "complete") return null;
    const path = uploadCompletionPath(parts[1], parts[3]);
    return path && `/v1/${path}`;
  }
  const p = parts.join("/");
  const id = uuidPattern;
  const rules: [string, string[]][] = [
    ["me", ["GET", "PATCH"]],
    ["me/preferences", ["PATCH"]],
    ["me/password", ["POST"]],
    ["me/sessions", ["GET", "DELETE"]],
    [`me/sessions/${id}`, ["DELETE"]],
    ["me/totp/(setup|enable|disable)", ["POST"]],
    ["onboarding/options", ["GET"]],
    ["banks", ["GET"]],
    ["orgs", ["GET"]],
    [`orgs/${id}`, ["GET", "PATCH"]],
    [`orgs/${id}/(billing/status|dashboard/overview)`, ["GET"]],
    [
      `orgs/${id}/dashboard/reports/(profit-and-loss|balance-sheet|general-ledger)`,
      ["GET"],
    ],
    [`orgs/${id}/(members|roles|audit-logs)`, ["GET"]],
    [`orgs/${id}/members/${id}`, ["PATCH"]],
    [`orgs/${id}/invitations`, ["GET", "POST"]],
    [`orgs/${id}/invitations/${id}`, ["DELETE"]],
    [`orgs/${id}/audit-logs/[1-9][0-9]{0,18}`, ["GET"]],
    [
      `orgs/${id}/(accounts|journals|contacts|invoices|payments|bills|expenses|items|tax-rates)`,
      ["GET", "POST"],
    ],
    [`orgs/${id}/accounts/${id}`, ["GET", "PATCH"]],
    [`orgs/${id}/accounts/${id}/archive`, ["POST"]],
    [`orgs/${id}/journals/${id}`, ["GET", "PATCH", "DELETE"]],
    [`orgs/${id}/journals/${id}/(post|reverse)`, ["POST"]],
    [`orgs/${id}/contacts/(stats)`, ["GET"]],
    [`orgs/${id}/contacts/${id}`, ["GET", "PATCH", "DELETE"]],
    [`orgs/${id}/contacts/${id}/notes`, ["GET", "POST"]],
    [`orgs/${id}/contacts/${id}/summary`, ["GET"]],
    [`orgs/${id}/(invoices|bills|expenses)/summary`, ["GET"]],
    [`orgs/${id}/(invoices|bills|expenses)/${id}`, ["GET", "PATCH", "DELETE"]],
    [
      `orgs/${id}/invoices/${id}/(issue|send|remind|void|duplicate|payment-link)`,
      ["POST"],
    ],
    [`orgs/${id}/invoices/${id}/(pdf|share-link)`, ["GET"]],
    [`orgs/${id}/bills/${id}/(approve|void|mark-paid)`, ["POST"]],
    [`orgs/${id}/expenses/${id}/void`, ["POST"]],
    [`orgs/${id}/payments/${id}`, ["GET"]],
    [`orgs/${id}/payments/${id}/void`, ["POST"]],
    [`orgs/${id}/reports/(trial-balance|ar-aging|ap-aging)`, ["GET"]],
    [`orgs/${id}/items/${id}`, ["PATCH"]],
    [`orgs/${id}/bank-account-lookup`, ["POST"]],
    [`orgs/${id}/payout-account`, ["GET", "PUT"]],
    [`orgs/${id}/uploads`, ["POST"]],
    [`orgs/${id}/attachments`, ["GET"]],
    [`orgs/${id}/attachments/${id}`, ["GET", "DELETE"]],
  ];
  return rules.some(
    ([pattern, methods]) =>
      new RegExp(`^${pattern}$`).test(p) && methods.includes(method),
  )
    ? `/v1/${p}`
    : null;
}
export function isLiveWorkspacePath(path: string) {
  if (
    path.startsWith("/dashboard/customers/") ||
    path.startsWith("/dashboard/expenses/")
  )
    return true;
  return [
    "/dashboard",
    "/dashboard/reporting",
    "/dashboard/reporting/profit-loss",
    "/dashboard/reporting/balance-sheet",
    "/dashboard/reporting/general-ledger",
    "/dashboard/settings/billing",
    "/dashboard/customers",
    "/dashboard/administration/teams",
    "/dashboard/administration/audit-logs",
    "/dashboard/invoicing",
    "/dashboard/reporting/receivables",
    "/dashboard/reporting/payables",
    "/dashboard/reporting/expenses-summary",
    "/dashboard/settings/banks",
    "/dashboard/chart-of-accounts",
    "/dashboard/journal-entries",
    "/dashboard/reporting/trial-balance",
    "/dashboard/reporting/journal-entries",
    "/dashboard/settings/account",
    "/dashboard/settings/security",
    "/dashboard/settings/preferences",
  ].includes(path);
}

// Overview and financial reports return bare minor-unit integers.
export function validMoneyTree(value: unknown, dashboard = false): boolean {
  if (dashboard && typeof value === "number")
    return Number.isSafeInteger(value);
  if (!value || typeof value !== "object") return true;
  if (Array.isArray(value))
    return value.every((item) => validMoneyTree(item, dashboard));
  const item = value as Record<string, unknown>;
  if (
    "amount" in item &&
    "currency" in item &&
    (!Number.isSafeInteger(item.amount) || typeof item.currency !== "string")
  )
    return false;
  return Object.values(item).every((field) => validMoneyTree(field, dashboard));
}

export function safeLink(value: string) {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" &&
      !(
        url.protocol === "http:" &&
        ["127.0.0.1", "localhost"].includes(url.hostname)
      )
    )
      return undefined;
    if (url.username || url.password) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

export function validQuantity(value: string) {
  return /^\d{1,10}(\.\d{1,4})?$/.test(value) && Number(value) > 0;
}

export type FinancialReportKind =
  "profit-loss" | "balance-sheet" | "general-ledger";

export function financialReportPath(
  orgId: string,
  kind: FinancialReportKind,
  from: string,
  to: string,
  accountId: string,
) {
  if (!to || (kind !== "balance-sheet" && (!from || from > to))) return;
  const base = `orgs/${orgId}/dashboard/reports`;
  if (kind === "balance-sheet") return `${base}/balance-sheet?as_of=${to}`;
  const query = new URLSearchParams({ from, to });
  if (kind === "general-ledger") {
    if (!isWorkspaceId(accountId)) return;
    query.set("account_id", accountId);
    return `${base}/general-ledger?${query}`;
  }
  return `${base}/profit-and-loss?${query}`;
}

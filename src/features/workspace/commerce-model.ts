// Contract types for the CoreOne OpenAPI schema checked 7 December 2026.
import type { Money, AccountRef } from "./model";
export type ApiContact = {
  account_name?: string | null;
  account_number?: string | null;
  bank_code?: string | null;
  bank_name?: string | null;
  city?: string | null;
  company_name?: string | null;
  contact_type: ApiContactType;
  country: string;
  created_at: string;
  currency?: string | null;
  display_name: string;
  email?: string | null;
  first_name?: string | null;
  id: string;
  is_company: boolean;
  last_name?: string | null;
  legacy_tin?: string | null;
  payable: Money;
  payment_terms_days?: number | null;
  phone?: string | null;
  receivable: Money;
  risk_level: ApiRiskLevel;
  state?: string | null;
  status: ApiContactStatus;
  street?: string | null;
  tin?: string | null;
  updated_at?: string;
};
export type ApiContactType = "customer" | "vendor" | "both";
export type ApiRiskLevel = "low" | "medium" | "high";
export type ApiContactStatus = "active" | "inactive";
export type ApiCreateContactRequest = {
  account_name?: string;
  account_number?: ApiAccountNumber;
  bank_code?: ApiBankCode;
  city?: string;
  company_name?: string;
  contact_type: ApiContactType;
  country?: ApiContactCountry;
  currency?: ApiCurrency;
  display_name?: string;
  email?: ApiEmail;
  first_name?: string;
  is_company?: boolean;
  last_name?: string;
  legacy_tin?: string;
  payment_terms_days?: ApiPaymentTermsDays;
  phone?: string;
  risk_level?: ApiRiskLevel;
  state?: string;
  status?: ApiContactStatus;
  street?: string;
  tin?: string;
};
export type ApiAccountNumber = string;
export type ApiBankCode = string;
export type ApiContactCountry = string;
export type ApiCurrency = "NGN" | "USD" | "GBP" | "EUR";
export type ApiEmail = string;
export type ApiPaymentTermsDays = number;
export type ApiContactStats = {
  customers: ApiCountStat;
  payables: ApiBalanceStat;
  receivables: ApiBalanceStat;
  vendors: ApiCountStat;
};
export type ApiCountStat = {
  change_percent: number | null;
  count: number;
  previous: number;
};
export type ApiBalanceStat = { amount: Money; contacts: number };
export type ApiContactSummary = {
  bills_overdue: Money;
  bills_paid: Money;
  outstanding: Money;
  overdue: Money;
  overdue_bills: number;
  overdue_invoices: number;
  payable: Money;
  payments_received: Money;
  risk_level: ApiRiskLevel;
  total_billed: Money;
  total_invoiced: Money;
};
export type ApiContactNote = {
  author_name: string;
  body: string;
  category: ApiNoteCategory;
  created_at: string;
  created_by: string;
  id: string;
  invoice_id?: string | null;
  invoice_number?: string | null;
};
export type ApiNoteCategory = "general" | "dispute" | "payment" | "follow_up";
export type ApiCreateContactNoteRequest = {
  body: string;
  category?: ApiNoteCategory;
  invoice_id?: string;
};
export type ApiInvoice = {
  attachments?: ApiAttachment[];
  amount_paid: Money;
  balance_due: Money;
  contact: ApiInvoiceContact;
  created_at: string;
  currency: ApiCurrency;
  customer_notes?: string | null;
  days_overdue: number;
  discount_amount: Money;
  discount_type?: "percent" | "amount" | null;
  discount_value?: string | null;
  due_date: string;
  fx_rate: string;
  id: string;
  invoice_number: string;
  issue_date: string;
  issued_at?: string | null;
  journal_entry_id?: string | null;
  last_sent_at?: string | null;
  lines?: ApiInvoiceLine[];
  overdue: boolean;
  payments?: ApiInvoicePaymentRef[];
  status: ApiInvoiceStatus;
  subtotal: Money;
  tax_amount: Money;
  terms?: string | null;
  title?: string | null;
  total: Money;
  updated_at?: string;
  void_reason?: string | null;
  voided_at?: string | null;
};
export type ApiInvoiceContact = {
  city?: string | null;
  country?: string | null;
  display_name: string;
  email?: string | null;
  id: string;
  state?: string | null;
};
export type ApiInvoiceLine = {
  description: string;
  discount: Money;
  id: string;
  income_account_id: string;
  item_id?: string | null;
  line_total: Money;
  position: number;
  quantity: string;
  tax_amount: Money;
  tax_rate_id?: string | null;
  unit?: string | null;
  unit_price: Money;
};
export type ApiInvoicePaymentRef = {
  amount: Money;
  method: ApiPaymentMethod;
  payment_date: string;
  payment_id: string;
  payment_number: string;
};
export type ApiPaymentMethod =
  | "bank_transfer"
  | "cash"
  | "card"
  | "pos"
  | "mobile_money"
  | "cheque"
  | "online"
  | "other";
export type ApiInvoiceStatus =
  "draft" | "issued" | "partially_paid" | "paid" | "void";
export type ApiInvoiceRequest = {
  attachment_ids?: string[];
  contact_id: string;
  currency?: ApiCurrency;
  customer_notes?: string;
  discount?: ApiDiscountInput;
  due_date?: string;
  fx_rate?: ApiFxRate;
  issue_date: string;
  lines: ApiInvoiceLineInput[];
  terms?: string;
  title?: string;
};
export type ApiDiscountInput = {
  amount?: number;
  percent?: string;
  type: "percent" | "amount";
};
export type ApiFxRate = string;
export type ApiInvoiceLineInput = {
  description?: string;
  income_account_id?: string;
  item_id?: string;
  quantity: ApiQuantity;
  tax_exempt?: boolean;
  tax_rate_id?: string;
  unit?: string;
  unit_price: number;
};
export type ApiQuantity = string;
export type ApiInvoiceSummary = {
  drafts: number;
  next_invoice_number: string;
  outstanding: ApiAmountCount;
  overdue: ApiAmountCount;
  paid: ApiAmountCount;
};
export type ApiAmountCount = { amount: Money; count: number };
export type ApiTaxRate = {
  archived_at?: string | null;
  created_at: string;
  id: string;
  is_default: boolean;
  kind: "vat" | "wht" | "other";
  name: string;
  purchase_account_id?: string | null;
  rate_bps: number;
  sales_account_id?: string | null;
};
export type ApiItem = {
  archived: boolean;
  created_at: string;
  default_rate?: number | null;
  description?: string | null;
  expense_account_id?: string | null;
  id: string;
  income_account_id?: string | null;
  kind: ApiItemKind;
  name: string;
  tax_rate_id?: string | null;
  unit?: string | null;
};
export type ApiItemKind = "service" | "product";
export type ApiPayment = {
  account: AccountRef;
  allocations: ApiAllocation[];
  amount: Money;
  contact: { display_name: string; id: string };
  created_at: string;
  direction: ApiPaymentDirection;
  fee: Money;
  fx_rate?: string;
  id: string;
  journal_entry_id?: string | null;
  method: ApiPaymentMethod;
  notes?: string | null;
  payment_date: string;
  payment_number: string;
  provider?: string | null;
  provider_reference?: string | null;
  reference?: string | null;
  unallocated: Money;
  voided_at?: string | null;
};
export type ApiAllocation = {
  amount: Money;
  bill_id?: string | null;
  bill_number?: string | null;
  document_number: string;
  invoice_id?: string | null;
  invoice_number?: string | null;
};
export type ApiPaymentDirection = "in" | "out";
export type ApiCreatePaymentRequest = {
  account_id?: string;
  allocations?: ApiAllocationInput[];
  amount: number;
  contact_id: string;
  currency?: ApiCurrency;
  direction?: ApiPaymentDirection;
  fx_rate?: ApiFxRate;
  method: ApiPaymentMethod;
  notes?: string;
  payment_date: string;
  reference?: string;
};
export type ApiAllocationInput = {
  amount: number;
  bill_id?: string;
  invoice_id?: string;
};
export type ApiBill = {
  amount_paid: Money;
  attachments?: ApiAttachment[];
  balance_due: Money;
  bill_date: string;
  bill_number: string;
  contact: ApiInvoiceContact;
  created_at: string;
  currency: ApiCurrency;
  days_overdue: number;
  days_until_due?: number;
  description?: string | null;
  due_date: string;
  fx_rate: string;
  id: string;
  internal_notes?: string | null;
  journal_entry_id?: string | null;
  lines?: ApiBillLine[];
  overdue: boolean;
  payments?: ApiDocumentPaymentRef[];
  source: "manual" | "ocr" | "import";
  status: ApiBillStatus;
  subtotal: Money;
  tax_amount: Money;
  terms_days?: number | null;
  total: Money;
  updated_at?: string;
  vendor_reference?: string | null;
};
export type ApiAttachment = {
  content_type: string;
  created_at: string;
  filename: string;
  id: string;
  owner_id?: string | null;
  owner_type?: string | null;
  sha256: string;
  size_bytes: number;
  uploaded_by?: string | null;
  url: string;
};
export type ApiBillLine = {
  account: AccountRef;
  description?: string | null;
  id: string;
  line_total: Money;
  position: number;
  quantity: string;
  tax_amount: Money;
  tax_rate_id?: string | null;
  unit_price: Money;
};
export type ApiDocumentPaymentRef = {
  amount: Money;
  method: ApiPaymentMethod;
  payment_date: string;
  payment_id: string;
  payment_number: string;
};
export type ApiBillStatus =
  "draft" | "open" | "partially_paid" | "paid" | "void";
export type ApiBillRequest = {
  attachment_ids?: string[];
  bill_date: string;
  contact_id: string;
  currency?: ApiCurrency;
  description?: string;
  due_date?: string;
  fx_rate?: ApiFxRate;
  internal_notes?: string;
  lines: ApiBillLineInput[];
  terms_days?: number;
  vendor_reference?: string;
};
export type ApiBillLineInput = {
  account_id: string;
  description?: string;
  quantity: ApiQuantity;
  tax_rate_id?: string;
  unit_price: number;
};
export type ApiExpense = {
  attachments?: ApiAttachment[];
  categories?: number;
  category?: AccountRef;
  contact_id?: string | null;
  created_at: string;
  currency: ApiCurrency;
  description?: string | null;
  expense_number: string;
  fx_rate: string;
  id: string;
  internal_notes?: string | null;
  journal_entry_id?: string | null;
  lines?: ApiExpenseLine[];
  method: ApiExpenseMethod;
  payee: string;
  payment_account: AccountRef;
  payment_date: string;
  reference?: string | null;
  source: "manual" | "ocr" | "import" | "bank_transaction";
  status: ApiExpenseStatus;
  subtotal: Money;
  tax_amount: Money;
  total: Money;
  updated_at?: string;
};
export type ApiExpenseLine = {
  account: AccountRef;
  amount: Money;
  description?: string | null;
  id: string;
  position: number;
  tax_amount: Money;
  tax_rate_id?: string | null;
};
export type ApiExpenseMethod =
  | "bank_transfer"
  | "cash"
  | "card"
  | "pos"
  | "mobile_money"
  | "cheque"
  | "other";
export type ApiExpenseStatus = "draft" | "pending" | "paid" | "void";
export type ApiExpenseRequest = {
  attachment_ids?: string[];
  contact_id?: string;
  currency?: ApiCurrency;
  description?: string;
  fx_rate?: ApiFxRate;
  internal_notes?: string;
  lines: ApiExpenseLineInput[];
  method: ApiExpenseMethod;
  payee_name?: string;
  payment_account_id?: string;
  payment_date: string;
  reference?: string;
  status?: "draft" | "paid";
};
export type ApiExpenseLineInput = {
  account_id: string;
  amount: number;
  description?: string;
  tax_rate_id?: string;
};
export type ApiArAging = {
  as_of: string;
  average_days_outstanding: number;
  average_days_to_pay: number;
  buckets: { amount: Money; bucket: ApiAgingBucket; count: number }[];
  customers: number;
  overdue: Money;
  rows: ApiArAgingRow[];
  total_outstanding: Money;
};
export type ApiAgingBucket = "current" | "1-30" | "31-60" | "61-90" | "90+";
export type ApiArAgingRow = {
  balance_due: Money;
  bucket: ApiAgingBucket;
  contact_id: string;
  contact_name: string;
  days_overdue: number;
  due_date: string;
  invoice_id: string;
  invoice_number: string;
  issue_date: string;
  total: Money;
};
export type ApiApAging = {
  as_of: string;
  average_days_outstanding: number;
  average_days_to_pay: number;
  buckets: ApiAgingBucketTotal[];
  overdue: Money;
  rows: ApiApAgingRow[];
  total_outstanding: Money;
  vendors: number;
};
export type ApiAgingBucketTotal = {
  amount: Money;
  bucket: ApiAgingBucket;
  count: number;
};
export type ApiApAgingRow = {
  balance_due: Money;
  bill_date: string;
  bill_id: string;
  bill_number: string;
  bucket: ApiAgingBucket;
  contact_id: string;
  contact_name: string;
  days_overdue: number;
  due_date: string;
  total: Money;
  vendor_reference?: string | null;
};
export type ApiUpload = {
  expires_at: string;
  headers: Record<string, string>;
  max_bytes: number;
  method: "PUT";
  upload_id: string;
  url: string;
};
export type ApiPayoutAccount = {
  account_name: string;
  account_number_last4: string;
  bank_code: string;
  bank_name: string;
  created_at: string;
  id: string;
  ledger_account_id?: string | null;
  provider: string;
  status: "active" | "disabled";
};
export type ApiBank = { code: string; name: string };
export type ApiBankAccountLookup = {
  account_name: string;
  account_number: string;
  bank_code: string;
  bank_name: string;
};
export type ApiPublicInvoice = {
  business: {
    address?: string | null;
    email?: string | null;
    name: string;
    phone?: string | null;
  };
  can_pay_online: boolean;
  invoice: ApiInvoice;
};
export type ApiBillSummary = {
  drafts: number;
  due_this_week: number;
  next_bill_number: string;
  outstanding: ApiAmountCount;
  overdue: ApiAmountCount;
  paid_this_month: ApiAmountCount;
  total_bills: ApiAmountCount;
};
export type ApiExpenseSummary = {
  from: string;
  to: string;
  total: Money;
  count: number;
  average: Money;
  vat: Money;
  previous_total: Money;
  change_percent: number | null;
  by_category: { account: AccountRef; amount: Money; count: number }[];
  drafts: number;
  pending: number;
  next_expense_number: string;
};

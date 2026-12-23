"use client";
import { Loading } from "@/components/ui/Loading/Loading";
import { downloadDemoCsv } from "@/features/dashboard/demo";
import { DocumentPaper, docNumber, docDate, docParty } from "./DocumentPaper";
import { useState } from "react";
import {
  AppButton,
  Dialog,
  Field,
  Panel,
  Search,
  Select,
  Status,
} from "@/features/dashboard/components";
import {
  ModuleHeading,
  RecordsTable,
  SummaryCards,
  TextArea,
} from "@/features/dashboard/ModuleUI";
import { useWorkspace } from "@/features/dashboard/WorkspaceProvider";
import type { Account } from "./model";
import {
  formatMoney,
  humanize,
  toMinor,
  todayInLagos,
  validQuantity,
} from "./model";
import type {
  ApiInvoice,
  ApiBill,
  ApiExpense,
  ApiTaxRate,
  ApiInvoiceSummary,
  ApiBillSummary,
  ApiExpenseSummary,
  ApiAttachment,
} from "./commerce-model";
import { useResource, errorText, workspaceRequest } from "./client";
import {
  ActionDialog,
  CursorPager,
  RemoteSelect,
  useCursor,
  useWrite,
  safeLink,
  downloadPdf,
  fetchAll,
} from "./CommerceUI";
import { ResourceState, NoBusiness } from "./UI";
import { ContactEditor } from "./LiveContacts";
import { PaymentEditor } from "./LivePayments";
import { AttachmentUpload, RecordAttachments } from "./Attachments";
import styles from "@/features/dashboard/Dashboard.module.css";
import ui from "@/features/dashboard/Modules.module.css";
export type DocumentKind = "invoices" | "bills" | "expenses";
export type Document = ApiInvoice | ApiBill | ApiExpense;
const singular = (kind: DocumentKind) =>
  kind === "invoices" ? "Invoice" : kind === "bills" ? "Bill" : "Expense";
export function DocumentEditor({
  orgId,
  kind,
  document,
  contactId,
  onClose,
  onSaved,
}: {
  orgId: string;
  kind: DocumentKind;
  document?: Document;
  contactId?: string;
  onClose: () => void;
  onSaved: (doc: Document) => void;
}) {
  const invoice =
    kind === "invoices" ? (document as ApiInvoice | undefined) : undefined;
  const bill = kind === "bills" ? (document as ApiBill | undefined) : undefined;
  const expense =
    kind === "expenses" ? (document as ApiExpense | undefined) : undefined;
  const [party, setParty] = useState(
    contactId ||
      (document && "contact" in document
        ? document.contact.id
        : expense?.contact_id) ||
      "",
  );
  const [currency, setCurrency] = useState(document?.currency || "");
  const [lines, setLines] = useState(
    () =>
      document?.lines?.map((line) => ({
        description: line.description || "",
        quantity: "quantity" in line ? line.quantity : "1",
        price: (
          ("unit_price" in line ? line.unit_price.amount : line.amount.amount) /
          100
        ).toFixed(2),
        account_id:
          "account" in line ? line.account.id : line.income_account_id,
        tax:
          line.tax_rate_id ||
          (kind === "invoices"
            ? line.tax_amount.amount > 0
              ? "default"
              : "exempt"
            : ""),
        unit: "unit" in line ? line.unit || "" : "",
        item_id: "item_id" in line ? line.item_id || "" : "",
      })) || [
        {
          description: "",
          quantity: "1",
          price: "0",
          account_id: "",
          tax: kind === "invoices" ? "default" : "",
          unit: "",
          item_id: "",
        },
      ],
  );
  const numberLines = lines.length > 1;
  const accounts = useResource<{ data: Account[] }>(`orgs/${orgId}/accounts`);
  const taxes = useResource<{ data: ApiTaxRate[] }>(`orgs/${orgId}/tax-rates`);
  const [attachments, setAttachments] = useState<ApiAttachment[]>(
    expense?.attachments || bill?.attachments || [],
  );
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [adding, setAdding] = useState(false);
  const write = useWrite();
  const update = (index: number, key: string, value: string) =>
    setLines((current) =>
      current.map((line, i) =>
        i === index ? { ...line, [key]: value } : line,
      ),
    );
  const close = () => {
    if (!busy && !uploading) {
      if (dirty) setDiscard(true);
      else onClose();
    }
  };
  return (
    <>
      <Dialog
        title={`${document ? "Edit" : "New"} ${singular(kind)}`}
        drawer
        sample={false}
        onClose={close}
      >
        <p className={styles.inlineNotice}>
          Save a draft to review the totals before you{" "}
          {kind === "invoices"
            ? "issue the invoice"
            : kind === "bills"
              ? "approve the bill"
              : "record the expense"}
          .
        </p>
        <form
          onChange={() => setDirty(true)}
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy || uploading) return;
            const data = new FormData(event.currentTarget);
            setError("");
            let body: Record<string, unknown>;
            try {
              const items = lines.map((line) => {
                if (kind !== "expenses" && !validQuantity(line.quantity))
                  throw Error(
                    "Enter positive quantities with at most four decimal places.",
                  );
                const money = toMinor(line.price);
                const tax =
                  line.tax && !["default", "exempt"].includes(line.tax)
                    ? { tax_rate_id: line.tax }
                    : {};
                return kind === "invoices"
                  ? {
                      description: line.description,
                      quantity: line.quantity,
                      unit_price: money,
                      ...(line.account_id
                        ? { income_account_id: line.account_id }
                        : {}),
                      ...(line.item_id ? { item_id: line.item_id } : {}),
                      unit: line.unit,
                      ...tax,
                      ...(line.tax === "exempt" ? { tax_exempt: true } : {}),
                    }
                  : kind === "bills"
                    ? {
                        account_id: line.account_id,
                        description: line.description,
                        quantity: line.quantity,
                        unit_price: money,
                        ...tax,
                      }
                    : {
                        account_id: line.account_id,
                        description: line.description,
                        amount: money,
                        ...tax,
                      };
              });
              body = {
                lines: items,
                ...(currency ? { currency } : {}),
                ...(data.get("fx_rate")
                  ? { fx_rate: String(data.get("fx_rate")) }
                  : {}),
              };
              if (kind === "invoices") {
                body = {
                  ...body,
                  contact_id: party,
                  issue_date: String(data.get("date")),
                  ...(data.get("due_date")
                    ? { due_date: String(data.get("due_date")) }
                    : {}),
                  title: String(data.get("title")),
                  customer_notes: String(data.get("notes")),
                  terms: String(data.get("terms")),
                };
                const discount = String(data.get("discount") || "");
                if (discount) {
                  if (data.get("discount_type") === "amount") {
                    body.discount = {
                      type: "amount",
                      amount: toMinor(discount),
                    };
                  } else {
                    if (
                      !/^\d{1,3}(\.\d{1,2})?$/.test(discount) ||
                      Number(discount) > 100
                    )
                      throw Error(
                        "Discount must be between 0 and 100 with up to two decimals.",
                      );
                    body.discount = { type: "percent", percent: discount };
                  }
                }
              } else if (kind === "bills") {
                body = {
                  ...body,
                  contact_id: party,
                  bill_date: String(data.get("date")),
                  ...(data.get("due_date")
                    ? { due_date: String(data.get("due_date")) }
                    : {}),
                  ...(data.get("terms_days") !== ""
                    ? { terms_days: Number(data.get("terms_days")) }
                    : {}),
                  vendor_reference: String(data.get("reference")),
                  description: String(data.get("description")),
                  internal_notes: String(data.get("notes")),
                  attachment_ids: attachments.map((item) => item.id),
                };
              } else {
                body = {
                  ...body,
                  ...(party
                    ? { contact_id: party }
                    : { payee_name: String(data.get("payee_name")) }),
                  payment_date: String(data.get("date")),
                  method: String(data.get("method")),
                  ...(data.get("payment_account_id")
                    ? {
                        payment_account_id: String(
                          data.get("payment_account_id"),
                        ),
                      }
                    : {}),
                  reference: String(data.get("reference")),
                  description: String(data.get("description")),
                  internal_notes: String(data.get("notes")),
                  attachment_ids: attachments.map((item) => item.id),
                  status: "draft",
                };
              }
              if (kind !== "expenses" && !party)
                throw Error("Choose a customer or vendor.");
            } catch (error) {
              setError(errorText(error));
              return;
            }
            setBusy(true);
            try {
              const result = await write<Document>(
                `orgs/${orgId}/${kind}${document ? `/${document.id}` : ""}`,
                body,
                document ? "PATCH" : "POST",
              );
              onSaved(result);
              onClose();
            } catch (error) {
              setError(errorText(error));
            } finally {
              setBusy(false);
            }
          }}
        >
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <fieldset
            disabled={busy || uploading}
            style={{ border: 0, padding: 0, minWidth: 0 }}
          >
            <RemoteSelect
              label={kind === "invoices" ? "Customer" : "Vendor / Payee"}
              path={`orgs/${orgId}/contacts?type=${kind === "invoices" ? "customer" : "vendor"}`}
              value={party}
              selectedLabel={
                document && "contact" in document
                  ? document.contact.display_name
                  : undefined
              }
              onChange={setParty}
              required={kind !== "expenses"}
            />
            <AppButton variant="secondary" onClick={() => setAdding(true)}>
              Add New {kind === "invoices" ? "Customer" : "Vendor"}
            </AppButton>
            {kind === "expenses" && !party && (
              <Field
                label="Payee Name"
                name="payee_name"
                defaultValue={expense?.payee}
                required
                maxLength={200}
              />
            )}
            <Field
              label={`${singular(kind)} Number`}
              value={document ? docNumber(document) : "Assigned when you save"}
              readOnly
            />
            {kind === "invoices" && (
              <Field
                label="Title"
                name="title"
                defaultValue={invoice?.title || ""}
                maxLength={200}
              />
            )}
            <div className={styles.formColumns}>
              <Field
                label={
                  kind === "invoices"
                    ? "Invoice Date"
                    : kind === "bills"
                      ? "Bill Date"
                      : "Payment Date"
                }
                name="date"
                type="date"
                defaultValue={document ? docDate(document) : todayInLagos()}
                required
              />
              {kind !== "expenses" && (
                <Field
                  label="Due Date"
                  name="due_date"
                  type="date"
                  defaultValue={invoice?.due_date || bill?.due_date || ""}
                />
              )}
            </div>
            {kind === "bills" && (
              <Field
                label="Payment Terms (days)"
                name="terms_days"
                type="number"
                min={0}
                max={365}
                defaultValue={bill?.terms_days ?? ""}
              />
            )}
            <Select
              label="Currency"
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
            >
              <option value="">Contact / business default</option>
              {["NGN", "USD", "GBP", "EUR"].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </Select>
            <Field
              label="Exchange Rate (if foreign currency)"
              name="fx_rate"
              defaultValue={document?.fx_rate || ""}
              inputMode="decimal"
            />
            {kind !== "invoices" && (
              <Field
                label="Reference"
                name="reference"
                defaultValue={
                  bill?.vendor_reference || expense?.reference || ""
                }
                maxLength={100}
              />
            )}
            <ResourceState
              {...accounts}
              variant="progress"
              label="Loading account options"
            />
            {kind === "expenses" && (
              <>
                <Select
                  label="Payment Method"
                  name="method"
                  defaultValue={expense?.method || "bank_transfer"}
                >
                  {[
                    "bank_transfer",
                    "cash",
                    "card",
                    "pos",
                    "mobile_money",
                    "cheque",
                    "other",
                  ].map((value) => (
                    <option key={value} value={value}>
                      {humanize(value)}
                    </option>
                  ))}
                </Select>
                <Select
                  label="Payment Account"
                  name="payment_account_id"
                  defaultValue={expense?.payment_account.id || ""}
                >
                  <option value="">Default cash or bank account</option>
                  {accounts.data?.data
                    .filter(
                      (item) =>
                        item.account_type === "asset" && !item.archived_at,
                    )
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.code} · {item.name}
                      </option>
                    ))}
                </Select>
              </>
            )}
            <h3 className={styles.formSubheading}>
              {kind === "invoices" ? "Product / Service" : "Categories"}
            </h3>
            {lines.map((line, index) => (
              <fieldset className={ui.journalLine} key={index}>
                <legend>{numberLines ? `Line ${index + 1}` : "Line"}</legend>
                <Field
                  label={
                    kind === "invoices" ? "Product or Service" : "Description"
                  }
                  placeholder={
                    kind === "invoices"
                      ? "Enter a product or service description"
                      : undefined
                  }
                  required={kind === "invoices" && !line.item_id}
                  value={line.description}
                  onChange={(event) =>
                    update(index, "description", event.target.value)
                  }
                  maxLength={1000}
                />
                <Select
                  label="Account"
                  value={line.account_id}
                  required={kind !== "invoices"}
                  onChange={(event) =>
                    update(index, "account_id", event.target.value)
                  }
                >
                  <option value="">
                    {kind === "invoices"
                      ? "Default income account"
                      : "Select category"}
                  </option>
                  {accounts.data?.data
                    .filter(
                      (item) =>
                        !item.archived_at &&
                        (kind === "invoices"
                          ? item.account_type === "income"
                          : ["asset", "expense"].includes(item.account_type)),
                    )
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.code} · {item.name}
                      </option>
                    ))}
                </Select>
                <div className={styles.formColumns}>
                  {kind !== "expenses" && (
                    <Field
                      label="Quantity"
                      value={line.quantity}
                      onChange={(event) =>
                        update(index, "quantity", event.target.value)
                      }
                      inputMode="decimal"
                      required
                    />
                  )}
                  <Field
                    label={kind === "expenses" ? "Amount" : "Rate"}
                    value={line.price}
                    onChange={(event) =>
                      update(index, "price", event.target.value)
                    }
                    inputMode="decimal"
                    required
                  />
                </div>
                {kind === "invoices" && (
                  <Field
                    label="Unit"
                    value={line.unit}
                    onChange={(event) =>
                      update(index, "unit", event.target.value)
                    }
                    maxLength={30}
                  />
                )}
                <Select
                  label="Tax"
                  value={line.tax}
                  onChange={(event) => update(index, "tax", event.target.value)}
                >
                  {kind === "invoices" ? (
                    <>
                      <option value="default">
                        Business / item default VAT
                      </option>
                      <option value="exempt">Tax exempt</option>
                    </>
                  ) : (
                    <option value="">No input VAT</option>
                  )}
                  {taxes.data?.data
                    .filter((rate) => !rate.archived_at)
                    .map((rate) => (
                      <option key={rate.id} value={rate.id}>
                        {rate.name} · {rate.rate_bps / 100}%
                      </option>
                    ))}
                </Select>
                <AppButton
                  variant="secondary"
                  disabled={lines.length === 1}
                  onClick={() =>
                    setLines((current) => current.filter((_, i) => i !== index))
                  }
                >
                  {numberLines ? `Remove line ${index + 1}` : "Remove line"}
                </AppButton>
              </fieldset>
            ))}
            <AppButton
              variant="secondary"
              disabled={lines.length >= (kind === "expenses" ? 100 : 200)}
              onClick={() =>
                setLines((current) => [
                  ...current,
                  {
                    description: "",
                    quantity: "1",
                    price: "0",
                    account_id: "",
                    tax: kind === "invoices" ? "default" : "",
                    unit: "",
                    item_id: "",
                  },
                ])
              }
            >
              + Add New Row
            </AppButton>
            {taxes.error && (
              <p className={styles.small}>
                Tax catalogue unavailable: {taxes.error} Default invoice VAT or
                no input VAT remains available.
              </p>
            )}
            {kind === "invoices" ? (
              <>
                <Select
                  label="Discount Type"
                  name="discount_type"
                  defaultValue={invoice?.discount_type || "percent"}
                >
                  <option value="percent">Percentage</option>
                  <option value="amount">
                    Fixed amount (invoice currency)
                  </option>
                </Select>
                <Field
                  label="Discount"
                  name="discount"
                  defaultValue={
                    invoice?.discount_type === "amount"
                      ? (invoice.discount_amount.amount / 100).toFixed(2)
                      : invoice?.discount_value || ""
                  }
                  inputMode="decimal"
                />
                <TextArea
                  label="Customer Notes"
                  name="notes"
                  defaultValue={invoice?.customer_notes || ""}
                  maxLength={2000}
                />
                <TextArea
                  label="Terms & Conditions"
                  name="terms"
                  defaultValue={invoice?.terms || ""}
                />
              </>
            ) : (
              <>
                <TextArea
                  label="Description"
                  name="description"
                  defaultValue={bill?.description || expense?.description || ""}
                  maxLength={2000}
                />
                <TextArea
                  label="Internal Notes"
                  name="notes"
                  defaultValue={
                    bill?.internal_notes || expense?.internal_notes || ""
                  }
                  maxLength={2000}
                />
                <AttachmentUpload
                  orgId={orgId}
                  items={attachments}
                  onBusy={setUploading}
                  onChange={(items) => {
                    setAttachments(items);
                    setDirty(true);
                  }}
                />
              </>
            )}
          </fieldset>
          <div className={styles.dialogActions}>
            <AppButton
              variant="secondary"
              disabled={busy || uploading}
              onClick={close}
            >
              Back
            </AppButton>
            <AppButton
              type="submit"
              aria-busy={busy}
              disabled={busy || uploading || !accounts.data}
            >
              {busy ? "Saving…" : "Save draft & preview"}
            </AppButton>
          </div>
        </form>
      </Dialog>
      {adding && (
        <ContactEditor
          orgId={orgId}
          type={kind === "invoices" ? "customer" : "vendor"}
          onClose={() => setAdding(false)}
          onSaved={(contact) => {
            setParty(contact.id);
            setDirty(true);
          }}
        />
      )}
      {discard && (
        <ActionDialog
          title="Discard unsaved changes?"
          submit="Discard changes"
          onClose={() => setDiscard(false)}
          onSubmit={async () => onClose()}
        >
          <p>
            Your unsaved edits will be lost. Keep editing to save the draft
            first.
          </p>
        </ActionDialog>
      )}
    </>
  );
}

export function LiveDocuments({ kind }: { kind: DocumentKind }) {
  const { snapshot } = useWorkspace();
  return snapshot.organization ? (
    <DocumentList
      key={`${snapshot.organization.id}:${kind}`}
      orgId={snapshot.organization.id}
      kind={kind}
    />
  ) : (
    <NoBusiness />
  );
}
export function DocumentList({
  orgId,
  kind,
  contactId,
}: {
  orgId: string;
  kind: DocumentKind;
  contactId?: string;
}) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(() =>
    kind === "invoices" &&
    !contactId &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("status") === "overdue"
      ? "overdue"
      : "",
  );
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [exporting, setExporting] = useState(false);
  const invalid = !!from && !!to && from > to;
  const [edit, setEdit] = useState<Document | "new">();
  const [view, setView] = useState<string>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const params = new URLSearchParams();
  if (contactId) params.set("contact_id", contactId);
  if (q) params.set("search", q);
  if (status) params.set("status", status);
  if (kind === "expenses" && status === "void")
    params.set("include_void", "true");
  const datePrefix =
    kind === "invoices" ? "issue_" : kind === "bills" ? "bill_" : "";
  if (from) params.set(`${datePrefix}from`, from);
  if (to) params.set(`${datePrefix}to`, to);
  const path = `orgs/${orgId}/${kind}?${params}`;
  const list = useCursor<Document>(invalid ? undefined : path);
  const summary = useResource<
    ApiInvoiceSummary | ApiBillSummary | ApiExpenseSummary
  >(
    !contactId && !invalid
      ? `orgs/${orgId}/${kind}/summary${kind === "expenses" ? `?${new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) })}` : ""}`
      : undefined,
  );
  const reload = () => {
    list.reload();
    summary.reload();
  };
  const cards = summary.data;
  const expense = cards && "average" in cards ? cards : undefined;
  const balances = cards && "outstanding" in cards ? cards : undefined;
  async function openEdit(doc: Document) {
    setLoading(true);
    setError("");
    try {
      setEdit(
        await workspaceRequest<Document>(`orgs/${orgId}/${kind}/${doc.id}`),
      );
    } catch (error) {
      setError(errorText(error));
    } finally {
      setLoading(false);
    }
  }
  return (
    <>
      <ModuleHeading
        section={kind === "invoices" ? "Invoicing" : "Expenses & Bills"}
        title={humanize(kind)}
        description={
          kind === "invoices"
            ? "Create invoices and track customer payments."
            : kind === "bills"
              ? "Manage vendor bills and track what you owe."
              : "Record expenses and review your spending."
        }
      >
        <AppButton
          variant="secondary"
          aria-busy={exporting}
          disabled={exporting || invalid || list.loading}
          onClick={async () => {
            setExporting(true);
            setError("");
            try {
              const rows = await fetchAll<Document>(path);
              downloadDemoCsv(
                `coreone-${kind}.csv`,
                [
                  "Number",
                  "Date",
                  "Customer / Payee",
                  "Status",
                  "Total minor units",
                  "Balance minor units",
                  "Currency",
                ],
                rows.map((doc) => [
                  docNumber(doc),
                  docDate(doc),
                  docParty(doc),
                  doc.status,
                  doc.total.amount,
                  "balance_due" in doc ? doc.balance_due.amount : "",
                  doc.currency,
                ]),
              );
            } catch (error) {
              setError(errorText(error));
            } finally {
              setExporting(false);
            }
          }}
        >
          {exporting ? "Exporting all pages…" : "Export CSV"}
        </AppButton>
        <AppButton onClick={() => setEdit("new")}>
          New {singular(kind)}
        </AppButton>
      </ModuleHeading>
      <ResourceState
        {...summary}
        variant="summary"
        label={`Loading totals for ${kind}`}
      />
      {balances && (
        <SummaryCards
          items={[
            {
              label: "Outstanding",
              value: formatMoney(balances.outstanding.amount),
            },
            { label: "Overdue", value: formatMoney(balances.overdue.amount) },
            {
              label:
                "Paid" + ("paid_this_month" in balances ? " this month" : ""),
              value: formatMoney(
                "paid" in balances
                  ? balances.paid.amount
                  : balances.paid_this_month.amount,
              ),
            },
            { label: "Drafts", value: balances.drafts },
          ]}
        />
      )}{" "}
      {expense && (
        <SummaryCards
          items={[
            {
              label: "Paid expenses",
              value: formatMoney(expense.total),
              hint: `${expense.from} – ${expense.to}`,
            },
            { label: "Average expense", value: formatMoney(expense.average) },
            { label: "Input VAT", value: formatMoney(expense.vat) },
            {
              label: "Drafts / pending review",
              value: `${expense.drafts} / ${expense.pending}`,
            },
          ]}
        />
      )}
      {cards && (
        <p className={styles.small}>
          Search and status filters apply only to the list.
          {expense && " The totals reflect the selected date range."}
        </p>
      )}
      <Panel className={styles.filters}>
        <Search
          label={`Search ${kind}`}
          value={q}
          onChange={(value) => setQ(value.slice(0, 100))}
        />
        <Select
          label={`${singular(kind)} status filter`}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          {(kind === "invoices"
            ? ["draft", "issued", "partially_paid", "overdue", "paid", "void"]
            : kind === "bills"
              ? ["draft", "open", "partially_paid", "paid", "void"]
              : ["draft", "pending", "paid", "void"]
          ).map((value) => (
            <option key={value} value={value}>
              {humanize(value)}
            </option>
          ))}
        </Select>
        <Field
          label="Document date from"
          type="date"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
        <Field
          label="Document date to"
          type="date"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
      </Panel>
      {invalid && (
        <p role="alert">The start date must be on or before the end date.</p>
      )}
      {error && <p role="alert">{error}</p>}
      {loading && <Loading variant="progress" label="Loading document" />}
      <ResourceState {...list} variant="table" label={`Loading ${kind}`} />
      {list.data && (
        <RecordsTable
          pagination={false}
          label={humanize(kind)}
          headers={[
            "Number",
            "Date",
            "Customer / Payee",
            "Total",
            "Balance",
            "Status",
            "Action",
          ]}
          rows={list.data.data.map((doc) => ({
            id: doc.id,
            cells: [
              <button
                key="view"
                className={styles.textButton}
                onClick={() => setView(doc.id)}
              >
                {docNumber(doc)}
              </button>,
              docDate(doc),
              docParty(doc),
              formatMoney(doc.total),
              "balance_due" in doc ? formatMoney(doc.balance_due) : "—",
              <Status key="status">{humanize(doc.status)}</Status>,
            ],
            actions: [
              { label: "View", onClick: () => setView(doc.id) },
              ...(doc.status === "draft" ||
              (kind === "expenses" && doc.status === "pending")
                ? [
                    {
                      label: "Edit Draft",
                      onClick: () => {
                        void openEdit(doc);
                      },
                    },
                  ]
                : []),
            ],
          }))}
        />
      )}
      <CursorPager resource={list} />
      {edit && (
        <DocumentEditor
          orgId={orgId}
          kind={kind}
          contactId={contactId}
          document={edit === "new" ? undefined : edit}
          onClose={() => setEdit(undefined)}
          onSaved={(doc) => {
            reload();
            setView(doc.id);
          }}
        />
      )}
      {view && (
        <DocumentDetail
          key={view}
          orgId={orgId}
          kind={kind}
          id={view}
          onClose={() => setView(undefined)}
          onChanged={reload}
          onEdit={(doc) => {
            setView(undefined);
            setEdit(doc);
          }}
        />
      )}
    </>
  );
}
function DocumentDetail({
  orgId,
  kind,
  id,
  onClose,
  onChanged,
  onEdit,
}: {
  orgId: string;
  kind: DocumentKind;
  id: string;
  onClose: () => void;
  onChanged: () => void;
  onEdit: (doc: Document) => void;
}) {
  const resource = useResource<Document>(`orgs/${orgId}/${kind}/${id}`);
  const { snapshot, logoPreview } = useWorkspace();
  const [action, setAction] = useState("");
  const [notice, setNotice] = useState("");
  const [link, setLink] = useState("");
  const [checkoutLink, setCheckoutLink] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const write = useWrite();
  const doc = resource.data;
  const path = `orgs/${orgId}/${kind}/${id}`;
  const changed = () => {
    resource.reload();
    onChanged();
  };
  async function getLink() {
    setBusy(true);
    setError("");
    try {
      const result = await workspaceRequest<{ url: string }>(
        `${path}/share-link`,
      );
      const url = safeLink(result.url);
      if (!url)
        throw Error("We couldn’t verify the sharing link. Please try again.");
      setCheckoutLink(false);
      setLink(url);
    } catch (error) {
      setError(errorText(error));
    } finally {
      setBusy(false);
    }
  }
  const isDraft = doc?.status === "draft";
  const open =
    doc &&
    "balance_due" in doc &&
    doc.balance_due.amount > 0 &&
    !isDraft &&
    doc.status !== "void";
  return (
    <>
      <Dialog
        title={doc ? docNumber(doc) : "Document Details"}
        drawer
        sample={false}
        onClose={() => {
          if (!busy && !uploading) onClose();
        }}
      >
        <ResourceState
          {...resource}
          variant="document"
          label="Loading document"
        />
        {doc && (
          <>
            {kind === "invoices" && logoPreview && (
              <p className={styles.small}>
                Logo preview only. Downloads and sent invoices use the saved
                business details.
              </p>
            )}
            <DocumentPaper
              logoPreview={kind === "invoices" ? logoPreview : undefined}
              document={doc}
              business={{
                name: snapshot.organization?.legal_name || "Business",
              }}
            />
            {notice && (
              <p role="status" className={styles.inlineNotice}>
                {notice}
              </p>
            )}
            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
            {link && (
              <p>
                {checkoutLink
                  ? "Continue with the payment provider to complete checkout."
                  : "Anyone with this link can access the invoice."}{" "}
                <a href={link} target="_blank" rel="noopener noreferrer">
                  {checkoutLink ? "Open checkout" : "Open shared invoice"}
                </a>{" "}
                <AppButton
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      setNotice("Link copied.");
                    } catch {
                      setError(
                        "Could not copy. Open the link and copy it from the address bar.",
                      );
                    }
                  }}
                >
                  Copy link
                </AppButton>
              </p>
            )}
            <div className={styles.dialogActions} inert={uploading}>
              {(isDraft ||
                (kind === "expenses" && doc.status === "pending")) && (
                <AppButton variant="secondary" onClick={() => onEdit(doc)}>
                  Edit Draft
                </AppButton>
              )}
              {kind === "invoices" && (
                <>
                  <AppButton
                    variant="secondary"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError("");
                      try {
                        await downloadPdf(`${path}/pdf`);
                      } catch (error) {
                        setError(errorText(error));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Download PDF
                  </AppButton>
                  <AppButton
                    variant="secondary"
                    onClick={() => setAction("duplicate")}
                  >
                    Duplicate
                  </AppButton>
                  {doc.status !== "void" && (
                    <AppButton onClick={() => setAction("send")}>
                      Send Invoice
                    </AppButton>
                  )}
                  {isDraft && (
                    <AppButton
                      variant="secondary"
                      onClick={() => setAction("issue")}
                    >
                      Issue Invoice
                    </AppButton>
                  )}
                  {!isDraft && doc.status !== "void" && (
                    <AppButton
                      variant="secondary"
                      disabled={busy}
                      onClick={() => {
                        void getLink();
                      }}
                    >
                      Get Invoice Link
                    </AppButton>
                  )}
                  {open && (
                    <>
                      <AppButton
                        variant="secondary"
                        onClick={() => setAction("remind")}
                      >
                        Send Reminder
                      </AppButton>
                      {doc.currency === "NGN" && (
                        <AppButton
                          variant="secondary"
                          onClick={() => setAction("payment-link")}
                        >
                          Create Online Checkout
                        </AppButton>
                      )}
                    </>
                  )}
                </>
              )}
              {kind === "bills" && isDraft && (
                <AppButton onClick={() => setAction("approve")}>
                  Approve Bill
                </AppButton>
              )}
              {kind === "expenses" && (isDraft || doc.status === "pending") && (
                <AppButton onClick={() => setAction("record")}>
                  Record Paid Expense
                </AppButton>
              )}
              {open && (
                <AppButton onClick={() => setAction("payment")}>
                  Record Payment
                </AppButton>
              )}
              {isDraft && (
                <AppButton variant="danger" onClick={() => setAction("delete")}>
                  Delete Draft
                </AppButton>
              )}
              {!isDraft &&
                doc.status !== "void" &&
                doc.status !== "pending" && (
                  <AppButton variant="danger" onClick={() => setAction("void")}>
                    Void {singular(kind)}
                  </AppButton>
                )}
            </div>
            {kind === "invoices" && (
              <section inert={busy}>
                <RecordAttachments
                  orgId={orgId}
                  ownerType="invoice"
                  ownerId={doc.id}
                  onBusy={setUploading}
                />
              </section>
            )}
            {"attachments" in doc && doc.attachments && (
              <section>
                <h3>Attachments</h3>
                <ul>
                  {doc.attachments.map((file) => (
                    <li key={file.id}>
                      <a
                        href={safeLink(file.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {file.filename}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {"payments" in doc && doc.payments && (
              <RecordsTable
                label="Document payments"
                headers={["Payment", "Date", "Method", "Amount"]}
                rows={doc.payments.map((payment) => ({
                  id: payment.payment_id,
                  cells: [
                    payment.payment_number,
                    payment.payment_date,
                    humanize(payment.method),
                    formatMoney(payment.amount),
                  ],
                }))}
              />
            )}
          </>
        )}
      </Dialog>
      {doc && action === "payment" && "contact" in doc && (
        <PaymentEditor
          orgId={orgId}
          document={doc}
          direction={kind === "bills" ? "out" : "in"}
          onClose={() => setAction("")}
          onSaved={changed}
        />
      )}
      {doc && action && action !== "payment" && (
        <ActionDialog
          title={`${humanize(action)} ${singular(kind)}?`}
          submit={
            action === "send"
              ? "Send email"
              : action === "remind"
                ? "Send reminder"
                : humanize(action)
          }
          danger={["delete", "void"].includes(action)}
          onClose={() => setAction("")}
          onSubmit={async (data) => {
            if (action === "send" || action === "remind") {
              const result = await write<{ sent_to: string }>(
                `${path}/${action}`,
                {
                  to: String(data.get("to")),
                  ...(data.get("subject")
                    ? { subject: String(data.get("subject")) }
                    : {}),
                  ...(data.get("message")
                    ? { message: String(data.get("message")) }
                    : {}),
                },
              );
              setNotice(`Email sent to ${result.sent_to}.`);
              changed();
            } else if (action === "delete") {
              await write(path, undefined, "DELETE");
              onChanged();
              onClose();
            } else if (action === "payment-link") {
              const result = await write<{ checkout_url: string }>(
                `${path}/payment-link`,
              );
              const url = safeLink(result.checkout_url);
              if (!url)
                throw Error(
                  "We couldn’t verify the checkout link. Please try again.",
                );
              setCheckoutLink(true);
              setLink(url);
              setNotice(
                "Checkout created. Open the link to continue with the payment provider.",
              );
            } else if (action === "record" && "expense_number" in doc) {
              if (!doc.lines?.length)
                throw Error(
                  "Reload the expense to retrieve its complete lines.",
                );
              await write(
                path,
                {
                  contact_id: doc.contact_id || undefined,
                  payee_name: doc.contact_id ? undefined : doc.payee,
                  currency: doc.currency,
                  fx_rate: doc.fx_rate,
                  payment_date: doc.payment_date,
                  method: doc.method,
                  payment_account_id: doc.payment_account.id,
                  reference: doc.reference || "",
                  description: doc.description || "",
                  internal_notes: doc.internal_notes || "",
                  attachment_ids: doc.attachments?.map((file) => file.id) || [],
                  lines: doc.lines.map((line) => ({
                    account_id: line.account.id,
                    amount: line.amount.amount,
                    description: line.description || "",
                    tax_rate_id: line.tax_rate_id || undefined,
                  })),
                  status: "paid",
                },
                "PATCH",
              );
              changed();
            } else {
              const result = await write<Document>(
                `${path}/${action}`,
                action === "void"
                  ? {
                      reason: String(data.get("reason")),
                      date: String(data.get("date")),
                    }
                  : undefined,
              );
              if (action === "duplicate") {
                setNotice(
                  `Created draft ${docNumber(result)}. Find it in the invoice list.`,
                );
                onChanged();
              } else changed();
            }
          }}
        >
          {action === "send" || action === "remind" ? (
            <>
              <p>
                This sends a real email to the recipient.
                {isDraft &&
                  " Sending also issues this draft and posts it to your books."}
              </p>
              <Field
                label="Recipient Email"
                type="email"
                name="to"
                required
                defaultValue={"contact" in doc ? doc.contact.email || "" : ""}
              />
              <Field label="Email Subject" name="subject" maxLength={200} />
              <TextArea label="Email Message" name="message" maxLength={5000} />
            </>
          ) : action === "void" ? (
            <>
              <p>
                This reverses the accounting entry. Existing payments may need
                to be voided first.
              </p>
              <Field
                label="Void Reason"
                name="reason"
                required
                maxLength={500}
              />
              <Field
                label="Void Date"
                name="date"
                type="date"
                defaultValue={todayInLagos()}
                required
              />
            </>
          ) : (
            <p>
              {action === "issue"
                ? "This posts receivables, revenue and VAT to your books. It does not send an email."
                : action === "approve"
                  ? "Approving posts this bill and its payable to your books."
                  : action === "record"
                    ? "This records the expense as paid and posts it to your books. It does not transfer money."
                    : action === "payment-link"
                      ? "Create an online checkout for the remaining balance. Payment is completed separately at the provider."
                      : action === "delete"
                        ? "This permanently removes the draft."
                        : "Create a separate draft copy of this invoice."}
            </p>
          )}
        </ActionDialog>
      )}
    </>
  );
}

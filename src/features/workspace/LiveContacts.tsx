"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
import { formatMoney, humanize } from "./model";
import type {
  ApiContact,
  ApiContactStats,
  ApiContactSummary,
  ApiContactNote,
  ApiBank,
  ApiBankAccountLookup,
} from "./commerce-model";
import { useResource, workspaceRequest, errorText } from "./client";
import { NoBusiness, ResourceState } from "./UI";
import { ActionDialog, CursorPager, useCursor, useWrite } from "./CommerceUI";
import { DocumentList } from "./LiveDocuments";
import { PaymentList } from "./LivePayments";
import { RecordAttachments } from "./Attachments";
import styles from "@/features/dashboard/Dashboard.module.css";
import ui from "@/features/dashboard/Modules.module.css";

export function ContactEditor({
  orgId,
  contact,
  type = "customer",
  onSaved,
  onClose,
}: {
  orgId: string;
  contact?: ApiContact;
  type?: "customer" | "vendor";
  onSaved: (contact: ApiContact) => void;
  onClose: () => void;
}) {
  const [company, setCompany] = useState(contact?.is_company || false);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [body, setBody] = useState<Record<string, string>>(() => ({
    first_name: contact?.first_name || "",
    last_name: contact?.last_name || "",
    company_name: contact?.company_name || "",
    display_name: contact?.display_name || "",
    email: contact?.email || "",
    phone: contact?.phone || "",
    street: contact?.street || "",
    city: contact?.city || "",
    state: contact?.state || "",
    country: contact?.country || "NG",
    contact_type: contact?.contact_type || type,
    status: contact?.status || "active",
    tin: contact?.tin || "",
    legacy_tin: contact?.legacy_tin || "",
    bank_code: contact?.bank_code || "",
    account_number: contact?.account_number || "",
    account_name: contact?.account_name || "",
    currency: contact?.currency || "",
    payment_terms_days: contact?.payment_terms_days?.toString() || "",
    risk_level: contact?.risk_level || "low",
  }));
  const banks = useResource<{ data: ApiBank[] }>(
    step === 2 ? "banks" : undefined,
  );
  const write = useWrite();
  const update = (key: string, value: string) =>
    setBody((current) => ({ ...current, [key]: value }));
  const field = (key: string, label: string, max = 100, required = false) => (
    <Field
      key={key}
      label={label}
      value={body[key]}
      maxLength={max}
      required={required}
      disabled={busy}
      onChange={(event) => update(key, event.target.value)}
    />
  );
  return (
    <Dialog
      title={contact ? "Edit Contact" : "New Contact"}
      drawer
      sample={false}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <p className={styles.inlineNotice}>
        Profile, tax information and payment details are saved together.
      </p>
      <p className={styles.small}>
        Step {step + 1} of 3 ·{" "}
        {["Profile", "Tax Information", "Payment Details"][step]}
      </p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          if (
            step === 0 &&
            !(company
              ? body.company_name.trim()
              : body.first_name.trim() && body.last_name.trim())
          ) {
            setError("Enter a company name, or first and last names.");
            return;
          }
          setError("");
          if (
            step === 2 &&
            (body.bank_code || body.account_number) &&
            !body.account_name
          ) {
            setError(
              "Resolve the account name before saving bank details, or clear the bank and account number.",
            );
            return;
          }
          if (step < 2) {
            setStep(step + 1);
            return;
          }
          const payload: Record<string, unknown> = {
            is_company: company,
            contact_type: body.contact_type,
            country: body.country,
            status: body.status,
            risk_level: body.risk_level,
          };
          for (const [key, value] of Object.entries(body))
            if (
              value.trim() &&
              ![
                "contact_type",
                "country",
                "status",
                "risk_level",
                "payment_terms_days",
              ].includes(key)
            )
              payload[key] = value.trim();
          if (body.payment_terms_days !== "")
            payload.payment_terms_days = Number(body.payment_terms_days);
          setBusy(true);
          try {
            const result = await write<ApiContact>(
              `orgs/${orgId}/contacts${contact ? `/${contact.id}` : ""}`,
              payload,
              contact ? "PATCH" : "POST",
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
        {step === 0 ? (
          <>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={company}
                onChange={(event) => setCompany(event.target.checked)}
              />
              Business contact
            </label>
            {company ? (
              field("company_name", "Company Name", 200, true)
            ) : (
              <div className={styles.formColumns}>
                {field("first_name", "First Name", 100, true)}
                {field("last_name", "Last Name", 100, true)}
              </div>
            )}
            {field("display_name", "Display Name", 200)}
            <Select
              label="Contact Type"
              value={body.contact_type}
              onChange={(event) => update("contact_type", event.target.value)}
            >
              {["customer", "vendor", "both"].map((value) => (
                <option key={value} value={value}>
                  {humanize(value)}
                </option>
              ))}
            </Select>
            <Field
              label="Email"
              type="email"
              value={body.email}
              onChange={(event) => update("email", event.target.value)}
              maxLength={254}
            />
            {field("phone", "Phone Number", 30)}
            {field("street", "Street", 300)}
            <div className={styles.formColumns}>
              {field("city", "City")}
              {field("state", "State")}
            </div>
            <Field
              label="Country Code"
              value={body.country}
              pattern="[A-Z]{2}"
              maxLength={2}
              required
              onChange={(event) =>
                update("country", event.target.value.toUpperCase())
              }
            />
            <Select
              label="Status"
              value={body.status}
              onChange={(event) => update("status", event.target.value)}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </>
        ) : step === 1 ? (
          <>
            {field("tin", "Tax Identification Number", 30)}
            {field("legacy_tin", "Legacy TIN", 30)}
            <Select
              label="Risk Level"
              value={body.risk_level}
              onChange={(event) => update("risk_level", event.target.value)}
            >
              {["low", "medium", "high"].map((value) => (
                <option key={value} value={value}>
                  {humanize(value)}
                </option>
              ))}
            </Select>
          </>
        ) : (
          <>
            <Select
              label="Currency"
              value={body.currency}
              onChange={(event) => update("currency", event.target.value)}
            >
              <option value="">Business base currency</option>
              {["NGN", "USD", "GBP", "EUR"].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </Select>
            <Field
              label="Payment Terms (days)"
              type="number"
              min={0}
              max={365}
              value={body.payment_terms_days}
              onChange={(event) =>
                update("payment_terms_days", event.target.value)
              }
            />
            <ResourceState
              {...banks}
              variant="progress"
              label="Loading banks"
            />
            <Select
              label="Bank"
              value={body.bank_code}
              onChange={(event) => {
                update("bank_code", event.target.value);
                update("account_name", "");
              }}
            >
              <option value="">No bank details</option>
              {banks.data?.data.map((bank) => (
                <option key={bank.code} value={bank.code}>
                  {bank.name}
                </option>
              ))}
            </Select>
            <Field
              label="Account Number"
              value={body.account_number}
              pattern="[0-9]{10}"
              maxLength={10}
              onChange={(event) => {
                update("account_number", event.target.value);
                update("account_name", "");
              }}
            />
            <Field label="Account Name" value={body.account_name} readOnly />
            <AppButton
              variant="secondary"
              disabled={
                busy || !body.bank_code || !/^\d{10}$/.test(body.account_number)
              }
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  const lookup = await workspaceRequest<ApiBankAccountLookup>(
                    `orgs/${orgId}/bank-account-lookup`,
                    {
                      method: "POST",
                      body: {
                        bank_code: body.bank_code,
                        account_number: body.account_number,
                      },
                    },
                  );
                  update("account_name", lookup.account_name);
                } catch (error) {
                  setError(errorText(error));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Resolve Account Name
            </AppButton>
            <p className={styles.small}>
              Bank details are optional. Changing them replaces the contact’s
              existing payment details.
            </p>
          </>
        )}
        <div className={styles.dialogActions}>
          <AppButton
            variant="secondary"
            disabled={busy}
            onClick={() => (step ? setStep(step - 1) : onClose())}
          >
            Back
          </AppButton>
          <AppButton type="submit" aria-busy={busy} disabled={busy}>
            {busy ? "Saving…" : step < 2 ? "Continue" : "Save contact"}
          </AppButton>
        </div>
      </form>
    </Dialog>
  );
}
export function LiveContacts({ vendor = false }: { vendor?: boolean }) {
  const { snapshot } = useWorkspace();
  return snapshot.organization ? (
    <ContactsBody
      key={snapshot.organization.id}
      orgId={snapshot.organization.id}
      vendor={vendor}
    />
  ) : (
    <NoBusiness />
  );
}
function ContactsBody({ orgId, vendor }: { orgId: string; vendor: boolean }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState(vendor ? "vendor" : "");
  const [status, setStatus] = useState("");
  const [balance, setBalance] = useState("");
  const params = new URLSearchParams();
  if (q) params.set("search", q);
  if (type) params.set("type", type);
  if (status) params.set("status", status);
  if (balance) params.set("has_balance", balance);
  const list = useCursor<ApiContact>(`orgs/${orgId}/contacts?${params}`);
  const stats = useResource<ApiContactStats>(`orgs/${orgId}/contacts/stats`);
  const [edit, setEdit] = useState<ApiContact | "new">();
  const [remove, setRemove] = useState<ApiContact>();
  const write = useWrite();
  return (
    <>
      <ModuleHeading
        section={vendor ? "Expenses & Bills" : "Customers & Vendors"}
        title={vendor ? "Vendors" : "Customers & Vendors"}
        description="Manage contacts, balances and payment information."
      >
        <AppButton onClick={() => setEdit("new")}>
          Add New {vendor ? "Vendor" : "Contact"}
        </AppButton>
      </ModuleHeading>
      <ResourceState
        {...stats}
        variant="summary"
        label="Loading contact totals"
      />
      {stats.data && (
        <SummaryCards
          items={[
            { label: "Total Customers", value: stats.data.customers.count },
            { label: "Total Vendors", value: stats.data.vendors.count },
            {
              label: "Total Receivables",
              value: formatMoney(stats.data.receivables.amount),
            },
            {
              label: "Total Payables",
              value: formatMoney(stats.data.payables.amount),
            },
          ]}
        />
      )}
      <p className={styles.small}>
        Summary cards are business totals. Filters apply to the list.
      </p>
      <Panel className={styles.filters}>
        <Search
          label="Search contacts"
          value={q}
          onChange={(value) => setQ(value.slice(0, 100))}
        />
        <Select
          label="Contact type filter"
          value={type}
          onChange={(event) => setType(event.target.value)}
        >
          <option value="">All types</option>
          {["customer", "vendor", "both"].map((value) => (
            <option key={value} value={value}>
              {humanize(value)}
            </option>
          ))}
        </Select>
        <Select
          label="Contact status filter"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
        <Select
          label="Contact balance filter"
          value={balance}
          onChange={(event) => setBalance(event.target.value)}
        >
          <option value="">All balances</option>
          <option value="true">Outstanding</option>
          <option value="false">No balance</option>
        </Select>
      </Panel>
      <ResourceState {...list} variant="table" label="Loading contacts" />
      {list.data && (
        <RecordsTable
          pagination={false}
          label="Contacts"
          headers={[
            "Name",
            "Type",
            "Email / Phone",
            "Receivable",
            "Payable",
            "Status",
            "Action",
          ]}
          rows={list.data.data.map((contact) => ({
            id: contact.id,
            cells: [
              <Link
                key="name"
                className={styles.recordLink}
                href={`/dashboard/customers/${contact.id}`}
              >
                {contact.display_name}
              </Link>,
              humanize(contact.contact_type),
              <div key="identity">
                {contact.email || "—"}
                <small>{contact.phone || "—"}</small>
              </div>,
              formatMoney(contact.receivable),
              formatMoney(contact.payable),
              <Status key="status">{humanize(contact.status)}</Status>,
            ],
            actions: [
              { label: "Edit", onClick: () => setEdit(contact) },
              {
                label: "Delete",
                danger: true,
                onClick: () => setRemove(contact),
              },
            ],
          }))}
        />
      )}
      <CursorPager resource={list} />
      {edit && (
        <ContactEditor
          orgId={orgId}
          type={vendor ? "vendor" : "customer"}
          contact={edit === "new" ? undefined : edit}
          onClose={() => setEdit(undefined)}
          onSaved={() => {
            list.reload();
            stats.reload();
          }}
        />
      )}
      {remove && (
        <ActionDialog
          title="Delete Contact?"
          danger
          onClose={() => setRemove(undefined)}
          onSubmit={async () => {
            await write(
              `orgs/${orgId}/contacts/${remove.id}`,
              undefined,
              "DELETE",
            );
            list.reload();
            stats.reload();
          }}
        >
          <p>
            This removes {remove.display_name}. Contacts with outstanding
            balances cannot be deleted.
          </p>
        </ActionDialog>
      )}
    </>
  );
}
export function LiveContactDetails({ id }: { id: string }) {
  const { snapshot } = useWorkspace();
  return snapshot.organization ? (
    <ContactBody
      key={`${snapshot.organization.id}:${id}`}
      orgId={snapshot.organization.id}
      id={id}
    />
  ) : (
    <NoBusiness />
  );
}
function ContactBody({ orgId, id }: { orgId: string; id: string }) {
  const router = useRouter();
  const contact = useResource<ApiContact>(`orgs/${orgId}/contacts/${id}`);
  const summary = useResource<ApiContactSummary>(
    `orgs/${orgId}/contacts/${id}/summary`,
  );
  const query = useSearchParams();
  const initial = query.get("tab") || "overview";
  const [tab, setTab] = useState(
    (
      {
        invoice: "Invoices",
        invoices: "Invoices",
        bills: "Bills",
        payments: "Payments",
        notes: "Notes",
      } as Record<string, string>
    )[initial] || "Overview",
  );
  const [edit, setEdit] = useState(false);
  const [remove, setRemove] = useState(false);
  const [addNote, setAddNote] = useState(false);
  const [uploading, setUploading] = useState(false);
  const notes = useCursor<ApiContactNote>(
    `orgs/${orgId}/contacts/${id}/notes?`,
  );
  const write = useWrite();
  const value = contact.data;
  return (
    <>
      <Link href="/dashboard/customers">← All contacts</Link>
      <ModuleHeading
        section="Customers & Vendors"
        title={value?.display_name || "Contact Details"}
        description="Profile, invoices, bills, payments and notes."
      >
        <AppButton
          disabled={!value || uploading}
          variant="secondary"
          onClick={() => setEdit(true)}
        >
          Edit Contact Details
        </AppButton>
        <AppButton
          disabled={!value || uploading}
          variant="danger"
          onClick={() => setRemove(true)}
        >
          Delete Contact
        </AppButton>
      </ModuleHeading>
      <ResourceState
        {...contact}
        variant="details"
        label="Loading contact details"
      />
      {value && (
        <>
          <div
            role="tablist"
            aria-label="Contact details"
            className={styles.tabs}
          >
            {["Overview", "Invoices", "Bills", "Payments", "Notes"].map(
              (name) => (
                <button
                  key={name}
                  role="tab"
                  disabled={uploading}
                  aria-selected={tab === name}
                  onClick={() => setTab(name)}
                >
                  {name}
                </button>
              ),
            )}
          </div>
          {tab === "Overview" ? (
            <>
              <Panel className={ui.settingsContent}>
                <h2>{value.display_name}</h2>
                <dl className={ui.profileGrid}>
                  {[
                    ["Type", humanize(value.contact_type)],
                    ["Email", value.email],
                    ["Phone", value.phone],
                    [
                      "Address",
                      [value.street, value.city, value.state, value.country]
                        .filter(Boolean)
                        .join(", "),
                    ],
                    ["TIN", value.tin],
                    ["Legacy TIN", value.legacy_tin],
                    [
                      "Payment terms",
                      value.payment_terms_days == null
                        ? "Business default"
                        : `${value.payment_terms_days} days`,
                    ],
                    ["Bank", value.bank_name],
                    ["Account name", value.account_name],
                    ["Account number", value.account_number],
                    ["Currency", value.currency],
                    ["Risk level", humanize(value.risk_level)],
                  ].map(([label, text]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{text || "Not provided"}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>
              <Panel className={ui.settingsContent}>
                <RecordAttachments
                  orgId={orgId}
                  ownerType="contact"
                  ownerId={id}
                  onBusy={setUploading}
                />
              </Panel>
              <ResourceState
                {...summary}
                variant="summary"
                label="Loading contact balances"
              />
              {summary.data && (
                <SummaryCards
                  items={[
                    {
                      label: "Total Invoiced",
                      value: formatMoney(summary.data.total_invoiced),
                    },
                    {
                      label: "Payments Received",
                      value: formatMoney(summary.data.payments_received),
                    },
                    {
                      label: "Outstanding",
                      value: formatMoney(summary.data.outstanding),
                    },
                    {
                      label: "Vendor Payable",
                      value: formatMoney(summary.data.payable),
                    },
                  ]}
                />
              )}
            </>
          ) : tab === "Invoices" || tab === "Bills" ? (
            <DocumentList
              orgId={orgId}
              kind={tab === "Invoices" ? "invoices" : "bills"}
              contactId={id}
            />
          ) : tab === "Payments" ? (
            <PaymentList orgId={orgId} contactId={id} />
          ) : (
            <>
              <AppButton onClick={() => setAddNote(true)}>Add Note</AppButton>
              <ResourceState
                {...notes}
                variant="table"
                label="Loading contact notes"
              />
              {notes.data && (
                <RecordsTable
                  pagination={false}
                  label="Contact notes"
                  headers={["Note", "Category", "Invoice", "Author", "Created"]}
                  rows={notes.data.data.map((note) => ({
                    id: note.id,
                    cells: [
                      note.body,
                      humanize(note.category),
                      note.invoice_number || "—",
                      note.author_name,
                      new Date(note.created_at).toLocaleString(),
                    ],
                  }))}
                />
              )}
              <CursorPager resource={notes} />
            </>
          )}
          {edit && (
            <ContactEditor
              orgId={orgId}
              contact={value}
              onClose={() => setEdit(false)}
              onSaved={() => {
                contact.reload();
                summary.reload();
              }}
            />
          )}
          {remove && (
            <ActionDialog
              title="Delete Contact?"
              danger
              onClose={() => setRemove(false)}
              onSubmit={async () => {
                await write(
                  `orgs/${orgId}/contacts/${id}`,
                  undefined,
                  "DELETE",
                );
                router.replace("/dashboard/customers");
              }}
            >
              <p>
                Contacts with an outstanding receivable or payable cannot be
                deleted.
              </p>
            </ActionDialog>
          )}
          {addNote && (
            <ActionDialog
              title="Add Note"
              submit="Save note"
              onClose={() => setAddNote(false)}
              onSubmit={async (data) => {
                await write(`orgs/${orgId}/contacts/${id}/notes`, {
                  body: String(data.get("body")),
                  category: String(data.get("category")),
                  ...(data.get("invoice_id")
                    ? { invoice_id: String(data.get("invoice_id")) }
                    : {}),
                });
                notes.reload();
              }}
            >
              <TextArea label="Note" name="body" />
              <Select label="Note Category" name="category">
                {["general", "dispute", "payment", "follow_up"].map((value) => (
                  <option key={value} value={value}>
                    {humanize(value)}
                  </option>
                ))}
              </Select>
            </ActionDialog>
          )}
        </>
      )}
    </>
  );
}

"use client";
import { RemoteSelect } from "./CommerceUI";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { downloadDemoCsv } from "@/features/dashboard/demo";
import { workspaceRequest, useResource, errorText } from "./client";
import {
  accountSubtypes,
  formatMoney,
  humanize,
  journalInputErrors,
  toMinor,
  todayInLagos,
  type Account,
  type Journal,
  type JournalInput,
  type Page,
  type TrialBalance,
} from "./model";
import { LiveNotice, NoBusiness, ResourceState } from "./UI";
import styles from "@/features/dashboard/Dashboard.module.css";
import ui from "@/features/dashboard/Modules.module.css";

function ConfirmAction({
  title,
  description,
  onClose,
  action,
  children,
}: {
  title: string;
  description: string;
  onClose: () => void;
  action: () => Promise<void>;
  children?: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog
      title={title}
      sample={false}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <p>{description}</p>
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
        {children}
      </fieldset>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.dialogActions}>
        <AppButton variant="secondary" disabled={busy} onClick={onClose}>
          Cancel
        </AppButton>
        <AppButton
          aria-busy={busy}
          disabled={busy}
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            setError("");
            try {
              await action();
              onClose();
            } catch (error) {
              setError(errorText(error));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Saving…" : "Confirm"}
        </AppButton>
      </div>
    </Dialog>
  );
}
function AccountEditor({
  orgId,
  accounts,
  account,
  parent,
  onSaved,
  onClose,
}: {
  orgId: string;
  accounts: Account[];
  account?: Account;
  parent?: string;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [type, setType] = useState(account?.account_type || "asset");
  const [subtype, setSubtype] = useState(
    account?.account_subtype || "current_asset",
  );
  const [sub, setSub] = useState(!!(account?.parent_id || parent));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog
      title={account ? "Edit Account" : "New Account"}
      sample={false}
      drawer
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const data = new FormData(event.currentTarget);
          const body: Record<string, unknown> = {
            code: String(data.get("code")).trim(),
            name: String(data.get("name")).trim(),
            account_subtype: subtype,
            detail_type: String(data.get("detail_type")),
            description: String(data.get("description")),
          };
          if (sub) body.parent_id = data.get("parent_id");
          else if (account?.parent_id) body.remove_parent = true;
          if (!account) {
            body.account_type = type;
            const currency = data.get("currency");
            if (currency) body.currency = currency;
          }
          setBusy(true);
          setError("");
          try {
            await workspaceRequest(
              `orgs/${orgId}/accounts${account ? `/${account.id}` : ""}`,
              { method: account ? "PATCH" : "POST", body },
            );
            onSaved();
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
        <Field
          label="Account Code"
          name="code"
          defaultValue={account?.code}
          maxLength={20}
          pattern="[0-9A-Za-z][0-9A-Za-z.\-]{0,19}"
          required
          disabled={busy}
        />
        <Field
          label="Account Name"
          name="name"
          defaultValue={account?.name}
          maxLength={150}
          required
          disabled={busy}
        />
        <Select
          label="Account Type"
          value={type}
          disabled={!!account || busy}
          onChange={(event) => {
            setType(event.target.value);
            setSubtype(accountSubtypes[event.target.value][0]);
          }}
        >
          {Object.keys(accountSubtypes).map((value) => (
            <option key={value} value={value}>
              {humanize(value)}
            </option>
          ))}
        </Select>
        <Select
          label="Account Subtype"
          value={subtype}
          onChange={(event) => setSubtype(event.target.value)}
          disabled={busy}
        >
          {Array.from(
            new Set([
              ...(accountSubtypes[type] || []),
              ...(account ? [account.account_subtype] : []),
            ]),
          ).map((value) => (
            <option key={value} value={value}>
              {humanize(value)}
            </option>
          ))}
        </Select>
        <Field
          label="Detail Type"
          name="detail_type"
          defaultValue={account?.detail_type || ""}
          maxLength={100}
          disabled={busy}
        />
        {!account && (
          <Select label="Currency" name="currency" disabled={busy}>
            <option value="">Business base currency</option>
            {["NGN", "USD", "GBP", "EUR"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </Select>
        )}
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={sub}
            disabled={busy}
            onChange={(event) => setSub(event.target.checked)}
          />
          Make this a subaccount
        </label>
        {sub && (
          <Select
            label="Parent Account"
            name="parent_id"
            required
            defaultValue={account?.parent_id || parent || ""}
            disabled={busy}
          >
            <option value="">Select parent</option>
            {accounts
              .filter((item) => item.id !== account?.id && !item.archived_at)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} · {item.name}
                </option>
              ))}
          </Select>
        )}
        <TextArea
          label="Description"
          name="description"
          maxLength={500}
          disabled={busy}
          defaultValue={account?.description || ""}
        />
        <p className={styles.inlineNotice}>
          The account API does not accept opening balances. Record opening
          amounts through an appropriate journal. Bank balances require a
          separate bank integration.
        </p>
        <div className={styles.dialogActions}>
          <AppButton variant="secondary" disabled={busy} onClick={onClose}>
            Back
          </AppButton>
          <AppButton type="submit" aria-busy={busy} disabled={busy}>
            {busy ? "Saving…" : "Save account"}
          </AppButton>
        </div>
      </form>
    </Dialog>
  );
}
export function LiveAccounts() {
  const { snapshot } = useWorkspace();
  return snapshot.organization ? (
    <AccountsBody
      key={snapshot.organization.id}
      orgId={snapshot.organization.id}
    />
  ) : (
    <NoBusiness />
  );
}
function AccountsBody({ orgId }: { orgId: string }) {
  const resource = useResource<{ data: Account[] }>(
    `orgs/${orgId}/accounts?include_archived=true`,
  );
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [archived, setArchived] = useState(false);
  const [edit, setEdit] = useState<Account | "new">();
  const [parent, setParent] = useState<string>();
  const [archive, setArchive] = useState<Account>();
  const rows = (resource.data?.data || []).filter(
    (item) =>
      (archived || !item.archived_at) &&
      (!type || item.account_type === type) &&
      `${item.name} ${item.code} ${item.detail_type || ""}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <ModuleHeading
        section="Accounting"
        title="Chart of Accounts"
        description="Manage the accounts that organize your financial records."
      >
        <AppButton
          disabled={!resource.data}
          onClick={() => {
            setParent(undefined);
            setEdit("new");
          }}
        >
          + New Account
        </AppButton>
      </ModuleHeading>
      <LiveNotice />
      <ResourceState
        {...resource}
        variant="table"
        label="Loading chart of accounts"
      />
      {resource.data && (
        <>
          <Panel className={styles.filters}>
            <Search label="Search accounts" value={q} onChange={setQ} />
            <Select
              label="Account type filter"
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              <option value="">All account types</option>
              {Object.keys(accountSubtypes).map((value) => (
                <option key={value} value={value}>
                  {humanize(value)}
                </option>
              ))}
            </Select>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={archived}
                onChange={(event) => setArchived(event.target.checked)}
              />
              Include archived
            </label>
            <AppButton
              variant="secondary"
              onClick={() =>
                downloadDemoCsv(
                  "coreone-accounts.csv",
                  [
                    "Code",
                    "Name",
                    "Type",
                    "Subtype",
                    "Balance in minor units",
                    "Currency",
                    "Status",
                  ],
                  rows.map((item) => [
                    item.code,
                    item.name,
                    item.account_type,
                    item.account_subtype,
                    item.balance.amount,
                    item.balance.currency,
                    item.archived_at ? "Archived" : "Active",
                  ]),
                )
              }
            >
              Export
            </AppButton>
          </Panel>
          <RecordsTable
            key={q + type + archived}
            label="Live chart of accounts"
            headers={[
              "Code",
              "Name",
              "Account type",
              "Subtype",
              "Balance",
              "Status",
              "Action",
            ]}
            rows={rows.map((item) => ({
              id: item.id,
              cells: [
                item.code,
                item.name,
                humanize(item.account_type),
                humanize(item.account_subtype),
                formatMoney(item.balance),
                item.archived_at
                  ? "Archived"
                  : item.is_system
                    ? "System account"
                    : "Active",
              ],
              actions: item.archived_at
                ? []
                : [
                    { label: "Edit", onClick: () => setEdit(item) },
                    {
                      label: "Create Subaccount",
                      onClick: () => {
                        setParent(item.id);
                        setEdit("new");
                      },
                    },
                    ...(!item.is_system
                      ? [
                          {
                            label: "Archive Account",
                            danger: true,
                            onClick: () => setArchive(item),
                          },
                        ]
                      : []),
                  ],
            }))}
          />
        </>
      )}
      {edit && resource.data && (
        <AccountEditor
          orgId={orgId}
          accounts={resource.data.data}
          account={edit === "new" ? undefined : edit}
          parent={parent}
          onClose={() => setEdit(undefined)}
          onSaved={resource.reload}
        />
      )}{" "}
      {archive && (
        <ConfirmAction
          title="Archive Account?"
          description={`Archive ${archive.code} · ${archive.name}? Existing records are retained; this is not deletion.`}
          onClose={() => setArchive(undefined)}
          action={async () => {
            await workspaceRequest(
              `orgs/${orgId}/accounts/${archive.id}/archive`,
              { method: "POST" },
            );
            resource.reload();
          }}
        />
      )}
    </>
  );
}
function JournalEditor({
  orgId,
  accounts,
  journal,
  onSaved,
  onClose,
}: {
  orgId: string;
  accounts: Account[];
  journal?: Journal;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [lines, setLines] = useState(() =>
    journal
      ? journal.lines.map((line) => ({
          account_id: line.account.id,
          contact_id: line.contact_id || "",
          description: line.description || "",
          debit: (line.debit.amount / 100).toFixed(2),
          credit: (line.credit.amount / 100).toFixed(2),
        }))
      : [
          {
            account_id: "",
            contact_id: "",
            description: "",
            debit: "0",
            credit: "0",
          },
          {
            account_id: "",
            contact_id: "",
            description: "",
            debit: "0",
            credit: "0",
          },
        ],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const key = useRef(crypto.randomUUID());
  const refs = useRef<JournalInput | undefined>(undefined);
  function line(index: number, field: string, value: string) {
    setLines((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    );
  }
  const currency = journal?.total.currency || accounts[0]?.balance.currency;
  const totals = useMemo(() => {
    try {
      const debit = lines.reduce((sum, line) => sum + toMinor(line.debit), 0);
      const credit = lines.reduce((sum, line) => sum + toMinor(line.credit), 0);
      return Number.isSafeInteger(debit) && Number.isSafeInteger(credit)
        ? { debit, credit }
        : undefined;
    } catch {
      return undefined;
    }
  }, [lines]);
  return (
    <Dialog
      title={journal ? "Edit Draft Journal" : "New Journal Entry"}
      sample={false}
      drawer
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const form = new FormData(event.currentTarget);
          let body: JournalInput;
          try {
            body = {
              entry_date: String(form.get("entry_date")),
              title: String(form.get("title")),
              memo: String(form.get("memo")),
              lines: lines.map((item) => ({
                ...item,
                contact_id: item.contact_id || undefined,
                debit: toMinor(item.debit),
                credit: toMinor(item.credit),
              })),
            };
            const invalid = journalInputErrors(body);
            if (invalid) throw Error(invalid);
          } catch (error) {
            setError(errorText(error));
            return;
          }
          if (
            refs.current &&
            JSON.stringify(refs.current) !== JSON.stringify(body)
          )
            key.current = crypto.randomUUID();
          refs.current = body;
          setBusy(true);
          setError("");
          try {
            await workspaceRequest(
              `orgs/${orgId}/journals${journal ? `/${journal.id}` : ""}`,
              { method: journal ? "PATCH" : "POST", body, key: key.current },
            );
            onSaved();
            onClose();
          } catch (error) {
            setError(errorText(error));
          } finally {
            setBusy(false);
          }
        }}
      >
        <LiveNotice>
          Save creates or updates a draft. It does not post the journal. Amounts
          are in the business base currency (
          {currency || "shown on the accounts"}).
        </LiveNotice>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <Field
          label="Journal Date"
          name="entry_date"
          type="date"
          defaultValue={journal?.entry_date || todayInLagos()}
          required
          disabled={busy}
        />
        <Field
          label="Journal Title"
          name="title"
          defaultValue={journal?.title || ""}
          maxLength={200}
          disabled={busy}
        />
        {lines.map((item, index) => (
          <fieldset key={index} className={ui.journalLine}>
            <legend>Line {index + 1}</legend>
            <Select
              label={`Account ${index + 1}`}
              value={item.account_id}
              disabled={busy}
              onChange={(event) =>
                line(index, "account_id", event.target.value)
              }
              required
            >
              <option value="">Select account</option>
              {accounts
                .filter(
                  (account) =>
                    !account.archived_at &&
                    (!account.currency ||
                      account.currency === account.balance.currency),
                )
                .map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.code} · {account.name}
                  </option>
                ))}
            </Select>
            <RemoteSelect
              label={`Contact ${index + 1}`}
              path={`orgs/${orgId}/contacts`}
              value={item.contact_id}
              disabled={busy}
              required={["accounts_receivable", "accounts_payable"].includes(
                accounts.find((account) => account.id === item.account_id)
                  ?.account_subtype || "",
              )}
              onChange={(value) => line(index, "contact_id", value)}
            />
            <Field
              label={`Description ${index + 1}`}
              value={item.description}
              maxLength={500}
              onChange={(event) =>
                line(index, "description", event.target.value)
              }
              disabled={busy}
            />
            <div className={styles.formColumns}>
              <Field
                label={`Debit ${index + 1}`}
                value={item.debit}
                inputMode="decimal"
                pattern="[0-9]+([.][0-9]{1,2})?"
                onChange={(event) => line(index, "debit", event.target.value)}
                disabled={busy}
              />
              <Field
                label={`Credit ${index + 1}`}
                value={item.credit}
                inputMode="decimal"
                pattern="[0-9]+([.][0-9]{1,2})?"
                onChange={(event) => line(index, "credit", event.target.value)}
                disabled={busy}
              />
            </div>
            <AppButton
              variant="secondary"
              disabled={busy || lines.length <= 1}
              onClick={() =>
                setLines((current) => current.filter((_, i) => i !== index))
              }
            >
              Remove line {index + 1}
            </AppButton>
          </fieldset>
        ))}
        <AppButton
          variant="secondary"
          disabled={busy || lines.length >= 500}
          onClick={() =>
            setLines((current) => [
              ...current,
              {
                account_id: "",
                contact_id: "",
                description: "",
                debit: "0",
                credit: "0",
              },
            ])
          }
        >
          + Add Journal Line
        </AppButton>
        <p className={styles.inlineNotice}>
          Receivable/payable control accounts require a contact. Attachments and
          foreign-currency journal editing are not supported here yet.
        </p>
        {totals && currency && (
          <dl className={styles.invoiceTotals}>
            <div>
              <dt>Total debits</dt>
              <dd>{formatMoney({ amount: totals.debit, currency })}</dd>
            </div>
            <div>
              <dt>Total credits</dt>
              <dd>{formatMoney({ amount: totals.credit, currency })}</dd>
            </div>
            <div>
              <dt>Difference</dt>
              <dd>
                {formatMoney({
                  amount: totals.debit - totals.credit,
                  currency,
                })}
              </dd>
            </div>
          </dl>
        )}
        <TextArea
          label="Memo"
          name="memo"
          maxLength={2000}
          disabled={busy}
          defaultValue={journal?.memo || ""}
        />
        <div className={styles.dialogActions}>
          <AppButton variant="secondary" disabled={busy} onClick={onClose}>
            Back
          </AppButton>
          <AppButton type="submit" aria-busy={busy} disabled={busy}>
            {busy ? "Saving…" : "Save draft"}
          </AppButton>
        </div>
      </form>
    </Dialog>
  );
}
function JournalView({
  journal,
  onClose,
}: {
  journal: Journal;
  onClose: () => void;
}) {
  return (
    <Dialog
      title="Journal Entry Details"
      sample={false}
      drawer
      onClose={onClose}
    >
      <h3>{journal.title || journal.entry_number || "Untitled journal"}</h3>
      <dl className={ui.detailList}>
        {[
          ["Number", journal.entry_number || "Not numbered until posting"],
          ["Date", journal.entry_date],
          ["Status", humanize(journal.status)],
          ["Source", humanize(journal.source_type)],
          ["Total debits", formatMoney(journal.total)],
          [
            "Total credits",
            formatMoney({
              amount: journal.lines.reduce(
                (sum, line) => sum + line.base_credit.amount,
                0,
              ),
              currency: journal.total.currency,
            }),
          ],
          [
            "Difference",
            formatMoney({
              amount:
                journal.total.amount -
                journal.lines.reduce(
                  (sum, line) => sum + line.base_credit.amount,
                  0,
                ),
              currency: journal.total.currency,
            }),
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <RecordsTable
        label="Live journal lines"
        headers={["Account", "Description", "Debit", "Credit"]}
        rows={journal.lines.map((line) => ({
          id: String(line.line_no),
          cells: [
            `${line.account.code} · ${line.account.name}`,
            line.description || "—",
            formatMoney(line.base_debit),
            formatMoney(line.base_credit),
          ],
        }))}
      />
      <h3>Memo</h3>
      <p>{journal.memo || "No memo"}</p>
    </Dialog>
  );
}
export function LiveJournals({ report = false }: { report?: boolean }) {
  const { snapshot } = useWorkspace();
  return snapshot.organization ? (
    <JournalsBody
      key={snapshot.organization.id}
      orgId={snapshot.organization.id}
      report={report}
    />
  ) : (
    <NoBusiness />
  );
}
function JournalsBody({ orgId, report }: { orgId: string; report: boolean }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(report ? "posted" : "");
  const [date, setDate] = useState("");
  const [cursors, setCursors] = useState<string[]>([""]);
  const [page, setPage] = useState(0);
  const base = `orgs/${orgId}/journals`;
  const params = useMemo(() => {
    const search = new URLSearchParams({ limit: "8" });
    if (q) search.set("search", q);
    if (status) search.set("status", status);
    if (date) {
      search.set("from", date);
      search.set("to", date);
    }
    return search;
  }, [q, status, date]);
  const list = useResource<Page<Journal>>(
    `${base}?${params}&cursor=${encodeURIComponent(cursors[page] || "")}`,
  );
  const accounts = useResource<{ data: Account[] }>(`orgs/${orgId}/accounts`);
  const [edit, setEdit] = useState<Journal | "new">();
  const [view, setView] = useState<Journal>();
  const [action, setAction] = useState<{
    journal: Journal;
    kind: "delete" | "post" | "reverse";
  }>();
  const [reason, setReason] = useState("");
  const [reverseDate, setReverseDate] = useState(todayInLagos());
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState<number>();
  const abort = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => abort.current?.abort(), []);
  const actionKey = useRef(crypto.randomUUID());
  function reset() {
    setCursors([""]);
    setPage(0);
  }
  function choose(journal: Journal, kind: "delete" | "post" | "reverse") {
    actionKey.current = crypto.randomUUID();
    setAction({ journal, kind });
    setReason("");
    setReverseDate(todayInLagos());
  }
  const entries = list.data?.data || [];
  async function exportRows() {
    if (exporting !== undefined) return;
    abort.current = new AbortController();
    setExporting(0);
    setError("");
    try {
      const rows: Journal[] = [];
      const seen = new Set<string>();
      let cursor = "";
      do {
        const query = new URLSearchParams(params);
        query.set("limit", "100");
        if (cursor) query.set("cursor", cursor);
        const response = await workspaceRequest<Page<Journal>>(
          `${base}?${query}`,
          { signal: abort.current.signal },
        );
        rows.push(...response.data);
        setExporting(rows.length);
        if (!response.page_info.has_more) break;
        const next = response.page_info.next_cursor;
        if (!next || seen.has(next))
          throw Error(
            "The API returned an invalid continuation cursor. No partial report was downloaded.",
          );
        seen.add(next);
        cursor = next;
      } while (true);
      downloadDemoCsv(
        "coreone-journals.csv",
        [
          "Number",
          "Date",
          "Title",
          "Status",
          "Source",
          "Total debit in minor units",
          "Currency",
        ],
        rows.map((entry) => [
          entry.entry_number || entry.id,
          entry.entry_date,
          entry.title || "",
          entry.status,
          entry.source_type,
          entry.total.amount,
          entry.total.currency,
        ]),
      );
      setNotice(`Exported ${rows.length} matching journal entries.`);
    } catch (error) {
      if (!abort.current.signal.aborted) setError(errorText(error));
    } finally {
      setExporting(undefined);
    }
  }
  return (
    <>
      <ModuleHeading
        section={report ? "Reporting" : "Accounting"}
        title={report ? "Journal Entries Report" : "Journal Entries"}
        description={
          report
            ? "View posted journals and export matching entries from the API."
            : "Create draft adjustments, then post them to your books."
        }
      >
        {!report && (
          <AppButton disabled={!accounts.data} onClick={() => setEdit("new")}>
            + Journal Entry
          </AppButton>
        )}
        <AppButton
          variant="secondary"
          aria-busy={exporting !== undefined}
          disabled={exporting !== undefined}
          onClick={exportRows}
        >
          {exporting !== undefined
            ? `Exporting ${exporting} entries…`
            : "Export report"}
        </AppButton>
        {exporting !== undefined && (
          <AppButton variant="secondary" onClick={() => abort.current?.abort()}>
            Cancel export
          </AppButton>
        )}
      </ModuleHeading>
      <LiveNotice>
        {report
          ? "Read-only journal report from the selected business. Filters and exports do not change your books."
          : "API records for the selected business. Drafts do not affect posted balances; posting and reversal affect your books."}
      </LiveNotice>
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
      <ResourceState
        {...accounts}
        variant="progress"
        label="Loading account options"
      />
      <Panel className={styles.filters}>
        <Search
          label="Search live journals"
          value={q}
          onChange={(value) => {
            setQ(value.slice(0, 100));
            reset();
          }}
        />
        <Select
          label="Journal status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            reset();
          }}
        >
          <option value="">All statuses</option>
          {["draft", "posted", "reversed"].map((value) => (
            <option key={value} value={value}>
              {humanize(value)}
            </option>
          ))}
        </Select>
        <Field
          label="Journal date filter"
          type="date"
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            reset();
          }}
        />
      </Panel>
      <ResourceState {...list} variant="table" label="Loading journals" />
      {list.data && (
        <>
          <p className={styles.small}>
            Showing API page {page + 1}; {entries.length} entries on this page.
            Exports include every page matching these filters.
          </p>
          <RecordsTable
            pagination={false}
            label="Live journal entries"
            headers={[
              "Number",
              "Title",
              "Date",
              "Debit",
              "Credit",
              "Status",
              "Action",
            ]}
            rows={entries.map((journal) => ({
              id: journal.id,
              cells: [
                <button
                  key="view"
                  className={styles.recordButton}
                  onClick={() => setView(journal)}
                >
                  {journal.entry_number || "Draft"}
                </button>,
                journal.title || "Untitled",
                journal.entry_date,
                formatMoney(journal.total),
                formatMoney({
                  amount: journal.lines.reduce(
                    (sum, line) => sum + line.base_credit.amount,
                    0,
                  ),
                  currency: journal.total.currency,
                }),
                <Status key="status">{humanize(journal.status)}</Status>,
              ],
              actions: [
                { label: "View", onClick: () => setView(journal) },
                ...(journal.status === "draft" && !report
                  ? [
                      ...(!journal.lines.some(
                        (line) => line.currency !== journal.total.currency,
                      )
                        ? [
                            {
                              label: "Edit Draft",
                              onClick: () => setEdit(journal),
                            },
                          ]
                        : []),
                      {
                        label: "Post Journal",
                        onClick: () => choose(journal, "post"),
                      },
                      {
                        label: "Delete Draft",
                        danger: true,
                        onClick: () => choose(journal, "delete"),
                      },
                    ]
                  : []),
                ...(journal.status === "posted" &&
                journal.source_type === "manual" &&
                !report
                  ? [
                      {
                        label: "Reverse Journal",
                        onClick: () => choose(journal, "reverse"),
                      },
                    ]
                  : []),
              ],
            }))}
          />
          <div className={styles.pagination}>
            <span>API page {page + 1}</span>
            <div>
              <AppButton
                variant="secondary"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Previous page
              </AppButton>
              <AppButton
                variant="secondary"
                disabled={
                  !list.data.page_info.has_more ||
                  !list.data.page_info.next_cursor
                }
                onClick={() => {
                  const next = list.data!.page_info.next_cursor!;
                  setCursors((current) => [
                    ...current.slice(0, page + 1),
                    next,
                  ]);
                  setPage(page + 1);
                }}
              >
                Next page
              </AppButton>
            </div>
          </div>
        </>
      )}
      {edit && accounts.data && (
        <JournalEditor
          orgId={orgId}
          accounts={accounts.data.data}
          journal={edit === "new" ? undefined : edit}
          onClose={() => setEdit(undefined)}
          onSaved={() => {
            reset();
            list.reload();
          }}
        />
      )}
      {view && (
        <JournalView journal={view} onClose={() => setView(undefined)} />
      )}{" "}
      {action && (
        <ConfirmAction
          title={
            action.kind === "post"
              ? "Post Journal?"
              : action.kind === "delete"
                ? "Delete Draft?"
                : "Reverse Journal?"
          }
          description={
            action.kind === "post"
              ? "This posts the draft to your books. Posted entries cannot be edited or deleted."
              : action.kind === "delete"
                ? "This permanently deletes the draft. Posted records are not deleted."
                : "This creates a reversing entry and preserves the original journal."
          }
          onClose={() => setAction(undefined)}
          action={async () => {
            if (action.kind === "reverse" && !reason.trim())
              throw Error("Enter a reversal reason.");
            await workspaceRequest(
              `${base}/${action.journal.id}${action.kind === "delete" ? "" : `/${action.kind}`}`,
              {
                method: action.kind === "delete" ? "DELETE" : "POST",
                body:
                  action.kind === "reverse"
                    ? { reason: reason.trim(), date: reverseDate }
                    : undefined,
                key: actionKey.current,
              },
            );
            list.reload();
            accounts.reload();
            setNotice(
              action.kind === "post"
                ? "Journal posted."
                : action.kind === "delete"
                  ? "Draft deleted."
                  : "Reversing entry created.",
            );
          }}
        >
          {action.kind === "reverse" && (
            <>
              <TextArea
                label="Reversal reason"
                name="reason"
                value={reason}
                onChange={(value) => {
                  setReason(value.slice(0, 500));
                  actionKey.current = crypto.randomUUID();
                }}
              />
              <Field
                label="Reversal date"
                type="date"
                value={reverseDate}
                min={action.journal.entry_date}
                onChange={(event) => {
                  setReverseDate(event.target.value);
                  actionKey.current = crypto.randomUUID();
                }}
              />
            </>
          )}
        </ConfirmAction>
      )}
    </>
  );
}
export function LiveTrialBalance() {
  const { snapshot } = useWorkspace();
  return snapshot.organization ? (
    <TrialBody
      key={snapshot.organization.id}
      orgId={snapshot.organization.id}
    />
  ) : (
    <NoBusiness />
  );
}
function TrialBody({ orgId }: { orgId: string }) {
  const [date, setDate] = useState(todayInLagos());
  const data = useResource<TrialBalance>(
    `orgs/${orgId}/reports/trial-balance?as_of=${date}`,
  );
  const value = data.data;
  return (
    <>
      <ModuleHeading
        section="Reporting"
        title="Trial Balance"
        description="Account balances from posted ledger entries at the selected date."
      >
        <AppButton
          variant="secondary"
          disabled={!value}
          onClick={() => {
            if (value)
              downloadDemoCsv(
                `coreone-trial-balance-${value.as_of}.csv`,
                [
                  "Code",
                  "Account",
                  "Type",
                  "Debit in minor units",
                  "Credit in minor units",
                  "Currency",
                ],
                value.rows.map((row) => [
                  row.account.code,
                  row.account.name,
                  row.account_type,
                  row.debit.amount,
                  row.credit.amount,
                  value.currency,
                ]),
              );
          }}
        >
          Export report
        </AppButton>
      </ModuleHeading>
      <LiveNotice>
        Read-only posted ledger balances from the API. Changing the date filters
        this report; it does not update your books.
      </LiveNotice>
      <Panel className={styles.filters}>
        <Field
          label="As of date"
          type="date"
          value={date}
          onChange={(event) => {
            if (event.target.value) setDate(event.target.value);
          }}
        />
        <AppButton variant="secondary" onClick={data.reload}>
          Refresh
        </AppButton>
      </Panel>
      <ResourceState {...data} variant="report" label="Loading trial balance" />
      {value && (
        <>
          <SummaryCards
            items={[
              { label: "Total Debit", value: formatMoney(value.total_debit) },
              { label: "Total Credit", value: formatMoney(value.total_credit) },
              { label: "Total Accounts", value: value.rows.length },
              {
                label: "Difference",
                value: formatMoney({
                  amount: value.total_debit.amount - value.total_credit.amount,
                  currency: value.currency,
                }),
                hint: value.balanced ? "Balanced" : "Not balanced",
              },
            ]}
          />
          <p className={styles.small}>
            As of {value.as_of} · {value.currency}. The API returns only
            accounts with non-zero balances.
          </p>
          <RecordsTable
            label="Live trial balance"
            headers={["Code", "Account", "Type", "Debit", "Credit", "Balance"]}
            rows={value.rows.map((row) => ({
              id: row.account.id,
              cells: [
                row.account.code,
                row.account.name,
                humanize(row.account_type),
                formatMoney(row.debit),
                formatMoney(row.credit),
                formatMoney({
                  amount: row.debit.amount - row.credit.amount,
                  currency: value.currency,
                }),
              ],
            }))}
          />
        </>
      )}
    </>
  );
}

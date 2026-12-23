"use client";
import { useState, useEffect, type ReactNode } from "react";
import Link from "next/link";
import {
  Panel,
  Dialog,
  Field,
  AppButton,
  Search,
  Icon,
} from "@/features/dashboard/components";
import { RecordsTable } from "@/features/dashboard/ModuleUI";
import { downloadDemoCsv as downloadCsv } from "@/features/dashboard/demo";
import { allowed, Loading, type Staff } from "./Session";
import { admin, message, type Json } from "./client";
import { type Section, sections } from "./model";
import {
  businessName,
  businessMetrics,
  type Action,
  subscriptionStatus,
  auditTarget,
  planName,
  roleName,
  invoiceAmount,
  paymentStatus,
  canConfirm,
  protectedRole,
  dateOf,
  text,
  label,
  record,
  list,
  currency,
  growthRows,
} from "./platform";
import { Pill, Metrics } from "./Insights";
import { Glyph } from "./Preview";
import { Editor } from "./Editor";
import a from "./Admin.module.css";
import d from "@/features/dashboard/Dashboard.module.css";

function Resource({
  path,
  children,
}: {
  path: string;
  children: (data: Json) => ReactNode;
}) {
  const [data, setData] = useState<Json>(),
    [error, setError] = useState(""),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    setData(undefined);
    admin(path)
      .then((response) => {
        if (active) setData(response);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [path, attempt]);
  if (error)
    return (
      <Panel className={a.box}>
        <p role="alert">{error}</p>
        <AppButton variant="secondary" onClick={() => retry(attempt + 1)}>
          Retry
        </AppButton>
      </Panel>
    );
  return data ? <>{children(data)}</> : <Loading />;
}
type Kind =
  | "businesses"
  | "payments"
  | "plans"
  | "administration"
  | "audit"
  | "settings"
  | "roles";
type Columns = Record<string, (row: Json) => string>;
const status = (row: Json) =>
  label(text(row, "status", "state", "account_status"));
const actor = (row: Json) =>
  text(
    row,
    "actor_name",
    "staff_name",
    "actor.full_name",
    "actor_email",
    "staff_email",
    "actor",
    "actor_id",
    "staff_id",
    "staff_user_id",
  );
const auditAction = (row: Json) =>
  label(text(row, "action", "event_type", "event"));
const transactions: Columns = {
  Invoice: (r) =>
    text(r, "invoice_number", "number", "reference", "invoice_id", "id"),
  Business: businessName,
  Plan: planName,
  Amount: invoiceAmount,
  "Payment method": (r) =>
    label(text(r, "payment_method", "method", "transfer_status")),
  Status: (r) => label(paymentStatus(r)),
  Date: dateOf,
};
const columns: Record<Kind, Columns> = {
  businesses: {
    "Business name": businessName,
    Contact: (r) =>
      text(
        r,
        "owner_email",
        "contact_email",
        "email",
        "owner_name",
        "owner.email",
      ),
    Plan: planName,
    Subscription: subscriptionStatus,
    Country: (r) => text(r, "country"),
    Members: (r) => text(r, "member_count", "members_count", "members"),
    Registered: dateOf,
    Status: status,
  },
  payments: transactions,
  plans: transactions,
  administration: {
    Email: (r) => text(r, "email"),
    Name: (r) => text(r, "full_name", "name"),
    Role: roleName,
    "Job title": (r) => text(r, "job_title"),
    Authenticator: (r) =>
      typeof r.totp_enabled === "boolean"
        ? r.totp_enabled
          ? "Enabled"
          : "Disabled"
        : "",
    "Last sign-in": (r) => text(r, "last_sign_in_at").slice(0, 10),
    Status: status,
    "Date added": dateOf,
  },
  audit: {
    Timestamp: (r) =>
      text(r, "created_at", "occurred_at", "timestamp")
        .replace("T", " ")
        .slice(0, 19),
    Actor: actor,
    Action: auditAction,
    Target: auditTarget,
    Risk: (r) => label(text(r, "risk_level")),
    "Target ID": (r) => text(r, "target_id", "resource_id", "entity_id"),
    Status: status,
  },
  settings: {
    Name: (r) => text(r, "name"),
    Code: (r) => text(r, "code"),
    Monthly: (r) => currency(r.price_monthly, text(r, "currency")),
    Annual: (r) => currency(r.price_annual, text(r, "currency")),
    "Trial days": (r) => text(r, "trial_days"),
    Status: status,
  },
  roles: {
    Role: (r) => text(r, "name", "role_name", "code"),
    Description: (r) => text(r, "description"),
  },
};
export function LiveSection({
  section,
  staff,
}: {
  section: Section;
  staff: Staff;
}) {
  if (!allowed(staff, section))
    return (
      <Panel className={a.box}>
        <p>
          {section === "devices" || section === "compliance"
            ? "This section is currently unavailable."
            : "Your role does not have access to this section."}
        </p>
      </Panel>
    );
  if (section === "overview" || section === "analytics")
    return <Overview staff={staff} analytics={section === "analytics"} />;
  if (section === "devices" || section === "compliance") return null;
  if (section === "administration") return <Team staff={staff} />;
  return <Directory kind={section} staff={staff} />;
}
function Team({ staff }: { staff: Staff }) {
  const [roles, showRoles] = useState(false);
  return (
    <div className={a.stack}>
      <div className={a.tabs}>
        {["Team Members", "Roles & Permissions"].map((item, i) => (
          <button
            key={item}
            aria-pressed={roles === !!i}
            onClick={() => showRoles(!!i)}
          >
            {item}
          </button>
        ))}
      </div>
      <Directory
        key={String(roles)}
        kind={roles ? "roles" : "administration"}
        staff={staff}
      />
    </div>
  );
}
function Directory({ kind, staff }: { kind: Kind; staff: Staff }) {
  const [action, setAction] = useState<Action>(),
    [version, refresh] = useState(0),
    [notice, setNotice] = useState("");
  const [query, setQuery] = useState(""),
    [term, setTerm] = useState(""),
    [filters, setFilters] = useState<Record<string, string>>({});
  const [invite, setInvite] = useState("");
  const business = kind === "businesses",
    payments = kind === "payments" || kind === "plans";
  const path = {
    businesses: "businesses",
    administration: "staff",
    audit: "audit-logs",
    payments: "payments",
    plans: "payments",
    settings: "plans",
    roles: "roles",
  }[kind];
  const [serverStatus, setServerStatus] = useState("");
  const params = new URLSearchParams();
  if ((payments || business) && serverStatus)
    params.set("status", serverStatus);
  if (business && term) params.set("search", term);
  const endpoint = path + (params.size ? "?" + params : "");
  const add =
    kind === "administration" && staff.can("staff.manage")
      ? "Invite Team Member"
      : kind === "settings" && staff.can("plans.manage")
        ? "Add Plan"
        : "";
  const title =
    kind === "roles"
      ? "Roles"
      : kind === "settings"
        ? "Subscription Plans"
        : sections[kind][0];
  function editor(catalog: Json) {
    if (!action) return null;
    let selected = action;
    if (kind === "roles" && action.name === "Edit Permissions") {
      const role = list(catalog.roles ?? catalog.data).find(
        (r) => text(r, "id", "role_id") === action.row.id,
      );
      if (!role || protectedRole(role) || !Array.isArray(role.permissions))
        return (
          <p role="alert">
            Unable to edit this role. Refresh to check permissions.
          </p>
        );
      selected = { ...action, row: { ...role, id: action.row.id } };
    }
    return (
      <Editor
        action={selected}
        catalog={catalog}
        close={() => setAction(undefined)}
        done={(url) => {
          setAction(undefined);
          setInvite(url || "");
          setNotice(url ? "Staff invitation created." : "Changes saved.");
          refresh(version + 1);
        }}
      />
    );
  }
  function render(data: Json) {
    const source = kind === "roles" ? (data.roles ?? data.data) : data.data;
    if (source !== null && !Array.isArray(source))
      return <p role="alert">Unable to read {title.toLowerCase()}.</p>;
    const rows = list(source);
    const fields = Object.entries(columns[kind]).filter(
      ([, read]) =>
        kind === "settings" ||
        !rows.length ||
        rows.some((r) => read(r) && read(r) !== "—"),
    );
    if (!fields.length)
      return (
        <p role="alert">
          No recognizable columns were returned for {title.toLowerCase()}.
        </p>
      );
    const choices = fields.filter(
      ([name]) =>
        (!serverStatus || name !== "Status") &&
        [
          "Status",
          "Plan",
          "Subscription",
          "Risk",
          "Role",
          "Date",
          "Registered",
        ].includes(name),
    );
    const visible = rows.filter(
      (r) =>
        (business ||
          !query.trim() ||
          fields.some(([, read]) =>
            read(r).toLowerCase().includes(query.trim().toLowerCase()),
          )) &&
        choices.every(
          ([key, read]) => !filters[key] || filters[key] === read(r),
        ),
    );
    const values = visible.map((r) => fields.map(([, read]) => read(r) || "—"));
    const count = (value: string) =>
      rows.filter((r) => status(r) === value).length;
    const items: [string, string, number | string][] = business
      ? [
          ["Businesses", "LinearBuildings", rows.length],
          ["Active", "team-active", count("Active")],
          ["Onboarding", "Clock", count("Onboarding")],
          ["Suspended", "LinearCloseCircle", count("Suspended")],
        ]
      : payments
        ? [
            ["Invoices", "MoneyAdd", rows.length],
            ["Paid", "team-active", count("Paid")],
            ["Awaiting confirmation", "Clock", rows.filter(canConfirm).length],
            ["Failed", "TwotoneCloseCircle", count("Failed")],
          ]
        : kind === "administration"
          ? [
              ["All Members", "team-person", rows.length],
              ["Active Members", "team-active", count("Active")],
              ["Pending Invites", "team-pending", count("Invited")],
              [
                "Inactive or blocked",
                "team-inactive",
                count("Inactive") + count("Blocked"),
              ],
            ]
          : [];
    return (
      <>
        {items.length > 0 && <Metrics items={items} />}
        {rows.length >= 100 && kind !== "settings" && kind !== "roles" && (
          <p className={d.small}>
            Showing up to 100 records. Counts and exports cover the loaded
            records.
          </p>
        )}
        <Panel className={a.filters}>
          <Search
            label={"Search " + title.toLowerCase()}
            value={query}
            onChange={(value) => {
              setQuery(value);
              if (!value) setTerm("");
            }}
          />
          {business && (
            <AppButton
              variant="secondary"
              onClick={() => {
                setTerm(query.trim());
                setFilters({});
              }}
            >
              Search
            </AppButton>
          )}
          {serverStatus && (
            <select
              aria-label="Status"
              value={serverStatus}
              onChange={() => setServerStatus("")}
            >
              <option value="">All statuses</option>
              <option value={serverStatus}>{label(serverStatus)}</option>
            </select>
          )}
          {choices.map(([name, read]) => (
            <select
              key={name}
              value={filters[name] || ""}
              aria-label={name}
              onChange={(event) => {
                const value = event.target.value;
                if ((payments || business) && name === "Status") {
                  const selected = rows.find((r) => read(r) === value);
                  setServerStatus(selected ? paymentStatus(selected) : "");
                } else setFilters({ ...filters, [name]: value });
              }}
            >
              <option value="">{name}</option>
              {[...new Set(rows.map(read).filter(Boolean))].map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          ))}
          {(query ||
            term ||
            serverStatus ||
            Object.values(filters).some(Boolean)) && (
            <button
              className={d.recordButton}
              onClick={() => {
                setServerStatus("");
                setQuery("");
                setTerm("");
                setFilters({});
              }}
            >
              Reset
            </button>
          )}
          <AppButton
            variant="secondary"
            disabled={!visible.length}
            onClick={() =>
              downloadCsv(
                "coreone-" + kind + ".csv",
                fields.map(([key]) => key),
                values,
              )
            }
          >
            Export CSV
          </AppButton>
        </Panel>
        {kind === "settings" ? (
          <div className={a.planGrid}>
            {visible.map((row) => (
              <Panel className={a.box} key={text(row, "id")}>
                <h2>{text(row, "name")}</h2>
                <Pill value={status(row)} />
                <p>{text(row, "description")}</p>
                {fields.slice(2, -1).map(([name, read]) => (
                  <p key={name}>
                    {name} · {read(row)}
                  </p>
                ))}
                <AppButton
                  variant="secondary"
                  onClick={() =>
                    setAction({
                      name: staff.can("plans.manage") ? "Edit Plan" : "View",
                      kind,
                      row,
                    })
                  }
                >
                  {staff.can("plans.manage") ? "Edit Plan" : "View"}
                </AppButton>
              </Panel>
            ))}
            {!visible.length && <p>No matching plans.</p>}
          </div>
        ) : (
          <RecordsTable
            label={title}
            key={JSON.stringify([filters, query, term])}
            headers={[...fields.map(([key]) => key), "Action"]}
            empty={
              payments && !rows.length && !serverStatus
                ? "No subscription invoices yet."
                : "No matching records."
            }
            rows={visible.map((row, i) => {
              const actions = ["View"];
              const id = text(
                row,
                business
                  ? "business_id"
                  : payments
                    ? "invoice_id"
                    : kind === "administration"
                      ? "staff_id"
                      : kind === "roles"
                        ? "role_id"
                        : "id",
                "id",
                "org_id",
              );
              if (id) {
                if (business && staff.can("businesses.manage")) {
                  if (status(row) === "Suspended")
                    actions.push("Reactivate Business");
                  if (["Active", "Onboarding"].includes(status(row)))
                    actions.push("Suspend Business");
                }
                if (
                  kind === "payments" &&
                  staff.can("payments.confirm") &&
                  canConfirm(row)
                )
                  actions.push("Confirm Transfer");
                if (kind === "administration" && staff.can("staff.manage"))
                  actions.push("Edit Member");
                if (
                  kind === "roles" &&
                  staff.can("staff.manage") &&
                  !protectedRole(row) &&
                  Array.isArray(row.permissions)
                )
                  actions.push("Edit Permissions");
              }
              function open(name: string) {
                setAction({ kind, row: { ...row, id }, name });
              }
              return {
                id: id || String(i),
                cells: values[i].map((value, index) =>
                  !index ? (
                    <button
                      className={d.recordButton}
                      key={index}
                      onClick={() => open("View")}
                    >
                      {value}
                    </button>
                  ) : fields[index][0] === "Status" ? (
                    <Pill value={value} key={index} />
                  ) : (
                    value
                  ),
                ),
                actions: actions.map((name) => ({
                  label: name,
                  onClick: () => open(name),
                  danger: name === "Suspend Business",
                })),
              };
            })}
          />
        )}
      </>
    );
  }
  return (
    <div className={a.stack}>
      <div className={a.tools}>
        {kind === "settings" && <h2>Subscriptions &amp; Billing</h2>}
        <AppButton variant="secondary" onClick={() => refresh(version + 1)}>
          Refresh
        </AppButton>
        {add && (
          <AppButton onClick={() => setAction({ kind, name: add, row: {} })}>
            <Icon name="add" />
            {add}
          </AppButton>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {action &&
        (["administration", "roles"].includes(kind) &&
        action.name !== "View" ? (
          <Resource key={action.name} path="roles">
            {editor}
          </Resource>
        ) : (
          editor({})
        ))}
      <Resource key={endpoint + version} path={endpoint}>
        {render}
      </Resource>
      {invite && <Invite url={invite} close={() => setInvite("")} />}
    </div>
  );
}

function Invite({ url, close }: { url: string; close: () => void }) {
  const [notice, setNotice] = useState("");
  return (
    <Dialog title="Staff invitation" onClose={close} sample={false}>
      <p>
        Copy this one-time link before closing. Share it privately with the
        invited staff member. Email delivery is unavailable.
      </p>
      <Field
        label="Invitation link"
        readOnly
        value={url}
        onFocus={(event) => event.target.select()}
      />
      <AppButton
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setNotice("Link copied.");
          } catch {
            setNotice("Select the link and copy it manually.");
          }
        }}
      >
        Copy link
      </AppButton>
      <p role="status">{notice}</p>
    </Dialog>
  );
}
function Overview({ staff, analytics }: { staff: Staff; analytics: boolean }) {
  return (
    <div className={a.stack}>
      {staff.can("overview.read") && (
        <Resource path="overview">
          {(data) => {
            const queue = record(data.operational_queue);
            const metrics = businessMetrics(data.businesses);
            if (data.subscription_revenue_total != null)
              metrics.push([
                "Platform Revenue",
                currency(
                  data.subscription_revenue_total,
                  text(data, "currency") || "NGN",
                ),
              ]);
            const points = growthRows(data.growth),
              max = Math.max(1, ...points.map((p) => Number(p.count)));
            return (
              <>
                <div className={a.cards}>
                  {metrics.map(([name, value], i) => (
                    <Panel key={name}>
                      <div className={a.metric}>
                        <span data-color={i % 4}>
                          <Glyph
                            name={
                              name === "Platform Revenue"
                                ? "BoldMoney3"
                                : i
                                  ? "BulkActivity"
                                  : "BoldBuilding"
                            }
                          />
                        </span>
                        <div>
                          <small>{name}</small>
                          <strong>{value}</strong>
                        </div>
                      </div>
                    </Panel>
                  ))}
                </div>
                <div className={a.split}>
                  <Panel className={a.box}>
                    <h2>Platform growth</h2>
                    <p>New businesses by month</p>
                    {points.length ? (
                      <>
                        <div className={a.chart}>
                          {points.map((point, i) => (
                            <div
                              key={i}
                              title={point.date + " · " + point.count}
                            >
                              <small>{point.count}</small>
                              <i
                                style={{
                                  height: Math.max(
                                    1,
                                    (Number(point.count) * 160) / max,
                                  ),
                                }}
                              />
                              <small>{point.date}</small>
                            </div>
                          ))}
                        </div>
                        {analytics && (
                          <AppButton
                            variant="secondary"
                            onClick={() =>
                              downloadCsv(
                                "coreone-growth.csv",
                                ["Date", "Signups"],
                                points.map((p) => [p.date, p.count]),
                              )
                            }
                          >
                            Export growth
                          </AppButton>
                        )}
                      </>
                    ) : (
                      <p>No growth data available.</p>
                    )}
                  </Panel>
                  <Panel className={a.queue}>
                    <h2>Operational Queue</h2>
                    <p>Items requiring administrator action.</p>
                    {Object.entries(queue).map(([key, value]) => {
                      if (typeof value !== "number") return null;
                      const item = (
                        <strong>
                          {value} · {label(key)}
                        </strong>
                      );
                      return staff.can("payments.read") &&
                        /transfer|payment|invoice/.test(key) ? (
                        <Link key={key} href="/admin/payments">
                          {item}
                          <Icon name="attention-arrow" />
                        </Link>
                      ) : (
                        <p key={key}>{item}</p>
                      );
                    })}
                    {!Object.keys(queue).length && <p>No pending items.</p>}
                  </Panel>
                </div>
              </>
            );
          }}
        </Resource>
      )}
      {!analytics && (
        <div className={a.split}>
          {staff.can("system_health.read") && (
            <Resource path="system-health">
              {(data) => (
                <Panel className={a.widget}>
                  <h2>System Health</h2>
                  <RecordsTable
                    label="System health"
                    empty="No background jobs to report."
                    headers={["Job", "State", "Count"]}
                    rows={list(data.jobs).map((job, i) => ({
                      id: String(i),
                      cells: [
                        label(text(job, "kind", "job_kind")),
                        label(text(job, "state", "status")),
                        text(job, "count", "total"),
                      ],
                    }))}
                  />
                </Panel>
              )}
            </Resource>
          )}
          {staff.can("audit.read") && (
            <Resource path="audit-logs?limit=5">
              {(data) => (
                <Panel className={a.activity}>
                  <div className={a.row}>
                    <h2>Recent Staff Activity</h2>
                    <Link href="/admin/audit">View audit logs</Link>
                  </div>
                  {list(data.data).map((item, i) => (
                    <Link className={a.event} key={i} href="/admin/audit">
                      <strong>{auditAction(item)}</strong>
                      <span>
                        {auditTarget(item) || actor(item)} · {dateOf(item)}
                      </span>
                    </Link>
                  ))}
                  {!list(data.data).length && <p>No recent activity.</p>}
                </Panel>
              )}
            </Resource>
          )}
        </div>
      )}
      {staff.can("businesses.read") && (
        <Resource path="businesses?limit=5">
          {(data) => (
            <Panel className={a.widget}>
              <div className={a.row}>
                <h2>Recent Businesses</h2>
                <Link href="/admin/businesses">View all</Link>
              </div>
              <RecordsTable
                label="Recent businesses"
                pagination={false}
                headers={["Business", "Status", "Subscription", "Registered"]}
                rows={list(data.data).map((row, i) => ({
                  id: String(i),
                  cells: [
                    businessName(row),
                    status(row),
                    subscriptionStatus(row) || "—",
                    dateOf(row),
                  ],
                }))}
              />
            </Panel>
          )}
        </Resource>
      )}
    </div>
  );
}

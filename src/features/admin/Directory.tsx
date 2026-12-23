"use client";
import { useState } from "react";
import {
  AppButton,
  Panel,
  Dialog,
  Field,
  Select,
  Search,
  Icon,
} from "@/features/dashboard/components";
import { RecordsTable } from "@/features/dashboard/ModuleUI";
import { downloadDemoCsv } from "@/features/dashboard/demo";
import { todayInLagos, humanize } from "@/features/workspace/model";
import d from "@/features/dashboard/Dashboard.module.css";
import a from "./Admin.module.css";
import { Metrics, Pill } from "./Insights";
import { usePreview, Glyph } from "./Preview";
import {
  filterRows,
  planTransactions,
  roles,
  services,
  sections,
  type Row,
  type Collection,
} from "./model";

type DirectoryKey =
  Exclude<Collection, "subscriptions" | "regions" | "policies"> | "plans";
const configs: Record<
  DirectoryKey | "regions",
  {
    columns: Record<string, string>;
    filters: Record<string, string>;
    search: string;
  }
> = {
  devices: {
    columns: {
      user: "User",
      device: "Device name",
      os: "Operating system",
      location: "Location",
      date: "Requested at",
      status: "Status",
    },
    filters: { status: "All Status", date: "Date" },
    search: "Search by name, device",
  },
  businesses: {
    columns: {
      name: "Business name",
      contact: "Contact person",
      plan: "Plan",
      last: "Last activity",
      date: "Registered",
      status: "Status",
    },
    filters: { plan: "Plan", status: "All Status", date: "Date registered" },
    search: "Search business name or email",
  },
  payments: {
    columns: {
      customer: "Customer",
      type: "Type of user",
      plan: "Plan",
      amount: "Amount",
      method: "Mode of payment",
      currency: "Currency conversion",
      status: "Status",
    },
    filters: { status: "All Status", date: "Date" },
    search: "Search customer or business",
  },
  plans: {
    columns: {
      id: "Transaction ID & date",
      customer: "Customer",
      type: "Type of user",
      plan: "Plan",
      method: "Mode of payment",
      currency: "Currency conversion",
      amount: "Amount",
      status: "Status",
    },
    filters: {
      plan: "All Plans",
      method: "Payment type",
      status: "Status",
      date: "Date",
      region: "Region",
    },
    search: "Search by name, email",
  },
  compliance: {
    columns: {
      id: "Case ID",
      type: "Type",
      business: "Business",
      risk: "Risk",
      admin: "Assigned admin",
      status: "Status",
    },
    filters: {
      risk: "All Risk Level",
      type: "All Case Type",
      status: "All Status",
      date: "Date",
    },
    search: "Search business name, email",
  },
  audit: {
    columns: {
      date: "Timestamp",
      actor: "Actor",
      module: "Module",
      action: "Action",
      target: "Target",
      status: "Status",
    },
    filters: {
      type: "Actor type",
      module: "All modules",
      status: "Status",
      date: "Date",
    },
    search: "Search audit logs",
  },
  administration: {
    columns: {
      email: "Email address",
      name: "Name",
      role: "Role",
      status: "Status",
      date: "Date added",
    },
    filters: { role: "All roles", status: "All Status", date: "Date" },
    search: "Search by name or email",
  },
  regions: {
    columns: {
      name: "Region",
      services: "Available services",
      date: "Last updated",
      status: "Status",
    },
    filters: { status: "All Status", services: "All Services" },
    search: "Search country",
  },
};
const money = (value: string) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(
    Number(value),
  );
function Summary({
  section,
  rows,
  period,
}: {
  section: DirectoryKey;
  rows: Row[];
  period: number;
}) {
  const count = (status: string) =>
    rows.filter((r) => r.status === status).length;
  const n = rows.length;
  const total = rows
    .filter((r) => r.status === "Paid")
    .reduce((sum, r) => sum + Number(r.amount), 0);
  const items: Record<DirectoryKey, () => [string, string, string | number][]> =
    {
      devices: () => [
        ["All Pending Approval", "Clock", count("Pending")],
        ["Approved", "team-active", count("Approved")],
        ["Rejected", "TwotoneCloseCircle", count("Rejected")],
        ["Total Devices", "TwotoneDevices", n],
      ],
      businesses: () => [
        ["Total Businesses", "LinearBuildings", n],
        [
          "New",
          "LinearBuilding",
          rows.filter((r) => r.date === rows[0]?.date).length,
        ],
        [
          "Subscribed",
          "TwotoneDollarCircle",
          rows.filter((r) => r.plan !== "Free").length,
        ],
        ["Suspended", "LinearCloseCircle", count("Suspended")],
      ],
      compliance: () => [
        ["Total Cases", "OutlineDocumentText", n],
        ["Open Cases", "OutlineDocumentText1", count("Open")],
        ["Under Review", "Clock", count("Under Review")],
        ["Resolved Cases", "team-active", count("Resolved")],
      ],
      audit: () => [
        ["Total Events", "ClipboardText", n],
        [
          "Admin Actions",
          "OutlineTagUser",
          rows.filter((r) => r.type === "Admin").length,
        ],
        [
          "Security Events",
          "OutlineFrame",
          rows.filter((r) => r.module === "Security").length,
        ],
        [
          "System Events",
          "SecurityUser",
          rows.filter((r) => r.type === "System").length,
        ],
      ],
      administration: () => [
        ["All Members", "team-person", n],
        ["Active Members", "team-active", count("Active")],
        ["Pending Invites", "team-pending", count("Pending Invite")],
        ["Inactive Members", "team-inactive", count("Inactive")],
      ],
      payments: () => [
        ["Total Payment", "MoneyAdd", money(String(total))],
        [
          "Successful Payments",
          "team-active",
          Math.round((100 * count("Paid")) / n) + "%",
        ],
        ["Pending Payments", "Clock", count("Pending")],
        ["Failed Payments", "TwotoneCloseCircle", count("Failed")],
      ],
      plans: () => [
        [
          "Businesses on Plan",
          "TwotoneProfile2User",
          [1200, 1000, 920, 900][period],
        ],
        ["Upgrades", "TwotoneAddCircle", [480, 50, 17, 3][period]],
        [
          "Downgrades & Cancellations",
          "team-inactive",
          [124, 20, 5, 1][period],
        ],
        [
          "Plan Revenue",
          "MoneyAdd",
          ["₦54,000,000", "₦5,000,000", "₦1,210,000", "₦152,000"][period],
        ],
      ],
    };
  return (
    <>
      <Metrics items={items[section]()} />
      {section === "plans" && (
        <Metrics
          items={[
            [
              "Businesses On Free Plan",
              "team-person",
              [2350, 2000, 1800, 1790][period],
            ],
          ]}
        />
      )}
    </>
  );
}
function actions(kind: Collection, row: Row) {
  switch (kind) {
    case "devices":
      return row.status === "Approved"
        ? ["Revoke Approval"]
        : row.status === "Pending"
          ? ["Approve", "Reject"]
          : [];
    case "businesses":
      return [
        row.status === "Active" ? "Suspend Business" : "Reactivate Business",
      ];
    case "compliance":
      return row.status === "Resolved"
        ? []
        : [
            "Assign Case",
            "Request Information",
            "Resolve Case",
            "Escalate Case",
          ];
    case "administration":
      return [
        "Edit Role",
        row.status === "Pending Invite"
          ? "Cancel Invite"
          : row.status === "Active"
            ? "Deactivate"
            : "Activate",
      ];
    case "regions":
    case "subscriptions":
      return ["Edit", row.status === "Active" ? "Deactivate" : "Activate"];
    default:
      return [];
  }
}
const statuses: Record<string, string> = {
  Approve: "Approved",
  Reject: "Rejected",
  "Revoke Approval": "Revoked",
  "Suspend Business": "Suspended",
  "Reactivate Business": "Active",
  "Resolve Case": "Resolved",
  "Assign Case": "Under Review",
  "Request Information": "Under Review",
  "Escalate Case": "Escalated",
  "Cancel Invite": "Inactive",
  Deactivate: "Inactive",
  Activate: "Active",
};
const risky = (action: string) =>
  [
    "Reject",
    "Revoke Approval",
    "Suspend Business",
    "Deactivate",
    "Cancel Invite",
    "Escalate Case",
  ].includes(action);
type Selection = { row: Row; action: string; kind: Collection };
function Details({
  selection,
  close,
  open,
}: {
  selection: Selection;
  close: () => void;
  open: (value: Selection) => void;
}) {
  const { row, action, kind } = selection;
  const { data, save } = usePreview();
  const [tab, setTab] = useState("Overview");
  const [error, setError] = useState("");
  const view = action === "View";
  const form = action === "Edit" || !row.id;
  const options = actions(kind, row);
  const linked = data.businesses.find((r) => r.name === row.business);
  const title = view
    ? {
        policies: "Policies",
        devices: "Device Details",
        payments: "Payment Details",
        businesses: "Business Details",
        audit: "Audit Log Details",
        compliance: "Case Details",
        administration: "Member Details",
        regions: "Region Details",
        subscriptions: "Plan Details",
      }[kind]
    : action;
  const requiredNote =
    risky(action) || ["Resolve Case", "Request Information"].includes(action);
  return (
    <Dialog
      key={action}
      title={title}
      onClose={close}
      drawer={view || form}
      description={
        view
          ? undefined
          : "Preview only. No messages are sent and no live accounts are changed."
      }
    >
      {view ? (
        <>
          <h3>{row.name || row.user || row.customer || row.id}</h3>
          {kind === "businesses" && (
            <div className={a.tabs}>
              {["Overview", "Users", "Subscriptions", "Activity Log"].map(
                (label) => (
                  <button
                    key={label}
                    aria-pressed={tab === label}
                    onClick={() => setTab(label)}
                  >
                    {label}
                  </button>
                ),
              )}
            </div>
          )}
          {tab === "Overview" && (
            <dl className={a.fields}>
              {Object.entries(row).map(([key, value]) => (
                <div key={key}>
                  <dt>{humanize(key)}</dt>
                  <dd>
                    {key === "status" ? (
                      <Pill value={value} />
                    ) : key === "amount" ? (
                      money(value)
                    ) : (
                      value || "—"
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {tab === "Users" && (
            <p>
              {row.contact} · {row.members} members
            </p>
          )}
          {tab === "Subscriptions" && (
            <p>
              {row.plan} plan · {row.status}
            </p>
          )}
          {tab === "Activity Log" &&
            (data.audit.some((event) => event.target === row.name) ? (
              data.audit
                .filter((event) => event.target === row.name)
                .map((event) => (
                  <p key={event.id}>
                    {event.date} · {event.action}
                  </p>
                ))
            ) : (
              <p>No recent activity.</p>
            ))}
          <div className={a.actions}>
            {linked && (
              <AppButton
                variant="secondary"
                onClick={() =>
                  open({ kind: "businesses", row: linked, action: "View" })
                }
              >
                View Business
              </AppButton>
            )}
            {options.map((label) => (
              <AppButton
                key={label}
                variant={risky(label) ? "danger" : "secondary"}
                onClick={() => open({ ...selection, action: label })}
              >
                {label}
              </AppButton>
            ))}
          </div>
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const val = (field: string) =>
              String(fields.get(field) || "").trim();
            const next = {
              ...row,
              id: row.id || crypto.randomUUID(),
              date: row.date || todayInLagos(),
              status: statuses[action] || row.status || "Active",
            } as Row;
            if (form) {
              if (!val("name")) return setError("Enter a name.");
              next.name = val("name");
              if (
                data[kind].some(
                  (item) =>
                    item.id !== row.id &&
                    item.name.toLowerCase() === next.name.toLowerCase(),
                )
              )
                return setError("This name is already in use.");
              if (kind === "administration") {
                next.email = val("email");
                next.status = "Pending Invite";
                if (
                  data.administration.some(
                    (item) =>
                      item.email.toLowerCase() === next.email.toLowerCase(),
                  )
                )
                  return setError("This email is already on the team.");
              }
              if (kind === "regions") {
                next.services = fields.getAll("services").join(", ");
                if (!next.services)
                  return setError("Choose at least one service.");
              }
              if (kind === "subscriptions") {
                next.monthly = val("monthly");
                next.annual = val("annual");
                next.description = val("description");
                next.subscribers = row.subscribers || "0";
              }
              next.date = todayInLagos();
            }
            if (fields.has("role")) next.role = val("role");
            if (fields.has("admin")) next.admin = val("admin");
            if (requiredNote && !val("note"))
              return setError("Please enter a reason.");
            if (val("note")) next.note = val("note");
            save(kind, next, action, val("note"));
            close();
          }}
        >
          {form ? (
            <Field
              label={
                kind === "regions"
                  ? "Country"
                  : kind === "subscriptions"
                    ? "Plan name"
                    : "Full name"
              }
              name="name"
              defaultValue={row.name}
              maxLength={80}
              required
            />
          ) : (
            <p className={d.small}>
              {row.name || row.user || row.business} · {row.id}
            </p>
          )}
          {form && kind === "administration" && (
            <Field label="Email Address" type="email" name="email" required />
          )}
          {kind === "administration" && (form || action === "Edit Role") && (
            <Select
              required
              label="Role"
              name="role"
              defaultValue={row.role || roles[roles.length - 1]}
            >
              {roles.map((role) => (
                <option key={role}>{role}</option>
              ))}
            </Select>
          )}
          {form && kind === "regions" && (
            <div className={a.checks}>
              {services.map((service) => (
                <label key={service}>
                  <input
                    type="checkbox"
                    name="services"
                    defaultChecked={row.services?.split(", ").includes(service)}
                    value={service}
                  />
                  {service}
                </label>
              ))}
            </div>
          )}
          {form && kind === "subscriptions" && (
            <>
              <Field
                label="Description"
                name="description"
                defaultValue={row.description}
              />
              {["monthly", "annual"].map((field) => (
                <Field
                  key={field}
                  label={humanize(field) + " price (NGN)"}
                  type="number"
                  step=".01"
                  min="0"
                  max="1000000000"
                  required
                  defaultValue={row[field]}
                  name={field}
                />
              ))}
            </>
          )}
          {["Assign Case", "Escalate Case"].includes(action) && (
            <Select
              label="Assigned admin"
              name="admin"
              required
              defaultValue=""
            >
              <option value="">Select team member</option>
              {data.administration
                .filter((m) => m.status === "Active")
                .map((m) => (
                  <option key={m.id}>{m.name}</option>
                ))}
            </Select>
          )}
          {requiredNote && (
            <Field
              label={
                action === "Request Information"
                  ? "Information requested"
                  : "Reason"
              }
              name="note"
              maxLength={500}
              required
            />
          )}
          {error && (
            <p role="alert" className={d.error}>
              {error}
            </p>
          )}
          <div className={d.dialogActions}>
            <AppButton type="button" variant="secondary" onClick={close}>
              Back
            </AppButton>
            <AppButton
              type="submit"
              variant={risky(action) ? "danger" : "primary"}
            >
              {action === "Edit" ? "Save changes" : action}
            </AppButton>
          </div>
        </form>
      )}
    </Dialog>
  );
}

export function Directory({
  section,
  period = 1,
}: {
  section: DirectoryKey | "regions" | "subscriptions";
  period?: number;
}) {
  const { data } = usePreview();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [selection, open] = useState<Selection>();
  const [message, setMessage] = useState("");
  const kind = section === "plans" ? "payments" : section;
  const config = section === "subscriptions" ? null : configs[section];
  const source = data[kind];
  const rows = filterRows(
    section === "plans" ? planTransactions(source, period) : source,
    search,
    filters,
  );
  const add =
    kind === "regions"
      ? "Add Region"
      : kind === "administration"
        ? "Invite Team Member"
        : kind === "subscriptions"
          ? "Add Plan"
          : "";
  const exportRows = () => {
    if (!config) return;
    const fields = Object.keys(config.columns);
    downloadDemoCsv(
      `coreone-sample-${section}.csv`,
      Object.values(config.columns),
      rows.map((row) => fields.map((field) => row[field])),
    );
    setMessage(`Exported ${rows.length} sample records.`);
  };
  function cell(row: Row, key: string) {
    const value = row[key];
    if (["status", "risk", "plan"].includes(key)) return <Pill value={value} />;
    if (key === "amount") return money(value);
    if (key === "services")
      return (
        <div className={a.actions}>
          {value.split(", ").map((service) => (
            <Pill key={service} value={service} />
          ))}
        </div>
      );
    const small =
      key === "customer"
        ? row.business
        : key === "contact"
          ? row.location
          : key === "name" && kind === "businesses"
            ? row.email
            : key === "id"
              ? row.date
              : "";
    return (
      <>
        {key === Object.keys(config?.columns || {})[0] ? (
          <button
            className={d.recordButton}
            onClick={() => open({ kind, action: "View", row })}
          >
            {section === "regions" &&
              ["Nigeria", "Canada"].includes(row.name) && (
                <Glyph name={row.name === "Nigeria" ? "ng" : "Ca"} />
              )}
            {value}
          </button>
        ) : (
          value
        )}
        {small && <small className={a.note}>{small}</small>}
      </>
    );
  }
  return (
    <div className={a.stack}>
      {(add || ["payments", "audit"].includes(section)) && (
        <div className={a.tools}>
          {section === "regions" && <h2>Supported Region</h2>}
          {section === "subscriptions" && <h2>Subscription Plans</h2>}
          {add ? (
            <AppButton
              onClick={() =>
                open({
                  kind,
                  action: add,
                  row: { id: "", date: "", status: "" },
                })
              }
            >
              <Icon name="add" />
              {add}
            </AppButton>
          ) : (
            <AppButton disabled={!rows.length} onClick={exportRows}>
              <Icon name="report-export" />{" "}
              {section === "audit" ? "Export Logs" : "Export Report"}
            </AppButton>
          )}
        </div>
      )}
      {section !== "regions" && section !== "subscriptions" && (
        <Summary section={section} rows={source} period={period} />
      )}
      {message && <p role="status">{message}</p>}
      {config ? (
        <>
          <Panel className={a.filters}>
            <Search
              label={config.search}
              placeholder={config.search}
              value={search}
              onChange={setSearch}
            />
            {Object.entries(config.filters).map(([field, label]) => (
              <select
                aria-label={label}
                key={field}
                value={filters[field] || ""}
                onChange={(event) =>
                  setFilters({ ...filters, [field]: event.target.value })
                }
              >
                <option value="">{label}</option>
                {(field === "services"
                  ? services
                  : [...new Set(source.map((item) => item[field]))]
                ).map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            ))}
            {(search || Object.values(filters).some(Boolean)) && (
              <button
                className={d.recordButton}
                onClick={() => {
                  setSearch("");
                  setFilters({});
                }}
              >
                Reset
              </button>
            )}
            {["businesses", "plans", "administration"].includes(section) && (
              <AppButton
                variant="secondary"
                disabled={!rows.length}
                onClick={exportRows}
              >
                Export
              </AppButton>
            )}
          </Panel>
          {section === "plans" && (
            <h2>
              Transaction Report · {rows.length}{" "}
              {rows.length === 1 ? "transaction" : "transactions"}
            </h2>
          )}
          <RecordsTable
            key={JSON.stringify([search, filters, period])}
            label={
              section === "regions"
                ? "Supported regions"
                : sections[section as DirectoryKey][0]
            }
            headers={[...Object.values(config.columns), "Action"]}
            pageSize={section === "payments" || section === "plans" ? 5 : 8}
            empty="No matching records."
            rows={rows.map((row) => ({
              id: row.id,
              cells: Object.keys(config.columns).map((key) => cell(row, key)),
              actions: ["View", ...actions(kind, row)].map((action) => ({
                label: action,
                danger: risky(action),
                onClick: () => open({ kind, row, action }),
              })),
            }))}
          />
        </>
      ) : (
        <div className={a.planGrid}>
          {rows.map((row) => (
            <Panel key={row.id} className={a.box}>
              <h2>{row.name} plan</h2>
              <Pill value={row.status} />
              <p>{row.description}</p>
              <p>Subscribers · {row.subscribers}</p>
              <h3>Billing cycles</h3>
              <p>Monthly · {money(row.monthly)}</p>
              <p>Annual · {money(row.annual)}</p>
              <AppButton
                variant="secondary"
                onClick={() => open({ kind, row, action: "View" })}
              >
                View or edit
              </AppButton>
            </Panel>
          ))}
        </div>
      )}
      {selection && (
        <Details
          key={selection.kind + selection.row.id + selection.action}
          selection={selection}
          open={open}
          close={() => open(undefined)}
        />
      )}
    </div>
  );
}

const tabs = [
  "Region",
  "Subscriptions & Billing",
  "Security",
  "Data & Records",
];
const policies = [
  [
    "Session timeout (minutes)",
    "Maximum concurrent sessions",
    "Maximum failed login attempts",
    "Account lockout duration (minutes)",
  ],
  [
    "Audit log retention (days)",
    "Deleted record retention (days)",
    "Backup retention (days)",
  ],
];
export function Settings() {
  const [tab, setTab] = useState(0);
  const { data, save } = usePreview();
  const policy = data.policies[tab - 2];
  return (
    <div className={a.stack}>
      <div className={a.tabs}>
        {tabs.map((label, i) => (
          <button
            key={label}
            aria-pressed={tab === i}
            onClick={() => setTab(i)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab < 2 ? (
        <Directory
          key={tab}
          section={tab === 0 ? "regions" : "subscriptions"}
        />
      ) : (
        <Panel className={a.box}>
          <h2>{tabs[tab]}</h2>
          <form
            key={tab}
            onSubmit={(event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              save(
                "policies",
                {
                  ...policy,
                  ...Object.fromEntries(fields.entries()),
                  status: fields.has("enabled") ? "Enabled" : "Disabled",
                  date: todayInLagos(),
                },
                "Updated " + tabs[tab],
              );
            }}
          >
            <label className={a.toggle}>
              <input
                type="checkbox"
                name="enabled"
                defaultChecked={policy.status === "Enabled"}
              />
              {tab === 2
                ? "Two-Factor Authentication (2FA)"
                : "Automatic backups"}
            </label>
            {policies[tab - 2].map((name, i) => (
              <Field
                key={name}
                type="number"
                min="1"
                max="3650"
                required
                name={String(i)}
                defaultValue={policy[String(i)]}
                label={name}
              />
            ))}
            <AppButton type="submit">Save preview settings</AppButton>
            {policy.date && (
              <p role="status" className={d.small}>
                Saved in this preview · {policy.date}
              </p>
            )}
          </form>
        </Panel>
      )}
    </div>
  );
}

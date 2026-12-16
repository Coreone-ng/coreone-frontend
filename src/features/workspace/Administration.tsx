"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useWorkspace } from "@/features/dashboard/WorkspaceProvider";
import {
  AppButton,
  Dialog,
  Field,
  Icon,
  Panel,
  Search,
  Select,
} from "@/features/dashboard/components";
import {
  ModuleHeading,
  RecordsTable,
  SummaryCards,
} from "@/features/dashboard/ModuleUI";
import styles from "@/features/dashboard/Dashboard.module.css";
import { ActionDialog, fetchAll, useWrite } from "./CommerceUI";
import { useResource, workspaceRequest, errorText } from "./client";
import { humanize, type Page } from "./model";
import { NoBusiness, ResourceState } from "./UI";
import ui from "./Administration.module.css";

type RoleRef = { id: string; name: string };
type Role = RoleRef & { description?: string | null; permissions: string[] };
type Member = {
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: RoleRef;
  status: "active" | "inactive" | "blocked";
  is_owner: boolean;
  joined_at: string;
};
type Invitation = {
  id: string;
  email: string;
  full_name: string;
  role: RoleRef;
  expires_at: string;
  created_at: string;
};
type Person = Member | Invitation;
type EventRecord = {
  id: number;
  created_at: string;
  category: "admin" | "security" | "system";
  actor_type: string;
  actor_name?: string | null;
  module: string;
  action: string;
  target_label?: string | null;
  target_type?: string | null;
  target_id?: string | null;
  reason?: string | null;
  auth_method?: string | null;
  permission_used?: string | null;
  ip?: string | null;
  user_agent?: string | null;
};
type Tab = "teams" | "audit-logs";
const nameOf = (row: Person) =>
  "user_id" in row
    ? [row.first_name, row.last_name].join(" ").trim()
    : row.full_name;
const statusOf = (row: Person) =>
  "user_id" in row ? row.status : "pending invite";
const dateText = (date: string, time = false) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Africa/Lagos",
    ...(time ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(new Date(date));
const day = (timestamp: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(
    new Date(timestamp),
  );
const format = (text: string) => humanize(text.replace(/[.:-]/g, " "));
function Details({ fields }: { fields: Record<string, ReactNode> }) {
  return (
    <dl className={ui.details}>
      {Object.entries(fields).map(([key, value]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
function Metrics({
  labels,
  values,
}: {
  labels: string[];
  values: (number | string)[];
}) {
  const [expanded, setExpanded] = useState(true);
  return (
    <div className={ui.metrics} data-expanded={expanded}>
      <SummaryCards
        items={labels.map((label, index) => ({
          label,
          value: values[index],
          icon: ["team-person", "team-active", "team-pending", "team-inactive"][
            index
          ],
        }))}
      />
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? "Show less" : "View all"}
      </button>
    </div>
  );
}
function FilterBar({
  placeholder,
  query,
  onQuery,
  children,
}: {
  placeholder: string;
  query: string;
  onQuery: (s: string) => void;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Panel className={ui.filters}>
      <Search value={query} label={placeholder} onChange={onQuery} />
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        Filter <Icon name="chevron-down" />
      </button>
      <div data-expanded={expanded}>{children}</div>
    </Panel>
  );
}
function Choices({
  label,
  values,
  value,
  onChange,
}: {
  label: string;
  values: string[];
  value: string;
  onChange: (s: string) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{label}</option>
      {[...new Set(values)].sort().map((item) => (
        <option key={item} value={item}>
          {humanize(item)}
        </option>
      ))}
    </select>
  );
}
function DateFilter({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={ui.date}>
      <input
        type="date"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {!value && <span aria-hidden="true">Date</span>}
    </label>
  );
}
function Badge({ value }: { value: string }) {
  return (
    <span className={ui.badge} data-value={value}>
      {humanize(value)}
    </span>
  );
}
function MemberDrawer({
  base,
  person,
  close,
  saved,
}: {
  base: string;
  person?: Person;
  close: () => void;
  saved: (notice: string) => void;
}) {
  const { snapshot } = useWorkspace();
  const write = useWrite();
  const member = person && "user_id" in person ? person : undefined;
  const invitation = person && "id" in person ? person : undefined;
  const locked =
    !!member && (member.is_owner || member.user_id === snapshot.user?.id);
  const roles = useResource<{ data: Role[] }>(
    !invitation && !locked ? base + "/roles" : undefined,
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [roleId, setRoleId] = useState(member?.role.id ?? "");
  const role = roles.data?.data.find((r) => r.id === roleId);
  const [confirm, setConfirm] = useState<
    | "Block member"
    | "Activate member"
    | "Revoke invitation"
    | "Send invite"
    | "Change role"
  >();
  const [busy, setBusy] = useState(false);
  const who = person ? nameOf(person) : name.trim();
  const business = snapshot.organization?.legal_name;
  const action = member ? "Change role" : "Send invite";
  return (
    <>
      <Dialog
        drawer
        sample={false}
        title={
          invitation
            ? "Pending Invite"
            : member
              ? "View Member & Role"
              : "Add Member"
        }
        description={
          !person ? "Invite a team member and assign their role." : undefined
        }
        onClose={() => {
          if (!busy) close();
        }}
      >
        {person && (
          <>
            {member && !locked && (
              <button
                type="button"
                className={ui.block}
                onClick={() =>
                  setConfirm(
                    member.status === "active"
                      ? "Block member"
                      : "Activate member",
                  )
                }
              >
                {member.status === "active"
                  ? "Block Account"
                  : "Activate Account"}
              </button>
            )}
            <Details
              fields={{
                "Email Address": person.email,
                "Member Name": who,
                Role: person.role.name,
                Status: <Badge value={statusOf(person)} />,
                ...(invitation
                  ? { "Invite expires": dateText(invitation.expires_at, true) }
                  : {}),
              }}
            />
          </>
        )}
        {invitation ? (
          <AppButton
            variant="danger"
            onClick={() => setConfirm("Revoke invitation")}
          >
            Revoke invitation
          </AppButton>
        ) : locked ? (
          <p className={styles.inlineNotice}>
            Owner and personal access cannot be changed here.
          </p>
        ) : (
          <form
            className={ui.editor}
            onSubmit={(e) => {
              e.preventDefault();
              if (role && !busy) setConfirm(action);
            }}
          >
            {!person ? (
              <>
                <div className={ui.withIcon}>
                  <Field
                    label="Full Name"
                    value={name}
                    placeholder="Enter team member full name"
                    required
                    maxLength={200}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <Icon name="team-name" />
                </div>
                <div className={ui.withIcon}>
                  <Field
                    label="Email Address"
                    type="email"
                    placeholder="Enter team member email address"
                    required
                    value={email}
                    maxLength={254}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <Icon name="team-email" />
                </div>
              </>
            ) : (
              <h3>Edit team role</h3>
            )}
            <ResourceState
              {...roles}
              variant="progress"
              label="Loading roles"
            />
            {roles.data && (
              <Select
                label="Role"
                required
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
              >
                <option value="">Select role</option>
                {roles.data.data.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            )}
            {role && (
              <div className={ui.role}>
                <h3>{role.name}</h3>
                {role.description && <p>{role.description}</p>}
                {!!role.permissions?.length && (
                  <>
                    <h4>Permissions</h4>
                    <ul>
                      {role.permissions.map((item) => (
                        <li key={item}>
                          <Icon name="team-permission" />
                          {format(item)}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
            <div className={styles.dialogActions}>
              <AppButton variant="secondary" onClick={close}>
                Cancel
              </AppButton>
              <AppButton
                type="submit"
                disabled={
                  busy ||
                  !role ||
                  (member
                    ? member.role.id === roleId
                    : !name.trim() || !email.trim())
                }
              >
                {member ? "Save changes" : "Send invite"}
              </AppButton>
            </div>
          </form>
        )}
      </Dialog>
      {confirm && (
        <ActionDialog
          title={confirm + "?"}
          danger={confirm === "Block member" || confirm === "Revoke invitation"}
          submit={confirm}
          onClose={() => setConfirm(undefined)}
          onSubmit={async () => {
            setBusy(true);
            try {
              if (invitation) {
                await write(
                  base + "/invitations/" + invitation.id,
                  undefined,
                  "DELETE",
                );
                saved("Invitation revoked.");
              } else if (member) {
                const body =
                  confirm === "Change role"
                    ? { role_id: roleId }
                    : {
                        status:
                          confirm === "Block member" ? "blocked" : "active",
                      };
                await write(base + "/members/" + member.user_id, body, "PATCH");
                saved("Team member updated.");
              } else {
                await write(base + "/invitations", {
                  full_name: name.trim(),
                  email: email.trim(),
                  role_id: roleId,
                });
                saved("Invitation created for " + email.trim() + ".");
              }
            } finally {
              setBusy(false);
            }
          }}
        >
          <p>
            {confirm === "Send invite"
              ? `Email an invitation to ${who} (${email.trim()}) to join ${business} as ${role?.name}?`
              : confirm === "Change role"
                ? `Change ${who}’s role at ${business} from ${member?.role.name} to ${role?.name}? Their permissions will change immediately.`
                : confirm === "Block member"
                  ? `Block ${who} from accessing ${business}?`
                  : confirm === "Activate member"
                    ? `Restore ${who}’s access to ${business} as ${member?.role.name}?`
                    : `Cancel the invitation to ${invitation?.email} for ${business}?`}
          </p>
        </ActionDialog>
      )}
    </>
  );
}
function Teams({ base, open }: { base: string; open: (p?: Person) => void }) {
  const { snapshot } = useWorkspace();
  const members = useResource<Member[]>(base + "/members", fetchAll<Member>);
  const invites = useResource<{ data: Invitation[] }>(base + "/invitations");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const roster = members.data ?? [];
  const people: Person[] = [...roster, ...(invites.data?.data ?? [])];
  const results = people.filter(
    (p) =>
      (!role || role === p.role.name) &&
      (!status || status === statusOf(p)) &&
      (!date || day("user_id" in p ? p.joined_at : p.created_at) === date) &&
      (nameOf(p) + " " + p.email)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <ResourceState
        {...members}
        variant="report"
        label="Loading team members"
      />
      {invites.error && (
        <p className={styles.small}>Pending invitations could not be loaded.</p>
      )}
      {(members.data || invites.error) && (
        <ResourceState
          {...invites}
          variant="progress"
          label="Loading pending invitations"
        />
      )}
      {members.data && (
        <>
          <Metrics
            labels={[
              "All Team Members",
              "Active Members",
              "Pending Invites",
              "Inactive Members",
            ]}
            values={[
              roster.length,
              roster.filter((p) => p.status === "active").length,
              invites.data?.data.length ?? "—",
              roster.filter((p) => p.status !== "active").length,
            ]}
          />
          <FilterBar
            placeholder="Search by name or email"
            query={query}
            onQuery={setQuery}
          >
            <Choices
              label="All Roles"
              values={people.map((p) => p.role.name)}
              value={role}
              onChange={setRole}
            />
            <Choices
              label="All Status"
              values={people.map(statusOf)}
              value={status}
              onChange={setStatus}
            />
            <DateFilter
              label="Joined or invited on"
              value={date}
              onChange={setDate}
            />
          </FilterBar>
          {!results.length && invites.loading ? null : !people.length &&
            !invites.error ? (
            <Panel className={ui.empty}>
              <Icon name="team-empty" />
              <p>Invite your team to collaborate and manage admin together.</p>
              <AppButton onClick={() => open()}>Invite Team Member</AppButton>
            </Panel>
          ) : (
            <RecordsTable
              pageSize={5}
              key={JSON.stringify([query, role, status, date])}
              label="Team members"
              headers={[
                "Email Address",
                "Name",
                "Role",
                "Type",
                "Status",
                "Invite expires",
              ]}
              empty="No team members match these filters."
              rows={results.map((p) => ({
                id: "user_id" in p ? p.user_id : p.id,
                cells: [
                  <button
                    key="email"
                    type="button"
                    className={styles.recordButton}
                    onClick={() => open(p)}
                  >
                    {p.email}
                  </button>,
                  nameOf(p) +
                    ("user_id" in p && p.user_id === snapshot.user?.id
                      ? " (You)"
                      : ""),
                  p.role.name,
                  <Badge
                    key="type"
                    value={"user_id" in p && p.is_owner ? "owner" : "team"}
                  />,
                  <Badge key="status" value={statusOf(p)} />,
                  "expires_at" in p ? dateText(p.expires_at) : "—",
                ],
              }))}
            />
          )}
        </>
      )}
    </>
  );
}

function EventDetails({
  base,
  id,
  close,
}: {
  base: string;
  id: number;
  close: () => void;
}) {
  const result = useResource<EventRecord>(base + "/audit-logs/" + id);
  const entry = result.data;
  return (
    <Dialog drawer sample={false} title="Audit Log Details" onClose={close}>
      <ResourceState
        {...result}
        variant="details"
        label="Loading event details"
      />
      {entry && (
        <>
          <h3>Event Summary</h3>
          <Details
            fields={{
              "Timestamp (Lagos)": dateText(entry.created_at, true),
              Module: format(entry.module),
              Actor: entry.actor_name || format(entry.actor_type),
              "Actor Type": format(entry.actor_type),
            }}
          />
          <h3>Activity Details</h3>
          <Details
            fields={{
              Action: format(entry.action),
              Target:
                entry.target_label || entry.target_type || entry.target_id,
              Note: entry.reason,
              Category: format(entry.category),
            }}
          />
          <h3>Technical Metadata</h3>
          <Details
            fields={{
              "IP address": entry.ip,
              Authentication: entry.auth_method,
              "Permission used": entry.permission_used,
              "User agent": entry.user_agent,
            }}
          />
        </>
      )}
    </Dialog>
  );
}
function AuditLogs({ base }: { base: string }) {
  const path = base + "/audit-logs?limit=100";
  const logs = useResource<Page<EventRecord>>(path);
  const [query, setQuery] = useState("");
  const [actor, setActor] = useState("");
  const [module, setModule] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState("");
  const [view, setView] = useState<number>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const events = logs.data?.data ?? [];
  const more = logs.data?.page_info.has_more;
  const cursor = logs.data?.page_info.next_cursor;
  async function older() {
    if (!cursor || loading) return;
    setLoading(true);
    setError("");
    try {
      const next = await workspaceRequest<Page<EventRecord>>(
        path + "&cursor=" + encodeURIComponent(cursor),
      );
      if (
        next.page_info.has_more &&
        (!next.page_info.next_cursor || next.page_info.next_cursor === cursor)
      )
        throw Error("The service did not return a new page cursor.");
      const ids = new Set(events.map((e) => e.id));
      logs.setData({
        ...next,
        data: [...events, ...next.data.filter((e) => !ids.has(e.id))],
      });
    } catch (error) {
      setError(errorText(error));
    } finally {
      setLoading(false);
    }
  }
  const filtered = events.filter(
    (e) =>
      (!actor || actor === e.actor_type) &&
      (!module || module === e.module) &&
      (!category || category === e.category) &&
      (!date || date === day(e.created_at)) &&
      [
        e.actor_name,
        e.actor_type,
        e.target_label,
        e.target_type,
        format(e.action),
        format(e.module),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <ResourceState {...logs} variant="report" label="Loading audit logs" />
      {logs.data && (
        <>
          <Metrics
            labels={[
              "Admin Actions",
              "Total Events",
              "Security Events",
              "System Events",
            ]}
            values={[
              events.filter((e) => e.category === "admin").length,
              events.length,
              events.filter((e) => e.category === "security").length,
              events.filter((e) => e.category === "system").length,
            ]}
          />
          {more && (
            <p className={styles.inlineNotice}>
              Counts and filters cover the {events.length} loaded events.{" "}
              {cursor ? (
                <button
                  type="button"
                  className={styles.textButton}
                  aria-busy={loading}
                  disabled={loading}
                  onClick={older}
                >
                  {loading ? "Loading…" : "Load older events"}
                </button>
              ) : (
                "The service did not provide a link to older events."
              )}
            </p>
          )}
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <FilterBar
            placeholder="Search audit logs"
            query={query}
            onQuery={setQuery}
          >
            <Choices
              label="Actor Type"
              value={actor}
              values={events.map((e) => e.actor_type)}
              onChange={setActor}
            />
            <Choices
              label="All Modules"
              value={module}
              values={events.map((e) => e.module)}
              onChange={setModule}
            />
            <Choices
              label="Category"
              value={category}
              values={events.map((e) => e.category)}
              onChange={setCategory}
            />
            <DateFilter
              label="Event date in Lagos"
              value={date}
              onChange={setDate}
            />
          </FilterBar>
          {events.length === 0 ? (
            <Panel className={ui.empty}>
              <Icon name="team-empty" />
              No audit logs yet.
            </Panel>
          ) : (
            <RecordsTable
              pageSize={5}
              key={JSON.stringify([query, actor, module, category, date])}
              label="Audit logs"
              headers={[
                "Timestamp (Lagos)",
                "Actor",
                "Module",
                "Action",
                "Target",
                "Details",
              ]}
              empty="No audit events match these filters."
              rows={filtered.map((e) => ({
                id: String(e.id),
                cells: [
                  <button
                    type="button"
                    key="time"
                    className={styles.recordButton}
                    onClick={() => setView(e.id)}
                    disabled={!Number.isSafeInteger(e.id)}
                  >
                    {dateText(e.created_at, true)}
                  </button>,
                  e.actor_name || format(e.actor_type),
                  format(e.module),
                  format(e.action),
                  e.target_label || e.target_type || "—",
                  <button
                    type="button"
                    key="view"
                    className={styles.textButton}
                    onClick={() => setView(e.id)}
                    disabled={!Number.isSafeInteger(e.id)}
                  >
                    View
                  </button>,
                ],
              }))}
            />
          )}
          {view !== undefined && (
            <EventDetails
              base={base}
              id={view}
              close={() => setView(undefined)}
            />
          )}
        </>
      )}
    </>
  );
}
function AdministrationBody({ tab, base }: { tab: Tab; base: string }) {
  const [selected, setSelected] = useState<Person | "invite">();
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const teams = tab === "teams";
  function open(person?: Person) {
    setNotice("");
    setSelected(person ?? "invite");
  }
  return (
    <div className={ui.admin}>
      <Link className={ui.back} href="/dashboard">
        <Icon name="back" /> Back home
      </Link>
      <ModuleHeading
        section={
          <>
            <Icon name="admin-breadcrumb" />
            Administration <span aria-hidden="true">›</span>{" "}
            <span>{teams ? "Teams" : "Audit Logs"}</span>
          </>
        }
        title={teams ? "Administration" : "Audit Logs"}
        description={
          teams
            ? "Manage team members, roles, and platform access."
            : "Review all administrative, system, and security activities."
        }
      >
        <AppButton
          className={teams ? "" : ui.auditInvite}
          onClick={() => open()}
        >
          <Icon name="team-add" /> Add Team Member
        </AppButton>
      </ModuleHeading>
      {notice && (
        <p role="status" className={styles.inlineNotice}>
          {notice}
        </p>
      )}
      {teams ? (
        <Teams key={revision} base={base} open={open} />
      ) : (
        <AuditLogs key={revision} base={base} />
      )}
      {selected && (
        <MemberDrawer
          base={base}
          person={selected === "invite" ? undefined : selected}
          close={() => setSelected(undefined)}
          saved={(message) => {
            setSelected(undefined);
            setNotice(message);
            setRevision((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
export function Administration({ tab }: { tab: Tab }) {
  const { snapshot } = useWorkspace();
  const id = snapshot.organization?.id;
  return id ? (
    <AdministrationBody key={id + tab} base={"orgs/" + id} tab={tab} />
  ) : (
    <NoBusiness />
  );
}

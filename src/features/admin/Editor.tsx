"use client";
import { useState, useEffect } from "react";
import {
  AppButton,
  Field,
  Select,
  Dialog,
} from "@/features/dashboard/components";
import { admin, message, type Json } from "./client";
import {
  businessName,
  invoiceAmount,
  label,
  list,
  permissions,
  buildChange,
  type Action,
  record,
  roleName,
  text,
} from "./platform";
import a from "./Admin.module.css";
import d from "@/features/dashboard/Dashboard.module.css";

function Details({ row, kind }: { row: Json; kind: string }) {
  const [detail, setDetail] = useState<Json>(),
    [error, setError] = useState("");
  const path = kind === "businesses" && row.id ? "businesses/" + row.id : "";
  useEffect(() => {
    if (!path) return;
    let active = true;
    admin(path)
      .then((result) => {
        if (active) setDetail(result);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [path]);
  const info = { ...row, ...detail, ...record(detail?.business) };
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {path && !detail && !error && (
        <p role="status">Loading business details…</p>
      )}
      <dl className={a.fields}>
        {Object.entries(info).map(([key, value]) => {
          if (
            /password|token|secret|hash|qr_png|otpauth|credential/i.test(key) ||
            value == null
          )
            return null;
          if (typeof value === "object") {
            if (key === "permissions")
              return (
                <div key={key}>
                  <dt>Permissions</dt>
                  <dd>{permissions(value).join(", ") || "None"}</dd>
                </div>
              );
            if (
              ![
                "counts",
                "subscription",
                "plan",
                "features",
                "limits",
                "transfer",
                "owner",
                "amount",
              ].includes(key)
            )
              return null;
            return Object.entries(record(value)).map(([field, item]) =>
              item != null &&
              typeof item !== "object" &&
              !/password|token|secret|hash|credential/i.test(field) ? (
                <div key={key + field}>
                  <dt>
                    {label(key)} · {label(field)}
                  </dt>
                  <dd>{String(item)}</dd>
                </div>
              ) : null,
            );
          }
          const money = [
            "amount",
            "total",
            "amount_due",
            "total_amount",
            "total_due",
            "price_monthly",
            "price_annual",
            "amount_minor",
          ].includes(key);
          return (
            <div key={key}>
              <dt>{label(key)}</dt>
              <dd>
                {money
                  ? invoiceAmount({ amount: value, currency: info.currency })
                  : String(value)}
              </dd>
            </div>
          );
        })}
      </dl>
    </>
  );
}
function PlanFields({ row }: { row: Json }) {
  return (
    <>
      <Field
        label="Name"
        name="name"
        required
        defaultValue={text(row, "name")}
      />
      <Field
        label="Plan code"
        name="code"
        pattern="[a-z0-9][a-z0-9_\-]{1,49}"
        required
        defaultValue={text(row, "code")}
      />
      <Field
        label="Description"
        name="description"
        defaultValue={text(row, "description")}
      />
      <Field
        label="Currency"
        name="currency"
        required
        pattern="[a-zA-Z]{3}"
        defaultValue={text(row, "currency") || "NGN"}
      />
      {["monthly", "annual"].map((key) => (
        <Field
          key={key}
          label={
            label(key) + (key === "annual" ? " price (optional)" : " price")
          }
          type="number"
          min="0"
          step="0.01"
          required={key === "monthly"}
          name={key}
          defaultValue={
            row["price_" + key] != null ? Number(row["price_" + key]) / 100 : ""
          }
        />
      ))}
      <Field
        label="Trial days"
        name="trial_days"
        required
        type="number"
        min="0"
        max="365"
        defaultValue={text(row, "trial_days")}
      />
      <Select
        label="Status"
        name="status"
        defaultValue={text(row, "status") || "draft"}
      >
        {["draft", "active", "archived"].map((s) => (
          <option key={s} value={s}>
            {label(s)}
          </option>
        ))}
      </Select>
      <details>
        <summary>Advanced settings</summary>
        {["features", "limits"].map((key) => (
          <label key={key} className={a.authField}>
            {label(key)} (JSON)
            <textarea
              rows={4}
              name={key}
              defaultValue={JSON.stringify(row[key] || {}, null, 2)}
            />
          </label>
        ))}
      </details>
    </>
  );
}

export function Editor({
  action,
  close,
  done,
  catalog,
}: {
  action: Action;
  close: () => void;
  done: (invite?: string) => void;
  catalog: Json;
}) {
  const { kind, name, row } = action,
    view = name === "View",
    invite = name === "Invite Team Member";
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const roles = list(catalog.roles ?? catalog.data);
  const currentRole =
    text(row, "role_id", "role.id") ||
    text(
      roles.find((r) => text(r, "name", "code") === roleName(row)) || {},
      "id",
    );
  const assigned = permissions(row.permissions);
  const available = permissions(
    catalog.permissions ??
      catalog.permission_catalog ??
      catalog.available_permissions,
  );
  const reason = kind === "payments" || kind === "businesses";
  const title = view
    ? {
        businesses: "Business details",
        payments: "Payment details",
        plans: "Transaction details",
        roles: "Role permissions",
        administration: "Staff details",
        settings: "Plan details",
        audit: "Audit event",
      }[kind] || "Details"
    : name;
  async function submit(fields: FormData) {
    const change = buildChange(action, fields, catalog);
    const response = await admin(change.path, change.body, change.method);
    if (invite) {
      const token = text(response, "invite_token");
      if (token)
        return (
          window.location.origin +
          "/admin/invitations/" +
          encodeURIComponent(token)
        );
      const link = text(response, "invite_url");
      if (
        link &&
        new URL(link, window.location.origin).origin === window.location.origin
      )
        return link;
      throw Error(
        "The account was created without a usable invitation link. Check the staff list before retrying.",
      );
    }
  }
  return (
    <Dialog
      title={title}
      sample={false}
      onClose={() => {
        if (!busy) close();
      }}
      drawer={view || !reason}
    >
      {view ? (
        <Details row={row} kind={kind} />
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const fields = new FormData(e.currentTarget);
            setBusy(true);
            setError("");
            try {
              done(await submit(fields));
            } catch (err) {
              setError(message(err));
              setBusy(false);
            }
          }}
        >
          {reason && (
            <>
              <h3>{businessName(row) || text(row, "id")}</h3>
              {kind === "payments" ? (
                <>
                  <p>
                    {text(row, "invoice_number", "number", "id")} ·{" "}
                    {invoiceAmount(row)}
                  </p>
                  <p>
                    Check the bank record before confirming. Confirmation
                    activates the eligible subscription.
                  </p>
                  <label className={a.toggle}>
                    <input type="checkbox" name="verified" required />I verified
                    receipt of this transfer.
                  </label>
                </>
              ) : (
                <p>
                  {name === "Suspend Business"
                    ? "This will suspend access to the business."
                    : "This will restore access to the business."}
                </p>
              )}
              <Field
                name="reason"
                label="Reason"
                minLength={8}
                maxLength={1000}
                required
              />
            </>
          )}
          {kind === "settings" && <PlanFields row={row} />}
          {kind === "administration" && (
            <>
              {invite ? (
                <>
                  <Field
                    label="Full name"
                    name="full_name"
                    required
                    maxLength={200}
                  />
                  <Field label="Email" name="email" type="email" required />
                </>
              ) : (
                <h3>{text(row, "full_name", "email")}</h3>
              )}
              <Field
                label="Job title"
                name="job_title"
                defaultValue={text(row, "job_title")}
              />
              <Select
                label="Role"
                name="role_id"
                required={invite}
                defaultValue={currentRole}
              >
                <option value="">
                  {invite ? "Select a role" : "Keep current role"}
                </option>
                {roles.map((r) => (
                  <option
                    value={text(r, "id", "role_id")}
                    key={text(r, "id", "role_id")}
                  >
                    {text(r, "name", "role_name", "code")}
                  </option>
                ))}
              </Select>
              {!invite && row.status !== "invited" && (
                <Select
                  label="Status"
                  name="status"
                  defaultValue={text(row, "status")}
                >
                  <option value="">Keep current status</option>
                  {["active", "blocked", "inactive"].map((s) => (
                    <option value={s} key={s}>
                      {label(s)}
                    </option>
                  ))}
                </Select>
              )}
            </>
          )}
          {kind === "roles" && (
            <div className={a.checks}>
              <h3>{text(row, "name", "code")}</h3>
              <p>Changes apply to all staff members with this role.</p>
              {!available.length && (
                <p role="alert">The permission list is unavailable.</p>
              )}
              {[...new Set([...available, ...assigned])].map((permission) => (
                <label key={permission}>
                  <input
                    type="checkbox"
                    name="permissions"
                    value={permission}
                    defaultChecked={assigned.includes(permission)}
                  />
                  {permission}
                </label>
              ))}
            </div>
          )}
          {error && (
            <p className={d.error} role="alert">
              {error}
            </p>
          )}
          <div className={d.dialogActions}>
            <AppButton variant="secondary" disabled={busy} onClick={close}>
              Cancel
            </AppButton>
            <AppButton
              variant={name === "Suspend Business" ? "danger" : "primary"}
              type="submit"
              disabled={busy || (kind === "roles" && !available.length)}
            >
              {busy
                ? "Saving…"
                : name.startsWith("Edit")
                  ? "Save changes"
                  : name}
            </AppButton>
          </div>
        </form>
      )}
    </Dialog>
  );
}

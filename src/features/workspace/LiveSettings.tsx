"use client";
import { ActionDialog, useWrite } from "./CommerceUI";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { validPassword } from "@/features/auth/model";
import type { BusinessOptions } from "@/features/auth/business";
import {
  AppButton,
  Dialog,
  Field,
  Panel,
  Select,
  Status,
} from "@/features/dashboard/components";
import { ModuleHeading, RecordsTable } from "@/features/dashboard/ModuleUI";
import { useWorkspace } from "@/features/dashboard/WorkspaceProvider";
import { errorText, useResource, workspaceRequest } from "./client";
import type { DeviceSession, LiveUser, Organization } from "./model";
import { LiveNotice, NoBusiness, ResourceState } from "./UI";
import styles from "@/features/dashboard/Dashboard.module.css";
import ui from "@/features/dashboard/Modules.module.css";

type Tab = "account" | "security" | "preferences";
const tabs = [
  ["account", "My Account"],
  ["billing", "Plan & Billing"],
  ["security", "Security"],
  ["banks", "Bank Integrations"],
  ["preferences", "Preferences"],
];
function Block({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className={ui.settingsBlock}>
      <div className={ui.blockHeading}>
        <div>
          <h3>{title}</h3>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Details({ items }: { items: [string, string | undefined | null][] }) {
  return (
    <dl className={ui.profileGrid}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || "Not provided"}</dd>
        </div>
      ))}
    </dl>
  );
}
function LogoPreview() {
  const { logoPreview, previewLogo } = useWorkspace();
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  async function preview(file?: File) {
    if (!file) return;
    const request = ++generation.current;
    setError("");
    if (
      !["image/jpeg", "image/png", "image/svg+xml", "image/gif"].includes(
        file.type,
      )
    ) {
      setError("Choose an SVG, PNG, JPG or GIF image.");
      return;
    }
    const image = new Image();
    const url = URL.createObjectURL(file);
    try {
      image.src = url;
      await image.decode();
      if (request !== generation.current) return;
      if (image.naturalWidth > 800 || image.naturalHeight > 400) {
        setError("Choose a logo no larger than 800 × 400 pixels.");
        return;
      }
      previewLogo(file);
    } catch {
      if (request === generation.current)
        setError("This image could not be opened.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return (
    <div className={ui.logoPreview}>
      <p>Business logo (optional)</p>
      <div>
        <span>
          {logoPreview && (
            <img src={logoPreview} alt="Selected business logo" />
          )}
        </span>
        <input
          hidden
          type="file"
          ref={input}
          accept="image/svg+xml,image/png,image/jpeg,image/gif"
          aria-label="Business logo"
          onChange={(e) => {
            void preview(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          data-dragging={dragging}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void preview(e.dataTransfer.files[0]);
          }}
        >
          <img
            src="/assets/dashboard/upload-cloud.svg"
            width={20}
            height={20}
            alt=""
          />
          <span>
            <b>Click to upload</b> or drag and drop
          </span>
          <small>SVG, PNG, JPG or GIF (max. 800 × 400px)</small>
        </button>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <p className={styles.small}>
        Local invoice preview only. The logo clears on refresh and won’t appear
        in emailed invoices or PDF downloads.
      </p>
      {logoPreview && (
        <button
          type="button"
          className={styles.textButton}
          onClick={() => {
            generation.current++;
            previewLogo();
            setError("");
          }}
        >
          Remove preview
        </button>
      )}
    </div>
  );
}
function ProfileEdit({
  kind,
  user,
  organization,
  onClose,
  onSaved,
}: {
  kind: "personal" | "business" | "address";
  user: LiveUser;
  organization?: Organization;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const options = useResource<BusinessOptions>(
    kind === "business" ? "onboarding/options" : undefined,
  );
  const fields =
    kind === "personal"
      ? [
          ["first_name", "First Name", user.first_name, 100],
          ["last_name", "Last Name", user.last_name, 100],
        ]
      : kind === "business"
        ? [
            ["legal_name", "Business Name", organization?.legal_name, 200],
            ["tin", "Tax Identification Number (TIN)", organization?.tin, 30],
          ]
        : [
            ["street", "Street", organization?.street, 200],
            ["city", "City", organization?.city, 100],
            ["state", "State", organization?.state, 100],
            ["postal_code", "Postal Code", organization?.postal_code, 20],
          ];
  return (
    <Dialog
      title={
        kind === "personal"
          ? "Edit Personal Information"
          : kind === "business"
            ? "Edit Business Information"
            : "Edit Address Information"
      }
      drawer
      sample={false}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <LiveNotice>
        Saving updates your real {kind === "personal" ? "profile" : "business"}.
      </LiveNotice>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const data = new FormData(event.currentTarget);
          const body = Object.fromEntries(data);
          setBusy(true);
          setError("");
          try {
            await workspaceRequest(
              kind === "personal" ? "me" : `orgs/${organization!.id}`,
              { method: "PATCH", body },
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
        {fields.map(([name, label, value, max]) => (
          <Field
            key={String(name)}
            name={String(name)}
            label={String(label)}
            defaultValue={String(value || "")}
            maxLength={Number(max)}
            required={
              name === "first_name" ||
              name === "last_name" ||
              name === "legal_name"
            }
            disabled={busy}
          />
        ))}
        {kind === "business" && (
          <>
            <ResourceState
              {...options}
              variant="progress"
              label="Loading business options"
            />
            {options.data &&
              (
                [
                  ["industry", "Industry", options.data.industries],
                  [
                    "business_structure",
                    "Business Structure",
                    options.data.business_structures,
                  ],
                  [
                    "employee_range",
                    "Number of Employees",
                    options.data.employee_ranges,
                  ],
                ] as const
              ).map(([name, label, items]) => (
                <Select
                  key={name}
                  label={label}
                  name={name}
                  defaultValue={organization?.[name] || ""}
                  disabled={busy}
                  required
                >
                  <option value="">Select {label.toLowerCase()}</option>
                  {items.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              ))}
            <LogoPreview />
          </>
        )}
        {kind === "personal" && (
          <p className={styles.inlineNotice}>
            Email and phone changes are not supported by the profile API.
          </p>
        )}
        <div className={styles.dialogActions}>
          <AppButton variant="secondary" disabled={busy} onClick={onClose}>
            Back
          </AppButton>
          <AppButton
            type="submit"
            aria-busy={busy}
            disabled={busy || (kind === "business" && !options.data)}
          >
            {busy ? "Saving…" : "Save changes"}
          </AppButton>
        </div>
      </form>
    </Dialog>
  );
}
function SecurityDialog({
  kind,
  user,
  onClose,
  onSaved,
}: {
  kind: "password" | "totp";
  user: LiveUser;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [setup, setSetup] = useState<{ secret: string; qr_png: string }>();
  return (
    <Dialog
      title={
        done
          ? "Security updated"
          : kind === "password"
            ? "Change Password"
            : user.totp_enabled
              ? "Disable Two-Factor Authentication"
              : "Set Up Two-Factor Authentication"
      }
      drawer={kind === "password"}
      sample={false}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {done ? (
        <>
          <p className={styles.inlineNotice}>
            {kind === "password"
              ? "Your password was changed. Other sessions have been signed out."
              : user.totp_enabled
                ? "Two-factor authentication was disabled."
                : "Two-factor authentication is now enabled."}
          </p>
          <AppButton onClick={onClose}>Done</AppButton>
        </>
      ) : kind === "totp" && !user.totp_enabled && !setup ? (
        <>
          <p>
            Add your account to an authenticator app, then verify its six-digit
            code.
          </p>
          <AppButton
            aria-busy={busy}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                const data = await workspaceRequest<{
                  secret: string;
                  qr_png: string;
                }>("me/totp/setup", { method: "POST" });
                setSetup(data);
              } catch (error) {
                setError(errorText(error));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Preparing…" : "Set up authenticator"}
          </AppButton>
        </>
      ) : (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            const form = event.currentTarget;
            const data = new FormData(form);
            const body =
              kind === "password"
                ? {
                    current_password: String(data.get("current_password")),
                    new_password: String(data.get("new_password")),
                  }
                : user.totp_enabled
                  ? {
                      password: String(data.get("password")),
                      code: String(data.get("code")),
                    }
                  : { code: String(data.get("code")) };
            if (
              kind === "password" &&
              (!validPassword(String(body.new_password)) ||
                body.new_password !== data.get("confirm"))
            ) {
              setError(
                "Use 8–128 characters with uppercase, lowercase, a number and a special character. New passwords must match.",
              );
              return;
            }
            setBusy(true);
            setError("");
            try {
              await workspaceRequest(
                kind === "password"
                  ? "me/password"
                  : user.totp_enabled
                    ? "me/totp/disable"
                    : "me/totp/enable",
                { method: "POST", body },
              );
              form.reset();
              setSetup(undefined);
              setDone(true);
              onSaved();
            } catch (error) {
              setError(errorText(error));
            } finally {
              setBusy(false);
            }
          }}
        >
          {kind === "password" ? (
            <>
              <Field
                label="Current Password"
                name="current_password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
                disabled={busy}
              />
              <Field
                label="New Password"
                name="new_password"
                type="password"
                autoComplete="new-password"
                required
                maxLength={128}
                disabled={busy}
              />
              <Field
                label="Confirm New Password"
                name="confirm"
                type="password"
                autoComplete="new-password"
                required
                maxLength={128}
                disabled={busy}
              />
            </>
          ) : (
            <>
              {user.totp_enabled ? (
                <Field
                  label="Current Password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                  disabled={busy}
                />
              ) : setup ? (
                <>
                  {/^iVBORw0KGgo[A-Za-z0-9+/=]*$/.test(setup.qr_png) &&
                    setup.qr_png.length < 1000000 && (
                      <img
                        src={`data:image/png;base64,${setup.qr_png}`}
                        width="220"
                        height="220"
                        alt="Scan with your authenticator app"
                      />
                    )}
                  <Field
                    label="Manual setup key"
                    value={setup.secret}
                    readOnly
                  />
                  <p className={styles.small}>
                    Keep this key private. Closing without verifying leaves 2FA
                    disabled.
                  </p>
                </>
              ) : null}
              <Field
                label="Authenticator code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                minLength={6}
                maxLength={6}
                required
                disabled={busy}
              />
            </>
          )}
          <div className={styles.dialogActions}>
            <AppButton variant="secondary" disabled={busy} onClick={onClose}>
              Cancel
            </AppButton>
            <AppButton type="submit" aria-busy={busy} disabled={busy}>
              {busy
                ? "Saving…"
                : kind === "password"
                  ? "Save password"
                  : user.totp_enabled
                    ? "Disable 2FA"
                    : "Verify and enable 2FA"}
            </AppButton>
          </div>
        </form>
      )}
    </Dialog>
  );
}
export function LiveSettings({ tab }: { tab: Tab }) {
  const { snapshot } = useWorkspace();
  return (
    <LiveSettingsBody key={snapshot.organization?.id || "personal"} tab={tab} />
  );
}
function LiveSettingsBody({ tab }: { tab: Tab }) {
  const { snapshot, updateUser, refreshSession } = useWorkspace();
  const router = useRouter();
  const orgId = snapshot.organization?.id;
  const profile = useResource<LiveUser>("me");
  const org = useResource<Organization>(orgId ? `orgs/${orgId}` : undefined);
  const catalog = useResource<BusinessOptions>(
    tab === "account" ? "onboarding/options" : undefined,
  );
  const optionLabel = (
    key: "industries" | "business_structures" | "employee_ranges",
    value?: string | null,
  ) => catalog.data?.[key].find((item) => item.value === value)?.label || value;
  const sessions = useResource<{ data: DeviceSession[] }>(
    tab === "security" ? "me/sessions" : undefined,
  );
  const [edit, setEdit] = useState<"personal" | "business" | "address">();
  const [security, setSecurity] = useState<"password" | "totp">();
  const [confirm, setConfirm] = useState<DeviceSession | "all">();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [prefs, setPrefs] = useState<{
    locale: string;
    theme: LiveUser["theme"];
    notify_email: boolean;
    notify_in_app: boolean;
    marketing_opt_in: boolean;
  }>();
  useEffect(() => {
    if (profile.data) {
      const user = profile.data;
      setPrefs({
        locale: user.locale,
        theme: user.theme,
        notify_email: user.notify_email,
        notify_in_app: user.notify_in_app,
        marketing_opt_in: user.marketing_opt_in,
      });
    }
  }, [profile.data]);
  const u = profile.data;
  const saved = () => {
    profile.reload();
    org.reload();
    void refreshSession();
    setNotice("Your changes were saved to CoreOne.");
  };
  return (
    <>
      <ModuleHeading
        section={`Settings › ${tabs.find(([id]) => id === tab)?.[1]}`}
        title="Settings"
        description="Manage your profile, business and account preferences"
      />
      <div className={ui.settingsLayout}>
        <nav className={ui.settingsNav} aria-label="Settings sections">
          <small>GENERAL</small>
          {tabs.map(([id, label]) => (
            <Link
              key={id}
              href={`/dashboard/settings/${id}`}
              aria-current={tab === id ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <Panel className={ui.settingsContent}>
          <ResourceState
            {...profile}
            variant="details"
            label="Loading profile"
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
          {u && (
            <>
              {tab === "account" ? (
                <>
                  <h2>Business Profile</h2>
                  <Block
                    title="Personal Information"
                    description="Your verified account details"
                    action={
                      <AppButton
                        variant="secondary"
                        onClick={() => setEdit("personal")}
                      >
                        Edit Personal Details
                      </AppButton>
                    }
                  >
                    <div className={ui.profileBadge}>
                      <span className={styles.initialAvatar}>
                        {u.first_name[0]}
                        {u.last_name[0]}
                      </span>
                      <div>
                        <h3>
                          {u.first_name} {u.last_name}
                        </h3>
                        <p>{u.email}</p>
                      </div>
                    </div>
                    <Details
                      items={[
                        ["First Name", u.first_name],
                        ["Last Name", u.last_name],
                        ["Email", u.email],
                        ["Phone", u.phone],
                        ["Role", snapshot.organization?.role?.name],
                      ]}
                    />
                  </Block>
                  {!orgId ? (
                    <NoBusiness />
                  ) : (
                    <>
                      <ResourceState
                        {...org}
                        variant="details"
                        label="Loading business details"
                      />
                      {org.data && (
                        <>
                          <Block
                            title="Business Information"
                            action={
                              <AppButton
                                variant="secondary"
                                onClick={() => setEdit("business")}
                              >
                                Edit Business Details
                              </AppButton>
                            }
                          >
                            <Details
                              items={[
                                ["Business Name", org.data.legal_name],
                                ["TIN", org.data.tin],
                                [
                                  "Industry",
                                  optionLabel("industries", org.data.industry),
                                ],
                                [
                                  "Business Structure",
                                  optionLabel(
                                    "business_structures",
                                    org.data.business_structure,
                                  ),
                                ],
                                [
                                  "Number of Employees",
                                  optionLabel(
                                    "employee_ranges",
                                    org.data.employee_range,
                                  ),
                                ],
                                ["Base Currency", org.data.base_currency],
                              ]}
                            />
                          </Block>
                          <Block
                            title="Address Information"
                            action={
                              <AppButton
                                variant="secondary"
                                onClick={() => setEdit("address")}
                              >
                                Edit Address Details
                              </AppButton>
                            }
                          >
                            <Details
                              items={[
                                ["Street", org.data.street],
                                ["City", org.data.city],
                                ["State", org.data.state],
                                ["Postal Code", org.data.postal_code],
                                ["Country", org.data.country],
                              ]}
                            />
                          </Block>
                        </>
                      )}
                    </>
                  )}
                </>
              ) : tab === "security" ? (
                <>
                  <h2>Security</h2>
                  <Block
                    title="Password"
                    description="Changing your password signs out other sessions."
                    action={
                      <AppButton
                        variant="secondary"
                        onClick={() => setSecurity("password")}
                      >
                        Change Password
                      </AppButton>
                    }
                  />
                  <Block
                    title="Two-Factor Authentication (2FA)"
                    description="Use an authenticator code when signing in."
                  >
                    <div className={ui.twoFactor}>
                      <Status>{u.totp_enabled ? "Enabled" : "Disabled"}</Status>
                      <AppButton
                        variant="secondary"
                        onClick={() => setSecurity("totp")}
                      >
                        {u.totp_enabled ? "Disable 2FA" : "Enable 2FA"}
                      </AppButton>
                    </div>
                  </Block>
                  <Block
                    title="Devices"
                    description="Active sessions returned by the account API."
                    action={
                      <AppButton
                        variant="secondary"
                        onClick={() => setConfirm("all")}
                      >
                        Sign out all devices
                      </AppButton>
                    }
                  >
                    <ResourceState
                      {...sessions}
                      variant="table"
                      label="Loading active sessions"
                    />
                    {sessions.data && (
                      <RecordsTable
                        label="Active account sessions"
                        headers={[
                          "Device",
                          "Location / IP",
                          "Last active",
                          "Status",
                          "Action",
                        ]}
                        rows={sessions.data.data.map((session) => ({
                          id: session.id,
                          cells: [
                            session.device_name ||
                              [session.browser, session.os]
                                .filter(Boolean)
                                .join(" · ") ||
                              "Unknown device",
                            session.location || session.ip || "Not provided",
                            new Date(session.last_active_at).toLocaleString(
                              "en-NG",
                              { timeZone: "Africa/Lagos" },
                            ),
                            <Status key="status">
                              {session.current ? "Current session" : "Active"}
                            </Status>,
                            ...(session.current ? ["—"] : []),
                          ],
                          actions: session.current
                            ? undefined
                            : [
                                {
                                  label: "Sign out device",
                                  onClick: () => setConfirm(session),
                                },
                              ],
                        }))}
                      />
                    )}
                  </Block>
                </>
              ) : prefs ? (
                <>
                  <h2>Preferences</h2>
                  <form
                    onSubmit={async (event) => {
                      event.preventDefault();
                      if (busy) return;
                      setBusy(true);
                      setError("");
                      try {
                        const user = await workspaceRequest<LiveUser>(
                          "me/preferences",
                          { method: "PATCH", body: prefs },
                        );
                        profile.setData(user);
                        updateUser({ ...user, phone: user.phone ?? undefined });
                        setNotice("Preferences saved.");
                      } catch (error) {
                        setError(errorText(error));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Block title="Language">
                      <Select
                        label="Language and locale"
                        value={prefs.locale}
                        disabled={busy}
                        onChange={(event) =>
                          setPrefs({ ...prefs, locale: event.target.value })
                        }
                      >
                        {[
                          ["en-NG", "English (Nigeria)"],
                          ["en-GB", "English (United Kingdom)"],
                          ["en-US", "English (United States)"],
                        ].map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </Select>
                    </Block>
                    <Block title="Appearance">
                      <div className={ui.appearance}>
                        {(["light", "dark", "system"] as const).map((value) => (
                          <button
                            type="button"
                            key={value}
                            aria-pressed={prefs.theme === value}
                            disabled={busy}
                            onClick={() => setPrefs({ ...prefs, theme: value })}
                          >
                            {value[0].toUpperCase() + value.slice(1)}
                          </button>
                        ))}
                      </div>
                    </Block>
                    {org.data && (
                      <Block
                        title="Invoice Branding"
                        description="Preview how your business logo will appear on an invoice."
                      >
                        <LogoPreview />
                      </Block>
                    )}
                    <Block title="Notifications">
                      <div className={ui.notificationChoices}>
                        {(
                          [
                            ["notify_email", "Email notifications"],
                            ["notify_in_app", "In-app notifications"],
                            ["marketing_opt_in", "Marketing updates"],
                          ] as const
                        ).map(([key, label]) => (
                          <label key={key}>
                            <span>{label}</span>
                            <input
                              role="switch"
                              type="checkbox"
                              checked={prefs[key]}
                              disabled={busy}
                              onChange={(event) =>
                                setPrefs({
                                  ...prefs,
                                  [key]: event.target.checked,
                                })
                              }
                            />
                          </label>
                        ))}
                      </div>
                    </Block>
                    <AppButton type="submit" aria-busy={busy} disabled={busy}>
                      {busy ? "Saving…" : "Save preferences"}
                    </AppButton>
                  </form>
                  {org.data && (
                    <InvoiceDefaults
                      organization={org.data}
                      onSaved={org.reload}
                    />
                  )}
                </>
              ) : null}
            </>
          )}
        </Panel>
      </div>
      {edit && u && (
        <ProfileEdit
          kind={edit}
          user={u}
          organization={org.data}
          onClose={() => setEdit(undefined)}
          onSaved={saved}
        />
      )}{" "}
      {security && u && (
        <SecurityDialog
          kind={security}
          user={u}
          onClose={() => {
            setSecurity(undefined);
            profile.reload();
          }}
          onSaved={() => sessions.reload()}
        />
      )}
      {confirm && (
        <Dialog
          title={
            confirm === "all"
              ? "Sign out all devices?"
              : "Sign out this device?"
          }
          sample={false}
          onClose={() => {
            if (!busy) setConfirm(undefined);
          }}
        >
          <p>
            {confirm === "all"
              ? "This ends every session, including this one."
              : "The selected device will need to sign in again."}
          </p>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <div className={styles.dialogActions}>
            <AppButton
              variant="secondary"
              disabled={busy}
              onClick={() => setConfirm(undefined)}
            >
              Cancel
            </AppButton>
            <AppButton
              variant="danger"
              aria-busy={busy}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await workspaceRequest(
                    confirm === "all"
                      ? "me/sessions"
                      : `me/sessions/${confirm.id}`,
                    { method: "DELETE" },
                  );
                  if (confirm === "all") router.replace("/sign-in");
                  else {
                    setConfirm(undefined);
                    sessions.reload();
                  }
                } catch (error) {
                  setError(errorText(error));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Signing out…" : "Confirm sign out"}
            </AppButton>
          </div>
        </Dialog>
      )}
    </>
  );
}

function InvoiceDefaults({
  organization,
  onSaved,
}: {
  organization: Organization;
  onSaved: () => void;
}) {
  const [edit, setEdit] = useState(false);
  const write = useWrite();
  return (
    <Block
      title="Invoice preferences"
      description={`Default terms: ${organization.default_payment_terms_days ?? "not provided"} days. Automatic reminders: ${organization.invoice_reminders === undefined ? "not provided" : organization.invoice_reminders ? "on" : "off"}.`}
      action={
        <AppButton variant="secondary" onClick={() => setEdit(true)}>
          Edit invoice preferences
        </AppButton>
      }
    >
      {edit && (
        <ActionDialog
          title="Invoice preferences"
          submit="Save preferences"
          onClose={() => setEdit(false)}
          onSubmit={async (form) => {
            await write(
              `orgs/${organization.id}`,
              {
                default_payment_terms_days: Number(form.get("terms")),
                invoice_reminders: form.get("reminders") === "on",
              },
              "PATCH",
            );
            onSaved();
          }}
        >
          <Field
            label="Default Payment Terms (days)"
            name="terms"
            type="number"
            min={0}
            max={365}
            required
            defaultValue={organization.default_payment_terms_days ?? 0}
          />
          <label className={styles.check}>
            <input
              name="reminders"
              type="checkbox"
              defaultChecked={organization.invoice_reminders ?? false}
            />
            Enable automatic invoice reminders
          </label>
          <p>
            Enabling reminders permits the backend to send automatic payment
            reminder emails.
          </p>
        </ActionDialog>
      )}
    </Block>
  );
}

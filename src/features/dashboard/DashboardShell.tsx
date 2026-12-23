"use client";
import Link from "next/link";
import { isLiveWorkspacePath } from "@/features/workspace/model";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { authRequest } from "@/features/auth/client";
import { useWorkspace } from "./WorkspaceProvider";
import { AppButton, Dialog, Icon, Search } from "./components";
import styles from "./Dashboard.module.css";

type Destination = { label: string; href: string };
const billingPath = "/dashboard/settings/billing";
const navigation: (Destination & {
  icon: string;
  children?: { label: string; href?: string }[];
})[] = [
  { label: "Overview", icon: "overview-idle", href: "/dashboard" },
  { label: "Customers", icon: "customers", href: "/dashboard/customers" },
  {
    label: "Accounting",
    icon: "accounting",
    href: "/dashboard/bank-transactions",
    children: [
      { label: "Bank Transaction", href: "/dashboard/bank-transactions" },
      { label: "Journal Entries", href: "/dashboard/journal-entries" },
      { label: "General Ledger", href: "/dashboard/general-ledger" },
      { label: "Chart of Accounts", href: "/dashboard/chart-of-accounts" },
      { label: "Reconciliation", href: "/dashboard/reconciliation" },
    ],
  },
  { label: "Invoicing", icon: "invoice", href: "/dashboard/invoicing" },
  {
    label: "Expenses & Bills",
    icon: "expenses",
    href: "/dashboard/expenses",
    children: [
      { label: "Expenses", href: "/dashboard/expenses/transactions" },
      { label: "Bills", href: "/dashboard/expenses/bills" },
      { label: "Vendors", href: "/dashboard/expenses/vendors" },
    ],
  },
  { label: "Reporting", icon: "reports", href: "/dashboard/reporting" },
  {
    label: "Administration",
    icon: "administration",
    href: "/dashboard/administration/teams",
    children: [
      { label: "Teams", href: "/dashboard/administration/teams" },
      { label: "Accounting Firm" },
      { label: "Audit Logs", href: "/dashboard/administration/audit-logs" },
    ],
  },
  {
    label: "Settings",
    icon: "settings",
    href: "/dashboard/settings",
    children: [
      { label: "My Account", href: "/dashboard/settings/account" },
      { label: "Plan & Billing", href: billingPath },
      { label: "Security", href: "/dashboard/settings/security" },
      { label: "Bank Integrations", href: "/dashboard/settings/banks" },
      { label: "Preferences", href: "/dashboard/settings/preferences" },
    ],
  },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const { snapshot, demo, trialDays, selectOrganization } = useWorkspace();
  const user = snapshot.user!;
  const router = useRouter();
  const path = usePathname();
  const live = isLiveWorkspacePath(path);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [notification, setNotification] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const accountMenu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      const menu = accountMenu.current;
      if (
        menu?.open &&
        event.target instanceof Node &&
        !menu.contains(event.target)
      )
        menu.open = false;
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);
  const query = search.trim().toLowerCase();
  const matches = (label: string) => label.toLowerCase().includes(query);
  const visible = navigation.filter(
    (item) =>
      matches(item.label) ||
      (item.href === "/dashboard/customers" && matches("Vendors")) ||
      (item.href === "/dashboard" && matches("Dashboard")) ||
      item.children?.some((child) => matches(child.label)),
  );
  const closeNavigation = () => {
    setSearch("");
    setMobileMenu(false);
    setExpanded(null);
  };
  const name = `${user.first_name} ${user.last_name}`.trim();
  const remaining = `${trialDays} ${trialDays === 1 ? "day" : "days"} remaining`;
  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setError("");
    try {
      await authRequest("logout");
      router.replace("/sign-in");
    } catch {
      setError("We couldn’t sign you out. Please try again.");
      setLoggingOut(false);
    }
  }
  const nav = (
    <>
      <Search
        value={search}
        onChange={setSearch}
        label="Search navigation"
        placeholder="Search"
      />
      <nav aria-label="Workspace navigation" className={styles.nav}>
        {visible.map((item) => {
          const active =
            path === item.href ||
            (item.href !== "/dashboard" && path.startsWith(item.href + "/")) ||
            item.children?.some((child) => path === child.href);
          const show = query
            ? true
            : expanded === null
              ? active
              : expanded === item.label;
          const icon = active
            ? ((
                {
                  "overview-idle": "overview-active",
                  reports: "report-nav",
                  administration: "admin-selected",
                } as Record<string, string>
              )[item.icon] ?? item.icon)
            : item.icon;
          return (
            <div key={item.label}>
              <div
                className={`${styles.navItem} ${active ? styles.navActive : ""}`}
              >
                <Link
                  href={item.href}
                  aria-label={item.label}
                  title={item.label}
                  aria-current={active && !item.children ? "page" : undefined}
                  onClick={closeNavigation}
                >
                  <Icon name={icon} />
                  <span>{item.label}</span>
                </Link>
                {item.children && (
                  <button
                    className={styles.chevron}
                    aria-expanded={!!show}
                    aria-label={`${show ? "Collapse" : "Expand"} ${item.label}`}
                    onClick={() => {
                      setSearch("");
                      setExpanded(show ? "" : item.label);
                    }}
                  >
                    <Icon name="chevron-down" />
                  </button>
                )}
              </div>
              {item.children && show && (
                <div className={styles.subnav}>
                  {item.children.map((child) =>
                    child.href ? (
                      <Link
                        key={child.href}
                        href={child.href}
                        aria-current={path === child.href ? "page" : undefined}
                        onClick={closeNavigation}
                      >
                        {child.label}
                      </Link>
                    ) : (
                      <span
                        key={child.label}
                        aria-disabled="true"
                        title="Accounting firm access is not available yet"
                      >
                        {child.label}
                      </span>
                    ),
                  )}
                </div>
              )}
            </div>
          );
        })}
        {!visible.length && (
          <p className={styles.muted}>No navigation matches.</p>
        )}
      </nav>
    </>
  );
  return (
    <div
      data-demo-theme={
        snapshot.user?.theme || demo.settings.appearance.toLowerCase()
      }
      className={`${styles.workspace} ${collapsed ? styles.collapsed : ""}`}
    >
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <Link href="/dashboard" aria-label="CoreOne dashboard">
            <img
              src="/assets/brand/coreone.svg"
              alt="CoreOne"
              width="164"
              height="34"
            />
          </Link>
          <button
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            <Icon name="collapse" />
          </button>
        </div>
        {nav}
        {trialDays > 0 && !collapsed && (
          <div className={styles.trialFooter}>
            <section className={styles.trialCard}>
              <div>
                <p>You're on a free trial!</p>
                <p>
                  You have <strong>{remaining}</strong> in your free trial.
                  Upgrade your plan to continue enjoying uninterrupted access to
                  CoreOne.
                </p>
              </div>
              <div className={styles.trialArt}>
                <img src="/assets/dashboard/trial-mark.svg" alt="" />
              </div>
              <Link href={billingPath}>
                Upgrade <span aria-hidden="true">→</span>
              </Link>
            </section>
          </div>
        )}
        <div className={styles.sidebarAccount}>
          <span className={styles.avatar}>
            <Icon name="user" />
          </span>
          <span className={styles.identity}>
            <strong>{name}</strong>
            <small>{user.email}</small>
          </span>
          <button
            onClick={() => setConfirmLogout(true)}
            disabled={loggingOut}
            aria-label="Sign out"
          >
            <Icon name="logout" />
          </button>
        </div>
      </aside>
      <div className={styles.appBody}>
        <header
          className={`${styles.topbar} ${path.startsWith("/dashboard/administration/") ? styles.adminHeader : ""}`}
        >
          <button
            className={styles.mobileMenu}
            onClick={() => setMobileMenu(true)}
            aria-label="Open navigation"
          >
            <Icon name="menu" />
          </button>
          <div className={styles.greeting}>
            <p>
              Hello,{" "}
              <strong>
                {snapshot.organization?.legal_name ||
                  (live ? "Your account" : "Sample business")}
              </strong>
            </p>
            {snapshot.organizations && snapshot.organizations.length > 1 && (
              <label>
                <span className="sr-only">Selected business</span>
                <select
                  aria-label="Selected business"
                  value={snapshot.organization?.id || ""}
                  onChange={(event) => selectOrganization(event.target.value)}
                >
                  {snapshot.organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.legal_name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div>
              <span>{name}</span>
              {snapshot.organization?.role?.name && (
                <span className={styles.samplePill}>
                  • {snapshot.organization.role.name}
                </span>
              )}
              {!live && <span className={styles.demoPill}>Demo data</span>}
            </div>
          </div>
          <div className={styles.headerActions}>
            {trialDays > 0 && (
              <Link
                className={styles.trialBadge}
                href={billingPath}
                aria-label={`Free Trial, ${remaining}. View plan and billing`}
                title={remaining}
              >
                <img src="/assets/dashboard/trial-star.svg" alt="" />
                Free Trial
              </Link>
            )}
            <button
              className={styles.notifications}
              aria-label={
                live ? "Notifications unavailable" : "View sample notifications"
              }
              disabled={live}
              title={live ? "Notifications are unavailable" : undefined}
              onClick={() => setNotification(true)}
            >
              <Icon name="notification" />
              {!live && <span>10</span>}
            </button>
            <details
              ref={accountMenu}
              className={styles.accountMenu}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector("summary")?.focus();
                }
              }}
              onBlur={(event) => {
                if (
                  event.relatedTarget &&
                  !event.currentTarget.contains(event.relatedTarget)
                )
                  event.currentTarget.open = false;
              }}
            >
              <summary aria-label="Account menu">
                <span className={styles.avatar}>
                  <Icon name="profile" />
                </span>
                <Icon name="chevron-down" />
              </summary>
              <div>
                <div className={styles.menuIdentity}>
                  <span className={styles.avatar}>
                    <Icon name="profile" />
                  </span>
                  <span className={styles.identity}>
                    <strong>{name}</strong>
                    <small>{user.email}</small>
                  </span>
                </div>
                <Link
                  href="/dashboard/settings/account"
                  onClick={() => {
                    if (accountMenu.current) accountMenu.current.open = false;
                  }}
                >
                  <Icon name="profile-view" />
                  View Profile
                </Link>
                <button
                  type="button"
                  aria-busy={loggingOut}
                  disabled={loggingOut}
                  onClick={() => {
                    if (accountMenu.current) accountMenu.current.open = false;
                    setConfirmLogout(true);
                  }}
                >
                  <Icon name="profile-logout" />
                  {loggingOut ? "Signing out…" : "Sign Out"}
                </button>
              </div>
            </details>
          </div>
        </header>
        <main id="main-content" className={styles.main}>
          {snapshot.next_step === "create_business" && (
            <div className={styles.previewBanner}>
              <span>
                Your business is not set up yet.{" "}
                <Link href="/onboarding/account-type">Complete setup</Link>.
              </span>
            </div>
          )}
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          {children}
        </main>
      </div>
      {mobileMenu && (
        <Dialog
          title="Navigation"
          sample={!live}
          onClose={() => setMobileMenu(false)}
          drawer
        >
          {nav}
        </Dialog>
      )}
      {confirmLogout && (
        <Dialog
          title="Logout Your Account?"
          sample={false}
          description="Are you sure you want to logout your account?"
          onClose={() => {
            if (!loggingOut) setConfirmLogout(false);
          }}
        >
          <div className={styles.dialogActions}>
            <AppButton
              variant="secondary"
              disabled={loggingOut}
              onClick={() => setConfirmLogout(false)}
            >
              Cancel
            </AppButton>
            <AppButton
              variant="danger"
              className={styles.logoutConfirmAction}
              aria-busy={loggingOut}
              disabled={loggingOut}
              onClick={logout}
            >
              {loggingOut ? "Signing out…" : "Yes, log me out"}
            </AppButton>
          </div>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </Dialog>
      )}
      {notification && (
        <Dialog
          title="Sample notifications"
          description="These notifications illustrate the supplied design; they are not account activity."
          onClose={() => setNotification(false)}
        >
          <div className={styles.notificationList}>
            {[
              "Invoice created · INV-0024 · Acme Solutions",
              "Expenses recorded · INV-0024 · Acme Solutions",
              "3 invoices are past their due date.",
            ].map((text) => (
              <p key={text}>
                {text}
                <small>Today · sample</small>
              </p>
            ))}
          </div>
          <AppButton onClick={() => setNotification(false)}>Close</AppButton>
        </Dialog>
      )}
    </div>
  );
}

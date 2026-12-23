"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Icon,
  Dialog,
  Search,
  AppButton,
} from "@/features/dashboard/components";
import d from "@/features/dashboard/Dashboard.module.css";
import a from "./Admin.module.css";
import {
  alerts,
  href,
  navigation,
  periods,
  sections,
  type Section,
} from "./model";
import { usePreview, Glyph } from "./Preview";
import { Overview, Analytics } from "./Insights";
import { Directory, Settings } from "./Directory";

import { allowed, useStaff } from "./Session";
import { LiveSection } from "./LiveSection";

function Navigation({
  section,
  close,
}: {
  section: Section;
  close?: () => void;
}) {
  const { collapsed, toggle, dark, setDark } = usePreview();
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(
    navigation.find((item) => item.pages.includes(section))?.label,
  );
  const staff = useStaff();
  const items = navigation
    .map((item) => ({
      ...item,
      label: staff && item.pages.includes("audit") ? "Audit Log" : item.label,
      pages: item.pages.filter((page) => allowed(staff, page)),
    }))
    .filter((item) => item.pages.length)
    .filter((item) =>
      [item.label, ...item.pages.map((id) => sections[id][0])]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    );
  return (
    <>
      {!close && (
        <div className={d.brand}>
          <Link href="/admin" aria-label="CoreOne admin overview">
            <img
              src="/assets/brand/coreone.svg"
              width="164"
              height="34"
              alt="CoreOne"
            />
          </Link>
          <button
            onClick={toggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Icon name="collapse" />
          </button>
        </div>
      )}
      <Search
        label="Search admin pages"
        placeholder="Search"
        value={search}
        onChange={setSearch}
      />
      <nav className={d.nav} aria-label="Admin navigation">
        {items.map(({ label, icon, pages }) => {
          const active = pages.includes(section),
            open = !!search || expanded === label;
          return (
            <div key={label}>
              <div className={`${d.navItem} ${active ? d.navActive : ""}`}>
                <Link
                  href={href(pages[0])}
                  title={label}
                  aria-label={label}
                  aria-current={
                    active && pages.length === 1 ? "page" : undefined
                  }
                  onClick={close}
                >
                  <Glyph
                    name={active && section === "overview" ? "BoldHome2" : icon}
                  />
                  <span>{label}</span>
                </Link>
                {pages.length > 1 && (
                  <button
                    className={d.chevron}
                    aria-expanded={open}
                    aria-label={`Toggle ${label}`}
                    onClick={() => {
                      setSearch("");
                      setExpanded(open ? "" : label);
                    }}
                  >
                    <Icon name="chevron-down" />
                  </button>
                )}
              </div>
              {open && pages.length > 1 && (
                <div className={d.subnav}>
                  {pages.map((id) => (
                    <Link
                      key={id}
                      href={href(id)}
                      aria-current={section === id ? "page" : undefined}
                      onClick={close}
                    >
                      {sections[id][0]}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {!items.length && <p>No matching pages.</p>}
      </nav>
      <footer className={a.footer}>
        <div className={a.user}>
          <span className={d.avatar}>
            <Icon name="user" />
          </span>
          <div className={d.identity}>
            <strong>{staff?.name ?? "Pomaline Moses"}</strong>
            <small>{staff?.email ?? "pomaline@coreone.com"}</small>
          </div>
          {staff ? (
            <button
              className={a.logout}
              onClick={staff.signOut}
              aria-label="Sign out"
            >
              <Icon name="logout" />
            </button>
          ) : (
            <Link aria-label="Exit admin preview" href="/" title="Exit preview">
              <Icon name="logout" />
            </Link>
          )}
        </div>
        <div className={a.theme}>
          {["sun", "moon"].map((icon, i) => (
            <button
              key={icon}
              aria-label={i ? "Dark mode" : "Light mode"}
              aria-pressed={dark === !!i}
              onClick={() => setDark(!!i)}
            >
              <Icon name={icon} />
            </button>
          ))}
        </div>
      </footer>
    </>
  );
}
export function AdminDashboard({ section }: { section: Section }) {
  const { collapsed, dark, read, markRead } = usePreview();
  const [dialog, setDialog] = useState("");
  const [period, setPeriod] = useState(1);
  const [title, defaultDescription] = sections[section];
  const staff = useStaff();
  const router = useRouter();
  useEffect(() => {
    if (!staff || section !== "overview" || allowed(staff, section)) return;
    const first = navigation
      .flatMap((group) => group.pages)
      .find((page) => allowed(staff, page));
    if (first) router.replace(href(first));
  }, [staff, section, router]);
  const description = staff
    ? ((
        {
          overview:
            "Business growth, subscription revenue and platform activity.",
          settings: "Manage subscription plans, prices and trial periods.",
          plans: "Filter and export subscription invoices.",
          analytics: "Track new business registrations and platform revenue.",
          payments: "Review subscription invoices and bank transfers.",
        } as Partial<Record<Section, string>>
      )[section] ?? defaultDescription)
    : defaultDescription;
  const group = navigation.find((item) => item.pages.includes(section))!;
  const close = () => setDialog("");
  const showPeriod =
    !staff && ["overview", "analytics", "plans"].includes(section);
  return (
    <div
      data-demo-theme={dark ? "dark" : "light"}
      className={`${a.admin} ${d.workspace} ${collapsed ? d.collapsed + " " + a.compact : ""}`}
    >
      <aside className={`${d.sidebar} ${a.sidebar}`}>
        <Navigation section={section} />
      </aside>
      <div className={d.appBody}>
        <header className={d.topbar}>
          <button
            className={d.mobileMenu}
            onClick={() => setDialog("Navigation")}
            aria-label="Open navigation"
          >
            <Icon name="menu" />
          </button>
          <div className={d.greeting}>
            <p>
              Hello, <strong>{staff?.name ?? "Pomaline Moses"}</strong>
            </p>
            <div>
              {staff ? (
                staff.role
              ) : (
                <>
                  Compliance Officer{" "}
                  <span
                    className={d.demoPill}
                    title="Preview changes reset on refresh"
                  >
                    Admin preview · Demo data
                  </span>
                </>
              )}
            </div>
          </div>
          <div className={d.headerActions}>
            {!staff && (
              <button
                className={d.notifications}
                aria-label="Notifications"
                onClick={() => setDialog("Notifications")}
              >
                <Icon name="notification" />
                {!read && <span>{alerts.length}</span>}
              </button>
            )}
            <details className={d.accountMenu}>
              <summary aria-label="Profile menu">
                {staff ? (
                  <span className={d.avatar}>
                    <Icon name="user" />
                  </span>
                ) : (
                  <img
                    src="/assets/admin/avatar.png"
                    className={d.avatar}
                    alt=""
                  />
                )}
                <Icon name="chevron-down" />
              </summary>
              <div>
                <button
                  onClick={(event) => {
                    event.currentTarget
                      .closest("details")
                      ?.removeAttribute("open");
                    setDialog("My Profile");
                  }}
                >
                  My Profile
                </button>
                {staff ? (
                  <button onClick={staff.signOut}>Sign out</button>
                ) : (
                  <Link href="/">Exit preview</Link>
                )}
              </div>
            </details>
          </div>
        </header>
        <main id="main-content" className={d.main}>
          <div className={a.crumb}>
            <Glyph
              name={section === "overview" ? "BulkBuildings" : group.icon}
            />
            {section === "overview" ? "Overview" : group.label}
            {["compliance", "audit"].includes(section) && (
              <span>› &nbsp;{title}</span>
            )}
          </div>
          <div className={a.heading}>
            <div>
              <h1>{title}</h1>
              <p>{description}</p>
            </div>
            {showPeriod && (
              <div
                className={a.period}
                role="group"
                aria-label="Reporting period"
              >
                {periods.map((p, i) => (
                  <button
                    key={p}
                    onClick={() => setPeriod(i)}
                    aria-pressed={period === i}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </div>
          {staff ? (
            <LiveSection section={section} staff={staff} />
          ) : section === "overview" ? (
            <Overview period={period} />
          ) : section === "analytics" ? (
            <Analytics period={period} />
          ) : section === "settings" ? (
            <Settings />
          ) : (
            <Directory section={section} period={period} />
          )}
        </main>
      </div>
      {dialog && (
        <Dialog
          title={dialog}
          onClose={close}
          drawer={dialog === "Navigation"}
          sample={false}
        >
          {dialog === "Navigation" ? (
            <Navigation section={section} close={close} />
          ) : dialog === "Notifications" ? (
            <>
              <AppButton variant="secondary" disabled={read} onClick={markRead}>
                {read ? "All notifications read" : "Mark all as read"}
              </AppButton>
              {alerts.map(([label, note, id]) => (
                <Link
                  className={a.alert}
                  href={href(id)}
                  onClick={close}
                  key={label}
                >
                  <strong>{label}</strong>
                  <span>{note}</span>
                </Link>
              ))}
            </>
          ) : staff ? (
            <>
              <h3>{staff.name}</h3>
              <p>{staff.role}</p>
              <p>{staff.email}</p>
            </>
          ) : (
            <>
              <h3>Pomaline Moses</h3>
              <p>Compliance Officer</p>
              <p>pomaline@coreone.com</p>
              <p className={d.small}>
                This preview uses sample data. Changes reset on refresh.
              </p>
            </>
          )}
        </Dialog>
      )}
    </div>
  );
}

"use client";
import Link from "next/link";
import { site } from "@/config/site";
import { LivePayout } from "@/features/workspace/LivePayout";
import { LiveSettings } from "@/features/workspace/LiveSettings";
import { humanize, trialLabel } from "@/features/workspace/model";
import { NoBusiness, ResourceState } from "@/features/workspace/UI";
import { Panel } from "./components";
import { ModuleHeading } from "./ModuleUI";
import { useWorkspace } from "./WorkspaceProvider";
import styles from "./Dashboard.module.css";
import ui from "./Modules.module.css";

export type SettingsTab =
  "account" | "billing" | "security" | "banks" | "preferences";
const tabs: [SettingsTab, string][] = [
  ["account", "My Account"],
  ["billing", "Plan & Billing"],
  ["security", "Security"],
  ["banks", "Bank Integrations"],
  ["preferences", "Preferences"],
];

export function Settings({ tab }: { tab: SettingsTab }) {
  if (tab === "banks") return <LivePayout />;
  if (tab === "billing") return <Billing />;
  return <LiveSettings tab={tab} />;
}

function billingDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    dateStyle: "long",
    timeZone: "Africa/Lagos",
  });
}

function Billing() {
  const { billing, snapshot } = useWorkspace();
  if (!snapshot.organization) return <NoBusiness />;
  const plan = billing.data;
  const remaining = trialLabel(plan);
  const expired =
    plan?.trial_expired || (plan?.status === "trialing" && !remaining);
  return (
    <>
      <ModuleHeading
        section="Settings › Plan & Billing"
        title="Settings"
        description="Manage your business, accounting preferences and workspace"
      />
      <div className={ui.settingsLayout}>
        <nav className={ui.settingsNav} aria-label="Settings sections">
          <small>GENERAL</small>
          {tabs.map(([id, label]) => (
            <Link
              key={id}
              href={`/dashboard/settings/${id}`}
              aria-current={id === "billing" ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <Panel className={ui.settingsContent}>
          <h2>Plan &amp; Billing</h2>
          <ResourceState
            {...billing}
            label="Loading subscription details"
            variant="details"
          />
          {plan && (
            <section className={ui.settingsBlock}>
              <div className={ui.blockHeading}>
                <div>
                  <h3>
                    {plan.plan_name ||
                      (plan.plan_code && humanize(plan.plan_code)) ||
                      (remaining ? "Free Trial" : "Subscription")}
                  </h3>
                  <p>{snapshot.organization.legal_name}</p>
                </div>
                <Link
                  className={styles.button}
                  href={site.destinations.pricing}
                >
                  Compare plans
                </Link>
              </div>
              <dl className={ui.profileGrid}>
                <div>
                  <dt>Status</dt>
                  <dd>
                    {expired
                      ? "Trial expired"
                      : remaining
                        ? "Free Trial"
                        : plan.status === "none"
                          ? "No subscription"
                          : humanize(plan.status)}
                  </dd>
                </div>
                {remaining && (
                  <div>
                    <dt>Time left</dt>
                    <dd>{remaining}</dd>
                  </div>
                )}
                {(remaining || expired) && plan.trial_ends_at && (
                  <div>
                    <dt>{expired ? "Trial ended" : "Trial ends"}</dt>
                    <dd>{billingDate(plan.trial_ends_at)}</dd>
                  </div>
                )}
                {plan.current_period_end && (
                  <div>
                    <dt>
                      {plan.cancel_at_period_end
                        ? "Cancellation date"
                        : "Billing period end"}
                    </dt>
                    <dd>{billingDate(plan.current_period_end)}</dd>
                  </div>
                )}
              </dl>
              <p className={styles.small}>
                For upgrades and billing assistance,{" "}
                <Link
                  className={styles.recordLink}
                  href={site.destinations.contact}
                >
                  contact CoreOne
                </Link>
                .
              </p>
            </section>
          )}
        </Panel>
      </div>
    </>
  );
}

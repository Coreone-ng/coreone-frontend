"use client";
import Link from "next/link";
import { useState } from "react";
import {
  AppButton,
  Field,
  Panel,
  Select,
} from "@/features/dashboard/components";
import { ModuleHeading } from "@/features/dashboard/ModuleUI";
import { useWorkspace } from "@/features/dashboard/WorkspaceProvider";
import { useResource, workspaceRequest, errorText } from "./client";
import { ActionDialog, useWrite } from "./CommerceUI";
import { NoBusiness, ResourceState, LiveNotice } from "./UI";
import type {
  ApiPayoutAccount,
  ApiBank,
  ApiBankAccountLookup,
} from "./commerce-model";
import type { Account } from "./model";
import styles from "@/features/dashboard/Dashboard.module.css";
import ui from "@/features/dashboard/Modules.module.css";
export function LivePayout() {
  const { snapshot } = useWorkspace();
  return snapshot.organization ? (
    <Payout key={snapshot.organization.id} orgId={snapshot.organization.id} />
  ) : (
    <NoBusiness />
  );
}
function Payout({ orgId }: { orgId: string }) {
  const resource = useResource<{ payout_account: ApiPayoutAccount | null }>(
    `orgs/${orgId}/payout-account`,
  );
  const banks = useResource<{ data: ApiBank[] }>("banks");
  const accounts = useResource<{ data: Account[] }>(
    `orgs/${orgId}/accounts?type=asset`,
  );
  const [bank, setBank] = useState("");
  const [number, setNumber] = useState("");
  const [resolved, setResolved] = useState<ApiBankAccountLookup>();
  const [ledger, setLedger] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const write = useWrite();
  const saved = resource.data?.payout_account;
  return (
    <>
      <ModuleHeading
        section="Settings"
        title="Bank Integrations"
        description="Choose the payout account for online invoice payments."
      />
      <nav className={styles.tabs} aria-label="Settings navigation">
        {[
          ["account", "My Account"],
          ["billing", "Plan & Billing"],
          ["security", "Security"],
          ["banks", "Bank Integrations"],
          ["preferences", "Preferences"],
        ].map(([path, label]) => (
          <Link
            key={path}
            href={`/dashboard/settings/${path}`}
            aria-current={path === "banks" ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      <LiveNotice />
      <ResourceState
        {...resource}
        variant="details"
        label="Loading payout details"
      />
      {resource.data && (
        <Panel className={ui.settingsContent}>
          <h2>Online payment payouts</h2>
          {saved ? (
            <p>
              {saved.bank_name} · •••• {saved.account_number_last4}
              <br />
              {saved.account_name} · {saved.status}
            </p>
          ) : (
            <p>No payout account configured.</p>
          )}
          <p className={styles.inlineNotice}>
            Saving replaces where real online invoice payments settle. Bank
            transaction syncing, statement import and bank linking are not
            provided by this API.
          </p>
          <ResourceState {...banks} variant="progress" label="Loading banks" />
          <Select
            label="Payout Bank"
            value={bank}
            onChange={(event) => {
              setBank(event.target.value);
              setResolved(undefined);
            }}
            disabled={busy}
          >
            <option value="">Choose a bank</option>
            {banks.data?.data.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </Select>
          <Field
            label="Payout Account Number"
            value={number}
            inputMode="numeric"
            maxLength={10}
            disabled={busy}
            onChange={(event) => {
              setNumber(event.target.value.replace(/\D/g, ""));
              setResolved(undefined);
            }}
          />
          <Field
            label="Resolved Account Name"
            value={resolved?.account_name || ""}
            readOnly
          />
          <ResourceState
            {...accounts}
            variant="progress"
            label="Loading payout accounts"
          />
          <Select
            label="Settlement Ledger Account"
            value={ledger}
            onChange={(event) => setLedger(event.target.value)}
          >
            <option value="">API default Main Bank Account</option>
            {accounts.data?.data
              .filter((item) => !item.archived_at)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} · {item.name}
                </option>
              ))}
          </Select>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <div className={styles.dialogActions}>
            <AppButton
              variant="secondary"
              aria-busy={busy}
              disabled={busy || !bank || !/^\d{10}$/.test(number)}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  setResolved(
                    await workspaceRequest<ApiBankAccountLookup>(
                      `orgs/${orgId}/bank-account-lookup`,
                      {
                        method: "POST",
                        body: { bank_code: bank, account_number: number },
                      },
                    ),
                  );
                } catch (error) {
                  setError(errorText(error));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Resolving…" : "Resolve Account Name"}
            </AppButton>
            <AppButton
              disabled={!resolved || busy}
              onClick={() => setConfirm(true)}
            >
              Save payout account
            </AppButton>
          </div>
        </Panel>
      )}
      {confirm && resolved && (
        <ActionDialog
          title="Change payout account?"
          submit="Confirm payout account"
          onClose={() => setConfirm(false)}
          onSubmit={async () => {
            await write(
              `orgs/${orgId}/payout-account`,
              {
                bank_code: bank,
                account_number: number,
                ...(ledger ? { ledger_account_id: ledger } : {}),
              },
              "PUT",
            );
            setNumber("");
            setResolved(undefined);
            resource.reload();
          }}
        >
          <p>
            Future online invoice payments will settle to{" "}
            {resolved.account_name} at {resolved.bank_name}, account ending{" "}
            {number.slice(-4)}. This replaces any previous payout account.
          </p>
        </ActionDialog>
      )}
    </>
  );
}

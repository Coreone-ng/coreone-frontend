"use client";
import Link from "next/link";
import { useState } from "react";
import { AppButton, Field, Select } from "@/features/dashboard/components";
import {
  ModuleHeading,
  RecordsTable,
  SummaryCards,
} from "@/features/dashboard/ModuleUI";
import { useWorkspace } from "@/features/dashboard/WorkspaceProvider";
import { downloadDemoCsv } from "@/features/dashboard/demo";
import { useBaseCurrency, useResource } from "./client";
import { NoBusiness, ResourceState } from "./UI";
import {
  financialReportPath,
  formatMoney,
  humanize,
  todayInLagos,
  type Account,
  type FinancialReportKind,
} from "./model";
import styles from "@/features/dashboard/Dashboard.module.css";
import ui from "@/features/dashboard/Modules.module.css";

type ReportLine = {
  account_id: string | null;
  account_code: string;
  account_name: string;
  account_type: string;
  amount: number;
};
type BalanceSheet = {
  as_of: string;
  assets: number;
  liabilities: number;
  equity: number;
  liabilities_and_equity: number;
  difference: number;
  balances: boolean;
  lines: ReportLine[];
};
type ProfitAndLoss = {
  from: string;
  to: string;
  revenue: number;
  cost_of_sales: number;
  gross_profit: number;
  other_income: number;
  expenses: number;
  net_profit: number;
  lines: ReportLine[];
};
type Ledger = {
  from: string;
  to: string;
  account_id: string;
  account_code: string;
  account_name: string;
  entries: {
    date: string;
    entry_number: string;
    title: string;
    description: string;
    debit: number;
    credit: number;
    running_balance: number;
  }[];
};
type Report = BalanceSheet | ProfitAndLoss | Ledger;

const titles = {
  "profit-loss": "Profit & Loss",
  "balance-sheet": "Balance Sheet",
  "general-ledger": "General Ledger",
};

function totals(report: BalanceSheet | ProfitAndLoss): [string, number][] {
  return "assets" in report
    ? [
        ["Assets", report.assets],
        ["Liabilities", report.liabilities],
        ["Equity", report.equity],
        ["Liabilities and equity", report.liabilities_and_equity],
        ["Difference", report.difference],
      ]
    : [
        ["Revenue", report.revenue],
        ["Cost of sales", report.cost_of_sales],
        ["Gross profit", report.gross_profit],
        ["Other income", report.other_income],
        ["Expenses", report.expenses],
        ["Net profit", report.net_profit],
      ];
}

function exportReport(
  kind: FinancialReportKind,
  report: Report,
  currency: string,
) {
  if ("entries" in report) {
    downloadDemoCsv(
      `coreone-ledger-${report.account_code}-${report.from}-${report.to}.csv`,
      [
        "Account code",
        "Account",
        "From",
        "To",
        "Date",
        "Journal",
        "Title",
        "Description",
        "Debit (minor units)",
        "Credit (minor units)",
        "Running balance (minor units)",
        "Currency",
      ],
      report.entries.map((row) => [
        report.account_code,
        report.account_name,
        report.from,
        report.to,
        row.date,
        row.entry_number,
        row.title,
        row.description,
        row.debit,
        row.credit,
        row.running_balance,
        currency,
      ]),
    );
    return;
  }
  const period =
    "as_of" in report ? report.as_of : `${report.from} to ${report.to}`;
  downloadDemoCsv(
    `coreone-${kind}-${period}.csv`,
    [
      "Period",
      "Type",
      "Code",
      "Account or total",
      "Amount (minor units)",
      "Currency",
    ],
    [
      ...report.lines.map((row) => [
        period,
        humanize(row.account_type),
        row.account_code,
        row.account_name,
        row.amount,
        currency,
      ]),
      ...totals(report).map(([label, value]) => [
        period,
        "Total",
        "",
        label,
        value,
        currency,
      ]),
    ],
  );
}

export function FinancialReport({ kind }: { kind: FinancialReportKind }) {
  const { snapshot } = useWorkspace();
  const orgId = snapshot.organization?.id;
  return orgId ? (
    <ReportBody key={orgId + kind} orgId={orgId} kind={kind} />
  ) : (
    <NoBusiness />
  );
}

function ReportBody({
  orgId,
  kind,
}: {
  orgId: string;
  kind: FinancialReportKind;
}) {
  const [from, setFrom] = useState(() => todayInLagos().slice(0, 8) + "01");
  const [to, setTo] = useState(todayInLagos);
  const [account, setAccount] = useState("");
  const ledger = kind === "general-ledger";
  const balance = kind === "balance-sheet";
  const invalid = !to || (!balance && (!from || from > to));
  const currency = useBaseCurrency(orgId);
  const accounts = useResource<{ data: Account[] }>(
    ledger ? `orgs/${orgId}/accounts?include_archived=true` : undefined,
  );
  const path = financialReportPath(orgId, kind, from, to, account);
  const result = useResource<Report>(path);
  const data = result.data;
  const code = currency.data;
  const title = titles[kind];
  return (
    <>
      <ModuleHeading
        section={
          <>
            <Link href="/dashboard/reporting">Reporting</Link> › {title}
          </>
        }
        title={title}
        description={
          balance
            ? "Review assets, liabilities and equity on a specific date."
            : ledger
              ? "Review posted transactions and the running balance for an account."
              : "Compare income and expenses for the selected period."
        }
      >
        <AppButton
          disabled={!data || !code}
          onClick={() => {
            if (data && code) exportReport(kind, data, code);
          }}
        >
          Export CSV
        </AppButton>
      </ModuleHeading>
      {ledger && (
        <>
          <ResourceState
            {...accounts}
            variant="details"
            label="Loading accounts"
          />
          {accounts.data && (
            <Select
              label="Account"
              value={account}
              onChange={(event) => setAccount(event.target.value)}
            >
              <option value="">Select an account</option>
              {accounts.data.data.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} · {item.name}
                  {item.archived_at ? " (archived)" : ""}
                </option>
              ))}
            </Select>
          )}
          {accounts.data?.data.length === 0 && (
            <p className={styles.small}>There are no accounts to show.</p>
          )}
        </>
      )}
      <div className={styles.formColumns}>
        {!balance && (
          <Field
            label="From date"
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        )}
        <Field
          label={balance ? "As of" : "To date"}
          type="date"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
      </div>
      {invalid && (
        <p role="alert" className={styles.error}>
          {balance ? "Choose a date." : "Choose a valid date range."}
        </p>
      )}
      <ResourceState
        {...currency}
        variant="summary"
        label="Loading business currency"
      />
      {code && (
        <ResourceState
          {...result}
          variant="report"
          label={`Loading ${title}`}
        />
      )}
      {data && code && (
        <ReportResults key={path} report={data} currency={code} title={title} />
      )}
    </>
  );
}

function ReportResults({
  report,
  currency,
  title,
}: {
  report: Report;
  currency: string;
  title: string;
}) {
  const money = (amount: number) => formatMoney({ amount, currency });
  if ("entries" in report)
    return (
      <>
        <h2>
          {report.account_code} · {report.account_name}
        </h2>
        <p className={styles.small}>
          {report.from} – {report.to} · {currency}
        </p>
        <RecordsTable
          label={title}
          headers={[
            "Date",
            "Journal",
            "Title",
            "Description",
            "Debit",
            "Credit",
            "Running balance",
          ]}
          empty="No entries for this account in the selected period."
          rows={report.entries.map((entry, index) => ({
            id: String(index),
            cells: [
              entry.date,
              entry.entry_number,
              entry.title,
              entry.description || "—",
              money(entry.debit),
              money(entry.credit),
              money(entry.running_balance),
            ],
          }))}
        />
      </>
    );
  return (
    <>
      <p className={styles.small}>
        {"as_of" in report
          ? `As of ${report.as_of}`
          : `${report.from} – ${report.to}`}{" "}
        · {currency}
      </p>
      <SummaryCards
        className={ui.financialTotals}
        items={totals(report).map(([label, amount]) => ({
          label,
          value: money(amount),
        }))}
      />
      {"balances" in report && (
        <p
          className={report.balances ? styles.small : styles.error}
          role="status"
        >
          {report.balances
            ? "Assets equal liabilities and equity."
            : `The balance sheet is out of balance by ${money(report.difference)}.`}
        </p>
      )}
      <RecordsTable
        label={title}
        headers={["Code", "Account", "Type", "Amount"]}
        empty="No posted balances for this period."
        rows={report.lines.map((row, index) => ({
          id: row.account_id || String(index),
          cells: [
            row.account_code,
            row.account_name,
            humanize(row.account_type),
            money(row.amount),
          ],
        }))}
      />
    </>
  );
}

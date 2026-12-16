"use client";
import Link from "next/link";
import { useState } from "react";
import { AppButton, Field, Search } from "@/features/dashboard/components";
import {
  ModuleHeading,
  RecordsTable,
  SummaryCards,
} from "@/features/dashboard/ModuleUI";
import { useWorkspace } from "@/features/dashboard/WorkspaceProvider";
import { downloadDemoCsv } from "@/features/dashboard/demo";
import { formatMoney, todayInLagos } from "./model";
import type {
  ApiArAging,
  ApiApAging,
  ApiExpenseSummary,
} from "./commerce-model";
import { useResource } from "./client";
import { LiveNotice, NoBusiness, ResourceState } from "./UI";
import styles from "@/features/dashboard/Dashboard.module.css";
export function LiveCommerceReport({
  kind,
}: {
  kind: "receivables" | "payables" | "expenses-summary";
}) {
  const { snapshot } = useWorkspace();
  return snapshot.organization ? (
    <Report
      key={`${snapshot.organization.id}:${kind}`}
      orgId={snapshot.organization.id}
      kind={kind}
    />
  ) : (
    <NoBusiness />
  );
}
function Report({
  orgId,
  kind,
}: {
  orgId: string;
  kind: "receivables" | "payables" | "expenses-summary";
}) {
  const [q, setQ] = useState("");
  const [from, setFrom] = useState(todayInLagos().slice(0, 8) + "01");
  const [to, setTo] = useState(todayInLagos());
  const expense = kind === "expenses-summary";
  const invalid = from > to || !from || !to;
  const result = useResource<ApiArAging | ApiApAging>(
    expense
      ? undefined
      : `orgs/${orgId}/reports/${kind === "receivables" ? "ar" : "ap"}-aging?search=${encodeURIComponent(q)}`,
  );
  const summary = useResource<ApiExpenseSummary>(
    expense && !invalid
      ? `orgs/${orgId}/expenses/summary?from=${from}&to=${to}`
      : undefined,
  );
  const data = result.data;
  const costs = summary.data;
  const title = expense
    ? "Expenses Summary"
    : kind === "receivables"
      ? "Account Receivables"
      : "Account Payable (AP)";
  return (
    <>
      <ModuleHeading
        section={`Reporting › ${title}`}
        title={title}
        description={
          expense
            ? "Paid expenses by category and reporting period."
            : "Open balances and ageing in the business base currency."
        }
      >
        <AppButton
          disabled={expense ? !costs : !data}
          onClick={() => {
            if (data)
              downloadDemoCsv(
                `coreone-${kind}-${data.as_of}.csv`,
                [
                  "Contact",
                  "Document",
                  "Date",
                  "Due date",
                  "Days overdue",
                  "Bucket",
                  "Total minor units",
                  "Balance minor units",
                  "Currency",
                ],
                data.rows.map((row) => [
                  row.contact_name,
                  "invoice_number" in row
                    ? row.invoice_number
                    : row.bill_number,
                  "issue_date" in row ? row.issue_date : row.bill_date,
                  row.due_date,
                  row.days_overdue,
                  row.bucket,
                  row.total.amount,
                  row.balance_due.amount,
                  row.balance_due.currency,
                ]),
              );
            if (costs)
              downloadDemoCsv(
                `coreone-expenses-${costs.from}-${costs.to}.csv`,
                [
                  "From",
                  "To",
                  "Category",
                  "Count",
                  "Before VAT minor units",
                  "Currency",
                ],
                costs.by_category.map((row) => [
                  costs.from,
                  costs.to,
                  row.account.name,
                  row.count,
                  row.amount.amount,
                  row.amount.currency,
                ]),
              );
          }}
        >
          Export CSV
        </AppButton>
      </ModuleHeading>
      <LiveNotice />
      {expense ? (
        <>
          <div className={styles.formColumns}>
            <Field
              label="From date"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
            <Field
              label="To date"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </div>
          {invalid && <p role="alert">Choose a valid date range.</p>}
          <ResourceState
            {...summary}
            variant="report"
            label="Loading expense summary"
          />
          {costs && (
            <>
              <SummaryCards
                items={[
                  {
                    label: "Total paid (including VAT)",
                    value: formatMoney(costs.total),
                  },
                  { label: "Average", value: formatMoney(costs.average) },
                  { label: "Input VAT", value: formatMoney(costs.vat) },
                  {
                    label: "Change from previous period",
                    value:
                      costs.change_percent == null
                        ? "No previous comparison"
                        : `${costs.change_percent}%`,
                  },
                ]}
              />
              <RecordsTable
                label="Expenses by category"
                headers={["Category", "Expenses", "Before VAT"]}
                rows={costs.by_category.map((row) => ({
                  id: row.account.id,
                  cells: [
                    `${row.account.code} · ${row.account.name}`,
                    row.count,
                    formatMoney(row.amount),
                  ],
                }))}
              />
              <p className={styles.small}>
                API period: {costs.from} to {costs.to}. Monthly trends and
                budget comparisons are not available from the API.
              </p>
            </>
          )}
        </>
      ) : (
        <>
          <Search
            label="Search ageing report"
            value={q}
            onChange={(value) => setQ(value.slice(0, 100))}
          />
          <ResourceState
            {...result}
            variant="report"
            label="Loading ageing report"
          />
          {data && (
            <>
              <p>
                As of {data.as_of}. This API reports current balances;
                historical snapshots are unavailable.
              </p>
              <SummaryCards
                items={[
                  {
                    label: "Outstanding",
                    value: formatMoney(data.total_outstanding),
                  },
                  { label: "Overdue", value: formatMoney(data.overdue) },
                  {
                    label: "Average days outstanding",
                    value: data.average_days_outstanding,
                  },
                  {
                    label: "Average days to pay",
                    value: data.average_days_to_pay,
                  },
                ]}
              />
              <SummaryCards
                items={data.buckets.map((bucket) => ({
                  label:
                    bucket.bucket === "current"
                      ? "Current"
                      : `${bucket.bucket} days`,
                  value: formatMoney(bucket.amount),
                  hint: `${bucket.count} documents`,
                }))}
              />
              <RecordsTable
                label="Live ageing report"
                headers={[
                  "Contact",
                  "Document",
                  "Date",
                  "Due date",
                  "Days overdue",
                  "Balance",
                  "Ageing",
                ]}
                rows={data.rows.map((row) => ({
                  id: "invoice_id" in row ? row.invoice_id : row.bill_id,
                  cells: [
                    <Link
                      key="contact"
                      href={`/dashboard/customers/${row.contact_id}?tab=${kind === "receivables" ? "invoices" : "bills"}`}
                    >
                      {row.contact_name}
                    </Link>,
                    "invoice_number" in row
                      ? row.invoice_number
                      : row.bill_number,
                    "issue_date" in row ? row.issue_date : row.bill_date,
                    row.due_date,
                    row.days_overdue,
                    formatMoney(row.balance_due),
                    row.bucket,
                  ],
                }))}
              />
            </>
          )}
        </>
      )}
    </>
  );
}

import { FinancialReport } from "@/features/workspace/FinancialReport";
import { LiveCommerceReport } from "@/features/workspace/LiveCommerceReports";
import {
  LiveTrialBalance,
  LiveJournals,
} from "@/features/workspace/LiveAccounting";
import { notFound } from "next/navigation";
import { ReportingDetail } from "@/features/dashboard/Reporting";
import {
  reportDefinitions,
  type ReportId,
} from "@/features/dashboard/report-model";
export default async function Page({
  params,
}: {
  params: Promise<{ report: string }>;
}) {
  const { report } = await params;
  if (
    !reportDefinitions.some(
      (item) => item.id === report && item.id !== "bank-activity",
    )
  )
    notFound();
  if (
    report === "profit-loss" ||
    report === "balance-sheet" ||
    report === "general-ledger"
  )
    return <FinancialReport kind={report} />;
  if (report === "trial-balance") return <LiveTrialBalance />;
  if (report === "journal-entries") return <LiveJournals report />;
  if (
    report === "receivables" ||
    report === "payables" ||
    report === "expenses-summary"
  )
    return <LiveCommerceReport kind={report} />;
  return <ReportingDetail key={report} id={report as ReportId} />;
}

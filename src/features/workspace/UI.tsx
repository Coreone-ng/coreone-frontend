"use client";
import { Loading, type LoadingVariant } from "@/components/ui/Loading/Loading";
import Link from "next/link";
import { AppButton, Panel } from "@/features/dashboard/components";
import ui from "@/features/dashboard/Modules.module.css";
import styles from "@/features/dashboard/Dashboard.module.css";
export function ResourceState({
  variant,
  label,
  loading,
  error,
  reload,
}: {
  variant: LoadingVariant;
  label: string;
  loading: boolean;
  error: string;
  reload: () => void;
}) {
  return loading ? (
    <Loading variant={variant} label={label} />
  ) : error ? (
    <Panel className={ui.settingsContent}>
      <p role="alert" className={styles.error}>
        {error}
      </p>
      {error.includes("sign in") && <Link href="/sign-in">Sign in again</Link>}
      <AppButton variant="secondary" onClick={reload}>
        Retry
      </AppButton>
    </Panel>
  ) : null;
}
export function NoBusiness() {
  return (
    <Panel className={ui.settingsContent}>
      <h2>Choose or create a business</h2>
      <p className={styles.inlineNotice}>
        This screen now uses the API. Complete business setup or choose a
        business from the header to view its records.
      </p>
      <Link href="/onboarding/account-type" className={styles.button}>
        Complete business setup
      </Link>
    </Panel>
  );
}
export function LiveNotice({ children }: { children?: React.ReactNode }) {
  return (
    <p className={styles.inlineNotice}>
      {children ||
        "Live API data. Saved changes affect the selected business and persist after refresh."}
    </p>
  );
}

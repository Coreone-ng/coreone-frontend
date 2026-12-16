"use client";
import { Loading } from "@/components/ui/Loading/Loading";
import { useEffect, useState } from "react";
import { AppButton, Field } from "@/features/dashboard/components";
import type { ApiPublicInvoice } from "./commerce-model";
import { validMoneyTree } from "./model";
import { DocumentPaper } from "./DocumentPaper";
import { safeLink } from "./model";
import styles from "@/features/dashboard/Dashboard.module.css";
export function PublicInvoice({ token }: { token: string }) {
  const [data, setData] = useState<ApiPublicInvoice>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [checkout, setCheckout] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    setData(undefined);
    setError("");
    fetch(`/api/public-invoices/${encodeURIComponent(token)}`, {
      signal: abort.signal,
      cache: "no-store",
      credentials: "omit",
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw Error(result.message);
        if (!validMoneyTree(result))
          throw Error("The invoice contains an unsupported amount.");
        setData(result);
      })
      .catch((error) => {
        if (!abort.signal.aborted)
          setError(error.message || "Could not load the invoice.");
      });
    return () => abort.abort();
  }, [token, version]);
  return (
    <main
      id="main-content"
      style={{ maxWidth: 1000, margin: "auto", padding: "32px 16px" }}
    >
      <p>CoreOne · Shared invoice</p>
      {!data && !error && (
        <Loading variant="document" label="Loading invoice" />
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {!data && error && (
        <AppButton onClick={() => setVersion((value) => value + 1)}>
          Retry
        </AppButton>
      )}
      {data && (
        <>
          <AppButton
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setCheckout("");
              setVersion((value) => value + 1);
            }}
          >
            Refresh invoice
          </AppButton>
          <DocumentPaper document={data.invoice} business={data.business} />
          <a
            className={styles.button}
            href={`/api/public-invoices/${encodeURIComponent(token)}/pdf`}
          >
            Download PDF
          </a>
          {data.can_pay_online && (
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                if (busy) return;
                const form = new FormData(event.currentTarget);
                setBusy(true);
                setError("");
                try {
                  const response = await fetch(
                    `/api/public-invoices/${encodeURIComponent(token)}/pay`,
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(
                        form.get("email") ? { email: form.get("email") } : {},
                      ),
                    },
                  );
                  const result = await response.json();
                  if (!response.ok) throw Error(result.message);
                  const url = safeLink(result.checkout_url);
                  if (!url)
                    throw Error("The service returned an unsafe checkout URL.");
                  setCheckout(url);
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : "Could not create checkout.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Field
                label="Receipt email (optional)"
                name="email"
                type="email"
                maxLength={254}
              />
              <AppButton
                type="submit"
                aria-busy={busy}
                disabled={busy || !!checkout}
              >
                {busy ? "Preparing checkout…" : "Pay Now"}
              </AppButton>
            </form>
          )}
          {checkout && (
            <a
              className={styles.button}
              href={checkout}
              rel="noopener noreferrer"
            >
              Continue to secure checkout
            </a>
          )}
        </>
      )}
    </main>
  );
}

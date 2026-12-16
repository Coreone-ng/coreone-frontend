"use client";
import { useEffect, useRef, useState } from "react";
import {
  AppButton,
  Dialog,
  Select,
  Search,
} from "@/features/dashboard/components";
import { workspaceRequest, useResource, errorText } from "./client";
import type { Page } from "./model";
export { safeLink } from "./model";
import { ResourceState } from "./UI";
import styles from "@/features/dashboard/Dashboard.module.css";
export function useCursor<T>(path?: string) {
  const [cursors, setCursors] = useState<string[]>([""]);
  const [page, setPage] = useState(0);
  const previous = useRef(path);
  const changed = previous.current !== path;
  useEffect(() => {
    if (previous.current !== path) {
      previous.current = path;
      setCursors([""]);
      setPage(0);
    }
  }, [path]);
  const index = changed ? 0 : page;
  const resource = useResource<Page<T>>(
    path
      ? `${path}${path.includes("?") ? "&" : "?"}limit=8&cursor=${encodeURIComponent(changed ? "" : cursors[index] || "")}`
      : undefined,
  );
  const nextCursor = resource.data?.page_info.next_cursor;
  const repeated =
    !!nextCursor && cursors.slice(0, index + 1).includes(nextCursor);
  return {
    ...resource,
    error: repeated
      ? "The API repeated a continuation cursor. More records cannot be loaded safely."
      : resource.error,
    page: index,
    next: () => {
      const next = resource.data?.page_info.next_cursor;
      if (next && !repeated) {
        setCursors((current) => [...current.slice(0, index + 1), next]);
        setPage(index + 1);
      }
    },
    prev: () => setPage(Math.max(0, index - 1)),
  };
}
export function CursorPager({
  resource,
}: {
  resource: {
    page: number;
    error?: string;
    data?: { page_info: { has_more: boolean; next_cursor?: string | null } };
    loading: boolean;
    next: () => void;
    prev: () => void;
  };
}) {
  return (
    <div className={styles.pagination}>
      <span>Page {resource.page + 1}</span>
      <div>
        <AppButton
          variant="secondary"
          disabled={resource.page === 0 || resource.loading}
          onClick={resource.prev}
        >
          Previous page
        </AppButton>
        <AppButton
          variant="secondary"
          disabled={
            !resource.data?.page_info.has_more ||
            !resource.data.page_info.next_cursor ||
            resource.loading ||
            !!resource.error
          }
          onClick={resource.next}
        >
          Next page
        </AppButton>
      </div>
      {resource.data?.page_info.has_more &&
        !resource.data.page_info.next_cursor && (
          <p role="alert">
            The API omitted the continuation cursor. More records cannot be
            loaded.
          </p>
        )}
    </div>
  );
}
export async function fetchAll<T>(
  path: string,
  signal?: AbortSignal,
): Promise<T[]> {
  const rows: T[] = [];
  const seen = new Set<string>();
  let cursor = "";
  do {
    const sep = path.includes("?") ? "&" : "?";
    const data = await workspaceRequest<Page<T>>(
      `${path}${sep}limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
      { signal },
    );
    rows.push(...data.data);
    if (!data.page_info.has_more) return rows;
    const next = data.page_info.next_cursor;
    if (!next || seen.has(next))
      throw Error(
        "The API returned an invalid continuation cursor. No partial list will be used.",
      );
    seen.add(next);
    cursor = next;
  } while (true);
}
type Option = {
  id: string;
  display_name?: string;
  name?: string;
  invoice_number?: string;
  bill_number?: string;
};
export function RemoteSelect({
  path,
  label,
  value,
  onChange,
  required = false,
  disabled = false,
  selectedLabel,
}: {
  path: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  selectedLabel?: string;
}) {
  const [q, setQ] = useState("");
  const key = `${path}${path.includes("?") ? "&" : "?"}search=${encodeURIComponent(q)}&limit=100`;
  const latest = useRef(key);
  latest.current = key;
  const resource = useResource<{
    data: Option[];
    page_info?: { has_more: boolean; next_cursor?: string | null };
  }>(key);
  const [paging, setPaging] = useState<{
    key: string;
    items: Option[];
    next: string | null;
    seen: string[];
  }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setPaging(undefined);
    setError("");
    setBusy(false);
  }, [key]);
  const current = paging?.key === key ? paging : undefined;
  const items = [...(resource.data?.data || []), ...(current?.items || [])];
  const next = current ? current.next : resource.data?.page_info?.next_cursor;
  const more = current ? !!current.next : resource.data?.page_info?.has_more;
  return (
    <>
      <Search
        label={`Search ${label.toLowerCase()} options`}
        value={q}
        onChange={(value) => setQ(value.slice(0, 100))}
      />
      <ResourceState
        {...resource}
        variant="progress"
        label={`Loading ${label.toLowerCase()} options`}
      />
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <Select
        label={label}
        value={value}
        required={required}
        disabled={disabled || resource.loading}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Select {label.toLowerCase()}</option>
        {value && !items.some((item) => item.id === value) && (
          <option value={value}>{selectedLabel || value}</option>
        )}
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.display_name ||
              item.name ||
              item.invoice_number ||
              item.bill_number ||
              item.id}
          </option>
        ))}
      </Select>
      {more && !next && (
        <p role="alert">
          The API omitted the continuation cursor. Further options cannot be
          loaded.
        </p>
      )}
      {more && next && (
        <AppButton
          variant="secondary"
          aria-busy={busy}
          disabled={busy || disabled}
          onClick={async () => {
            const mine = key;
            setBusy(true);
            setError("");
            try {
              const data = await workspaceRequest<Page<Option>>(
                `${key}&cursor=${encodeURIComponent(next)}`,
              );
              if (latest.current !== mine) return;
              if (
                data.page_info.has_more &&
                (!data.page_info.next_cursor ||
                  data.page_info.next_cursor === next ||
                  current?.seen.includes(data.page_info.next_cursor))
              )
                throw Error("The API returned an invalid continuation cursor.");
              setPaging({
                key: mine,
                items: [...(current?.items || []), ...data.data].filter(
                  (item, index, all) =>
                    all.findIndex((row) => row.id === item.id) === index,
                ),
                next: data.page_info.has_more
                  ? data.page_info.next_cursor!
                  : null,
                seen: [...(current?.seen || []), next],
              });
            } catch (error) {
              if (latest.current === mine) setError(errorText(error));
            } finally {
              if (latest.current === mine) setBusy(false);
            }
          }}
        >
          Load more options
        </AppButton>
      )}
    </>
  );
}
export function useWrite() {
  const pending = useRef<{ signature: string; key: string } | undefined>(
    undefined,
  );
  return async <T,>(
    path: string,
    body?: unknown,
    method = "POST",
  ): Promise<T> => {
    const signature = JSON.stringify([path, method, body]);
    if (pending.current?.signature !== signature)
      pending.current = { signature, key: crypto.randomUUID() };
    const result = await workspaceRequest<T>(path, {
      method,
      body,
      key: pending.current.key,
    });
    pending.current = undefined;
    return result;
  };
}
export function ActionDialog({
  title,
  children,
  onClose,
  onSubmit,
  submit = "Confirm",
  danger = false,
}: {
  title: string;
  children?: React.ReactNode;
  onClose: () => void;
  onSubmit: (form: FormData) => Promise<void>;
  submit?: string;
  danger?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog
      title={title}
      sample={false}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const data = new FormData(event.currentTarget);
          setBusy(true);
          setError("");
          try {
            await onSubmit(data);
            onClose();
          } catch (error) {
            setError(errorText(error));
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset
          disabled={busy}
          style={{ border: 0, padding: 0, minWidth: 0 }}
        >
          {children}
        </fieldset>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <div className={styles.dialogActions}>
          <AppButton variant="secondary" disabled={busy} onClick={onClose}>
            Cancel
          </AppButton>
          <AppButton
            type="submit"
            variant={danger ? "danger" : "primary"}
            aria-busy={busy}
            disabled={busy}
          >
            {busy ? "Saving…" : submit}
          </AppButton>
        </div>
      </form>
    </Dialog>
  );
}
export async function downloadPdf(path: string) {
  let response = await fetch(`/api/auth/workspace/${path}`, {
    cache: "no-store",
  });
  if (response.status === 401) {
    const { authRequest } = await import("@/features/auth/client");
    await authRequest("refresh");
    response = await fetch(`/api/auth/workspace/${path}`, {
      cache: "no-store",
    });
  }
  if (!response.ok)
    throw Error(
      (await response.json()).message || "Could not download the PDF.",
    );
  if (!response.headers.get("content-type")?.startsWith("application/pdf"))
    throw Error("The API did not return a PDF.");
  const url = URL.createObjectURL(await response.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = "coreone-invoice.pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

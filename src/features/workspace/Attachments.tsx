"use client";
import { useRef, useState } from "react";
import { AppButton } from "@/features/dashboard/components";
import type { ApiAttachment, ApiUpload } from "./commerce-model";
import { workspaceRequest, errorText } from "./client";
import { safeLink } from "./CommerceUI";
import styles from "@/features/dashboard/Dashboard.module.css";
export function AttachmentUpload({
  orgId,
  items,
  onChange,
  onBusy,
}: {
  orgId: string;
  items: ApiAttachment[];
  onChange: (items: ApiAttachment[]) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={styles.field}>
      <label>Attachments</label>
      <input
        hidden
        ref={input}
        type="file"
        accept="application/pdf,image/png,image/jpeg"
        onChange={async (event) => {
          const target = event.currentTarget;
          const file = target.files?.[0];
          if (!file) return;
          setError("");
          if (
            !["application/pdf", "image/png", "image/jpeg"].includes(
              file.type,
            ) ||
            file.size < 1 ||
            file.size > 10485760
          ) {
            setError("Choose a PDF, PNG or JPEG file up to 10 MB.");
            return;
          }
          if (items.length >= 20) {
            setError("A document supports at most 20 attachments.");
            return;
          }
          setBusy(true);
          onBusy?.(true);
          try {
            const upload = await workspaceRequest<ApiUpload>(
              `orgs/${orgId}/uploads`,
              {
                method: "POST",
                body: {
                  filename: file.name,
                  content_type: file.type,
                  size_bytes: file.size,
                  purpose: "attachment",
                },
              },
            );
            const url = safeLink(upload.url);
            if (!url || upload.method !== "PUT" || file.size > upload.max_bytes)
              throw Error(
                "The API returned an invalid upload destination or limit.",
              );
            const response = await fetch(url, {
              method: "PUT",
              headers: upload.headers,
              body: file,
              credentials: "omit",
            });
            if (!response.ok)
              throw Error("The file upload failed. No attachment was added.");
            const attachment = await workspaceRequest<ApiAttachment>(
              `orgs/${orgId}/uploads/${upload.upload_id}/complete`,
              { method: "POST" },
            );
            onChange([...items, attachment]);
          } catch (error) {
            setError(errorText(error));
          } finally {
            setBusy(false);
            onBusy?.(false);
            target.value = "";
          }
        }}
      />
      <AppButton
        type="button"
        variant="secondary"
        aria-busy={busy}
        disabled={busy || items.length >= 20}
        onClick={() => input.current?.click()}
      >
        {busy ? "Uploading…" : "Upload PDF or image"}
      </AppButton>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={safeLink(item.url)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {item.filename}
            </a>{" "}
            <button
              type="button"
              disabled={busy}
              className={styles.textButton}
              onClick={() =>
                onChange(items.filter((row) => row.id !== item.id))
              }
            >
              Remove from this draft
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.small}>
        Uploaded files are attached when the draft is saved. Removing a
        selection does not delete the stored file.
      </p>
    </div>
  );
}

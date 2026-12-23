"use client";
import { useRef, useState } from "react";
import { AppButton } from "@/features/dashboard/components";
import type { ApiAttachment, ApiUpload } from "./commerce-model";
import { workspaceRequest, errorText, useResource } from "./client";
import { isWorkspaceId, safeLink, uploadCompletionPath } from "./model";
import { ResourceState } from "./UI";
import styles from "@/features/dashboard/Dashboard.module.css";

type AttachmentOwner = {
  owner_type: "invoice" | "contact" | "journal_entry";
  owner_id: string;
};

export function RecordAttachments({
  orgId,
  ownerType,
  ownerId,
  onBusy,
}: {
  orgId: string;
  ownerType: AttachmentOwner["owner_type"];
  ownerId: string;
  onBusy?: (busy: boolean) => void;
}) {
  const owner = { owner_type: ownerType, owner_id: ownerId };
  const files = useResource<{ data: ApiAttachment[] }>(
    `orgs/${orgId}/attachments?${new URLSearchParams(owner)}`,
  );
  return (
    <>
      <ResourceState {...files} variant="details" label="Loading attachments" />
      {files.data && (
        <AttachmentUpload
          orgId={orgId}
          owner={owner}
          items={files.data.data}
          onChange={(data) => files.setData({ data })}
          onBusy={onBusy}
        />
      )}
    </>
  );
}

export function AttachmentUpload({
  orgId,
  owner,
  items,
  onChange,
  onBusy,
}: {
  orgId: string;
  owner?: AttachmentOwner;
  items: ApiAttachment[];
  onChange: (items: ApiAttachment[]) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const full = !owner && items.length >= 20;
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
          target.value = "";
          if (!file || busy) return;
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
          if (full) {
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
            const complete = uploadCompletionPath(orgId, upload.upload_id);
            if (
              !url ||
              !complete ||
              upload.method !== "PUT" ||
              !Number.isSafeInteger(upload.max_bytes) ||
              file.size > upload.max_bytes
            )
              throw Error("We couldn’t prepare this upload. Please try again.");
            const response = await fetch(url, {
              method: "PUT",
              headers: upload.headers,
              body: file,
              credentials: "omit",
              redirect: "error",
              referrerPolicy: "no-referrer",
            });
            if (!response.ok)
              throw Error("The file upload failed. No attachment was added.");
            const attachment = await workspaceRequest<ApiAttachment>(complete, {
              method: "POST",
              body: owner ?? {},
            });
            if (
              !isWorkspaceId(attachment.id) ||
              (attachment.owner_id &&
                attachment.owner_id !== owner?.owner_id) ||
              (attachment.owner_type &&
                attachment.owner_type !== owner?.owner_type)
            ) {
              throw Error(
                "We couldn’t confirm the attachment. Refresh before trying again.",
              );
            }
            if (!items.some((item) => item.id === attachment.id))
              onChange([...items, attachment]);
          } catch (error) {
            setError(errorText(error));
          } finally {
            setBusy(false);
            onBusy?.(false);
          }
        }}
      />
      <AppButton
        type="button"
        variant="secondary"
        aria-busy={busy}
        disabled={busy || full}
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
            {!owner && (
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
            )}
          </li>
        ))}
      </ul>
      <p className={styles.small}>
        {owner
          ? "Files are attached immediately."
          : "Files are attached when you save the draft. Removing a selection does not delete the stored file."}{" "}
        PDF, PNG or JPEG up to 10 MB each.
      </p>
    </div>
  );
}

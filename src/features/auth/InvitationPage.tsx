"use client";

import { Loading } from "@/components/ui/Loading/Loading";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button/Button";
import { AuthPage } from "./AuthPage";
import { AuthShell } from "./AuthShell";
import { AuthError, authRequest, loadSession } from "./client";
import { invitationStep, type InvitationPreview } from "./invitation";
import type { Snapshot } from "./model";
import styles from "./AuthPage.module.css";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string; status?: number }
  | {
      kind: "ready";
      preview: InvitationPreview;
      session: Snapshot;
      path: string;
    };

const terminal: Record<number, string> = {
  404: "Invalid invitation",
  409: "Invitation no longer available",
  410: "Invitation expired",
};

function failure(error: unknown): State {
  return {
    kind: "error",
    status: error instanceof AuthError ? error.status : undefined,
    message:
      error instanceof AuthError
        ? error.message
        : "We couldn’t check your invitation. Please try again.",
  };
}

export function InvitationPage({ token }: { token: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);

  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const preview: InvitationPreview = await authRequest(
          "preview-invitation",
          { token },
        );
        if (!active) return;
        const session = await loadSession();
        if (active) setState({ kind: "ready", preview, session, path: "" });
      } catch (error) {
        if (active) setState(failure(error));
      }
    }
    void check();
    return () => {
      active = false;
    };
  }, [token, attempt]);

  if (state.kind === "loading")
    return (
      <AuthShell invited setup={false} mode="complete" step={0}>
        <Loading variant="progress" label="Checking your invitation" />
      </AuthShell>
    );
  if (state.kind === "error") {
    const title = terminal[state.status ?? 0];
    return (
      <AuthShell invited setup={false} mode="complete" step={0}>
        <div className={styles.heading} role="alert">
          <h1>{title || "Couldn’t open invitation"}</h1>
          <p>{state.message}</p>
        </div>
        {title ? (
          <a className={styles.linkButton} href="/sign-in">
            Go to sign in
          </a>
        ) : (
          <Button
            className={styles.submit}
            onClick={() => {
              setState({ kind: "loading" });
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        )}
      </AuthShell>
    );
  }

  const { session, preview, path } = state;
  const step = invitationStep(session, preview.email, path);
  function navigate(target: string, next: Snapshot) {
    setState({ kind: "ready", preview, session: next, path: target });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (step !== "accept" && step !== "different-account")
    return (
      <AuthPage
        key={step}
        mode={step}
        invitation={{ preview, session, navigate }}
      />
    );

  const accepting = step === "accept";
  async function proceed() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      if (!accepting) {
        await authRequest(session.user ? "logout" : "clear-flow");
        navigate("/setup", await loadSession());
      } else {
        const { organizationId } = await authRequest("accept-invitation", {
          token,
        });
        router.replace(
          "/dashboard?organization=" + encodeURIComponent(organizationId),
        );
        return;
      }
    } catch (error) {
      if (
        error instanceof AuthError &&
        (error.status === 401 || error.status === 403)
      ) {
        // Another tab may have changed the session. Never retry acceptance automatically.
        try {
          const refreshed = await loadSession();
          if (invitationStep(refreshed, preview.email) === step) {
            setState(failure(error));
          } else {
            navigate("/sign-in", refreshed);
          }
        } catch (sessionError) {
          setState(failure(sessionError));
        }
      } else setState(failure(error));
    }
    locked.current = false;
    setBusy(false);
  }
  return (
    <AuthShell invited setup mode="complete" step={accepting ? 2 : 0}>
      {accepting && (
        <picture className={styles.inviteSuccess}>
          <source
            media="(max-width: 540px)"
            srcSet="/assets/onboarding/verified-mobile.svg"
          />
          <img alt="" src="/assets/onboarding/verified.svg" />
        </picture>
      )}
      <div className={styles.heading}>
        <h1>{accepting ? "Email verified" : "Switch accounts to join"}</h1>
        <p>
          {accepting
            ? `${preview.inviter_name || "A team administrator"} invited you to join ${preview.organization_name} as ${preview.role.name} using ${preview.email}.`
            : `This invitation to ${preview.organization_name} is for ${preview.email}. ${session.user ? "Sign out" : "Leave the current verification"} to continue with that email.`}
        </p>
      </div>
      <Button
        className={styles.submit}
        aria-busy={busy}
        disabled={busy}
        onClick={proceed}
      >
        {busy
          ? "Please wait…"
          : accepting
            ? "Accept and go to dashboard"
            : session.user
              ? "Sign out and continue"
              : "Use invited email"}
      </Button>
    </AuthShell>
  );
}

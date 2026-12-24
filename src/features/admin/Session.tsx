"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/features/auth/AuthShell";
import auth from "@/features/auth/AuthPage.module.css";
import { admin, message, StaffError } from "./client";
import a from "./Admin.module.css";
import { type Section, canView } from "./model";

export type Staff = {
  id: string;
  name: string;
  email: string;
  role: string;
  can: (permission: string) => boolean;
  signOut: () => void;
};
const session = createContext<Staff | null>(null);
export const useStaff = () => useContext(session);
export function allowed(staff: Staff | null, section: Section) {
  if (!staff) return true;
  return canView(section, staff.can);
}
export function Loading() {
  return (
    <div className={a.loading} role="status" aria-label="Loading dashboard">
      <div />
      <div />
      <div />
      <div />
    </div>
  );
}

function SignIn({
  invite,
  done,
  notice,
  enrolled,
}: {
  invite?: string;
  done: () => void;
  notice: string;
  enrolled: () => void;
}) {
  const [step, setStep] = useState<
    "login" | "challenge" | "invite" | "setup" | "enable"
  >(invite ? "invite" : "login");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [qr, setQr] = useState(""),
    [secret, setSecret] = useState("");
  const router = useRouter();
  const challenge = step === "challenge" || step === "enable";
  const title = {
    login: "Admin sign in",
    invite: "Set your password",
    setup: "Set up your authenticator",
    enable: "Verify your authenticator",
    challenge: "Verify your sign-in",
  }[step];
  async function setup(address: string, password: string) {
    const result = await admin("auth/totp/setup", { email: address, password });
    if (!result.qr_png || !result.secret)
      throw Error("Could not start setup. Try again.");
    setEmail(address);
    setPassword(password);
    setQr(String(result.qr_png));
    setSecret(String(result.secret));
    setStep("enable");
  }
  function reset(success = false) {
    setPassword("");
    setSecret("");
    setQr("");
    setStep("login");
    setError("");
    if (success) enrolled();
    if (invite) router.replace("/admin/login");
  }
  return (
    <AuthShell setup={false} mode="sign-in" step={0}>
      <section className={auth.card}>
        <div className={auth.heading}>
          <h1>{title}</h1>
          <p>
            {step === "invite"
              ? "Accept your CoreOne staff invitation with a password of 10–128 characters."
              : step === "enable"
                ? "Scan this QR code or enter the key in your authenticator app."
                : challenge
                  ? "Enter the six-digit code from your authenticator app."
                  : "Use your CoreOne staff account."}
          </p>
        </div>
        <form
          key={step}
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            const fields = new FormData(event.currentTarget);
            const address = String(fields.get("email") || "").trim();
            const submittedPassword = String(fields.get("password") || "");
            const code = String(fields.get("code") || "");
            setBusy(true);
            setError("");
            try {
              if (step === "invite") {
                if (submittedPassword !== fields.get("confirm"))
                  throw Error("Passwords must match.");
                const accepted = await admin("auth/invitations/accept", {
                  token: invite,
                  password: submittedPassword,
                });
                const invitedEmail = String(accepted.email || "");
                setEmail(invitedEmail);
                setStep("setup");
                if (invitedEmail) await setup(invitedEmail, submittedPassword);
              } else if (step === "setup")
                await setup(address, submittedPassword);
              else if (step === "enable") {
                await admin("auth/totp/enable", { email, password, code });
                reset(true);
              } else {
                const result =
                  step === "challenge"
                    ? await admin("auth/login/totp", { code })
                    : await admin("auth/login", {
                        email: address,
                        password: submittedPassword,
                      });
                setPassword("");
                if (result.totp_required) setStep("challenge");
                else done();
              }
            } catch (e) {
              setError(message(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {step === "enable" && (
            <div className={a.enrol}>
              <img
                src={"data:image/png;base64," + qr}
                width={175}
                height={175}
                alt="Authenticator setup QR code"
              />
              <code>{secret}</code>
            </div>
          )}
          {challenge ? (
            <label className={a.authField}>
              Verification code
              <div className={auth.inputWrap}>
                <input
                  name="code"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                />
              </div>
            </label>
          ) : (
            <>
              {step !== "invite" && (
                <label className={a.authField}>
                  Email address
                  <div className={auth.inputWrap}>
                    <input
                      name="email"
                      defaultValue={email}
                      required
                      type="email"
                      autoComplete="username"
                    />
                  </div>
                </label>
              )}
              <label className={a.authField}>
                Password
                <div className={auth.inputWrap}>
                  <input
                    type="password"
                    required
                    autoComplete={
                      step === "invite" ? "new-password" : "current-password"
                    }
                    minLength={step === "invite" ? 10 : undefined}
                    maxLength={128}
                    name="password"
                  />
                </div>
              </label>
              {step === "invite" && (
                <label className={a.authField}>
                  Confirm password
                  <div className={auth.inputWrap}>
                    <input
                      name="confirm"
                      autoComplete="new-password"
                      required
                      type="password"
                    />
                  </div>
                </label>
              )}
            </>
          )}
          {(error || (step === "login" && notice)) && (
            <p role="alert" className={a.notice}>
              {error || notice}
            </p>
          )}
          <button className={auth.submit} type="submit" disabled={busy}>
            {busy
              ? "Please wait…"
              : step === "login"
                ? "Sign in"
                : challenge
                  ? "Verify"
                  : "Continue"}
          </button>
          <button
            className={a.switchAuth}
            type="button"
            disabled={busy}
            onClick={
              step === "login"
                ? () => {
                    setError("");
                    setStep("setup");
                  }
                : () => reset()
            }
          >
            {step === "login" ? "Set up an authenticator" : "Back to sign in"}
          </button>
        </form>
      </section>
    </AuthShell>
  );
}
function notifyStaffTabs(change: "login" | "logout") {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("coreone-staff");
  channel.postMessage(change);
  channel.close();
}

export function StaffLogin({
  invite,
  logoutFailed,
}: {
  invite?: string;
  logoutFailed?: boolean;
}) {
  const [notice, setNotice] = useState(
    logoutFailed
      ? "Sign-out could not be confirmed. Please check your connection and try again."
      : "",
  );
  return (
    <SignIn
      key={invite}
      invite={invite}
      notice={notice}
      enrolled={() => setNotice("Authenticator enabled. Sign in to continue.")}
      done={() => {
        notifyStaffTabs("login");
        window.location.replace("/admin");
      }}
    />
  );
}

export function SessionRecovery({ renew }: { renew: boolean }) {
  const [error, setError] = useState(!renew);
  useEffect(() => {
    if (!renew) return;
    let current = true;
    admin("auth/me")
      .then(() => {
        if (current) window.location.reload();
      })
      .catch((e) => {
        if (!current) return;
        if (e instanceof StaffError && [401, 403].includes(e.status))
          window.location.replace("/admin/login");
        else setError(true);
      });
    return () => {
      current = false;
    };
  }, [renew]);
  if (!error) return <Loading />;
  return (
    <main className={a.notice} role="alert">
      Unable to verify access.{" "}
      <button onClick={() => window.location.reload()}>Retry</button>
    </main>
  );
}

type Profile = Pick<Staff, "id" | "name" | "email" | "role"> & {
  permissions: string[];
};
export function StaffSession({
  children,
  profile,
}: {
  children: ReactNode;
  profile: Profile;
}) {
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    function expired() {
      setClosed(true);
      window.location.replace("/admin/login");
    }
    function restored(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    const channel =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel("coreone-staff");
    if (channel)
      channel.onmessage = ({ data }) => {
        if (data === "logout") expired();
        if (data === "login") window.location.reload();
      };
    window.addEventListener("staff-expired", expired);
    window.addEventListener("pageshow", restored);
    return () => {
      channel?.close();
      window.removeEventListener("staff-expired", expired);
      window.removeEventListener("pageshow", restored);
    };
  }, []);
  if (closed) return <Loading />;
  const staff: Staff = {
    ...profile,
    can: (permission) => profile.permissions.includes("platform." + permission),
    signOut: async () => {
      setClosed(true);
      try {
        await admin("auth/logout", {});
        notifyStaffTabs("logout");
        window.location.replace("/admin/login");
      } catch {
        window.location.replace("/admin/login?logout=unconfirmed");
      }
    },
  };
  return <session.Provider value={staff}>{children}</session.Provider>;
}

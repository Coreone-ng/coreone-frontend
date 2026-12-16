import type { AuthMode, Snapshot } from "./model";

export type InvitationPreview = {
  organization_name: string;
  inviter_name: string;
  full_name: string;
  email: string;
  role: { name: string };
  expires_at: string;
};

export function validInvitationToken(token: string) {
  return (
    /^[a-zA-Z0-9._~+=-]{1,128}$/.test(token) && token !== "." && token !== ".."
  );
}

export function sameEmail(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function invitationNames(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/);
  return { first, last: rest.join(" ") };
}

// Keep authentication on the invitation URL, including password recovery and MFA.
const screens: Record<string, AuthMode> = {
  "/setup": "setup",
  "/sign-in": "sign-in",
  "/sign-in/totp": "totp",
  "/onboarding/verify": "verify",
  "/forgot-password": "forgot",
  "/forgot-password/verify": "reset-verify",
  "/forgot-password/new": "new-password",
  "/forgot-password/done": "reset-done",
};

export function invitationStep(session: Snapshot, email: string, path = "") {
  if (session.user) {
    if (!sameEmail(session.user.email, email)) return "different-account";
    if (session.user.email_verified) return "accept";
  }
  if (session.pending && !sameEmail(session.pending.email, email))
    return "different-account";
  if (session.user || (session.pending && path === "/setup")) return "verify";
  if (path === "/sign-in/totp" && !session.totp) return "sign-in";
  return screens[path] ?? (session.pending ? "verify" : "setup");
}

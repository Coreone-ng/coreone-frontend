"use client";
import { Loading } from "@/components/ui/Loading/Loading";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { loadSession } from "@/features/auth/client";
import {
  dayMs,
  trialDaysRemaining,
  type Snapshot,
  type User,
} from "@/features/auth/model";
import { sampleContacts, type Contact } from "./model";
import { createDemoState, type DemoState } from "./demo";
import styles from "./Dashboard.module.css";

type Workspace = {
  demo: DemoState;
  setDemo: React.Dispatch<React.SetStateAction<DemoState>>;
  snapshot: Snapshot;
  trialDays: number;
  logoPreview?: string;
  previewLogo: (file?: File) => void;
  refreshSession: () => Promise<void>;
  updateUser: (user: User) => void;
  selectOrganization: (id: string) => void;
  contacts: Contact[];
  setContacts: React.Dispatch<React.SetStateAction<Contact[]>>;
  bankConnected: boolean;
  setBankConnected: (connected: boolean) => void;
  imported: boolean;
  setImported: (imported: boolean) => void;
};
const Context = createContext<Workspace | null>(null);
export function useWorkspace() {
  const context = useContext(Context);
  if (!context) throw new Error("Workspace provider is required");
  return context;
}
function useTrialDays(end?: number) {
  const [now, setNow] = useState(Date.now);
  const days = trialDaysRemaining(end, now);
  useEffect(() => {
    if (!end || !days) return;
    // Update at the next day boundary, including the instant the trial ends.
    const delay = end - (days - 1) * dayMs - Date.now();
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.max(0, delay),
    );
    return () => window.clearTimeout(timer);
  }, [end, days, now]);
  return days;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [demo, setDemo] = useState(createDemoState);
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const trialDays = useTrialDays(snapshot?.organization?.trialEndsAt);
  // The API has no logo field. Never persist a preview or share it across businesses.
  const [logo, setLogo] = useState<{ organization: string; url: string }>();
  useEffect(
    () => () => {
      if (logo) URL.revokeObjectURL(logo.url);
    },
    [logo],
  );
  const [error, setError] = useState("");
  const selectedOrganization = useRef("");
  const [contacts, setContacts] = useState(() =>
    sampleContacts.map((contact) => ({ ...contact })),
  );
  const [bankConnected, setBankConnected] = useState(false);
  const [imported, setImported] = useState(false);
  const checking = useRef(false);
  const check = useCallback(async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      const data = await loadSession();
      setError("");
      if (!data.user) {
        setSnapshot(undefined);
        router.replace(data.pending ? "/onboarding/verify" : "/sign-in");
        return;
      }
      if (!data.user.email_verified) {
        setSnapshot(undefined);
        router.replace("/onboarding/verify");
        return;
      }
      // Only select the invited business after the session lists it as a membership.
      const requested =
        selectedOrganization.current ||
        new URLSearchParams(window.location.search).get("organization");
      const match = data.organizations?.find((org) => org.id === requested);
      if (requested && !selectedOrganization.current && !match) {
        setError(
          "The invited business isn’t available in this account yet. Please retry.",
        );
        return;
      }
      if (data.organizations?.length) {
        data.organization = match || data.organizations[0];
        selectedOrganization.current = data.organization.id;
      }
      setSnapshot(data);
    } catch {
      setError("We couldn’t check your session. Please retry.");
    } finally {
      checking.current = false;
    }
  }, [router]);
  useEffect(() => {
    void check();
    const focus = () => {
      if (document.visibilityState === "visible") void check();
    };
    window.addEventListener("focus", focus);
    const timer = setInterval(focus, 240000);
    return () => {
      window.removeEventListener("focus", focus);
      clearInterval(timer);
    };
  }, [check]);
  if (error)
    return (
      <main id="main-content" className={styles.sessionGate}>
        <img
          src="/assets/brand/coreone.svg"
          width="147"
          height="30"
          alt="CoreOne"
        />
        <p role="alert">{error}</p>
        <button
          className={styles.button}
          onClick={() => {
            setSnapshot(undefined);
            setError("");
            void check();
          }}
        >
          Try again
        </button>
        <a href="/sign-in">Back to sign in</a>
      </main>
    );
  if (!snapshot?.user)
    return (
      <main id="main-content" className={styles.workspace}>
        <div className={styles.sidebar}>
          <div className={styles.brand}>
            <img
              src="/assets/brand/coreone.svg"
              width="147"
              height="30"
              alt="CoreOne"
            />
          </div>
          <Loading variant="navigation" label="Loading navigation" />
        </div>
        <div className={styles.appBody}>
          <div className={styles.topbar}>
            <Loading variant="progress" label="Checking your account" />
          </div>
          <div className={styles.main}>
            <Loading variant="report" label="Loading workspace" />
          </div>
        </div>
      </main>
    );
  return (
    <Context.Provider
      value={{
        demo,
        setDemo,
        snapshot,
        trialDays,
        logoPreview:
          logo?.organization === snapshot.organization?.id
            ? logo?.url
            : undefined,
        previewLogo: (file) => {
          const organization = snapshot.organization?.id;
          setLogo(
            file && organization
              ? { organization, url: URL.createObjectURL(file) }
              : undefined,
          );
        },
        refreshSession: check,
        updateUser: (user) =>
          setSnapshot((current) => (current ? { ...current, user } : current)),
        selectOrganization: (id) => {
          const org = snapshot.organizations?.find((item) => item.id === id);
          if (org) {
            selectedOrganization.current = id;
            setSnapshot((current) =>
              current ? { ...current, organization: org } : current,
            );
          }
        },
        contacts,
        setContacts,
        bankConnected,
        setBankConnected,
        imported,
        setImported,
      }}
    >
      {children}
    </Context.Provider>
  );
}

"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import {
  apiRequest,
  getAll,
  ApiError,
  errorMessage,
  type Organization,
  type User,
} from "../_lib/api";
import { broadcastSessionChange } from "@/app/_lib/api";
import CreateOrganization from "./CreateOrganization";
import { ApiState } from "./ApiState";
import AccountForm from "@/app/_components/AccountForm";
import AccountLayout from "@/app/_components/AccountLayout";
import SystemState from "@/app/_components/SystemState";
import { usePathname } from "next/navigation";
type Workspace = {
  user: User;
  organizations: Organization[];
  organization: Organization;
  select: (id: string) => void;
  reload: () => void;
  canEditEvents: boolean;
  canEditSettings: boolean;
  canInviteMembers: boolean;
};
const Context = createContext<Workspace | null>(null);
export const useOrganizer = () => {
  const context = useContext(Context);
  if (!context) throw new Error("OrganizerProvider required");
  return context;
};
export default function OrganizerProvider({
  children,
  termsPublished,
}: {
  children: React.ReactNode;
  termsPublished: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [result, setResult] = useState<{
    user: User;
    organizations: Organization[];
  }>();
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [errorStatus, setErrorStatus] = useState<number>();
  const [revision, setRevision] = useState(0);
  const sessionGeneration = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    const generation = sessionGeneration.current;
    async function load() {
      try {
        const [user, organizations] = await Promise.all([
          apiRequest<{ data: User }>("/me", { signal: controller.signal }),
          getAll<Organization>("/me/organizers", controller.signal),
        ]);
        if (
          !controller.signal.aborted &&
          generation === sessionGeneration.current
        ) {
          setResult({ user: user.data, organizations });
          try {
            const restored =
              sessionStorage.getItem("nextech-organizer:" + user.data.id) || "";
            setSelectedId((previous) => previous || restored);
          } catch {
            console.warn("主催者の選択状態を復元できませんでした");
          }
          setError("");
          setErrorStatus(undefined);
          setAnonymous(false);
        }
      } catch (e) {
        if (
          !controller.signal.aborted &&
          generation === sessionGeneration.current
        ) {
          setResult(undefined);
          if (e instanceof ApiError && e.status === 401) setAnonymous(true);
          else {
            setError(errorMessage(e));
            setErrorStatus(e instanceof ApiError ? e.status : undefined);
          }
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [revision]);
  useEffect(() => {
    const reset = () => {
      sessionGeneration.current += 1;
      setResult(undefined);
      setAnonymous(true);
    };
    window.addEventListener("nextech-session-expired", reset);
    const channel =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel("nextech-session");
    if (channel)
      channel.onmessage = () => {
        reset();
        window.location.reload();
      };
    return () => {
      window.removeEventListener("nextech-session-expired", reset);
      channel?.close();
    };
  }, []);
  const reload = () => setRevision((value) => value + 1);
  if (anonymous)
    return (
      <AccountLayout role="organizer">
        <AccountForm role="organizer" returnTo={pathname ?? "/organizer"} />
      </AccountLayout>
    );
  if (errorStatus === 403) return <SystemState status={403} loginHref={"/organizer/login?" + new URLSearchParams({ returnTo: pathname ?? "/organizer" })} />;
  if (errorStatus && errorStatus >= 500) return <SystemState status={500} fullscreen retry={reload} />;
  if (error || !result)
    return (
      <main className="p-10">
        <ApiState error={error} retry={reload} />
      </main>
    );
  if (!result.organizations.length)
    return <CreateOrganization onCreated={reload} termsPublished={termsPublished} />;
  const organizations = result.organizations.filter(
    (item) => item.status === "active",
  );
  const organization =
    organizations.find((item) => item.id === selectedId) ?? organizations[0];
  if (!organization)
    return <SystemState status={403} loginHref="/organizer/login" />;
  return (
    <Context.Provider
      value={{
        ...result,
        organizations,
        organization,
        reload,
        canEditEvents: result.user.roles.includes("admin") || organization.memberRole !== "viewer",
        canEditSettings: result.user.roles.includes("admin") || ["owner", "admin", "member"].includes(organization.memberRole),
        canInviteMembers: result.user.roles.includes("admin") || ["owner", "admin"].includes(organization.memberRole),
        select: (id) => {
          try {
            sessionStorage.setItem("nextech-organizer:" + result.user.id, id);
          } catch {
            console.warn("主催者の選択状態を保存できませんでした");
          }
          setSelectedId(id);
          router.push("/organizer");
        },
      }}
    >
      <div key={result.user.id + ":" + organization.id}>{children}</div>
    </Context.Provider>
  );
}
export async function logoutOrganizer() {
  await apiRequest("/auth/logout", { method: "POST" });
  broadcastSessionChange();
  window.location.assign("/organizer/login");
}

import { redirect } from "next/navigation";
import { getCurrentAdmin, isSuperAdminRole } from "@/lib/auth-helper";
import { getDefaultAdminPath } from "@/lib/roles";
import { listActivityLogs } from "@/lib/activity-log";
import ActivityClient from "./ActivityClient";

export const dynamic = "force-dynamic";

export default async function ActivityLogPage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/login");
  }
  if (!isSuperAdminRole((user as any).role)) {
    redirect(getDefaultAdminPath((user as any).role));
  }

  const logs = await listActivityLogs({ limit: 300 });
  return <ActivityClient initialLogs={logs} />;
}

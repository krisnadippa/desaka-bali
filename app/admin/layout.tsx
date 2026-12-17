import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isDatabaseEnabled } from "@/lib/prisma";
import AdminLayoutClient from "./AdminLayoutClient";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  if (isDatabaseEnabled && !session?.user) {
    redirect("/login");
  }

  const user = session?.user as { name?: string | null; role?: string | null } | undefined;
  const userRole = user?.role || (!isDatabaseEnabled ? "superadmin" : "admin");
  const userName = user?.name || undefined;

  return (
    <AdminLayoutClient userName={userName} userRole={userRole}>
      {children}
    </AdminLayoutClient>
  );
}

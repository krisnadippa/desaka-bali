import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDefaultAdminPath } from "@/lib/roles";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await auth();
  const role = (session?.user as any)?.role as string | undefined;

  if (session?.user) {
    redirect(getDefaultAdminPath(role));
  }

  redirect("/admin/dashboard");
}

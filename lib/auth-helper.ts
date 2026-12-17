import { auth } from "@/auth";
import { isRunnerRole, isSuperAdminRole, canAccessAdminPath } from "@/lib/roles";

export { isRunnerRole, isSuperAdminRole, canAccessAdminPath };
export type { AdminRole } from "@/lib/roles";

export async function getCurrentAdmin() {
  const session = await auth();
  return session?.user || null;
}

export async function requireAdmin() {
  const user = await getCurrentAdmin();
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}

export async function requireStaffAdmin() {
  const user = await requireAdmin();
  if (isRunnerRole((user as any).role)) {
    throw new Error("Forbidden: Runner hanya dapat mengakses modul Agreement.");
  }
  return user;
}

export async function requireSuperAdmin() {
  const user = await requireAdmin();
  if (!isSuperAdminRole((user as any).role)) {
    throw new Error("Forbidden: Hanya Super Admin yang dapat mengakses fitur ini.");
  }
  return user;
}

export type AdminRole = "admin" | "superadmin" | "runner";

export function isSuperAdminRole(role?: string | null): boolean {
  const normalized = (role || "").toLowerCase();
  return normalized === "superadmin" || normalized === "super_admin";
}

export function isRunnerRole(role?: string | null): boolean {
  return (role || "").toLowerCase() === "runner";
}

export function getDefaultAdminPath(role?: string | null): string {
  if (isSuperAdminRole(role)) return "/admin/dashboard";
  if (isRunnerRole(role)) return "/admin/agreement";
  return "/admin/bookings";
}

export function canAccessAdminPath(pathname: string, role?: string | null): boolean {
  if (isSuperAdminRole(role)) return true;
  if (!pathname) return false;
  if (isRunnerRole(role)) {
    return pathname.startsWith("/admin/agreement");
  }
  return (
    pathname.startsWith("/admin/bookings") ||
    pathname.startsWith("/admin/invoice") ||
    pathname.startsWith("/admin/agreement")
  );
}

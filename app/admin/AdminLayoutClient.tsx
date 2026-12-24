"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminTopbar from "@/components/admin/AdminTopbar";
import AdminMobileBottomNav from "@/components/admin/AdminMobileBottomNav";
import { ToastProvider } from "@/components/admin/Toast";
import { canAccessAdminPath, getDefaultAdminPath } from "@/lib/roles";

interface AdminLayoutClientProps {
  children: React.ReactNode;
  userName?: string;
  userRole: string;
}

export default function AdminLayoutClient({
  children,
  userName,
  userRole,
}: AdminLayoutClientProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const allowed = canAccessAdminPath(pathname, userRole);
  const fallbackPath = getDefaultAdminPath(userRole);

  useEffect(() => {
    if (!allowed) {
      router.replace(fallbackPath);
    }
  }, [allowed, fallbackPath, router]);

  useEffect(() => {
    // Perpanjang rolling session cookie setiap kali aplikasi dimuat
    fetch("/api/auth/session", { credentials: "same-origin" }).catch(() => {});
  }, []);

  return (
    <ToastProvider>
      <div className="min-h-screen bg-white flex print:bg-white print:block print:min-h-0">
        {/* Sidebar */}
        <div className="print:hidden">
          <Suspense fallback={null}>
            <AdminSidebar
              isOpen={sidebarOpen}
              mobileOpen={mobileSidebarOpen}
              onMobileClose={() => setMobileSidebarOpen(false)}
              userRole={userRole}
            />
          </Suspense>
        </div>

        {/* Mobile overlay */}
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/40 lg:hidden print:hidden"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}

        {/* Main content */}
        <div
          className={`flex-1 flex flex-col min-h-screen transition-all duration-300 print:min-h-0 print:ml-0 print:block ${
            sidebarOpen ? "lg:ml-64" : "lg:ml-16"
          }`}
        >
          <div className="sticky top-0 z-20 print:hidden">
            <AdminTopbar
              onToggleSidebar={() => setSidebarOpen((v) => !v)}
              onToggleMobileSidebar={() => setMobileSidebarOpen((v) => !v)}
              userName={userName}
              userRole={userRole}
            />
          </div>
          <main className="flex-1 p-4 pb-20 lg:p-6 lg:pb-6 xl:p-8 print:p-0 print:block">
            {allowed ? (
              children
            ) : (
              <div className="py-12 text-center text-sm text-slate-500">
                Mengalihkan...
              </div>
            )}
          </main>
        </div>

        {/* Mobile Bottom Navbar */}
        <AdminMobileBottomNav
          sidebarOpen={mobileSidebarOpen}
          onOpenSidebar={() => setMobileSidebarOpen((v) => !v)}
          userRole={userRole}
        />
      </div>
    </ToastProvider>
  );
}

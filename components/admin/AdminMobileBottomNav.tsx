"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Car, FileText, LayoutDashboard, MapPin, Menu } from "lucide-react";

interface AdminMobileBottomNavProps {
  onOpenSidebar: () => void;
  sidebarOpen: boolean;
}

const QUICK_ITEMS = [
  { label: "Dashboard", href: "/admin/dashboard", matchPrefix: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Invoice", href: "/admin/invoice/list", matchPrefix: "/admin/invoice", icon: FileText },
  { label: "Paket", href: "/admin/packages", matchPrefix: "/admin/packages", icon: MapPin },
  { label: "Kendaraan", href: "/admin/vehicles", matchPrefix: "/admin/vehicles", icon: Car },
];

export default function AdminMobileBottomNav({
  onOpenSidebar,
  sidebarOpen,
}: AdminMobileBottomNavProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile admin navigation"
      className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 lg:hidden print:hidden"
    >
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
        {QUICK_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.matchPrefix);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                active ? "text-[#C2410C]" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <span
                className={`inline-flex items-center justify-center w-9 h-6 rounded-full transition-colors ${
                  active ? "bg-orange-50 text-[#EA580C]" : ""
                }`}
              >
                <Icon size={18} />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={onOpenSidebar}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
            sidebarOpen ? "text-[#C2410C]" : "text-slate-500 hover:text-slate-800"
          }`}
          aria-label="Buka menu sidebar"
        >
          <span
            className={`inline-flex items-center justify-center w-9 h-6 rounded-full transition-colors ${
              sidebarOpen ? "bg-orange-50 text-[#EA580C]" : ""
            }`}
          >
            <Menu size={18} />
          </span>
          <span>Menu</span>
        </button>
      </div>
    </nav>
  );
}

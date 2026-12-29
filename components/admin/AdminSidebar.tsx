"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  Wallet,
  List,
  MapPin,
  Car,
  Users,
  BarChart2,
  Settings,
  ChevronDown,
  X,
  Building2,
  CalendarCheck,
  CalendarRange,
  Camera,
  Clock,
  FileSignature,
  LogOut,
  Activity,
  Globe,
} from "lucide-react";

interface SidebarProps {
  isOpen: boolean;
  mobileOpen: boolean;
  onMobileClose: () => void;
  userRole?: string;
}

interface NavItem {
  label: string;
  href?: string;
  icon: React.ReactNode;
  superAdminOnly?: boolean;
  children?: { label: string; href: string; icon: React.ReactNode }[];
}

const navItems: NavItem[] = [
  {
    label: "Dashboard",
    href: "/admin/dashboard",
    icon: <LayoutDashboard size={18} />,
    superAdminOnly: true,
  },
  {
    label: "Booking",
    icon: <CalendarCheck size={18} />,
    children: [
      { label: "Create Booking", href: "/admin/bookings/create", icon: <PlusCircle size={16} /> },
      { label: "List Booking", href: "/admin/bookings", icon: <List size={16} /> },
      { label: "Jadwal Booking", href: "/admin/bookings/schedule", icon: <CalendarRange size={16} /> },
    ],
  },
  {
    label: "Invoice",
    icon: <FileText size={18} />,
    children: [
      { label: "Create Invoice", href: "/admin/invoice/create", icon: <PlusCircle size={16} /> },
      { label: "Expense", href: "/admin/invoice/expense", icon: <Wallet size={16} /> },
      { label: "Invoice List", href: "/admin/invoice/list", icon: <List size={16} /> },
    ],
  },
  {
    label: "Agreement",
    icon: <FileSignature size={18} />,
    children: [
      { label: "Create Agreement", href: "/admin/agreement", icon: <PlusCircle size={16} /> },
      { label: "Belum Diproses", href: "/admin/agreement?tab=pending", icon: <Clock size={16} /> },
      { label: "Agreement List", href: "/admin/agreement?tab=history", icon: <List size={16} /> },
      { label: "Jadwal Agreement", href: "/admin/agreement/schedule", icon: <CalendarRange size={16} /> },
    ],
  },
  { label: "Paket Tour", href: "/admin/packages", icon: <MapPin size={18} />, superAdminOnly: true },
  { label: "Akomodasi", href: "/admin/accommodations", icon: <Building2 size={18} />, superAdminOnly: true },
  { label: "Kendaraan", href: "/admin/vehicles", icon: <Car size={18} />, superAdminOnly: true },
  { label: "Galeri", href: "/admin/gallery", icon: <Camera size={18} />, superAdminOnly: true },
  {
    label: "Report",
    icon: <BarChart2 size={18} />,
    superAdminOnly: true,
    children: [
      { label: "Input Pengeluaran", href: "/admin/reports/expenses", icon: <Wallet size={16} /> },
      { label: "Report Semua", href: "/admin/reports", icon: <List size={16} /> },
      { label: "Report Kendaraan", href: "/admin/reports?type=vehicle", icon: <Car size={16} /> },
      { label: "Report Travel", href: "/admin/reports?type=travel", icon: <MapPin size={16} /> },
    ],
  },
  { label: "Aktivitas Staff", href: "/admin/activity", icon: <Activity size={18} />, superAdminOnly: true },
  { label: "Kota Destinasi", href: "/admin/destinations-setting", icon: <Globe size={18} />, superAdminOnly: true },
  { label: "Settings", href: "/admin/settings", icon: <Settings size={18} />, superAdminOnly: true },
];

export default function AdminSidebar({ isOpen, mobileOpen, onMobileClose, userRole }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [expandedItems, setExpandedItems] = useState<string[]>(["Booking", "Invoice", "Agreement", "Report"]);
  const isSuperAdmin = (userRole || "").toLowerCase() === "superadmin" || (userRole || "").toLowerCase() === "super_admin";
  const isRunner = (userRole || "").toLowerCase() === "runner";
  const visibleNavItems = navItems.filter((item) => {
    if (isSuperAdmin) return true;
    if (isRunner) return item.label === "Agreement";
    return !item.superAdminOnly;
  });

  const toggleExpand = (label: string) => {
    setExpandedItems((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    );
  };

  const isActive = (href: string) => {
    const [basePath, query] = href.split("?");
    if (pathname !== basePath) return false;
    const currentTab = searchParams.get("tab");
    if (query === "tab=history") {
      return currentTab === "history";
    }
    if (query === "tab=pending") {
      return currentTab === "pending";
    }
    if (basePath === "/admin/agreement") {
      return currentTab !== "history" && currentTab !== "pending";
    }
    if (basePath === "/admin/reports") {
      const currentType = searchParams.get("type");
      if (query === "type=vehicle") return currentType === "vehicle";
      if (query === "type=travel") return currentType === "travel";
      return currentType !== "vehicle" && currentType !== "travel";
    }
    return true;
  };
  const isParentActive = (children?: { href: string }[]) =>
    children?.some((c) => pathname.startsWith(c.href.split("?")[0])) ?? false;

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`fixed top-0 left-0 h-dvh bg-white border-r border-slate-200 z-40 flex flex-col overflow-hidden transition-all duration-300
          ${isOpen ? "w-64" : "w-16"}
          hidden lg:flex`}
      >
        <SidebarContent
          pathname={pathname}
          expandedItems={expandedItems}
          toggleExpand={toggleExpand}
          isActive={isActive}
          isParentActive={isParentActive}
          collapsed={!isOpen}
          items={visibleNavItems}
          isSuperAdmin={isSuperAdmin}
          isRunner={isRunner}
        />
      </aside>

      {/* Mobile sidebar */}
      <aside
        className={`fixed top-0 left-0 h-dvh w-64 bg-white border-r border-slate-200 z-40 flex flex-col overflow-hidden transition-transform duration-300
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
          flex lg:hidden`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 flex-shrink-0">
          <span className="text-[15px] font-semibold text-slate-800">Desaka Admin</span>
          <button
            onClick={onMobileClose}
            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500"
          >
            <X size={18} />
          </button>
        </div>
        <SidebarContent
          pathname={pathname}
          expandedItems={expandedItems}
          toggleExpand={toggleExpand}
          isActive={isActive}
          isParentActive={isParentActive}
          hideLogo
          collapsed={false}
          items={visibleNavItems}
          isSuperAdmin={isSuperAdmin}
          isRunner={isRunner}
        />
      </aside>
    </>
  );
}

function SidebarContent({
  pathname,
  expandedItems,
  toggleExpand,
  isActive,
  isParentActive,
  hideLogo,
  collapsed,
  items,
  isSuperAdmin,
  isRunner,
}: {
  pathname: string;
  expandedItems: string[];
  toggleExpand: (label: string) => void;
  isActive: (href: string) => boolean;
  isParentActive: (children?: { href: string }[]) => boolean;
  hideLogo?: boolean;
  collapsed?: boolean;
  items: NavItem[];
  isSuperAdmin: boolean;
  isRunner: boolean;
}) {
  return (
    <>
      {!hideLogo && (
        <div className="px-5 h-16 border-b border-slate-200 flex items-center flex-shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/images/logobaru.png"
              alt="Desaka"
              className="w-11 h-11 rounded-full object-contain flex-shrink-0"
            />
            {!collapsed && (
              <div>
                <p className="text-[14px] font-bold text-slate-800 leading-tight">Desaka</p>
                <p className="text-[11px] text-slate-400 leading-tight">
                  {isSuperAdmin ? "Super Admin Panel" : isRunner ? "Runner Panel" : "Admin Panel"}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      <nav
        data-lenis-prevent
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-none py-4 px-3"
      >
        {!collapsed && (
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 px-3 mb-2">
            Menu
          </p>
        )}
        <ul className="space-y-0.5">
          {items.map((item) => {
            const expanded = expandedItems.includes(item.label);
            const parentActive = isParentActive(item.children);

            if (item.children) {
              return (
                <li key={item.label}>
                  <button
                    onClick={() => toggleExpand(item.label)}
                    className={`w-full flex items-center px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors
                      ${collapsed ? "justify-center" : "justify-between"}
                      ${parentActive
                        ? "bg-orange-50 text-orange-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-800"
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={parentActive ? "text-orange-600" : "text-slate-400"}>
                        {item.icon}
                      </span>
                      {!collapsed && item.label}
                    </div>
                    {!collapsed && (
                      <span className={`transition-transform duration-200 ${expanded ? "rotate-0" : "-rotate-90"} ${parentActive ? "text-orange-500" : "text-slate-400"}`}>
                        <ChevronDown size={14} />
                      </span>
                    )}
                  </button>

                  {expanded && !collapsed && (
                    <ul className="mt-0.5 ml-4 pl-4 border-l border-slate-200 space-y-0.5">
                      {item.children.map((child) => (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors
                              ${isActive(child.href)
                                ? "bg-orange-50 text-orange-700 font-medium"
                                : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                              }`}
                          >
                            <span className={isActive(child.href) ? "text-orange-500" : "text-slate-400"}>
                              {child.icon}
                            </span>
                            {child.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            }

            return (
              <li key={item.href}>
                <Link
                  href={item.href!}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors
                    ${collapsed ? "justify-center" : ""}
                    ${isActive(item.href!)
                      ? "bg-orange-50 text-orange-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-800"
                    }`}
                >
                  <span className={isActive(item.href!) ? "text-orange-600" : "text-slate-400"}>
                    {item.icon}
                  </span>
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-4 border-t border-slate-200">
        <button 
          onClick={() => signOut({ callbackUrl: "/login" })}
          className={`w-full flex items-center gap-3 py-2 rounded-lg text-[13px] font-medium text-rose-600 hover:bg-rose-50 transition-colors ${collapsed ? "justify-center px-0" : "px-3"}`}
        >
          <LogOut size={16} />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  CircleDollarSign,
  LayoutDashboard,
  Menu,
  Package,
  ReceiptText,
  Settings,
  Tags,
  Users,
  WalletCards,
  Wallet,
  X,
} from "lucide-react";
import { useState } from "react";
import { logout } from "@/app/actions/auth";

const navigation = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, phase: 1 },
  { label: "Quick Bill", href: "/dashboard/simple-bills", icon: ReceiptText, phase: 4 },
  { label: "Customers", href: "/dashboard/customers", icon: Users, phase: 2 },
  { label: "Brands", href: "/dashboard/brands", icon: Tags, phase: 2 },
  { label: "Services & Rates", href: "/dashboard/services", icon: CircleDollarSign, phase: 2 },
  { label: "Stock Management", href: "/dashboard/stock", icon: Package, phase: 3 },
  { label: "Daily Billing Entries", href: "/dashboard/daily-entries", icon: ReceiptText, phase: 4 },
  { label: "Invoices", href: "/dashboard/invoices", icon: Building2, phase: 4 },
  { label: "Manual Payments", href: "/dashboard/payments", icon: WalletCards, phase: 5 },
  { label: "Customer Ledger", href: "/dashboard/ledger", icon: BarChart3, phase: 5 },
  { label: "Employees", href: "/dashboard/employees", icon: Users, phase: 6 },
  { label: "Salaries", href: "/dashboard/salaries", icon: WalletCards, phase: 6 },
  { label: "Expenses", href: "/dashboard/expenses", icon: Wallet, phase: 5 },
  { label: "Reports", href: "/dashboard/reports", icon: BarChart3, phase: 6 },
  { label: "Settings", href: "/settings", icon: Settings, phase: 6 },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-white/10 px-5">
        <div>
          <p className="text-sm font-semibold text-white">Garments Billing</p>
          <p className="text-xs text-slate-400">& Stock Management</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {navigation.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          const available = true;

          if (!available) {
            return (
              <div
                key={item.href}
                aria-disabled="true"
                className="flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium text-slate-500"
              >
                <Icon className="size-4" aria-hidden="true" />
                <span>{item.label}</span>
              </div>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-white/7 hover:text-white"
              }`}
            >
              <Icon className="size-4" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-4">
        <p className="text-xs text-slate-400">Developed by M&D Technologies</p>
        <form action={logout} className="mt-3">
          <button type="submit" className="w-full rounded-md border border-white/15 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/7">
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div data-app-shell className="min-h-screen bg-slate-100 text-slate-950">
      <aside data-app-chrome className="fixed inset-y-0 left-0 hidden w-64 bg-[#111827] lg:block">
        <SidebarContent />
      </aside>

      {open && (
        <div data-app-chrome className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-slate-950/50"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[86vw] bg-[#111827] shadow-xl">
            <button
              type="button"
              aria-label="Close navigation"
              className="absolute right-3 top-3 grid size-9 place-items-center rounded-md text-slate-300 hover:bg-white/10"
              onClick={() => setOpen(false)}
            >
              <X className="size-5" />
            </button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div data-app-workspace className="lg:pl-64">
        <header data-app-chrome className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
          <button
            type="button"
            aria-label="Open navigation"
            className="grid size-10 place-items-center rounded-md border border-slate-200 text-slate-700 lg:hidden"
            onClick={() => setOpen(true)}
          >
            <Menu className="size-5" />
          </button>
          <div>
            <p className="text-sm font-semibold text-slate-900">Garments Billing & Stock Management</p>
            <p className="text-xs text-slate-500">Owner workspace</p>
          </div>
        </header>
        <main data-app-content className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

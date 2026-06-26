"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  KanbanSquare,
  CheckSquare,
  Repeat,
  Phone,
  MessageCircle,
  BarChart3,
  Users,
  Plug,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "./logo";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/database.types";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  gestor?: boolean;
};

const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/leads", label: "Prospecção", icon: KanbanSquare },
  { href: "/tarefas", label: "Hoje", icon: CheckSquare },
  { href: "/cadencias", label: "Cadências", icon: Repeat },
  { href: "/telefonia", label: "Telefonia", icon: Phone },
  { href: "/whatsapp", label: "WhatsApp", icon: MessageCircle },
  { href: "/relatorios", label: "Relatórios", icon: BarChart3, gestor: true },
  { href: "/equipe", label: "Equipe", icon: Users, gestor: true },
  { href: "/integracoes", label: "Integrações", icon: Plug, gestor: true },
];

export function Sidebar({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const items = NAV.filter((i) => !i.gestor || role === "gestor");

  return (
    <aside className="hidden w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
      <div className="flex h-16 items-center border-b border-sidebar-border px-5">
        <Logo />
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 p-3">
        {items.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-active text-sidebar-active-foreground shadow-sm"
                  : "text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <span className="rounded-md bg-sidebar-accent px-2 py-1 text-xs text-sidebar-muted">
          {role === "gestor" ? "Gestor" : "SDR"}
        </span>
      </div>
    </aside>
  );
}

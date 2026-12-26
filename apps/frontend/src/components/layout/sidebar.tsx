"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Newspaper,
  Search,
  Settings,
  Sparkles,
  Star,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Logo } from "@/components/common/logo";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** `data-tour` mark for the guided tour. */
  tour?: string;
}

export const MAIN_NAV: NavItem[] = [
  { label: "Overview", href: ROUTES.home, icon: LayoutDashboard },
  { label: "Markets", href: ROUTES.markets, icon: BarChart3 },
  { label: "Portfolio", href: ROUTES.portfolio, icon: BriefcaseBusiness, tour: "nav-portfolio" },
  { label: "Watchlist", href: ROUTES.watchlist, icon: Star, tour: "nav-watchlist" },
  { label: "News", href: ROUTES.news, icon: Newspaper },
  { label: "Research", href: ROUTES.research, icon: Search },
  { label: "Documents", href: ROUTES.documents, icon: FileText, tour: "nav-documents" },
  { label: "Alerts", href: ROUTES.notifications, icon: Bell },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: "AI Copilot", href: ROUTES.copilot, icon: Sparkles, tour: "nav-copilot" },
  { label: "Settings", href: ROUTES.settings, icon: Settings },
];

const isActivePath = (pathname: string, href: string) =>
  href === ROUTES.home ? pathname === "/" : pathname.startsWith(href);

/** One navigation link; shared by the desktop sidebar and the mobile menu. */
export function NavLink({
  item,
  collapsed = false,
  onNavigate,
  tour = true,
}: {
  item: NavItem;
  collapsed?: boolean;
  onNavigate?: () => void;
  /** Only the desktop copy carries the tour mark (the mobile menu is closed during the tour). */
  tour?: boolean;
}) {
  const pathname = usePathname();
  const active = isActivePath(pathname, item.href);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      prefetch
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      data-tour={tour ? item.tour : undefined}
      className={cn(
        "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-200 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        collapsed && "justify-center px-0",
      )}
    >
      {/* Active marker: a brand bar on the left edge. */}
      <span
        aria-hidden
        className={cn(
          "absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-primary transition-opacity duration-200",
          active ? "opacity-100" : "opacity-0",
        )}
      />
      <Icon
        className={cn(
          "size-4 shrink-0 transition-colors duration-200",
          active ? "text-primary" : "group-hover:text-primary",
        )}
        aria-hidden
      />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  );
}

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  return (
    <aside
      className={cn(
        "relative hidden h-screen shrink-0 border-r bg-sidebar transition-[width] duration-200 ease-out lg:flex lg:flex-col",
        collapsed ? "w-18" : "w-64",
      )}
    >
      <div className="flex h-16 items-center border-b px-3">
        <div className="flex-1 overflow-hidden">
          <Logo collapsed={collapsed} />
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="shrink-0"
        >
          {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        </Button>
      </div>

      <div className="flex-1 overflow-x-hidden overflow-y-auto px-3 py-4">
        <nav className="space-y-1" aria-label="Main">
          {MAIN_NAV.map((item) => (
            <NavLink key={item.href} item={item} collapsed={collapsed} />
          ))}
        </nav>

        <Separator className="my-4" />

        <nav className="space-y-1" aria-label="Assistant and settings">
          {SECONDARY_NAV.map((item) => (
            <NavLink key={item.href} item={item} collapsed={collapsed} />
          ))}
        </nav>
      </div>

      {!collapsed && (
        <div className="border-t p-3">
          <div className="rounded-lg bg-brand-soft p-3">
            <div className="flex items-center gap-2">
              <div className="flex size-7 items-center justify-center rounded-full bg-highlight text-highlight-foreground">
                <Sparkles className="size-3.5" aria-hidden />
              </div>

              <div className="min-w-0">
                <p className="truncate text-xs font-medium">AstraQuant AI</p>
                <p className="truncate text-[10px] text-muted-foreground">Financial Intelligence</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

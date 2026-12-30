"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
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
  LogOut,
  Newspaper,
  Search,
  Settings,
  Sparkles,
  Star,
  type LucideIcon,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/common/logo";
import { ROUTES } from "@/constants/routes";
import { getInitials } from "@/lib/initials";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth.store";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** `data-tour` mark for the guided tour. */
  tour?: string;
}

export const MAIN_NAV: NavItem[] = [
  { label: "Overview", href: ROUTES.home, icon: LayoutDashboard },
  { label: "Portfolio", href: ROUTES.portfolio, icon: BriefcaseBusiness, tour: "nav-portfolio" },
  { label: "Watchlist", href: ROUTES.watchlist, icon: Star, tour: "nav-watchlist" },
  { label: "Alerts", href: ROUTES.notifications, icon: Bell, tour: "nav-alerts" },
  { label: "Markets", href: ROUTES.markets, icon: BarChart3 },
  { label: "News", href: ROUTES.news, icon: Newspaper },
  { label: "Research", href: ROUTES.research, icon: Search, tour: "nav-research" },
  { label: "Documents", href: ROUTES.documents, icon: FileText, tour: "nav-documents" },
];

/** The same links in sidebar groups (order matches MAIN_NAV). */
const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  { label: "Portfolio", items: MAIN_NAV.slice(0, 4) },
  { label: "Research", items: MAIN_NAV.slice(4) },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: "AI Copilot", href: ROUTES.copilot, icon: Sparkles, tour: "nav-copilot" },
  { label: "Settings", href: ROUTES.settings, icon: Settings, tour: "nav-settings" },
];

export const isActivePath = (pathname: string, href: string) =>
  href === ROUTES.home ? pathname === "/" : pathname.startsWith(href);

/** One navigation link; shared by the sidebar and the phone "More" sheet. */
export function NavLink({
  item,
  collapsed = false,
  responsive = false,
  withIndicator = false,
  onNavigate,
  tour = true,
}: {
  item: NavItem;
  /** Icon only. */
  collapsed?: boolean;
  /** Icon only on tablets, full label from 1024 px. */
  responsive?: boolean;
  /** The sidebar's sliding marker draws the active background instead of the link. */
  withIndicator?: boolean;
  onNavigate?: () => void;
  /** Only one copy carries the tour mark per screen size (the first visible one wins). */
  tour?: boolean;
}) {
  const pathname = usePathname();
  const active = isActivePath(pathname, item.href);
  const Icon = item.icon;
  const iconOnly = collapsed || responsive;

  return (
    <Link
      href={item.href}
      prefetch
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={iconOnly ? item.label : undefined}
      data-tour={tour ? item.tour : undefined}
      className={cn(
        "group relative z-[1] flex h-11 items-center gap-3 rounded-xl px-3 text-sm pointer-fine:h-9 font-medium transition-colors duration-200 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        active
          ? cn("text-sidebar-accent-foreground", !withIndicator && "bg-sidebar-accent")
          : "text-muted-foreground hover:bg-accent/60 hover:text-accent-foreground",
        collapsed && "justify-center px-0",
        responsive && !collapsed && "max-lg:justify-center max-lg:px-0",
      )}
    >
      <Icon
        className={cn(
          "size-[18px] shrink-0 transition-colors duration-200",
          active ? "text-primary" : "group-hover:text-primary",
        )}
        aria-hidden
      />
      {collapsed ? (
        <span className="sr-only">{item.label}</span>
      ) : (
        <span className={cn("truncate", responsive && "max-lg:sr-only")}>{item.label}</span>
      )}
    </Link>
  );
}

/**
 * The active marker slides between links: one element per sidebar, moved with
 * `transform` to the link marked aria-current (measured after each route change
 * and resize). Nothing animates on first paint.
 */
function useActiveMarker(container: RefObject<HTMLDivElement | null>, pathname: string, collapsed: boolean) {
  const [marker, setMarker] = useState<{ y: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const element = container.current;

    if (!element) return;

    // A new observer reports the current size at once, so this also runs on every route change.
    const observer = new ResizeObserver(() => {
      const active = element.querySelector<HTMLElement>('[aria-current="page"]');

      setMarker(active ? { y: active.offsetTop, height: active.offsetHeight } : null);
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [container, pathname, collapsed]);

  return marker;
}

/** Section heading; a thin line when only icons are shown. */
function GroupLabel({ collapsed, children }: { collapsed: boolean; children: string }) {
  return (
    <>
      <p aria-hidden className={cn("eyebrow px-3 pb-1 text-[11px]", collapsed ? "hidden" : "max-lg:hidden")}>
        {children}
      </p>
      <span aria-hidden className={cn("mx-2 mb-2 h-px bg-sidebar-border", collapsed ? "block" : "block lg:hidden")} />
    </>
  );
}

/** Who is signed in, with log out (laptops; tablets have it in the top bar). */
function AccountCard({ collapsed }: { collapsed: boolean }) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  return (
    <div className={cn("hidden shrink-0 border-t p-3 lg:flex", collapsed && "lg:justify-center")}>
      <div className={cn("flex min-w-0 items-center gap-2.5", !collapsed && "w-full rounded-xl bg-muted/50 p-2 ring-1 ring-sidebar-border")}>
        {!collapsed && (
          <>
            <Avatar className="size-8">
              <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                {getInitials(user?.name ?? "")}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{user?.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{user?.email}</p>
            </div>
          </>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={logout}
          aria-label="Log out"
          title="Log out"
          className="text-muted-foreground hover:text-destructive"
        >
          <LogOut className="size-4" />
        </Button>
      </div>
    </div>
  );
}

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

/** Hidden on phones (bottom bar instead), icons only on tablets, full from 1024 px. */
export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const navRef = useRef<HTMLDivElement>(null);
  const marker = useActiveMarker(navRef, pathname, collapsed);

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 border-r bg-sidebar transition-[width] duration-200 ease-out md:flex md:flex-col",
        collapsed ? "w-18" : "w-18 lg:w-60",
      )}
    >
      <div className="flex h-16 items-center border-b px-3">
        <div className={cn("min-w-0 flex-1 overflow-hidden", !collapsed && "max-lg:flex max-lg:justify-center")}>
          <Logo collapsed={collapsed} responsive={!collapsed} />
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden shrink-0 lg:inline-flex"
        >
          {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        </Button>
      </div>

      <div ref={navRef} className="relative flex-1 overflow-x-hidden overflow-y-auto px-3 py-3">
        {/* Sliding active marker: background pill + brand bar on its left edge. */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-3 top-0 z-0 rounded-xl bg-sidebar-accent transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.2,0.7,0.2,1)] motion-reduce:transition-none",
            marker ? "opacity-100" : "opacity-0",
          )}
          style={{
            height: marker?.height ?? 44,
            transform: `translateY(${marker?.y ?? 0}px)`,
          }}
        >
          <span className="absolute top-2.5 bottom-2.5 left-0 w-1 rounded-r-full bg-primary" />
        </span>

        <nav className="space-y-3" aria-label="Main">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-0.5">
              <GroupLabel collapsed={collapsed}>{group.label}</GroupLabel>
              {group.items.map((item) => (
                <NavLink key={item.href} item={item} collapsed={collapsed} responsive={!collapsed} withIndicator />
              ))}
            </div>
          ))}
        </nav>

        <nav className="mt-3 space-y-0.5" aria-label="Assistant and settings">
          <GroupLabel collapsed={collapsed}>Assistant</GroupLabel>
          {SECONDARY_NAV.map((item) => (
            <NavLink key={item.href} item={item} collapsed={collapsed} responsive={!collapsed} withIndicator />
          ))}
        </nav>
      </div>

      <AccountCard collapsed={collapsed} />
    </aside>
  );
}

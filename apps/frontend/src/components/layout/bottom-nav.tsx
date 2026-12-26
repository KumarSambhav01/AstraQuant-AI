"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BriefcaseBusiness, LayoutDashboard, Menu, Sparkles, type LucideIcon } from "lucide-react";

import { isActivePath } from "@/components/layout/sidebar";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/utils";

interface BottomItem {
  label: string;
  href: string;
  icon: LucideIcon;
  tour?: string;
}

const ITEMS: BottomItem[] = [
  { label: "Overview", href: ROUTES.home, icon: LayoutDashboard },
  { label: "Markets", href: ROUTES.markets, icon: BarChart3 },
  { label: "Portfolio", href: ROUTES.portfolio, icon: BriefcaseBusiness, tour: "nav-portfolio" },
  { label: "Copilot", href: ROUTES.copilot, icon: Sparkles, tour: "nav-copilot" },
];

/** True while the on-screen keyboard covers part of the page (visual viewport shrinks). */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;

    if (!viewport) return;

    // Android (resizes-content) shrinks innerHeight too, so compare with the largest height seen.
    let fullHeight = window.innerHeight;
    const update = () => {
      fullHeight = Math.max(fullHeight, window.innerHeight);
      const keyboard = fullHeight - viewport.height > 150;

      setOpen(keyboard);
      // Lets CSS drop the bottom-bar space (--app-bottom) while typing.
      document.documentElement.toggleAttribute("data-keyboard-open", keyboard);
    };

    viewport.addEventListener("resize", update);

    return () => {
      viewport.removeEventListener("resize", update);
      document.documentElement.removeAttribute("data-keyboard-open");
    };
  }, []);

  return open;
}

/**
 * Phone navigation (below 768 px): four main sections plus "More", which opens
 * the full menu. The active marker slides between items (transform only); the
 * bar steps aside while the keyboard is open so inputs stay visible.
 */
export function BottomNav({ onMore, moreOpen }: { onMore: () => void; moreOpen: boolean }) {
  const pathname = usePathname();
  const keyboardOpen = useKeyboardOpen();
  const index = ITEMS.findIndex((item) => isActivePath(pathname, item.href));
  const activeIndex = moreOpen ? ITEMS.length : index === -1 ? ITEMS.length : index;

  return (
    <nav
      aria-label="Main"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 safe-pb backdrop-blur-xl transition-transform duration-200 ease-out md:hidden",
        keyboardOpen && "translate-y-full",
      )}
    >
      <div className="relative grid h-16 grid-cols-5 px-1">
        {/* Sliding marker: a soft pill behind the active item. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-1.5 left-1 w-[calc((100%-0.5rem)/5)] transition-transform duration-250 ease-[cubic-bezier(0.2,0.7,0.2,1)] motion-reduce:transition-none"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        >
          <span className="absolute inset-x-2 inset-y-0 rounded-2xl bg-primary/10 ring-1 ring-primary/15" />
        </span>

        {ITEMS.map((item, itemIndex) => {
          const active = !moreOpen && itemIndex === activeIndex;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              data-tour={item.tour}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative z-[1] flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="size-5" aria-hidden />
              {item.label}
            </Link>
          );
        })}

        <button
          type="button"
          onClick={onMore}
          data-tour="menu"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          className={cn(
            "relative z-[1] flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            activeIndex === ITEMS.length ? "text-primary" : "text-muted-foreground",
          )}
        >
          <Menu className="size-5" aria-hidden />
          More
        </button>
      </div>
    </nav>
  );
}

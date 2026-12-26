"use client";

import { LogOut } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Logo } from "@/components/common/logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { CurrencyPicker } from "@/components/currency/currency-picker";
import { MobileSymbolSearch, SymbolSearch } from "@/components/layout/symbol-search";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { HelpMenu } from "@/components/tour/help-menu";
import { useAuthStore } from "@/store/auth.store";

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "");

  return initials.toUpperCase() || "?";
}

/**
 * Sticky top bar. Phones: logo, search button (full-screen search), currency,
 * help and notifications; navigation and sign-out live in the bottom bar's More.
 */
export function TopNavbar() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-2 border-b bg-background/80 px-2 safe-pt backdrop-blur-xl sm:px-4 [box-sizing:content-box]">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <div className="md:hidden">
          <Logo collapsed />
        </div>

        <div data-tour="search" className="hidden w-full max-w-md md:block">
          <SymbolSearch />
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        <MobileSymbolSearch />

        <span data-tour="currency" className="inline-flex">
          <CurrencyPicker />
        </span>

        <HelpMenu />

        <NotificationBell />

        <span className="hidden md:inline-flex">
          <ThemeToggle />
        </span>

        <Separator orientation="vertical" className="mx-2 hidden h-6 md:block" />

        <div className="hidden items-center gap-2 px-1 md:flex">
          <Avatar className="size-8">
            <AvatarFallback className="bg-primary/10 font-medium text-primary">{getInitials(user?.name ?? "")}</AvatarFallback>
          </Avatar>

          <div className="hidden max-w-40 text-left xl:block">
            <p className="truncate text-xs font-medium">{user?.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{user?.email}</p>
          </div>
        </div>

        <Button
          variant="ghost"
          className="hidden gap-2 px-2 text-muted-foreground hover:text-foreground md:inline-flex"
          onClick={logout}
          aria-label="Log out"
        >
          <LogOut className="size-4" />
          <span className="hidden lg:inline">Log out</span>
        </Button>
      </div>
    </header>
  );
}

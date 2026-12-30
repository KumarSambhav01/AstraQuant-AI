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
import { getInitials } from "@/lib/initials";
import { useAuthStore } from "@/store/auth.store";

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

        {/* Tablets: the icon-only sidebar has no account card. */}
        <div className="hidden items-center gap-1 md:flex lg:hidden">
          <Separator orientation="vertical" className="mx-1.5 h-6" />
          <Avatar className="size-8" title={user?.name}>
            <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
              {getInitials(user?.name ?? "")}
            </AvatarFallback>
          </Avatar>
          <Button variant="ghost" size="icon" className="text-muted-foreground" onClick={logout} aria-label="Log out">
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}

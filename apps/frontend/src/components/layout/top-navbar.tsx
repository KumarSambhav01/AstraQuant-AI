"use client";

import { LogOut, Menu } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { CurrencyPicker } from "@/components/currency/currency-picker";
import { SymbolSearch } from "@/components/layout/symbol-search";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { HelpMenu } from "@/components/tour/help-menu";
import { useAuthStore } from "@/store/auth.store";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "");

  return initials.toUpperCase() || "?";
}

interface TopNavbarProps {
  onMobileMenuClick: () => void;
}

export function TopNavbar({ onMobileMenuClick }: TopNavbarProps) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  return (
    <header className="relative z-40 flex h-16 shrink-0 items-center border-b bg-background/95 px-4 backdrop-blur">
      <div className="flex flex-1 items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onMobileMenuClick}
          aria-label="Open navigation"
          data-tour="menu"
        >
          <Menu className="size-4" />
        </Button>

        <div data-tour="search" className="w-full max-w-md">
          <SymbolSearch />
        </div>
      </div>

      <div className="flex items-center gap-1">
        <span data-tour="currency" className="inline-flex">
          <CurrencyPicker />
        </span>

        <HelpMenu />

        <NotificationBell />

        {/* Theme also lives in Settings; hidden on phones to keep the bar from overflowing. */}
        <span className="hidden sm:inline-flex">
          <ThemeToggle />
        </span>

        <Separator orientation="vertical" className="mx-2 hidden h-6 sm:block" />

        <div className="hidden items-center gap-2 px-1 sm:flex">
          <Avatar className="size-8">
            <AvatarFallback className="bg-primary/10 font-medium text-primary">{getInitials(user?.name ?? "")}</AvatarFallback>
          </Avatar>

          <div className="hidden max-w-40 text-left md:block">
            <p className="truncate text-xs font-medium">{user?.name}</p>
            <p className="truncate text-[10px] text-muted-foreground">
              {user?.email}
            </p>
          </div>
        </div>

        <Button
          variant="ghost"
          className="gap-2 px-2 text-muted-foreground hover:text-foreground"
          onClick={logout}
          aria-label="Log out"
        >
          <LogOut className="size-4" />
          <span className="hidden sm:inline">Log out</span>
        </Button>
      </div>
    </header>
  );
}
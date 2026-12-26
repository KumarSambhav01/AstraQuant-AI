"use client";

import { LogOut } from "lucide-react";

import { ThemeToggle } from "@/components/common/theme-toggle";
import { MAIN_NAV, NavLink, SECONDARY_NAV } from "@/components/layout/sidebar";
import { getInitials } from "@/components/layout/top-navbar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuthStore } from "@/store/auth.store";

/** The phone "More" menu: every section, the theme switch and sign-out, in a bottom sheet. */
export function MobileNav({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[88dvh] gap-0 rounded-t-3xl bg-sidebar p-0 safe-pb"
      >
        <span aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-muted-foreground/30" />
        <SheetHeader className="flex-row items-center gap-3 border-b px-4 py-3">
          <Avatar className="size-10">
            <AvatarFallback className="bg-primary/10 font-semibold text-primary">
              {getInitials(user?.name ?? "")}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <SheetTitle className="truncate text-sm">{user?.name ?? "Menu"}</SheetTitle>
            <SheetDescription className="truncate text-xs">{user?.email ?? "All sections"}</SheetDescription>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-3 py-3">
          <nav className="grid grid-cols-2 gap-1" aria-label="All sections">
            {[...MAIN_NAV, ...SECONDARY_NAV].map((item) => (
              <NavLink key={item.href} item={item} onNavigate={close} tour={false} />
            ))}
          </nav>
        </div>

        <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ThemeToggle />
            Theme
          </div>
          <Button variant="outline" onClick={logout} className="gap-2">
            <LogOut className="size-4" aria-hidden />
            Log out
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

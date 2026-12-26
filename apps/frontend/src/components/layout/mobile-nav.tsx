"use client";

import { Logo } from "@/components/common/logo";
import { MAIN_NAV, NavLink, SECONDARY_NAV } from "@/components/layout/sidebar";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

/** The sidebar's links in a slide-in panel for screens below `lg`. */
export function MobileNav({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-72 gap-0 bg-sidebar p-0">
        <SheetHeader className="h-16 justify-center border-b px-4">
          <SheetTitle render={<div />}>
            <Logo collapsed={false} />
          </SheetTitle>
          <SheetDescription className="sr-only">Main navigation</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <nav className="space-y-1" aria-label="Main">
            {MAIN_NAV.map((item) => (
              <NavLink key={item.href} item={item} onNavigate={close} tour={false} />
            ))}
          </nav>
          <Separator className="my-4" />
          <nav className="space-y-1" aria-label="Assistant and settings">
            {SECONDARY_NAV.map((item) => (
              <NavLink key={item.href} item={item} onNavigate={close} tour={false} />
            ))}
          </nav>
        </div>
      </SheetContent>
    </Sheet>
  );
}

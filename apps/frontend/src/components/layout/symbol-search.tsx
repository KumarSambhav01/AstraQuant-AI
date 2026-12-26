"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search } from "lucide-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";

import { SymbolCombobox } from "@/components/research/symbol-combobox";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";

/** Navbar search (tablet and up): suggests companies by name or ticker; a choice opens its stock page. */
export function SymbolSearch() {
  const router = useRouter();

  return (
    <SymbolCombobox
      className="max-w-md"
      inputClassName="h-10 rounded-xl bg-muted/60 dark:bg-input/30"
      label="Search companies by name or symbol"
      placeholder="Search companies, e.g. Apple or AAPL"
      onSelect={(symbol) => router.push(ROUTES.stock(symbol))}
    />
  );
}

/** Phones: a search button that opens a full-screen search with the keyboard up. */
export function MobileSymbolSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger
        data-tour="search"
        render={<Button variant="ghost" size="icon" aria-label="Search companies" className="size-11 md:hidden" />}
      >
        <Search className="size-5" aria-hidden />
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Popup
          className="fixed inset-0 z-50 flex flex-col bg-background safe-pt transition-[opacity,transform] duration-200 ease-out outline-none data-ending-style:translate-y-4 data-ending-style:opacity-0 data-starting-style:translate-y-4 data-starting-style:opacity-0"
        >
          <DialogPrimitive.Title className="sr-only">Search companies</DialogPrimitive.Title>
          <div className="flex items-center gap-2 border-b px-2 py-2">
            <DialogPrimitive.Close
              render={<Button variant="ghost" size="icon" aria-label="Close search" className="size-11 shrink-0" />}
            >
              <ArrowLeft className="size-5" aria-hidden />
            </DialogPrimitive.Close>
            <SymbolCombobox
              autoFocus
              label="Search companies by name or symbol"
              placeholder="Company or ticker, e.g. Apple"
              inputClassName="h-11 rounded-xl text-base"
              listClassName="max-h-[calc(100dvh-6rem)]"
              onSelect={(symbol) => {
                setOpen(false);
                router.push(ROUTES.stock(symbol));
              }}
            />
          </div>
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Search US, NSE and BSE listed companies by name or ticker.
          </p>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

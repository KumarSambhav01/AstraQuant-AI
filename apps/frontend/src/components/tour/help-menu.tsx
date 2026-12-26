"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleHelp, Compass, ListChecks, Settings } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ROUTES } from "@/constants/routes";
import { useAuthStore } from "@/store/auth.store";
import { useTourStore } from "@/store/tour.store";

const ITEM =
  "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-none [&_svg]:size-4 [&_svg]:text-primary";

/** Navbar "?" button: replay the tour or bring back the Get started checklist. */
export function HelpMenu() {
  const [open, setOpen] = useState(false);
  const startTour = useTourStore((s) => s.start);
  const checklistHidden = useAuthStore((s) => s.user?.checklistHidden ?? false);
  const updateProfile = useAuthStore((s) => s.updateProfile);

  const showChecklist = async () => {
    setOpen(false);

    try {
      await updateProfile({ checklistHidden: false });
      toast.success("The Get started checklist is back on the dashboard.");
    } catch {
      toast.error("Couldn't show the checklist. Try again.");
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="ghost" size="icon" aria-label="Help" />}>
        <CircleHelp className="size-4" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-1.5">
        <p className="px-2 pt-1 pb-1.5 text-xs font-medium text-muted-foreground">Help</p>
        <button
          type="button"
          className={ITEM}
          onClick={() => {
            setOpen(false);
            startTour();
          }}
        >
          <Compass aria-hidden />
          Replay tour
        </button>
        {checklistHidden && (
          <button type="button" className={ITEM} onClick={showChecklist}>
            <ListChecks aria-hidden />
            Show Get started checklist
          </button>
        )}
        <Link href={ROUTES.settings} className={ITEM} onClick={() => setOpen(false)}>
          <Settings aria-hidden />
          Settings
        </Link>
      </PopoverContent>
    </Popover>
  );
}

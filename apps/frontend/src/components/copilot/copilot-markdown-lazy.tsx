"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

/** react-markdown is loaded only once a message or brief is actually shown. */
export const CopilotMarkdown = dynamic(
  () => import("@/components/copilot/copilot-markdown").then((m) => m.CopilotMarkdown),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-2" aria-hidden>
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-4/5" />
      </div>
    ),
  },
);

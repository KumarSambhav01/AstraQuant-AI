import type { Metadata } from "next";
import { Suspense } from "react";

import { CopilotView } from "@/components/copilot/copilot-view";

export const metadata: Metadata = { title: "AI Copilot" };

export default function CopilotPage() {
  // CopilotView reads ?document= with useSearchParams.
  return (
    <Suspense>
      <CopilotView />
    </Suspense>
  );
}

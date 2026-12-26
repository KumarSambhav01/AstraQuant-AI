import type { Metadata } from "next";
import { Suspense } from "react";

import { NotificationsView } from "@/components/notifications/notifications-view";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  // NotificationsView reads ?tab= with useSearchParams.
  return (
    <Suspense>
      <NotificationsView />
    </Suspense>
  );
}

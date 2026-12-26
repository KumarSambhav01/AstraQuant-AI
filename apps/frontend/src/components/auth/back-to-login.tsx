import Link from "next/link";

import { ROUTES } from "@/constants/routes";

export function BackToLogin() {
  return (
    <p className="text-center text-sm">
      <Link href={ROUTES.login} className="font-medium text-primary underline-offset-4 hover:underline">
        Back to log in
      </Link>
    </p>
  );
}

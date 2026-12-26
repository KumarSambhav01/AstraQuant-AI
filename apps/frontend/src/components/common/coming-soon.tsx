import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  BriefcaseBusiness,
  Clock,
  FileText,
  Newspaper,
  Search,
  Settings,
  Sparkles,
  Star,
  type LucideIcon,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
  COMING_SOON_SECTIONS,
  ROUTES,
  type ComingSoonSection,
} from "@/constants/routes";

const ICONS: Record<ComingSoonSection, LucideIcon> = {
  markets: BarChart3,
  portfolio: BriefcaseBusiness,
  watchlist: Star,
  news: Newspaper,
  research: Search,
  documents: FileText,
  ai: Sparkles,
  settings: Settings,
};

export function ComingSoon({ section }: { section: ComingSoonSection }) {
  const { title, description } = COMING_SOON_SECTIONS[section];
  const Icon = ICONS[section];

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-xl flex-col items-center justify-center p-6 text-center">
      <div className="relative mb-6">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/15">
          <Icon className="size-7 text-primary" />
        </div>
        <span className="absolute -right-2 -bottom-2 flex size-7 items-center justify-center rounded-full border bg-background">
          <Clock className="size-3.5 text-muted-foreground" />
        </span>
      </div>

      <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
        Coming soon
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>

      <Link
        href={ROUTES.home}
        className={buttonVariants({ variant: "outline", className: "mt-8 h-9" })}
      >
        <ArrowLeft />
        Back to overview
      </Link>
    </div>
  );
}

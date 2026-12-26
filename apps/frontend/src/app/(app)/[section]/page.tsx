import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ComingSoon } from "@/components/common/coming-soon";
import {
  COMING_SOON_SECTIONS,
  type ComingSoonSection,
} from "@/constants/routes";

/**
 * One shared page for sidebar sections that aren't built yet.
 * A real route (e.g. app/(app)/portfolio/page.tsx) takes precedence over this one.
 * Any other path is a normal 404.
 */
export const dynamicParams = false;

type Props = { params: Promise<{ section: string }> };

const isSection = (value: string): value is ComingSoonSection =>
  Object.hasOwn(COMING_SOON_SECTIONS, value);

export function generateStaticParams() {
  return Object.keys(COMING_SOON_SECTIONS).map((section) => ({ section }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;

  return isSection(section) ? { title: COMING_SOON_SECTIONS[section].title } : {};
}

export default async function ComingSoonPage({ params }: Props) {
  const { section } = await params;

  if (!isSection(section)) {
    notFound();
  }

  return <ComingSoon section={section} />;
}

import type { Metadata } from "next";

import { CompanyReportView } from "@/components/research/company-report-view";

type Props = { params: Promise<{ symbol: string }> };

function toSymbol(raw: string): string {
  try {
    return decodeURIComponent(raw).trim().toUpperCase();
  } catch {
    // Malformed escape sequence: shown as typed and reported as invalid.
    return raw.trim().toUpperCase();
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { symbol } = await params;

  return { title: `${toSymbol(symbol)} research` };
}

export default async function CompanyResearchPage({ params }: Props) {
  const { symbol } = await params;

  return <CompanyReportView symbol={toSymbol(symbol)} />;
}

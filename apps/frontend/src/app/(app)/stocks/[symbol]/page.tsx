import type { Metadata } from "next";

import { StockDetail } from "@/components/stocks/stock-detail";

type Props = { params: Promise<{ symbol: string }> };

function toSymbol(raw: string): string {
  try {
    return decodeURIComponent(raw).trim().toUpperCase();
  } catch {
    // Malformed escape sequence: show it as typed; StockDetail reports it as invalid.
    return raw.trim().toUpperCase();
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { symbol } = await params;

  return { title: toSymbol(symbol) };
}

export default async function StockPage({ params }: Props) {
  const { symbol } = await params;

  return <StockDetail symbol={toSymbol(symbol)} />;
}

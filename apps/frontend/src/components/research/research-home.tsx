"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileSearch } from "lucide-react";

import { InfoTip } from "@/components/common/info-tip";
import { GLOSSARY, GLOSSARY_HI } from "@/lib/glossary";
import { SymbolCombobox } from "@/components/research/symbol-combobox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROUTES } from "@/constants/routes";
import { useWatchlist } from "@/hooks/use-stocks";

const EXAMPLES = ["AAPL", "NVDA", "RELIANCE.NS", "JPL.NS", "KROSS.NS"];

export function ResearchHome() {
  const router = useRouter();
  const watchlist = useWatchlist();
  const watched = (watchlist.data ?? []).slice(0, 12).map((item) => item.symbol);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-3 sm:p-4 lg:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          Research
          <InfoTip label="Indian stocks" hi={GLOSSARY_HI.indianStocks}>
            {GLOSSARY.indianStocks}
          </InfoTip>
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          US companies: profile, key metrics, analyst ratings, earnings and an AI brief. Indian companies: sector, price chart, returns and price range.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Find a company</CardTitle>
          <CardDescription>Search US, NSE and BSE companies by name or ticker.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <SymbolCombobox
            label="Search companies by name or symbol"
            placeholder="e.g. Apple, Jio or Kross"
            inputClassName="h-11 text-base"
            autoFocus
            onSelect={(symbol) => router.push(ROUTES.researchCompany(symbol))}
          />

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              {watched.length > 0 ? "From your watchlist" : "Examples"}
            </p>
            <div className="flex flex-wrap gap-2">
              {(watched.length > 0 ? watched : EXAMPLES).map((symbol) => (
                <Link
                  key={symbol}
                  href={ROUTES.researchCompany(symbol)}
                  className="rounded-full border px-3 py-1 text-sm font-medium transition-colors hover:bg-accent"
                >
                  {symbol}
                </Link>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-start gap-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
        <FileSearch className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          Reports show provider data only. A value the provider doesn&apos;t have is shown as &quot;—&quot;. Nothing here is
          investment advice.
        </p>
      </div>
    </div>
  );
}

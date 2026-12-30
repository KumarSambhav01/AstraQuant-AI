"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { ChartNoAxesCombined } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WIDGET_SRC = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
/** No chart iframe by then = treat as failed (blocked, offline, unknown symbol script error). */
const LOAD_TIMEOUT_MS = 15_000;

type LoadState = "loading" | "ready" | "failed";

/**
 * TradingView's free Advanced Chart widget, following the app theme. It is a
 * third-party embed: if it can't load, the rest of the page is unaffected.
 * TradingView's attribution link is kept as their terms require.
 */
export function TradingViewChart({ symbol }: { symbol: string }) {
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "dark" ? "dark" : "light";
  const widgetRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<LoadState>("loading");
  // The widget script (~MBs of third-party JS) loads only once the chart is near the viewport.
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const container = widgetRef.current;

    if (!container || visible) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(container);

    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    const container = widgetRef.current;

    if (!container || !visible) return;

    setState("loading");
    container.replaceChildren();

    const script = document.createElement("script");

    script.src = WIDGET_SRC;
    script.type = "text/javascript";
    script.async = true;
    script.textContent = JSON.stringify({
      autosize: true,
      symbol,
      interval: "D",
      timezone: "Etc/UTC",
      theme,
      style: "1",
      locale: "en",
      allow_symbol_change: false,
      hide_side_toolbar: true,
      save_image: false,
      calendar: false,
      support_host: "https://www.tradingview.com",
    });
    script.onerror = () => setState("failed");

    const observer = new MutationObserver(() => {
      if (container.querySelector("iframe")) {
        setState("ready");
        observer.disconnect();
      }
    });
    const timer = setTimeout(() => {
      if (!container.querySelector("iframe")) setState("failed");
      observer.disconnect();
    }, LOAD_TIMEOUT_MS);

    observer.observe(container, { childList: true, subtree: true });
    container.appendChild(script);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
      container.replaceChildren();
    };
  }, [symbol, theme, visible]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Chart</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="tradingview-widget-container relative h-[420px] w-full overflow-hidden rounded-lg border md:h-[480px]">
          <div ref={widgetRef} className="tradingview-widget-container__widget h-full w-full" />
          {state !== "ready" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card p-6 text-center">
              <ChartNoAxesCombined className="size-6 text-muted-foreground" aria-hidden />
              <p className="text-sm text-muted-foreground" role="status">
                {state === "loading"
                  ? "Loading chart…"
                  : "The chart couldn't load (it may be blocked by your browser or network). Prices on this page are unaffected."}
              </p>
            </div>
          )}
        </div>
        <p className="tradingview-widget-copyright text-xs text-muted-foreground">
          <a
            href={`https://www.tradingview.com/symbols/${encodeURIComponent(symbol)}/`}
            rel="noopener nofollow"
            target="_blank"
            className="text-primary hover:underline"
          >
            {symbol} chart by TradingView
          </a>
        </p>
      </CardContent>
    </Card>
  );
}

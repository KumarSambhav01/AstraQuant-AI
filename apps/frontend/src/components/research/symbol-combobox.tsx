"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";

import { SymbolBadge } from "@/components/common/symbol-badge";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { symbolSearchOptions, useSymbolSearch } from "@/hooks/use-research";
import { getApiErrorMessages } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SEARCH_QUERY_MAX_LENGTH, searchQuerySchema } from "@/lib/validations/research";
import { symbolSchema } from "@/lib/validations/watchlist";
import type { SymbolSearchResult } from "@/types/research";

const DEBOUNCE_MS = 300;

/** Result exchanges, plus the market codes in `unavailableMarkets` (US, IN). */
const EXCHANGE_LABELS: Record<string, string> = { US: "US", NSE: "NSE", BSE: "BSE", IN: "Indian (NSE/BSE)" };

const NO_MATCH_MESSAGE =
  "No matches. Only companies listed on a stock exchange (US, NSE or BSE) appear here; private companies can't be searched.";

interface SymbolComboboxProps {
  /** Called with an upper-case ticker. */
  onSelect: (symbol: string) => void;
  label: string;
  placeholder: string;
  className?: string;
  inputClassName?: string;
  /** e.g. a taller list in the full-screen phone search. */
  listClassName?: string;
  autoFocus?: boolean;
}

/**
 * Search by company name or ticker with debounced suggestions.
 * Keyboard: ↑/↓ move, Enter opens the highlighted (or best) match, Esc closes.
 */
export function SymbolCombobox({
  onSelect,
  label,
  placeholder,
  className,
  inputClassName,
  listClassName,
  autoFocus,
}: SymbolComboboxProps) {
  const id = useId();
  const listboxId = `${id}-listbox`;
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /** Text whose Enter is waiting for search results. */
  const pendingText = useRef<string | null>(null);
  const queryClient = useQueryClient();

  const parsed = searchQuerySchema.safeParse(value);
  const query = parsed.success ? parsed.data : "";
  const debounced = useDebouncedValue(query, DEBOUNCE_MS);
  const search = useSymbolSearch(debounced);

  const results = query && !search.isError ? (search.data?.results ?? []) : [];
  const resultsAreCurrent = search.data?.query === query.toLowerCase() && !search.isPlaceholderData;
  const waiting = query !== "" && (debounced !== query || search.isFetching);
  const showList = open && value.trim() !== "";

  const choose = (symbol: string) => {
    pendingText.current = null;
    setValue("");
    setOpen(false);
    setActiveIndex(-1);
    setError(null);
    inputRef.current?.blur();
    onSelect(symbol);
  };

  /** Enter before the suggestions arrived: wait for them, then open the best match. */
  const openBestMatch = async (typed: string, text: string) => {
    const ticker = symbolSchema.safeParse(typed);
    let found: SymbolSearchResult[] = [];

    pendingText.current = typed;
    setOpen(true);

    try {
      found = (await queryClient.fetchQuery({ ...symbolSearchOptions(text), retry: false })).results;
    } catch {
      // Search is down: a typed ticker still opens below.
    }

    // The user typed something else or chose a result meanwhile.
    if (pendingText.current !== typed) return;

    const best = found.find((r) => r.symbol === typed.toUpperCase()) ?? found[0];

    if (best) choose(best.symbol);
    else if (ticker.success) choose(ticker.data);
    else setError(NO_MATCH_MESSAGE);
  };

  const submit = () => {
    if (value.trim() === "") return;

    const ticker = symbolSchema.safeParse(value);
    const looksLikeTicker = ticker.success && !/\s/.test(value.trim());

    const active = results[activeIndex];

    if (active) return choose(active.symbol);

    // Never guess a ticker from a name like "jio" while the search is still loading.
    if (parsed.success && !resultsAreCurrent) {
      void openBestMatch(value.trim(), query);
      return;
    }

    const typed = value.trim().toUpperCase();
    const exact = results.find((r) => r.symbol === typed);

    if (exact) return choose(exact.symbol);
    if (resultsAreCurrent && results.length > 0) return choose(results[0].symbol);

    if (looksLikeTicker && ticker.success) return choose(ticker.data);

    setError(parsed.success ? NO_MATCH_MESSAGE : (parsed.error.issues[0]?.message ?? "Invalid search"));
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setOpen(true);
        if (results.length > 0) setActiveIndex((i) => (i + 1) % results.length);
        break;
      case "ArrowUp":
        event.preventDefault();
        setOpen(true);
        if (results.length > 0) setActiveIndex((i) => (i <= 0 ? results.length - 1 : i - 1));
        break;
      case "Enter":
        event.preventDefault();
        submit();
        break;
      case "Escape":
        if (open) {
          event.preventDefault();
          setOpen(false);
          setActiveIndex(-1);
        } else {
          setValue("");
        }
        break;
      case "Home":
      case "End":
        setActiveIndex(-1);
        break;
    }
  };

  let status: string | null = null;

  if (!parsed.success) {
    status = parsed.error.issues[0]?.message ?? "Invalid search";
  } else if (waiting) {
    status = results.length === 0 ? "Searching…" : null;
  } else if (search.isError) {
    status = getApiErrorMessages(search.error)[0];
  } else if (resultsAreCurrent && results.length === 0) {
    status = NO_MATCH_MESSAGE;
  } else if (resultsAreCurrent && (search.data?.unavailableMarkets?.length ?? 0) > 0) {
    status = `${search.data?.unavailableMarkets?.map((m) => EXCHANGE_LABELS[m] ?? m).join(", ")} search is unavailable right now.`;
  }

  const activeId = activeIndex >= 0 && results[activeIndex] ? `${id}-option-${activeIndex}` : undefined;

  return (
    <div role="search" className={cn("relative w-full", className)}>
      <label htmlFor={`${id}-input`} className="sr-only">
        {label}
      </label>
      <Search
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        id={`${id}-input`}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        aria-invalid={error !== null}
        aria-describedby={error ? `${id}-error` : undefined}
        ref={inputRef}
        value={value}
        onChange={(event) => {
          pendingText.current = null;
          setValue(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
          setError(null);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        maxLength={SEARCH_QUERY_MAX_LENGTH}
        autoFocus={autoFocus}
        className={cn("h-9 pr-8 pl-8", inputClassName)}
      />
      {waiting && showList && (
        <Loader2
          className="absolute top-1/2 right-2.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
          aria-hidden
        />
      )}

      {showList && (
        <div className="absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-xl border bg-popover text-popover-foreground elevation-lift">
          <ul
            id={listboxId}
            role="listbox"
            aria-label="Matching companies"
            className={cn("max-h-80 overflow-y-auto py-1", listClassName)}
          >
            {results.map((result, index) => (
              <li
                key={result.symbol}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(result.symbol)}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm",
                  index === activeIndex && "bg-accent text-accent-foreground",
                )}
              >
                <SymbolBadge symbol={result.symbol} />
                <span className="w-24 shrink-0 truncate font-semibold">{result.symbol}</span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{result.name}</span>
                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {EXCHANGE_LABELS[result.exchange] ?? result.exchange ?? "US"}
                </span>
              </li>
            ))}
          </ul>
          {status && (
            <p className="px-3 py-2 text-sm text-muted-foreground" role="status">
              {status}
            </p>
          )}
        </div>
      )}

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="absolute top-full left-0 z-10 mt-1 rounded-md border bg-popover px-2 py-1 text-xs text-destructive shadow-sm"
        >
          {error}
        </p>
      )}
    </div>
  );
}

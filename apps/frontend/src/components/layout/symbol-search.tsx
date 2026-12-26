"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { ROUTES } from "@/constants/routes";
import { symbolSchema } from "@/lib/validations/watchlist";

/** Navbar search: a ticker symbol opens its stock page. */
export function SymbolSearch() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (value.trim() === "") return;

    const parsed = symbolSchema.safeParse(value);

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid symbol");
      return;
    }

    setError(null);
    setValue("");
    router.push(ROUTES.stock(parsed.data));
  };

  return (
    <form role="search" onSubmit={handleSubmit} className="relative w-full max-w-md">
      <label htmlFor="symbol-search" className="sr-only">
        Search by stock symbol
      </label>
      <Search
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        id="symbol-search"
        type="search"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setError(null);
        }}
        placeholder="Search by symbol, e.g. AAPL"
        autoComplete="off"
        spellCheck={false}
        maxLength={20}
        className="h-9 pl-8"
        aria-invalid={error !== null}
        aria-describedby={error ? "symbol-search-error" : undefined}
        title={error ?? undefined}
      />
      {error && (
        <p
          id="symbol-search-error"
          role="alert"
          className="absolute top-full left-0 z-10 mt-1 rounded-md border bg-popover px-2 py-1 text-xs text-destructive shadow-sm"
        >
          {error}
        </p>
      )}
    </form>
  );
}

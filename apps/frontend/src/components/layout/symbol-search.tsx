"use client";

import { useRouter } from "next/navigation";

import { SymbolCombobox } from "@/components/research/symbol-combobox";
import { ROUTES } from "@/constants/routes";

/** Navbar search: suggests companies by name or ticker; a choice opens its stock page. */
export function SymbolSearch() {
  const router = useRouter();

  return (
    <SymbolCombobox
      className="max-w-md"
      label="Search companies by name or symbol"
      placeholder="Search companies, e.g. Apple or AAPL"
      onSelect={(symbol) => router.push(ROUTES.stock(symbol))}
    />
  );
}

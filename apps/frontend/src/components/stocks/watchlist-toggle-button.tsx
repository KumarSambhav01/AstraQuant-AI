"use client";

import { useState } from "react";
import { Loader2, Star } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { RemoveSymbolDialog } from "@/components/watchlist/remove-symbol-dialog";
import { useAddToWatchlist, useWatchlist } from "@/hooks/use-stocks";
import { getApiErrorMessages } from "@/lib/api";

export function WatchlistToggleButton({ symbol }: { symbol: string }) {
  const watchlist = useWatchlist();
  const addMutation = useAddToWatchlist();
  const [confirming, setConfirming] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const inWatchlist = watchlist.data?.some((item) => item.symbol === symbol) ?? false;

  const handleAdd = async () => {
    setErrors([]);

    try {
      await addMutation.mutateAsync(symbol);
    } catch (error) {
      setErrors(getApiErrorMessages(error));
    }
  };

  if (watchlist.isPending) {
    return (
      <Button variant="outline" size="lg" disabled>
        <Loader2 className="animate-spin" />
        Watchlist
      </Button>
    );
  }

  // Without the list we can't tell which action applies, so don't offer one.
  if (watchlist.isError) {
    return (
      <p className="text-xs text-muted-foreground">Watchlist unavailable</p>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      {inWatchlist ? (
        <Button variant="outline" size="lg" onClick={() => setConfirming(true)}>
          <Star className="fill-current text-amber-500" />
          In watchlist · Remove
        </Button>
      ) : (
        <Button size="lg" onClick={handleAdd} disabled={addMutation.isPending}>
          {addMutation.isPending ? <Loader2 className="animate-spin" /> : <Star />}
          Add to watchlist
        </Button>
      )}

      <FormAlert messages={errors} />

      <RemoveSymbolDialog
        symbol={confirming ? symbol : null}
        onClose={() => setConfirming(false)}
      />
    </div>
  );
}

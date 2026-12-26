"use client";

import { useState } from "react";
import Link from "next/link";
import { BellPlus } from "lucide-react";

import { AlertForm } from "@/components/notifications/alert-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ROUTES } from "@/constants/routes";
import { useVoiceFormRequest } from "@/hooks/use-voice-form-filler";
import type { VoiceFormRequest } from "@/store/assistant.store";

/** "Set price alert" on the stock page, prefilled with the symbol and its current price. */
export function SetAlertDialog({ symbol }: { symbol: string }) {
  const [open, setOpen] = useState(false);
  // Remount the form each time the dialog opens so it starts clean.
  const [formKey, setFormKey] = useState(0);
  /** A voice request for this stock: the form inside fills itself in by voice. */
  const [voiceRequest, setVoiceRequest] = useState<VoiceFormRequest | null>(null);

  useVoiceFormRequest(
    "alert",
    (request) => {
      setVoiceRequest(request);
      setFormKey((key) => key + 1);
      setOpen(true);
    },
    (request) => !request.prefill.symbol || request.prefill.symbol === symbol,
  );

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setVoiceRequest(null);
          setFormKey((key) => key + 1);
          setOpen(true);
        }}
      >
        <BellPlus />
        Set price alert
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Price alert for {symbol}</DialogTitle>
            <DialogDescription>
              Get a notification when {symbol} reaches your target.{" "}
              <Link href={ROUTES.alerts} className="underline underline-offset-4 hover:text-foreground">
                Manage alerts
              </Link>
            </DialogDescription>
          </DialogHeader>

          <AlertForm
            key={formKey}
            symbol={symbol}
            idPrefix="stock-alert"
            voiceRequest={voiceRequest}
            onCancel={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

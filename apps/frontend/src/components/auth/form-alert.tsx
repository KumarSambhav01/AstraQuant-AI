import { AlertCircle, Info } from "lucide-react";

import { cn } from "@/lib/utils";

interface FormAlertProps {
  messages: string[];
  tone?: "error" | "info";
}

export function FormAlert({ messages, tone = "error" }: FormAlertProps) {
  if (messages.length === 0) {
    return null;
  }

  const Icon = tone === "error" ? AlertCircle : Info;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex gap-2.5 rounded-lg border px-3 py-2.5 text-sm",
        tone === "error"
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-border bg-muted/60 text-foreground",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />

      {messages.length === 1 ? (
        <p>{messages[0]}</p>
      ) : (
        <ul className="list-disc space-y-0.5 pl-4">
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

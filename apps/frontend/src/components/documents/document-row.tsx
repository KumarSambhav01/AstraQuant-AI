import Link from "next/link";
import { CheckCircle2, FileText, Loader2, Sparkles, Trash2, XCircle } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DocumentStatus, UserDocument } from "@/types/documents";

const STATUS: Record<DocumentStatus, { label: string; className: string }> = {
  processing: {
    label: "Processing",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  ready: {
    label: "Ready",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  failed: {
    label: "Failed",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function StatusBadge({ status }: { status: DocumentStatus }) {
  const Icon = status === "processing" ? Loader2 : status === "ready" ? CheckCircle2 : XCircle;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
        STATUS[status].className,
      )}
    >
      <Icon className={cn("size-3", status === "processing" && "animate-spin")} aria-hidden />
      {STATUS[status].label}
    </span>
  );
}

interface DocumentRowProps {
  document: UserDocument;
  onDelete: (document: UserDocument) => void;
}

export function DocumentRow({ document, onDelete }: DocumentRowProps) {
  const meta = [
    formatBytes(document.sizeBytes),
    document.pageCount !== null &&
      `${document.pageCount} ${document.pageCount === 1 ? "page" : "pages"}`,
  ].filter(Boolean);

  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
      <div className="flex min-w-0 flex-1 gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
          <FileText className="size-4 text-muted-foreground" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="min-w-0 truncate text-sm font-medium" title={document.fileName}>
              {document.fileName}
            </p>
            <StatusBadge status={document.status} />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {meta.join(" · ")}
            {" · "}
            <time dateTime={document.createdAt} title={formatDateTime(document.createdAt)}>
              uploaded {formatRelativeTime(document.createdAt)}
            </time>
          </p>
          {document.status === "processing" && (
            <p className="mt-1 text-xs text-muted-foreground">
              Reading and indexing the text. This usually takes under a minute.
            </p>
          )}
          {document.status === "failed" && document.failureReason && (
            <p className="mt-1 text-xs text-destructive">{document.failureReason}</p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 pl-12 sm:pl-0">
        {document.status === "ready" && (
          <Link
            href={ROUTES.copilotForDocument(document.id)}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Sparkles />
            Ask about this document
          </Link>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onDelete(document)}
          aria-label={`Delete ${document.fileName}`}
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}

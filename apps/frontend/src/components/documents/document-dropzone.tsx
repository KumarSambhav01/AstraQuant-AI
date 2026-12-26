"use client";

import { useRef, useState, type DragEvent } from "react";
import { FileUp, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DocumentDropzoneProps {
  onFiles: (files: File[]) => void;
  /** Name and progress of the file being sent, if any. */
  uploading: { fileName: string; percent: number } | null;
}

/** Drag-and-drop area that also opens the file picker (keyboard friendly). */
export function DocumentDropzone({ onFiles, uploading }: DocumentDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const busy = uploading !== null;

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (busy) return;

    const files = Array.from(event.dataTransfer.files);

    if (files.length > 0) onFiles(files);
  };

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!busy) setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={handleDrop}
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
        dragging ? "border-primary bg-primary/5" : "border-border bg-card",
        busy && "opacity-80",
      )}
    >
      <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-primary/10 ring-1 ring-primary/15">
        {busy ? (
          <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
        ) : (
          <FileUp className="size-5 text-primary" aria-hidden />
        )}
      </div>

      {uploading ? (
        <div className="w-full max-w-xs" role="status" aria-live="polite">
          <p className="truncate text-sm font-medium">Uploading {uploading.fileName}</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${uploading.percent}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{uploading.percent}%</p>
        </div>
      ) : (
        <>
          <p className="text-sm font-medium">
            {dragging ? "Drop to upload" : "Drag and drop PDF files here"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            PDF with selectable text, up to 10 MB and 100 pages. Scanned PDFs aren&apos;t supported yet.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => inputRef.current?.click()}
          >
            Choose files
          </Button>
        </>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);

          event.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />
    </div>
  );
}

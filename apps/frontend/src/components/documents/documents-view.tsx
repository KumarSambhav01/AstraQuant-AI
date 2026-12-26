"use client";

import { useState } from "react";
import { FileText, X } from "lucide-react";

import { FormAlert } from "@/components/auth/form-alert";
import { QueryError } from "@/components/common/query-error";
import { DeleteDocumentDialog } from "@/components/documents/delete-document-dialog";
import { DocumentDropzone } from "@/components/documents/document-dropzone";
import { DocumentRow } from "@/components/documents/document-row";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDocuments, useUploadDocument } from "@/hooks/use-documents";
import { getErrorStatus } from "@/hooks/use-stocks";
import { getApiErrorMessages } from "@/lib/api";
import { validatePdfFile } from "@/lib/validations/documents";
import type { UserDocument } from "@/types/documents";

export function DocumentsView() {
  const documents = useDocuments();
  const upload = useUploadDocument();
  const [uploading, setUploading] = useState<{ fileName: string; percent: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [toDelete, setToDelete] = useState<UserDocument | null>(null);

  /** Uploads one file at a time; problems are collected per file. */
  const handleFiles = async (files: File[]) => {
    const problems: string[] = [];

    setErrors([]);

    for (const file of files) {
      const invalid = await validatePdfFile(file);

      if (invalid) {
        problems.push(invalid);
        continue;
      }

      setUploading({ fileName: file.name, percent: 0 });

      try {
        await upload.mutateAsync({
          file,
          onProgress: (percent) => setUploading({ fileName: file.name, percent }),
        });
      } catch (error) {
        problems.push(...getApiErrorMessages(error).map((message) => `${file.name}: ${message}`));
      }
    }

    setUploading(null);
    setErrors(problems);
  };

  const disabled = documents.isError && getErrorStatus(documents.error) === 503;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Upload filings and reports as PDF, then ask the Copilot about them. Answers cite the file
          and page.
        </p>
      </div>

      {disabled ? (
        <QueryError
          error={documents.error}
          onRetry={() => documents.refetch()}
          retrying={documents.isFetching}
        />
      ) : (
        <>
          <DocumentDropzone onFiles={(files) => void handleFiles(files)} uploading={uploading} />

          {errors.length > 0 && (
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <FormAlert messages={errors} />
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setErrors([])}
                aria-label="Dismiss upload errors"
              >
                <X />
              </Button>
            </div>
          )}

          <Card className="gap-0 py-0">
            <CardHeader className="border-b py-4">
              <CardTitle className="text-base">
                Your documents
                {documents.data && documents.data.length > 0 && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    {documents.data.length}
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {documents.isPending ? (
                <ul className="divide-y" aria-busy>
                  {[0, 1, 2].map((key) => (
                    <li key={key} className="flex items-center gap-3 px-5 py-4">
                      <Skeleton className="size-9 rounded-lg" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-1/2" />
                        <Skeleton className="h-3 w-1/3" />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : documents.isError ? (
                <div className="p-5">
                  <QueryError
                    error={documents.error}
                    onRetry={() => documents.refetch()}
                    retrying={documents.isFetching}
                  />
                </div>
              ) : documents.data.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-12 text-center">
                  <FileText className="mb-3 size-8 text-muted-foreground" aria-hidden />
                  <p className="text-sm font-medium">No documents yet</p>
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    Upload an annual report, 10-K or research note above to ask questions about it.
                  </p>
                </div>
              ) : (
                <ul className="divide-y">
                  {documents.data.map((document) => (
                    <DocumentRow key={document.id} document={document} onDelete={setToDelete} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <DeleteDocumentDialog document={toDelete} onClose={() => setToDelete(null)} />
    </div>
  );
}

import { DOCUMENT_FAILURE, DOCUMENT_LIMITS } from './documents.constants';

/** A failure with a user-facing reason, stored on the document. */
export class DocumentProcessingError extends Error {
  constructor(readonly reason: string) {
    super(reason);
    this.name = 'DocumentProcessingError';
  }
}

export interface PdfPageText {
  /** 1-based page number. */
  page: number;
  text: string;
}

export interface PdfText {
  pageCount: number;
  pages: PdfPageText[];
}

/** True when the bytes carry the PDF signature (%PDF-) near the start. */
export function hasPdfSignature(buffer: Buffer): boolean {
  return buffer.subarray(0, 1024).includes('%PDF-');
}

/**
 * Text per page via unpdf (pdf.js). unpdf is ESM-only, so it is loaded with
 * a dynamic import from this CommonJS build.
 */
export async function extractPdfText(buffer: Buffer): Promise<PdfText> {
  const { getDocumentProxy, extractText } = await import('unpdf');

  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;

  try {
    pdf = await getDocumentProxy(new Uint8Array(buffer));
  } catch {
    throw new DocumentProcessingError(DOCUMENT_FAILURE.UNREADABLE);
  }

  try {
    if (pdf.numPages > DOCUMENT_LIMITS.MAX_PAGES) {
      throw new DocumentProcessingError(DOCUMENT_FAILURE.TOO_MANY_PAGES);
    }

    const { totalPages, text } = await extractText(pdf, { mergePages: false });

    return {
      pageCount: totalPages,
      pages: text.map((pageText, index) => ({
        page: index + 1,
        text: pageText,
      })),
    };
  } catch (error) {
    if (error instanceof DocumentProcessingError) throw error;
    throw new DocumentProcessingError(DOCUMENT_FAILURE.UNREADABLE);
  } finally {
    void pdf.loadingTask.destroy().catch(() => undefined);
  }
}

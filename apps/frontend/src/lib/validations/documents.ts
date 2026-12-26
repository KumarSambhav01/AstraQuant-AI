/** Mirrors the backend DocumentsModule limits. */
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_MAX_PAGES = 100;

/**
 * Quick client-side check before uploading. The backend checks again
 * (signature, size, duplicates); this only saves a round trip.
 */
export async function validatePdfFile(file: File): Promise<string | null> {
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return `"${file.name}" is not a PDF. Only PDF files can be uploaded.`;
  }

  if (file.size === 0) {
    return `"${file.name}" is empty.`;
  }

  if (file.size > DOCUMENT_MAX_BYTES) {
    return `"${file.name}" is larger than 10 MB.`;
  }

  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const text = new TextDecoder("latin1").decode(head);

  if (!text.includes("%PDF-")) {
    return `"${file.name}" is not a valid PDF file.`;
  }

  return null;
}

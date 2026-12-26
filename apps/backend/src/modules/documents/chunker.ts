import type { PdfPageText } from './pdf-text';

export interface TextChunk {
  page: number;
  text: string;
}

export interface ChunkOptions {
  size: number;
  overlap: number;
  minLength: number;
  /** Stop once this many chunks exist (the caller treats more as too many). */
  maxChunks: number;
}

/** Collapses whitespace and drops control characters pdf.js may emit. */
export function cleanPageText(text: string): string {
  return text
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits each page into overlapping chunks that never cross a page, so every
 * chunk cites exactly one page. Breaks at whitespace when possible.
 * Returns at most maxChunks + 1 chunks (enough to detect "too many").
 */
export function chunkPages(
  pages: readonly PdfPageText[],
  options: ChunkOptions,
): TextChunk[] {
  const chunks: TextChunk[] = [];

  for (const { page, text: raw } of pages) {
    const text = cleanPageText(raw);
    let start = 0;

    while (start < text.length) {
      let end = Math.min(start + options.size, text.length);

      if (end < text.length) {
        const space = text.lastIndexOf(' ', end);

        // Break at a word boundary unless that would make the chunk tiny.
        if (space > start + options.size * 0.6) end = space;
      }

      const chunk = text.slice(start, end).trim();

      if (chunk.length >= options.minLength) {
        chunks.push({ page, text: chunk });
        if (chunks.length > options.maxChunks) return chunks;
      }

      if (end >= text.length) break;

      let next = Math.max(end - options.overlap, start + 1);
      const space = text.indexOf(' ', next);

      // Start the overlap at a word boundary.
      if (space !== -1 && space < end) next = space + 1;
      start = next;
    }
  }

  return chunks;
}

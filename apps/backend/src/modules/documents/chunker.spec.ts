import { chunkPages, cleanPageText } from './chunker';

const options = { size: 100, overlap: 20, minLength: 5, maxChunks: 300 };
const words = (count: number, prefix = 'w') =>
  Array.from({ length: count }, (_, i) => `${prefix}${i}`).join(' ');

describe('chunkPages', () => {
  it('keeps every chunk on one page and records the page number', () => {
    const chunks = chunkPages(
      [
        { page: 1, text: words(60, 'a') },
        { page: 2, text: '' },
        { page: 3, text: 'Short closing page.' },
      ],
      options,
    );

    expect(chunks.length).toBeGreaterThan(2);
    expect(
      chunks.filter((c) => c.page === 1).every((c) => c.text.startsWith('a')),
    ).toBe(true);
    expect(chunks.some((c) => c.page === 2)).toBe(false);
    expect(chunks[chunks.length - 1]).toEqual({
      page: 3,
      text: 'Short closing page.',
    });
    expect(chunks.every((c) => c.text.length <= options.size)).toBe(true);
  });

  it('overlaps neighbouring chunks and breaks at word boundaries', () => {
    const chunks = chunkPages([{ page: 1, text: words(80) }], options);

    for (let i = 1; i < chunks.length; i++) {
      const firstWord = chunks[i].text.split(' ')[0];

      expect(chunks[i - 1].text.split(' ')).toContain(firstWord);
    }
    for (const chunk of chunks) {
      expect(chunk.text).toMatch(/^w\d+( w\d+)*$/);
    }
  });

  it('skips tiny fragments and returns nothing for image-only pages', () => {
    expect(chunkPages([{ page: 1, text: '  \n 3 \t ' }], options)).toEqual([]);
  });

  it('stops one past maxChunks so the caller can reject the file', () => {
    const chunks = chunkPages([{ page: 1, text: words(2000) }], {
      ...options,
      maxChunks: 3,
    });

    expect(chunks).toHaveLength(4);
  });

  it('cleans whitespace and control characters', () => {
    expect(cleanPageText('a\u0000b\n\n  c\u0007')).toBe('a b c');
  });
});

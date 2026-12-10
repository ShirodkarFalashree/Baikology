
const CHUNK_SIZE = 3500;
const CHUNK_OVERLAP = 400;

// Split extracted PDF text into individual pages.
function splitIntoPages(text) {
  const markerRegex = /--\s*(\d+)\s+of\s+\d+\s*--/g;
  const matches = [...text.matchAll(markerRegex)];

  if (matches.length === 0) {
    return [{ pageNumber: 1, text: text.trim() }];
  }

  const pages = [];

  matches.forEach((match, index) => {
    const start = match.index + match[0].length;
    const end =
      index + 1 < matches.length
        ? matches[index + 1].index
        : text.length;

    const pageText = text.slice(start, end).trim();

    if (pageText) {
      pages.push({
        pageNumber: Number(match[1]),
        text: pageText,
      });
    }
  });

  return pages;
}

// Split a page into overlapping chunks.
function chunkPage(text) {
  const chunks = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + CHUNK_SIZE, text.length);

    if (end < text.length) {
      const paragraphBreak = text.lastIndexOf("\n\n", end);

      if (paragraphBreak > start + CHUNK_SIZE * 0.6) {
        end = paragraphBreak;
      }
    }

    const chunk = text.slice(start, end).trim();

    if (chunk) {
      chunks.push(chunk);
    }

    if (end >= text.length) break;

    start = Math.max(end - CHUNK_OVERLAP, start + 1);
  }

  return chunks;
}

// Convert a document into page-aware chunks.
function createDocumentChunks(text) {
  const pages = splitIntoPages(text);
  const chunks = [];

  pages.forEach((page) => {
    const pageChunks = chunkPage(page.text);

    pageChunks.forEach((chunk, index) => {
      chunks.push({
        pageNumber: page.pageNumber,
        chunkIndex: index,
        text: chunk,
      });
    });
  });

  return chunks;
}

module.exports = {
  splitIntoPages,
  chunkPage,
  createDocumentChunks,
};

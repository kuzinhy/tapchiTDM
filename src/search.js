/**
 * Full-text Vietnamese PDF search engine with diacritic-insensitive matching.
 */
export function normalizeVietnamese(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export class PdfSearchIndex {
  constructor() {
    this.pages = new Map(); // pageNum -> { raw, normalized }
    this.indexing = false;
    this.indexedCount = 0;
    this.totalPages = 0;
  }

  async ensurePageText(pdfDoc, pageNum) {
    if (this.pages.has(pageNum)) {
      return this.pages.get(pageNum).raw;
    }
    const page = await pdfDoc.getPage(pageNum);
    const content = await page.getTextContent();
    const raw = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    this.pages.set(pageNum, {
      raw,
      normalized: normalizeVietnamese(raw),
    });
    this.indexedCount = this.pages.size;
    return raw;
  }

  async buildIndex(pdfDoc, onProgress) {
    if (this.indexing || !pdfDoc) return;
    this.totalPages = pdfDoc.numPages;
    if (this.pages.size >= this.totalPages) {
      onProgress?.(this.totalPages, this.totalPages);
      return;
    }

    this.indexing = true;
    try {
      for (let i = 1; i <= this.totalPages; i++) {
        if (!this.pages.has(i)) {
          await this.ensurePageText(pdfDoc, i);
          onProgress?.(this.pages.size, this.totalPages);
          // Yield to UI thread so page flipping stays 60fps
          if (i % 4 === 0) {
            await new Promise((r) => setTimeout(r, 12));
          }
        }
      }
    } finally {
      this.indexing = false;
      onProgress?.(this.pages.size, this.totalPages);
    }
  }

  search(query, maxResults = 35) {
    const clean = query.trim();
    if (clean.length < 2) return [];

    const normQuery = normalizeVietnamese(clean);
    const results = [];

    for (let pageNum = 1; pageNum <= this.totalPages; pageNum++) {
      const entry = this.pages.get(pageNum);
      if (!entry || !entry.normalized) continue;

      const idx = entry.normalized.indexOf(normQuery);
      if (idx === -1) continue;

      // Count occurrences on this page
      let count = 0;
      let cursor = 0;
      while (true) {
        const found = entry.normalized.indexOf(normQuery, cursor);
        if (found === -1) break;
        count++;
        cursor = found + normQuery.length;
      }

      // Extract readable snippet around first match
      const start = Math.max(0, idx - 46);
      const end = Math.min(entry.raw.length, idx + clean.length + 74);
      const prefix = start > 0 ? '…' : '';
      const suffix = end < entry.raw.length ? '…' : '';
      const rawSnippet = entry.raw.slice(start, end);

      const matchStart = idx - start;
      const matchEnd = matchStart + clean.length;

      results.push({
        page: pageNum,
        count,
        prefix,
        before: rawSnippet.slice(0, Math.max(0, matchStart)),
        match: rawSnippet.slice(Math.max(0, matchStart), Math.max(0, matchEnd)),
        after: rawSnippet.slice(Math.max(0, matchEnd)),
        suffix,
      });

      if (results.length >= maxResults) break;
    }

    return results;
  }
}

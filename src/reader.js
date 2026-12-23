const READER_DATABASE_NAME = 'wordwise-reader-v1';
const READER_DATABASE_VERSION = 1;
const READER_BOOKS_STORE = 'books';
const READER_CONTENT_STORE = 'book-content';
const READER_PROGRESS_STORE = 'reading-progress';
export const READER_WORD_STATUS_STORAGE_KEY = 'wordwise-reader-word-status-v1';

function openReaderDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not support offline book storage.'));
      return;
    }

    const request = indexedDB.open(READER_DATABASE_NAME, READER_DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(READER_BOOKS_STORE)) {
        database.createObjectStore(READER_BOOKS_STORE, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(READER_CONTENT_STORE)) {
        database.createObjectStore(READER_CONTENT_STORE, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(READER_PROGRESS_STORE)) {
        database.createObjectStore(READER_PROGRESS_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open offline book storage.'));
  });
}

function withReaderStores(storeNames, mode, action) {
  return openReaderDatabase().then((database) => new Promise((resolve, reject) => {
    let result;
    let settled = false;
    const transaction = database.transaction(storeNames, mode);
    const stores = Object.fromEntries(
      storeNames.map((storeName) => [storeName, transaction.objectStore(storeName)]),
    );

    transaction.oncomplete = () => {
      settled = true;
      database.close();
      resolve(result);
    };
    transaction.onerror = () => {
      if (settled) return;
      settled = true;
      database.close();
      reject(transaction.error ?? new Error('Could not access the saved book.'));
    };
    transaction.onabort = () => {
      if (settled) return;
      settled = true;
      database.close();
      reject(transaction.error ?? new Error('The saved book operation was cancelled.'));
    };

    try {
      action(stores, (value) => { result = value; });
    } catch (error) {
      settled = true;
      database.close();
      reject(error);
    }
  }));
}

export function listReaderBooks() {
  return withReaderStores([READER_BOOKS_STORE], 'readonly', (stores, setResult) => {
    const request = stores[READER_BOOKS_STORE].getAll();
    request.onsuccess = () => setResult(request.result);
  });
}

export function saveReaderBook(book, pages) {
  return withReaderStores(
    [READER_BOOKS_STORE, READER_CONTENT_STORE, READER_PROGRESS_STORE],
    'readwrite',
    (stores) => {
      stores[READER_BOOKS_STORE].put(book);
      stores[READER_CONTENT_STORE].put({ id: book.id, pages });
      stores[READER_PROGRESS_STORE].put({ id: book.id, pageIndex: 0 });
    },
  );
}

export function loadReaderBookPages(bookId) {
  return withReaderStores([READER_CONTENT_STORE], 'readonly', (stores, setResult) => {
    const request = stores[READER_CONTENT_STORE].get(bookId);
    request.onsuccess = () => setResult(request.result?.pages ?? null);
  });
}

export function loadReaderPageIndex(bookId) {
  return withReaderStores([READER_PROGRESS_STORE], 'readonly', (stores, setResult) => {
    const request = stores[READER_PROGRESS_STORE].get(bookId);
    request.onsuccess = () => {
      const pageIndex = request.result?.pageIndex;
      setResult(Number.isInteger(pageIndex) && pageIndex >= 0 ? pageIndex : 0);
    };
  });
}

export function saveReaderPageIndex(bookId, pageIndex) {
  return withReaderStores([READER_PROGRESS_STORE], 'readwrite', (stores) => {
    stores[READER_PROGRESS_STORE].put({ id: bookId, pageIndex });
  });
}

export function deleteReaderBook(bookId) {
  return withReaderStores(
    [READER_BOOKS_STORE, READER_CONTENT_STORE, READER_PROGRESS_STORE],
    'readwrite',
    (stores) => {
      stores[READER_BOOKS_STORE].delete(bookId);
      stores[READER_CONTENT_STORE].delete(bookId);
      stores[READER_PROGRESS_STORE].delete(bookId);
    },
  );
}

export function loadSavedReaderWordStatuses() {
  try {
    const saved = localStorage.getItem(READER_WORD_STATUS_STORAGE_KEY);
    const statuses = saved ? JSON.parse(saved) : {};
    if (
      !statuses ||
      typeof statuses !== 'object' ||
      Array.isArray(statuses) ||
      Object.values(statuses).some((status) => status !== 'known' && status !== 'learning')
    ) {
      throw new Error('Saved reading word statuses have an unexpected format.');
    }

    return { statuses, warning: '' };
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : 'Saved reading word statuses could not be read.';
    return { statuses: {}, warning: `${message} Reading word statuses will not be saved.` };
  }
}

function normalizeReaderText(text) {
  return text
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function paginateReaderText(text, maximumLength = 3200) {
  const remainingText = normalizeReaderText(text);
  if (!remainingText) return [];

  const pages = [];
  let start = 0;
  while (start < remainingText.length) {
    let end = Math.min(start + maximumLength, remainingText.length);
    if (end < remainingText.length) {
      const searchStart = start + Math.floor(maximumLength * 0.65);
      const paragraphEnd = remainingText.indexOf('\n\n', searchStart);
      const sentenceEnds = ['。', '！', '？', '!', '?', '.', '；', ';'];
      let sentenceEnd = -1;
      sentenceEnds.forEach((punctuation) => {
        sentenceEnd = Math.max(sentenceEnd, remainingText.lastIndexOf(punctuation, end));
      });

      if (paragraphEnd !== -1 && paragraphEnd <= end + 400) {
        end = paragraphEnd + 2;
      } else if (sentenceEnd >= searchStart) {
        end = sentenceEnd + 1;
      }
    }

    const page = remainingText.slice(start, end).trim();
    if (page) pages.push(page);
    start = end;
    while (/\s/.test(remainingText[start] ?? '') && start < remainingText.length) {
      start += 1;
    }
  }

  return pages;
}

async function extractPdfPages(file) {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  const document = await pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
  }).promise;

  try {
    const pages = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      let pageText = '';
      let previousText = '';

      content.items.forEach((item) => {
        if (!('str' in item)) return;
        if (/[A-Za-z0-9]$/.test(previousText) && /^[A-Za-z0-9]/.test(item.str)) {
          pageText += ' ';
        }
        pageText += item.str;
        if (item.hasEOL) pageText += '\n';
        previousText = item.str;
      });

      if (pageText.trim()) pages.push(pageText);
    }

    if (!pages.length) {
      throw new Error('This PDF has no selectable text. Scanned or image-only PDFs need OCR and are not supported yet.');
    }
    return pages.flatMap((page) => paginateReaderText(page));
  } finally {
    await document.destroy();
  }
}

function resolveArchivePath(baseFile, relativePath) {
  const path = decodeURIComponent(relativePath.split(/[?#]/, 1)[0]);
  const segments = path.startsWith('/') ? [] : baseFile.split('/').slice(0, -1);
  path.split('/').forEach((segment) => {
    if (!segment || segment === '.') return;
    if (segment === '..') segments.pop();
    else segments.push(segment);
  });
  return segments.join('/');
}

async function extractEpubText(file) {
  const { default: JSZip } = await import('jszip');
  const archive = await JSZip.loadAsync(file);
  const containerFile = archive.file('META-INF/container.xml');
  if (!containerFile) throw new Error('This EPUB is missing its book index.');

  const container = new DOMParser().parseFromString(
    await containerFile.async('string'),
    'application/xml',
  );
  const packagePath = container.getElementsByTagNameNS('*', 'rootfile')[0]?.getAttribute('full-path');
  if (!packagePath) throw new Error('Could not find the EPUB book index.');

  const packageFile = archive.file(packagePath);
  if (!packageFile) throw new Error('The EPUB book index points to a missing file.');
  const packageDocument = new DOMParser().parseFromString(
    await packageFile.async('string'),
    'application/xml',
  );
  if (packageDocument.querySelector('parsererror')) {
    throw new Error('The EPUB book index could not be read.');
  }

  const manifest = new Map(
    Array.from(packageDocument.getElementsByTagNameNS('*', 'item')).map((item) => [
      item.getAttribute('id'),
      item.getAttribute('href'),
    ]),
  );
  const chapterPaths = Array.from(packageDocument.getElementsByTagNameNS('*', 'itemref'))
    .map((item) => manifest.get(item.getAttribute('idref')))
    .filter((path) => path && !/^(?:https?:)?\/\//i.test(path))
    .map((path) => resolveArchivePath(packagePath, path));

  const chapters = [];
  for (const chapterPath of chapterPaths) {
    const chapterFile = archive.file(chapterPath);
    if (!chapterFile) continue;
    const chapter = new DOMParser().parseFromString(
      await chapterFile.async('string'),
      'text/html',
    );
    chapter.querySelectorAll('script, style, svg, nav').forEach((element) => element.remove());
    const body = chapter.body;
    if (!body) continue;

    const blockElements = Array.from(
      body.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, blockquote, pre, div, section, article'),
    );
    const blockSet = new Set(blockElements);
    const text = blockElements
      .filter((element) => !Array.from(element.children).some((child) => blockSet.has(child)))
      .map((element) => element.textContent?.trim() ?? '')
      .filter(Boolean)
      .join('\n\n') ||
      body.textContent ||
      '';
    if (text.trim()) chapters.push(text);
  }

  if (!chapters.length) throw new Error('No readable chapter text was found in this EPUB.');
  return paginateReaderText(chapters.join('\n\n'));
}

export async function extractReaderBook(file) {
  const extension = file.name.split('.').pop()?.toLocaleLowerCase();
  let pages;
  let format;

  if (extension === 'pdf') {
    pages = await extractPdfPages(file);
    format = 'PDF';
  } else if (extension === 'epub') {
    pages = await extractEpubText(file);
    format = 'EPUB';
  } else if (extension === 'txt') {
    pages = paginateReaderText(await file.text());
    format = 'TXT';
  } else {
    throw new Error('Choose a PDF, EPUB, or UTF-8 text (.txt) book.');
  }

  if (!pages.length) {
    throw new Error('No readable text was found in this file.');
  }
  return { format, pages };
}

export function segmentReaderText(text, wordsByFirstCharacter) {
  const tokens = [];
  let index = 0;

  while (index < text.length) {
    const character = text[index];
    if (/[\u3400-\u4dbf\u4e00-\u9fff]/.test(character)) {
      const candidates = wordsByFirstCharacter.get(character) ?? [];
      const match = candidates.find((entry) => text.startsWith(entry.word, index));
      if (match) {
        tokens.push({ text: match.word, entry: match, isChinese: true });
        index += match.word.length;
        continue;
      }

      const start = index;
      while (index < text.length && /[\u3400-\u4dbf\u4e00-\u9fff]/.test(text[index])) {
        const nextCandidates = wordsByFirstCharacter.get(text[index]) ?? [];
        if (nextCandidates.some((entry) => text.startsWith(entry.word, index))) break;
        index += 1;
      }
      tokens.push({ text: text.slice(start, index), entry: null, isChinese: true });
      continue;
    }

    const start = index;
    index += 1;
    while (index < text.length && !/[\u3400-\u4dbf\u4e00-\u9fff]/.test(text[index])) {
      index += 1;
    }
    tokens.push({ text: text.slice(start, index), entry: null, isChinese: false });
  }

  return tokens;
}

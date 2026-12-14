import './styles.css';
import { PageFlip } from 'page-flip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { TOC_ITEMS, getSectionForPage } from './toc.js';
import { playPageFlipSound } from './sound.js';
import { PdfSearchIndex } from './search.js';
import { VoiceReader } from './tts.js';
import { renderShareQr, downloadQrCanvas } from './share.js';
import { TimelineView } from './timeline.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const PDF_URL = './tap-san-tdm-2026.pdf';
const MIN_ZOOM = 1;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;
const THEMES = ['light', 'sepia', 'dark'];
const THEME_LABELS = {
  light: 'Chế độ Sáng thanh lịch',
  sepia: 'Chế độ Giấy ấm dịu mắt',
  dark: 'Chế độ Đêm sâu tập trung',
};
const STORAGE_KEYS = {
  theme: 'tdm-flipbook-theme-v2',
  lastPage: 'tdm-flipbook-last-page',
  bookmarks: 'tdm-flipbook-bookmarks',
};

// DOM references
const bookViewportEl = document.getElementById('book-viewport');
const zoomLayerEl = document.getElementById('zoom-layer');
const bookFrameEl = document.getElementById('book-frame');
const flipbookContainerEl = document.getElementById('flipbook-container');
const loaderEl = document.getElementById('loader');
const loaderBarEl = document.getElementById('loader-bar');
const loaderStatusEl = document.getElementById('loader-status');
const sectionTitleEl = document.getElementById('section-title-text');
const readingPctEl = document.getElementById('reading-pct');
const readingProgressFillEl = document.getElementById('reading-progress-fill');
const gestureHintEl = document.getElementById('gesture-hint');
const toastEl = document.getElementById('toast');

const pageInputEl = document.getElementById('page-input');
const pageTotalEl = document.getElementById('page-total');
const pageSliderEl = document.getElementById('page-slider');
const zoomResetBtn = document.getElementById('btn-zoom-reset');

const btnFirst = document.getElementById('btn-first');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnLast = document.getElementById('btn-last');
const navPrevSide = document.getElementById('nav-prev-side');
const navNextSide = document.getElementById('nav-next-side');
const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomOut = document.getElementById('btn-zoom-out');
const btnLayoutMode = document.getElementById('btn-layout-mode');
const btnSound = document.getElementById('btn-sound');
const btnAutoplay = document.getElementById('btn-autoplay');
const btnTheme = document.getElementById('btn-theme');
const btnZen = document.getElementById('btn-zen');
const btnTimeline = document.getElementById('btn-timeline');
const timelineViewEl = document.getElementById('timeline-view');
const btnExitZen = document.getElementById('btn-exit-zen');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnShare = document.getElementById('btn-share');
const btnBookmark = document.getElementById('btn-bookmark');
const btnTts = document.getElementById('btn-tts');
const btnShortcuts = document.getElementById('btn-shortcuts');

// Drawers & tabs
const btnToc = document.getElementById('btn-toc');
const btnSearchOpen = document.getElementById('btn-search-open');
const btnCloseToc = document.getElementById('btn-close-toc');
const tocDrawerEl = document.getElementById('toc-drawer');
const tocListEl = document.getElementById('toc-list');
const tocSearchEl = document.getElementById('toc-search');
const fulltextSearchEl = document.getElementById('fulltext-search');
const searchStatusEl = document.getElementById('search-status');
const searchResultsEl = document.getElementById('search-results');
const bookmarksListEl = document.getElementById('bookmarks-list');
const bookmarkCountEl = document.getElementById('bookmark-count');
const drawerTabs = document.querySelectorAll('.drawer-tab');
const drawerPanels = {
  toc: document.getElementById('panel-toc'),
  search: document.getElementById('panel-search'),
  bookmarks: document.getElementById('panel-bookmarks'),
};

const btnThumbs = document.getElementById('btn-thumbs');
const btnCloseThumbs = document.getElementById('btn-close-thumbs');
const thumbsDrawerEl = document.getElementById('thumbs-drawer');
const thumbsGridEl = document.getElementById('thumbs-grid');
const thumbsSubtitleEl = document.getElementById('thumbs-subtitle');
const drawerBackdropEl = document.getElementById('drawer-backdrop');

// Modals & floating bars
const shareModalEl = document.getElementById('share-modal');
const btnCloseShare = document.getElementById('btn-close-share');
const shareQrCanvas = document.getElementById('share-qr-canvas');
const shareQrCaptionEl = document.getElementById('share-qr-caption');
const shareUrlInputEl = document.getElementById('share-url-input');
const btnCopyUrl = document.getElementById('btn-copy-url');
const btnDownloadQr = document.getElementById('btn-download-qr');
const btnNativeShare = document.getElementById('btn-native-share');

const shortcutsModalEl = document.getElementById('shortcuts-modal');
const btnCloseShortcuts = document.getElementById('btn-close-shortcuts');

const resumeBannerEl = document.getElementById('resume-banner');
const resumeTextEl = document.getElementById('resume-text');
const btnResumeGo = document.getElementById('btn-resume-go');
const btnResumeDismiss = document.getElementById('btn-resume-dismiss');

const ttsBarEl = document.getElementById('tts-bar');
const ttsStatusEl = document.getElementById('tts-status');
const btnTtsPause = document.getElementById('btn-tts-pause');
const btnTtsRate = document.getElementById('btn-tts-rate');
const btnTtsStop = document.getElementById('btn-tts-stop');

// Engines
const searchIndex = new PdfSearchIndex();
const ttsRates = [0.85, 1.0, 1.25];
let ttsRateIdx = 1;

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

const voiceReader = new VoiceReader({
  onStateChange: ({ speaking, paused, rate, page, currentTime, duration, mode }) => {
    btnTts.classList.toggle('is-active', speaking);
    ttsBarEl.hidden = !speaking;
    ttsBarEl.classList.toggle('is-paused', paused);
    if (speaking) {
      const timeLabel = mode === 'audio' && duration > 0 ? ` • ${formatTime(currentTime)}/${formatTime(duration)}` : '';
      const voiceTag = mode === 'audio' ? 'Giọng miền Nam' : 'Giọng trình duyệt';
      ttsStatusEl.textContent = paused
        ? `Tạm dừng • Trang ${page}${timeLabel}`
        : `${voiceTag} • Trang ${page}${timeLabel}`;
      btnTtsPause.textContent = paused ? 'Tiếp tục' : 'Tạm dừng';
      btnTtsRate.textContent = `${rate.toFixed(2).replace(/\.00$/, '.0')}x`;
    }
  },
  onPageEnded: (finishedPage) => {
    // Auto-advance to the next readable page like a real audiobook
    if (finishedPage < state.totalPages) {
      const nextPage = finishedPage + 1;
      if (nextPage <= state.totalPages) {
        goToPage(nextPage, true);
        setTimeout(() => {
          playCurrentPageAudio(nextPage);
        }, 720);
      }
    }
  },
});

// Application state
const state = {
  pdfDoc: null,
  totalPages: 0,
  pageAspect: 1 / 1.414,
  pageFlip: null,
  currentPage: 1,
  soundEnabled: true,
  autoplayTimer: null,
  zoom: 1,
  panX: 0,
  panY: 0,
  isPanning: false,
  panStartX: 0,
  panStartY: 0,
  renderedScale: new Map(), // pageNum -> rendered target height
  renderingPages: new Set(),
  renderedThumbs: new Set(),
  pageElements: [],
  thumbObserver: null,
  isPortraitMode: false,
  forceSinglePage: false,
  bookmarks: new Set(),
  resizeTimer: null,
  toastTimer: null,
  zoomRenderTimer: null,
};

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, 2500);
}

function loadBookmarks() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.bookmarks) || '[]');
    if (Array.isArray(raw)) {
      state.bookmarks = new Set(raw.filter((n) => Number.isInteger(n) && n >= 1));
    }
  } catch {
    state.bookmarks = new Set();
  }
}

function saveBookmarks() {
  try {
    localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify([...state.bookmarks].sort((a, b) => a - b)));
  } catch {
    // ignore
  }
}

function getInitialPageFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = parseInt(params.get('page') || '', 10);
  if (Number.isFinite(raw) && raw >= 1) return raw;
  return null;
}

function syncUrlPage(pageNum) {
  try {
    const url = new URL(window.location.href);
    if (pageNum <= 1) {
      url.searchParams.delete('page');
    } else {
      url.searchParams.set('page', String(pageNum));
    }
    window.history.replaceState({}, '', url);
  } catch {
    // ignore
  }
  try {
    localStorage.setItem(STORAGE_KEYS.lastPage, String(pageNum));
  } catch {
    // ignore
  }
}

function computeBookDimensions() {
  const rect = bookViewportEl.getBoundingClientRect();
  const availW = Math.max(280, rect.width - 20);
  const availH = Math.max(360, rect.height - 16);
  const isPortrait = state.forceSinglePage || window.innerWidth < 860 || availW < availH * 1.05;

  let pageW;
  let pageH;

  if (isPortrait) {
    pageH = availH;
    pageW = pageH * state.pageAspect;
    if (pageW > availW) {
      pageW = availW;
      pageH = pageW / state.pageAspect;
    }
  } else {
    pageH = availH;
    pageW = pageH * state.pageAspect;
    if (pageW * 2 > availW) {
      pageW = availW / 2;
      pageH = pageW / state.pageAspect;
    }
  }

  return {
    width: Math.floor(Math.max(240, pageW)),
    height: Math.floor(Math.max(340, pageH)),
    isPortrait,
  };
}

async function renderPdfPage(pageNum, qualityBoost = 1) {
  if (!state.pdfDoc || pageNum < 1 || pageNum > state.totalPages) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const desiredHeight = Math.round(
    Math.max(880, Math.min(2200, window.innerHeight * dpr * 1.15 * qualityBoost))
  );

  const prevHeight = state.renderedScale.get(pageNum) || 0;
  if (prevHeight >= desiredHeight * 0.94 || state.renderingPages.has(pageNum)) return;

  const pageEl = state.pageElements[pageNum - 1];
  if (!pageEl) return;

  const canvas = pageEl.querySelector('canvas');
  if (!canvas) return;

  state.renderingPages.add(pageNum);
  try {
    const page = await state.pdfDoc.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = desiredHeight / baseViewport.height;
    const viewport = page.getViewport({ scale });

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    state.renderedScale.set(pageNum, desiredHeight);
    pageEl.classList.add('is-rendered');
  } catch (err) {
    console.error(`Lỗi render trang ${pageNum}:`, err);
  } finally {
    state.renderingPages.delete(pageNum);
  }
}

async function renderAroundPage(centerPage, qualityBoost = 1) {
  const priority = [
    centerPage,
    centerPage + 1,
    centerPage - 1,
    centerPage + 2,
    centerPage + 3,
    centerPage - 2,
  ].filter((p) => p >= 1 && p <= state.totalPages);

  for (const p of priority) {
    await renderPdfPage(p, p === centerPage || p === centerPage + 1 ? qualityBoost : 1);
  }
}

function scheduleBackgroundPreload() {
  let nextPage = 1;
  const step = async () => {
    while (nextPage <= state.totalPages && state.renderedScale.has(nextPage)) {
      nextPage++;
    }
    if (nextPage > state.totalPages) return;

    await renderPdfPage(nextPage, 1);
    nextPage++;

    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(() => step(), { timeout: 1200 });
    } else {
      setTimeout(step, 180);
    }
  };
  setTimeout(step, 800);
}

function createBookDom() {
  flipbookContainerEl.innerHTML = '';
  state.pageElements = [];
  state.renderedScale.clear();
  state.renderingPages.clear();

  for (let i = 1; i <= state.totalPages; i++) {
    const pageEl = document.createElement('div');
    pageEl.className = 'book-page';
    if (i === 1 || i === state.totalPages) {
      pageEl.dataset.density = 'hard';
      pageEl.classList.add('is-cover');
    } else {
      pageEl.dataset.density = 'soft';
    }

    const canvas = document.createElement('canvas');
    const placeholder = document.createElement('div');
    placeholder.className = 'page-placeholder';
    placeholder.innerHTML = `<span>Trang ${i}</span>`;

    pageEl.appendChild(canvas);
    pageEl.appendChild(placeholder);
    flipbookContainerEl.appendChild(pageEl);
    state.pageElements.push(pageEl);
  }
}

function initPageFlip(targetPage = 1) {
  if (state.pageFlip) {
    try {
      state.pageFlip.destroy();
    } catch {
      // ignore
    }
    state.pageFlip = null;
  }

  createBookDom();

  const { width, height, isPortrait } = computeBookDimensions();
  state.isPortraitMode = isPortrait;
  btnLayoutMode.classList.toggle('is-active', state.forceSinglePage);

  const startIndex = Math.max(0, Math.min(state.totalPages - 1, targetPage - 1));

  state.pageFlip = new PageFlip(flipbookContainerEl, {
    width,
    height,
    size: 'fixed',
    minWidth: 220,
    maxWidth: 1150,
    minHeight: 310,
    maxHeight: 1550,
    maxShadowOpacity: 0.45,
    showCover: true,
    usePortrait: isPortrait,
    mobileScrollSupport: false,
    flippingTime: 620,
    startPage: startIndex,
    drawShadow: true,
    autoSize: false,
    swipeDistance: 28,
    clickEventForward: true,
  });

  state.pageFlip.loadFromHTML(state.pageElements);

  state.pageFlip.on('flip', (e) => {
    const pageNum = Number(e.data) + 1;
    state.currentPage = pageNum;
    if (state.soundEnabled) {
      playPageFlipSound();
    }
    if (voiceReader.speaking) {
      voiceReader.stop();
    }
    updatePageUi(pageNum);
    renderAroundPage(pageNum, state.zoom >= 1.5 ? 1.6 : 1);
  });

  state.currentPage = startIndex + 1;
  updatePageUi(state.currentPage);
  renderAroundPage(state.currentPage);
  scheduleBackgroundPreload();
}

function updateBookStackEdges(pageNum) {
  const showSpreadStacks = !state.isPortraitMode && pageNum > 1 && pageNum < state.totalPages;
  bookFrameEl.classList.toggle('has-left-stack', showSpreadStacks && pageNum > 2);
  bookFrameEl.classList.toggle('has-right-stack', showSpreadStacks && pageNum < state.totalPages - 1);
}

function updatePageUi(pageNum) {
  pageInputEl.value = String(pageNum);
  pageSliderEl.value = String(pageNum);
  pageTotalEl.textContent = String(state.totalPages);

  const pct = Math.max(1, Math.min(100, Math.round((pageNum / Math.max(1, state.totalPages)) * 100)));
  readingPctEl.textContent = `${pct}%`;
  readingProgressFillEl.style.width = `${pct}%`;

  const isFirst = pageNum <= 1;
  const isLast = pageNum >= state.totalPages;

  btnFirst.disabled = isFirst;
  btnPrev.disabled = isFirst;
  navPrevSide.disabled = isFirst;

  btnNext.disabled = isLast;
  btnLast.disabled = isLast;
  navNextSide.disabled = isLast;

  updateBookStackEdges(pageNum);

  const section = getSectionForPage(pageNum);
  if (section) {
    sectionTitleEl.textContent = section.title;
  }

  // Bookmark button state
  const isMarked = state.bookmarks.has(pageNum);
  btnBookmark.classList.toggle('is-bookmarked', isMarked);
  btnBookmark.setAttribute('aria-pressed', String(isMarked));

  // Highlight active TOC item
  tocListEl.querySelectorAll('.toc-item').forEach((btn) => {
    const itemPage = Number(btn.dataset.page);
    btn.classList.toggle('is-active', Boolean(section && itemPage === section.page));
  });

  // Highlight active thumbnail
  thumbsGridEl.querySelectorAll('.thumb-card').forEach((card) => {
    const cardPage = Number(card.dataset.page);
    const isVisibleSpread =
      cardPage === pageNum ||
      (!state.isPortraitMode && pageNum > 1 && pageNum < state.totalPages && cardPage === pageNum + 1);
    card.classList.toggle('is-active', isVisibleSpread);
  });

  syncUrlPage(pageNum);
}

function goToPage(pageNum, animate = true) {
  if (!state.pageFlip) return;
  const clamped = Math.max(1, Math.min(state.totalPages, Math.round(pageNum)));
  const index = clamped - 1;
  renderAroundPage(clamped);

  if (animate) {
    state.pageFlip.flip(index);
  } else {
    state.pageFlip.turnToPage(index);
    state.currentPage = clamped;
    updatePageUi(clamped);
  }
}

/* ================= ZOOM & PAN + ULTRA-HD RE-RENDER ================= */
function applyZoomTransform() {
  zoomLayerEl.style.transform = `translate3d(${state.panX}px, ${state.panY}px, 0) scale(${state.zoom})`;
  zoomResetBtn.textContent = `${Math.round(state.zoom * 100)}%`;
  const zoomed = state.zoom > 1.01;
  bookViewportEl.classList.toggle('is-zoomed', zoomed);
  flipbookContainerEl.style.pointerEvents = zoomed ? 'none' : 'auto';
}

function setZoom(nextZoom) {
  const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(nextZoom * 100) / 100));
  state.zoom = clamped;
  if (state.zoom <= 1.01) {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
  }
  applyZoomTransform();

  // Re-render current visible pages at Ultra-HD sharpness when zoomed in
  if (state.zoom >= 1.45) {
    clearTimeout(state.zoomRenderTimer);
    state.zoomRenderTimer = setTimeout(() => {
      renderAroundPage(state.currentPage, 1.75);
    }, 220);
  }
}

bookViewportEl.addEventListener('pointerdown', (e) => {
  if (state.zoom <= 1.01) return;
  state.isPanning = true;
  state.panStartX = e.clientX - state.panX;
  state.panStartY = e.clientY - state.panY;
  bookViewportEl.classList.add('is-panning');
  bookViewportEl.setPointerCapture(e.pointerId);
});

bookViewportEl.addEventListener('pointermove', (e) => {
  if (!state.isPanning) return;
  state.panX = e.clientX - state.panStartX;
  state.panY = e.clientY - state.panStartY;
  applyZoomTransform();
});

function stopPanning() {
  if (!state.isPanning) return;
  state.isPanning = false;
  bookViewportEl.classList.remove('is-panning');
}

bookViewportEl.addEventListener('pointerup', stopPanning);
bookViewportEl.addEventListener('pointercancel', stopPanning);

bookViewportEl.addEventListener(
  'wheel',
  (e) => {
    if (!e.ctrlKey && state.zoom <= 1.01) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.16 : -0.16;
    setZoom(state.zoom + delta);
  },
  { passive: false }
);

/* ================= TOC, FULL-TEXT SEARCH & BOOKMARKS ================= */
function switchDrawerTab(tabName) {
  drawerTabs.forEach((t) => {
    const active = t.dataset.tab === tabName;
    t.classList.toggle('is-active', active);
    t.setAttribute('aria-selected', String(active));
  });

  Object.entries(drawerPanels).forEach(([key, el]) => {
    el.classList.toggle('is-active', key === tabName);
  });

  if (tabName === 'search') {
    setTimeout(() => fulltextSearchEl.focus(), 120);
    ensureSearchIndexed();
  } else if (tabName === 'bookmarks') {
    renderBookmarksList();
  }
}

drawerTabs.forEach((tab) => {
  tab.addEventListener('click', () => switchDrawerTab(tab.dataset.tab));
});

function buildToc(filterText = '') {
  const query = filterText.trim().toLowerCase();
  const filtered = TOC_ITEMS.filter(
    (item) =>
      !query ||
      item.title.toLowerCase().includes(query) ||
      String(item.page).includes(query) ||
      item.badge.toLowerCase().includes(query)
  );

  tocListEl.innerHTML = '';

  if (filtered.length === 0) {
    tocListEl.innerHTML = `<div class="toc-empty">Không tìm thấy bài viết phù hợp với “${filterText}”.</div>`;
    return;
  }

  let lastGroup = '';
  const currentSection = getSectionForPage(state.currentPage);

  for (const item of filtered) {
    if (item.group !== lastGroup) {
      lastGroup = item.group;
      const label = document.createElement('div');
      label.className = 'toc-group-label';
      label.textContent = item.group;
      tocListEl.appendChild(label);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toc-item';
    btn.dataset.page = String(item.page);
    if (currentSection && currentSection.page === item.page) {
      btn.classList.add('is-active');
    }

    btn.innerHTML = `
      <span class="toc-badge">${item.badge}</span>
      <span class="toc-title">${item.title}</span>
      <span class="toc-page">tr.${item.page}</span>
    `;

    btn.addEventListener('click', () => {
      closeAllOverlays();
      setZoom(1);
      goToPage(item.page, false);
    });

    tocListEl.appendChild(btn);
  }
}

async function ensureSearchIndexed() {
  if (!state.pdfDoc) return;
  if (searchIndex.indexedCount >= state.totalPages && state.totalPages > 0) return;

  searchStatusEl.textContent = `Đang lập chỉ mục văn bản (0/${state.totalPages} trang)...`;
  await searchIndex.buildIndex(state.pdfDoc, (done, total) => {
    if (done < total) {
      searchStatusEl.textContent = `Đang lập chỉ mục toàn văn (${done}/${total} trang)...`;
    } else if (fulltextSearchEl.value.trim().length < 2) {
      searchStatusEl.textContent = `Đã sẵn sàng tìm kiếm trên toàn bộ ${total} trang.`;
    }
  });

  if (fulltextSearchEl.value.trim().length >= 2) {
    runFullTextSearch(fulltextSearchEl.value);
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function runFullTextSearch(query) {
  const q = query.trim();
  searchResultsEl.innerHTML = '';

  if (q.length < 2) {
    searchStatusEl.textContent =
      searchIndex.indexedCount >= state.totalPages
        ? `Đã sẵn sàng tìm kiếm trên toàn bộ ${state.totalPages} trang.`
        : 'Nhập tối thiểu 2 ký tự để tìm trong toàn bộ Tập san.';
    return;
  }

  const hits = searchIndex.search(q);
  if (hits.length === 0) {
    searchStatusEl.textContent = `Không tìm thấy kết quả nào cho “${q}”.`;
    searchResultsEl.innerHTML = `<div class="toc-empty">Thử từ khóa ngắn gọn hơn (ví dụ: <strong>hạnh phúc</strong>, <strong>1022</strong>, <strong>đối thoại</strong>, <strong>Miếu Bà</strong>).</div>`;
    return;
  }

  searchStatusEl.textContent = `Tìm thấy ${hits.length} trang chứa từ khóa “${q}”.`;

  for (const hit of hits) {
    const sec = getSectionForPage(hit.page);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'search-result-card';
    card.innerHTML = `
      <div class="search-result-head">
        <span>Trang ${hit.page} • ${sec ? sec.badge : ''}</span>
        <span>${hit.count} kết quả</span>
      </div>
      <div class="search-result-snippet">
        ${escapeHtml(hit.prefix)}${escapeHtml(hit.before)}<mark>${escapeHtml(hit.match)}</mark>${escapeHtml(hit.after)}${escapeHtml(hit.suffix)}
      </div>
    `;
    card.addEventListener('click', () => {
      closeAllOverlays();
      setZoom(1);
      goToPage(hit.page, false);
      showToast(`Đã chuyển đến trang ${hit.page}`);
    });
    searchResultsEl.appendChild(card);
  }
}

function renderBookmarksList() {
  const sorted = [...state.bookmarks].sort((a, b) => a - b);
  bookmarkCountEl.textContent = String(sorted.length);
  bookmarksListEl.innerHTML = '';

  if (sorted.length === 0) {
    bookmarksListEl.innerHTML = `
      <div class="toc-empty">
        Chưa có trang nào được đánh dấu.<br />
        Nhấn biểu tượng <strong>Đánh dấu</strong> trên thanh trên cùng (hoặc phím <strong>B</strong>) để lưu lại trang yêu thích.
      </div>
    `;
    return;
  }

  for (const pageNum of sorted) {
    const sec = getSectionForPage(pageNum);
    const row = document.createElement('div');
    row.className = 'bookmark-row';
    row.innerHTML = `
      <button type="button" class="bookmark-go">
        <strong>Trang ${pageNum}</strong>
        <span>${sec ? sec.title : 'Tập san Thủ Dầu Một 2026'}</span>
      </button>
      <button type="button" class="bookmark-del" title="Bỏ đánh dấu" aria-label="Bỏ đánh dấu trang ${pageNum}">×</button>
    `;

    row.querySelector('.bookmark-go').addEventListener('click', () => {
      closeAllOverlays();
      setZoom(1);
      goToPage(pageNum, false);
    });

    row.querySelector('.bookmark-del').addEventListener('click', () => {
      state.bookmarks.delete(pageNum);
      saveBookmarks();
      renderBookmarksList();
      updatePageUi(state.currentPage);
      showToast(`Đã bỏ đánh dấu trang ${pageNum}`);
    });

    bookmarksListEl.appendChild(row);
  }
}

function toggleBookmarkCurrentPage() {
  const p = state.currentPage;
  if (state.bookmarks.has(p)) {
    state.bookmarks.delete(p);
    showToast(`Đã bỏ đánh dấu trang ${p}`);
  } else {
    state.bookmarks.add(p);
    showToast(`Đã đánh dấu trang ${p}`);
  }
  saveBookmarks();
  renderBookmarksList();
  updatePageUi(p);
}

/* ================= THUMBNAILS ================= */
async function renderThumb(pageNum, canvas) {
  if (!state.pdfDoc || state.renderedThumbs.has(pageNum)) return;
  state.renderedThumbs.add(pageNum);
  try {
    const page = await state.pdfDoc.getPage(pageNum);
    const base = page.getViewport({ scale: 1 });
    const scale = 220 / base.width;
    const viewport = page.getViewport({ scale });

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
  } catch {
    state.renderedThumbs.delete(pageNum);
  }
}

function buildThumbnails() {
  thumbsGridEl.innerHTML = '';
  thumbsSubtitleEl.textContent = `${state.totalPages} trang ấn phẩm`;

  if (state.thumbObserver) {
    state.thumbObserver.disconnect();
  }

  state.thumbObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const card = entry.target;
        const pageNum = Number(card.dataset.page);
        const canvas = card.querySelector('canvas');
        if (canvas) {
          renderThumb(pageNum, canvas);
        }
        state.thumbObserver.unobserve(card);
      }
    },
    { root: thumbsGridEl, rootMargin: '180px 0px' }
  );

  for (let i = 1; i <= state.totalPages; i++) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'thumb-card';
    card.dataset.page = String(i);

    const wrap = document.createElement('div');
    wrap.className = 'thumb-canvas-wrap';
    const canvas = document.createElement('canvas');
    wrap.appendChild(canvas);

    const label = document.createElement('span');
    label.className = 'thumb-label';
    label.textContent = i === 1 ? 'Bìa trước' : i === state.totalPages ? 'Bìa sau' : `Trang ${i}`;

    card.appendChild(wrap);
    card.appendChild(label);

    card.addEventListener('click', () => {
      closeAllOverlays();
      setZoom(1);
      goToPage(i, false);
    });

    thumbsGridEl.appendChild(card);
    state.thumbObserver.observe(card);
  }
}

/* ================= OVERLAYS (DRAWERS & MODALS) ================= */
function closeAllOverlays() {
  tocDrawerEl.classList.remove('is-open');
  tocDrawerEl.setAttribute('aria-hidden', 'true');
  thumbsDrawerEl.classList.remove('is-open');
  thumbsDrawerEl.setAttribute('aria-hidden', 'true');
  shareModalEl.hidden = true;
  shortcutsModalEl.hidden = true;
  drawerBackdropEl.classList.remove('is-open');
  setTimeout(() => {
    const anyOpen =
      tocDrawerEl.classList.contains('is-open') ||
      thumbsDrawerEl.classList.contains('is-open') ||
      !shareModalEl.hidden ||
      !shortcutsModalEl.hidden;
    if (!anyOpen) {
      drawerBackdropEl.hidden = true;
    }
  }, 240);
}

function openDrawer(drawerEl) {
  closeAllOverlays();
  drawerBackdropEl.hidden = false;
  requestAnimationFrame(() => {
    drawerBackdropEl.classList.add('is-open');
    drawerEl.classList.add('is-open');
    drawerEl.setAttribute('aria-hidden', 'false');
  });
}

function openModal(modalEl) {
  closeAllOverlays();
  drawerBackdropEl.hidden = false;
  modalEl.hidden = false;
  requestAnimationFrame(() => {
    drawerBackdropEl.classList.add('is-open');
  });
}

/* ================= TTS VOICE READER ================= */
async function playCurrentPageAudio(targetPage = state.currentPage) {
  if (!state.pdfDoc) return;
  try {
    await voiceReader.loadManifest();
    let fallbackText = '';
    if (!voiceReader.hasStudioAudio(targetPage)) {
      fallbackText = await searchIndex.ensurePageText(state.pdfDoc, targetPage);
    }
    const result = await voiceReader.playPage(targetPage, fallbackText);
    if (!result.ok) {
      showToast('Trang này chủ yếu là hình ảnh, không có đoạn văn bản để đọc.');
    }
  } catch {
    showToast('Không thể phát âm thanh cho trang này.');
  }
}

async function startOrStopTts() {
  if (voiceReader.speaking) {
    voiceReader.stop();
    showToast('Đã dừng đọc giọng nói');
    return;
  }

  if (!state.pdfDoc) return;
  showToast(`Đang mở giọng đọc miền Nam trang ${state.currentPage}...`);
  await playCurrentPageAudio(state.currentPage);
}

/* ================= SHARE & QR MODAL ================= */
async function openShareModal() {
  const shareUrl = window.location.href;
  const sec = getSectionForPage(state.currentPage);
  shareUrlInputEl.value = shareUrl;
  shareQrCaptionEl.textContent = `Trang ${state.currentPage} • ${sec ? sec.title : 'Tập san Thủ Dầu Một 2026'}`;
  btnNativeShare.hidden = typeof navigator.share !== 'function';

  openModal(shareModalEl);
  try {
    await renderShareQr(shareQrCanvas, shareUrl);
  } catch (err) {
    console.error('Lỗi tạo mã QR:', err);
  }
}

/* ================= AUTOPLAY & ZEN ================= */
function stopAutoplay() {
  if (state.autoplayTimer) {
    clearInterval(state.autoplayTimer);
    state.autoplayTimer = null;
  }
  btnAutoplay.classList.remove('is-active');
  btnAutoplay.setAttribute('aria-pressed', 'false');
}

function toggleAutoplay() {
  if (state.autoplayTimer) {
    stopAutoplay();
    showToast('Đã dừng tự động lật trang');
    return;
  }
  setZoom(1);
  btnAutoplay.classList.add('is-active');
  btnAutoplay.setAttribute('aria-pressed', 'true');
  showToast('Bật tự động lật trang (5 giây/lượt)');

  state.autoplayTimer = setInterval(() => {
    if (!state.pageFlip) return;
    if (state.currentPage >= state.totalPages) {
      stopAutoplay();
      showToast('Đã đọc đến bìa cuối Tập san');
      return;
    }
    state.pageFlip.flipNext();
  }, 5000);
}

function toggleZenMode() {
  const isZen = document.body.classList.toggle('is-zen');
  showToast(isZen ? 'Chế độ đọc tập trung • Nhấn Z để hiện lại thanh công cụ' : 'Đã hiện lại thanh công cụ');
  setTimeout(handleResize, 260);
}

/* ================= EVENT LISTENERS ================= */
btnFirst.addEventListener('click', () => {
  stopAutoplay();
  setZoom(1);
  goToPage(1, false);
});

btnLast.addEventListener('click', () => {
  stopAutoplay();
  setZoom(1);
  goToPage(state.totalPages, false);
});

function flipPrev() {
  stopAutoplay();
  setZoom(1);
  state.pageFlip?.flipPrev();
}

function flipNext() {
  stopAutoplay();
  setZoom(1);
  state.pageFlip?.flipNext();
}

btnPrev.addEventListener('click', flipPrev);
navPrevSide.addEventListener('click', flipPrev);
btnNext.addEventListener('click', flipNext);
navNextSide.addEventListener('click', flipNext);

pageInputEl.addEventListener('change', () => {
  const num = parseInt(pageInputEl.value, 10);
  if (Number.isFinite(num)) {
    stopAutoplay();
    setZoom(1);
    goToPage(num, false);
  } else {
    pageInputEl.value = String(state.currentPage);
  }
});

pageInputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') pageInputEl.blur();
});

pageSliderEl.addEventListener('input', () => {
  pageInputEl.value = pageSliderEl.value;
});

pageSliderEl.addEventListener('change', () => {
  const num = parseInt(pageSliderEl.value, 10);
  if (Number.isFinite(num)) {
    stopAutoplay();
    setZoom(1);
    goToPage(num, false);
  }
});

btnZoomIn.addEventListener('click', () => setZoom(state.zoom + ZOOM_STEP));
btnZoomOut.addEventListener('click', () => setZoom(state.zoom - ZOOM_STEP));
zoomResetBtn.addEventListener('click', () => setZoom(1));

btnLayoutMode.addEventListener('click', () => {
  state.forceSinglePage = !state.forceSinglePage;
  setZoom(1);
  initPageFlip(state.currentPage);
  showToast(state.forceSinglePage ? 'Chế độ xem 1 trang phóng lớn' : 'Chế độ mở đôi 2 trang');
});

btnSound.addEventListener('click', () => {
  state.soundEnabled = !state.soundEnabled;
  btnSound.classList.toggle('is-active', state.soundEnabled);
  btnSound.setAttribute('aria-pressed', String(state.soundEnabled));
  showToast(state.soundEnabled ? 'Đã bật âm thanh lật giấy' : 'Đã tắt âm thanh lật giấy');
});

btnAutoplay.addEventListener('click', toggleAutoplay);
btnBookmark.addEventListener('click', toggleBookmarkCurrentPage);
btnTts.addEventListener('click', startOrStopTts);

btnTtsPause.addEventListener('click', () => voiceReader.togglePause());
btnTtsStop.addEventListener('click', () => voiceReader.stop());
btnTtsRate.addEventListener('click', () => {
  ttsRateIdx = (ttsRateIdx + 1) % ttsRates.length;
  const nextRate = ttsRates[ttsRateIdx];
  voiceReader.setRate(nextRate);
  if (voiceReader.speaking && voiceReader.mode === 'speech') {
    voiceReader.stop();
    playCurrentPageAudio(state.currentPage);
  }
});

btnToc.addEventListener('click', () => {
  switchDrawerTab('toc');
  openDrawer(tocDrawerEl);
});

btnSearchOpen.addEventListener('click', () => {
  openDrawer(tocDrawerEl);
  switchDrawerTab('search');
});

btnCloseToc.addEventListener('click', closeAllOverlays);

btnThumbs.addEventListener('click', () => {
  openDrawer(thumbsDrawerEl);
  const activeThumb = thumbsGridEl.querySelector('.thumb-card.is-active');
  activeThumb?.scrollIntoView({ block: 'center', behavior: 'smooth' });
});

btnCloseThumbs.addEventListener('click', closeAllOverlays);
drawerBackdropEl.addEventListener('click', closeAllOverlays);

tocSearchEl.addEventListener('input', (e) => buildToc(e.target.value));
fulltextSearchEl.addEventListener('input', (e) => runFullTextSearch(e.target.value));

btnShare.addEventListener('click', openShareModal);
btnCloseShare.addEventListener('click', closeAllOverlays);

btnCopyUrl.addEventListener('click', async () => {
  const url = shareUrlInputEl.value;
  try {
    await navigator.clipboard.writeText(url);
    showToast(`Đã sao chép liên kết trang ${state.currentPage}`);
  } catch {
    shareUrlInputEl.select();
    showToast('Đã chọn đường dẫn để sao chép');
  }
});

btnDownloadQr.addEventListener('click', () => {
  downloadQrCanvas(shareQrCanvas, state.currentPage);
  showToast('Đã tải xuống hình ảnh mã QR');
});

btnNativeShare.addEventListener('click', async () => {
  if (typeof navigator.share !== 'function') return;
  try {
    await navigator.share({
      title: `Tập san Thủ Dầu Một 2026 – Trang ${state.currentPage}`,
      text: sectionTitleEl.textContent,
      url: window.location.href,
    });
  } catch {
    // user cancelled
  }
});

btnShortcuts.addEventListener('click', () => openModal(shortcutsModalEl));
btnCloseShortcuts.addEventListener('click', closeAllOverlays);

btnTheme.addEventListener('click', () => {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme') || 'light';
  const next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];
  html.setAttribute('data-theme', next);
  try {
    localStorage.setItem(STORAGE_KEYS.theme, next);
  } catch {
    // ignore
  }
  showToast(THEME_LABELS[next]);
});

btnZen.addEventListener('click', toggleZenMode);
btnExitZen.addEventListener('click', toggleZenMode);

btnFullscreen.addEventListener('click', async () => {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch {
    showToast('Trình duyệt không hỗ trợ chế độ toàn màn hình');
  }
});

document.addEventListener('fullscreenchange', () => {
  document.body.classList.toggle('is-fullscreen', Boolean(document.fullscreenElement));
  setTimeout(handleResize, 120);
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openDrawer(tocDrawerEl);
    switchDrawerTab('search');
    return;
  }

  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
    if (e.key === 'Escape') {
      e.target.blur();
      closeAllOverlays();
    }
    return;
  }

  switch (e.key) {
    case 'ArrowRight':
    case 'PageDown':
      e.preventDefault();
      flipNext();
      break;
    case 'ArrowLeft':
    case 'PageUp':
      e.preventDefault();
      flipPrev();
      break;
    case 'Home':
      e.preventDefault();
      goToPage(1, false);
      break;
    case 'End':
      e.preventDefault();
      goToPage(state.totalPages, false);
      break;
    case '+':
    case '=':
      e.preventDefault();
      setZoom(state.zoom + ZOOM_STEP);
      break;
    case '-':
      e.preventDefault();
      setZoom(state.zoom - ZOOM_STEP);
      break;
    case '0':
      e.preventDefault();
      setZoom(1);
      break;
    case '/':
      e.preventDefault();
      openDrawer(tocDrawerEl);
      switchDrawerTab('search');
      break;
    case 'm':
    case 'M':
      switchDrawerTab('toc');
      openDrawer(tocDrawerEl);
      break;
    case 'g':
    case 'G':
      openDrawer(thumbsDrawerEl);
      break;
    case 'b':
    case 'B':
      toggleBookmarkCurrentPage();
      break;
    case 'v':
    case 'V':
      startOrStopTts();
      break;
    case 'd':
    case 'D':
      btnLayoutMode.click();
      break;
    case 'z':
    case 'Z':
      toggleZenMode();
      break;
    case 'f':
    case 'F':
      btnFullscreen.click();
      break;
    case 't':
    case 'T':
      if (timelineView) timelineView.toggle();
      break;
    case '?':
      openModal(shortcutsModalEl);
      break;
    case 'Escape':
      if (timelineView && timelineView.isOpen) {
        timelineView.close();
        break;
      }
      closeAllOverlays();
      if (document.body.classList.contains('is-zen')) toggleZenMode();
      if (state.zoom > 1) setZoom(1);
      break;
  }
});

const timelineView = new TimelineView(timelineViewEl, {
  onClose: () => {
    if (btnTimeline) btnTimeline.classList.remove('is-active');
  },
  onShowToast: showToast,
});

if (btnTimeline) {
  btnTimeline.addEventListener('click', () => {
    closeAllOverlays();
    timelineView.toggle();
    btnTimeline.classList.toggle('is-active', timelineView.isOpen);
  });
}

function handleResize() {
  if (!state.pdfDoc) return;
  clearTimeout(state.resizeTimer);
  state.resizeTimer = setTimeout(() => {
    setZoom(1);
    initPageFlip(state.currentPage);
  }, 220);
}

window.addEventListener('resize', handleResize);

/* ================= BOOTSTRAP & PWA ================= */
function registerServiceWorker() {
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function checkResumeBanner(urlPage) {
  if (urlPage) return;
  try {
    const saved = parseInt(localStorage.getItem(STORAGE_KEYS.lastPage) || '1', 10);
    if (Number.isFinite(saved) && saved > 2 && saved <= state.totalPages) {
      resumeTextEl.textContent = `Tiếp tục đọc từ trang ${saved}?`;
      resumeBannerEl.hidden = false;
      btnResumeGo.onclick = () => {
        resumeBannerEl.hidden = true;
        goToPage(saved, false);
      };
      btnResumeDismiss.onclick = () => {
        resumeBannerEl.hidden = true;
      };
      setTimeout(() => {
        resumeBannerEl.hidden = true;
      }, 9000);
    }
  } catch {
    // ignore
  }
}

async function bootstrap() {
  registerServiceWorker();
  loadBookmarks();
  renderBookmarksList();

  try {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
    if (THEMES.includes(savedTheme)) {
      document.documentElement.setAttribute('data-theme', savedTheme);
    }
  } catch {
    // ignore
  }

  buildToc();

  try {
    const loadingTask = pdfjsLib.getDocument({
      url: PDF_URL,
      cMapPacked: true,
    });

    loadingTask.onProgress = ({ loaded, total }) => {
      if (total && total > 0) {
        const pct = Math.min(96, Math.max(8, Math.round((loaded / total) * 100)));
        loaderBarEl.style.width = `${pct}%`;
        loaderStatusEl.textContent = `Đang tải ấn phẩm... ${pct}%`;
      } else {
        const mb = (loaded / (1024 * 1024)).toFixed(1);
        loaderStatusEl.textContent = `Đang tải ấn phẩm (${mb} MB)...`;
      }
    };

    state.pdfDoc = await loadingTask.promise;
    state.totalPages = state.pdfDoc.numPages;

    loaderBarEl.style.width = '98%';
    loaderStatusEl.textContent = 'Đang dựng trang sách 3D...';

    const firstPage = await state.pdfDoc.getPage(1);
    const vp = firstPage.getViewport({ scale: 1 });
    state.pageAspect = vp.width / vp.height;

    pageInputEl.max = String(state.totalPages);
    pageSliderEl.max = String(state.totalPages);
    pageTotalEl.textContent = String(state.totalPages);

    const urlPage = getInitialPageFromUrl();
    const initialPage = Math.min(state.totalPages, urlPage || 1);

    buildThumbnails();
    initPageFlip(initialPage);
    await renderAroundPage(initialPage);

    loaderBarEl.style.width = '100%';
    loaderEl.classList.add('is-hidden');

    checkResumeBanner(urlPage);

    const viewParam = new URLSearchParams(window.location.search).get('view');
    if (viewParam === 'timeline' || window.location.hash === '#timeline') {
      timelineView.open();
      if (btnTimeline) btnTimeline.classList.add('is-active');
    }

    // Pre-index text quietly in background after initial paint
    setTimeout(() => {
      searchIndex.buildIndex(state.pdfDoc).catch(() => {});
    }, 2500);

    setTimeout(() => {
      gestureHintEl.classList.add('is-visible');
      setTimeout(() => gestureHintEl.classList.remove('is-visible'), 5200);
    }, 700);
  } catch (err) {
    console.error('Không thể tải PDF:', err);
    loaderStatusEl.textContent =
      'Không thể tải tệp PDF. Vui lòng kiểm tra kết nối mạng hoặc tải lại trang.';
    loaderBarEl.style.background = '#c62828';
  }
}

bootstrap();

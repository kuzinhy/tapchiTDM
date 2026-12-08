import './styles.css';
import { PageFlip } from 'page-flip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { TOC_ITEMS, getSectionForPage } from './toc.js';
import { playPageFlipSound } from './sound.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const PDF_URL = './tap-san-tdm-2026.pdf';
const MIN_ZOOM = 1;
const MAX_ZOOM = 2.4;
const ZOOM_STEP = 0.25;

// DOM references
const stageEl = document.getElementById('stage');
const bookViewportEl = document.getElementById('book-viewport');
const zoomLayerEl = document.getElementById('zoom-layer');
const flipbookContainerEl = document.getElementById('flipbook-container');
const loaderEl = document.getElementById('loader');
const loaderBarEl = document.getElementById('loader-bar');
const loaderStatusEl = document.getElementById('loader-status');
const sectionTitleEl = document.getElementById('section-title-text');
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
const btnSound = document.getElementById('btn-sound');
const btnAutoplay = document.getElementById('btn-autoplay');
const btnTheme = document.getElementById('btn-theme');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnShare = document.getElementById('btn-share');

const btnToc = document.getElementById('btn-toc');
const btnCloseToc = document.getElementById('btn-close-toc');
const tocDrawerEl = document.getElementById('toc-drawer');
const tocListEl = document.getElementById('toc-list');
const tocSearchEl = document.getElementById('toc-search');

const btnThumbs = document.getElementById('btn-thumbs');
const btnCloseThumbs = document.getElementById('btn-close-thumbs');
const thumbsDrawerEl = document.getElementById('thumbs-drawer');
const thumbsGridEl = document.getElementById('thumbs-grid');
const thumbsSubtitleEl = document.getElementById('thumbs-subtitle');
const drawerBackdropEl = document.getElementById('drawer-backdrop');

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
  renderedPages: new Set(),
  renderingPages: new Set(),
  renderedThumbs: new Set(),
  pageElements: [],
  thumbObserver: null,
  isPortraitMode: false,
  resizeTimer: null,
  toastTimer: null,
};

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, 2400);
}

function getInitialPageFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = parseInt(params.get('page') || '', 10);
  if (Number.isFinite(raw) && raw >= 1) return raw;
  return 1;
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
    // Ignore history API restrictions
  }
}

function computeBookDimensions() {
  const rect = bookViewportEl.getBoundingClientRect();
  const availW = Math.max(280, rect.width - 12);
  const availH = Math.max(360, rect.height - 12);
  const isPortrait = window.innerWidth < 860 || availW < availH * 1.05;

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

async function renderPdfPage(pageNum, force = false) {
  if (!state.pdfDoc || pageNum < 1 || pageNum > state.totalPages) return;
  if (!force && (state.renderedPages.has(pageNum) || state.renderingPages.has(pageNum))) return;

  const pageEl = state.pageElements[pageNum - 1];
  if (!pageEl) return;

  const canvas = pageEl.querySelector('canvas');
  if (!canvas) return;

  state.renderingPages.add(pageNum);
  try {
    const page = await state.pdfDoc.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetDisplayHeight = Math.max(820, Math.min(1350, window.innerHeight * dpr * 1.15));
    const scale = targetDisplayHeight / baseViewport.height;
    const viewport = page.getViewport({ scale });

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
    }).promise;

    state.renderedPages.add(pageNum);
    pageEl.classList.add('is-rendered');
  } catch (err) {
    console.error(`Lỗi render trang ${pageNum}:`, err);
  } finally {
    state.renderingPages.delete(pageNum);
  }
}

async function renderAroundPage(centerPage) {
  const priority = [
    centerPage,
    centerPage + 1,
    centerPage - 1,
    centerPage + 2,
    centerPage + 3,
    centerPage - 2,
  ].filter((p) => p >= 1 && p <= state.totalPages);

  for (const p of priority) {
    await renderPdfPage(p);
  }
}

function scheduleBackgroundPreload() {
  let nextPage = 1;
  const step = async () => {
    while (nextPage <= state.totalPages && (state.renderedPages.has(nextPage) || state.renderingPages.has(nextPage))) {
      nextPage++;
    }
    if (nextPage > state.totalPages) return;

    await renderPdfPage(nextPage);
    nextPage++;

    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(() => step(), { timeout: 1200 });
    } else {
      setTimeout(step, 180);
    }
  };

  setTimeout(step, 700);
}

function createBookDom() {
  flipbookContainerEl.innerHTML = '';
  state.pageElements = [];
  state.renderedPages.clear();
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
      // Ignore cleanup errors
    }
    state.pageFlip = null;
  }

  createBookDom();

  const { width, height, isPortrait } = computeBookDimensions();
  state.isPortraitMode = isPortrait;

  const startIndex = Math.max(0, Math.min(state.totalPages - 1, targetPage - 1));

  state.pageFlip = new PageFlip(flipbookContainerEl, {
    width,
    height,
    size: 'fixed',
    minWidth: 220,
    maxWidth: 1100,
    minHeight: 310,
    maxHeight: 1500,
    maxShadowOpacity: 0.45,
    showCover: true,
    usePortrait: isPortrait,
    mobileScrollSupport: false,
    flippingTime: 650,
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
    updatePageUi(pageNum);
    renderAroundPage(pageNum);
  });

  state.currentPage = startIndex + 1;
  updatePageUi(state.currentPage);
  renderAroundPage(state.currentPage);
  scheduleBackgroundPreload();
}

function updatePageUi(pageNum) {
  pageInputEl.value = String(pageNum);
  pageSliderEl.value = String(pageNum);
  pageTotalEl.textContent = String(state.totalPages);

  const isFirst = pageNum <= 1;
  const isLast = pageNum >= state.totalPages;

  btnFirst.disabled = isFirst;
  btnPrev.disabled = isFirst;
  navPrevSide.disabled = isFirst;

  btnNext.disabled = isLast;
  btnLast.disabled = isLast;
  navNextSide.disabled = isLast;

  const section = getSectionForPage(pageNum);
  if (section) {
    sectionTitleEl.textContent = section.title;
  }

  // Highlight active TOC item
  tocListEl.querySelectorAll('.toc-item').forEach((btn) => {
    const itemPage = Number(btn.dataset.page);
    btn.classList.toggle('is-active', section && itemPage === section.page);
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

/* ================= ZOOM & PAN ================= */
function applyZoomTransform() {
  zoomLayerEl.style.transform = `translate3d(${state.panX}px, ${state.panY}px, 0) scale(${state.zoom})`;
  zoomResetBtn.textContent = `${Math.round(state.zoom * 100)}%`;
  const zoomed = state.zoom > 1.01;
  bookViewportEl.classList.toggle('is-zoomed', zoomed);
  // Prevent accidental flips while panning in zoomed mode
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
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    setZoom(state.zoom + delta);
  },
  { passive: false }
);

/* ================= TOC & THUMBNAILS ================= */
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
      closeDrawers();
      setZoom(1);
      goToPage(item.page, false);
    });

    tocListEl.appendChild(btn);
  }
}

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
      closeDrawers();
      setZoom(1);
      goToPage(i, false);
    });

    thumbsGridEl.appendChild(card);
    state.thumbObserver.observe(card);
  }
}

/* ================= DRAWER MANAGEMENT ================= */
function openDrawer(drawerEl) {
  closeDrawers();
  drawerBackdropEl.hidden = false;
  requestAnimationFrame(() => {
    drawerBackdropEl.classList.add('is-open');
    drawerEl.classList.add('is-open');
    drawerEl.setAttribute('aria-hidden', 'false');
  });
}

function closeDrawers() {
  tocDrawerEl.classList.remove('is-open');
  tocDrawerEl.setAttribute('aria-hidden', 'true');
  thumbsDrawerEl.classList.remove('is-open');
  thumbsDrawerEl.setAttribute('aria-hidden', 'true');
  drawerBackdropEl.classList.remove('is-open');
  setTimeout(() => {
    if (!tocDrawerEl.classList.contains('is-open') && !thumbsDrawerEl.classList.contains('is-open')) {
      drawerBackdropEl.hidden = true;
    }
  }, 240);
}

/* ================= AUTOPLAY ================= */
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
  if (e.key === 'Enter') {
    pageInputEl.blur();
  }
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

btnSound.addEventListener('click', () => {
  state.soundEnabled = !state.soundEnabled;
  btnSound.classList.toggle('is-active', state.soundEnabled);
  btnSound.setAttribute('aria-pressed', String(state.soundEnabled));
  showToast(state.soundEnabled ? 'Đã bật âm thanh lật giấy' : 'Đã tắt âm thanh lật giấy');
});

btnAutoplay.addEventListener('click', toggleAutoplay);

btnToc.addEventListener('click', () => openDrawer(tocDrawerEl));
btnCloseToc.addEventListener('click', closeDrawers);
btnThumbs.addEventListener('click', () => {
  openDrawer(thumbsDrawerEl);
  const activeThumb = thumbsGridEl.querySelector('.thumb-card.is-active');
  activeThumb?.scrollIntoView({ block: 'center', behavior: 'smooth' });
});
btnCloseThumbs.addEventListener('click', closeDrawers);
drawerBackdropEl.addEventListener('click', closeDrawers);

tocSearchEl.addEventListener('input', (e) => {
  buildToc(e.target.value);
});

btnTheme.addEventListener('click', () => {
  const html = document.documentElement;
  const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  try {
    localStorage.setItem('tdm-flipbook-theme', next);
  } catch {
    // ignore
  }
});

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

btnShare.addEventListener('click', async () => {
  const shareUrl = window.location.href;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      showToast(`Đã sao chép liên kết trang ${state.currentPage}`);
      return;
    }
  } catch {
    // fallback below
  }
  showToast(`Liên kết trang ${state.currentPage}: ${shareUrl}`);
});

window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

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
    case 'm':
    case 'M':
      openDrawer(tocDrawerEl);
      break;
    case 'g':
    case 'G':
      openDrawer(thumbsDrawerEl);
      break;
    case 'f':
    case 'F':
      btnFullscreen.click();
      break;
    case 'Escape':
      closeDrawers();
      if (state.zoom > 1) setZoom(1);
      break;
  }
});

function handleResize() {
  if (!state.pdfDoc) return;
  clearTimeout(state.resizeTimer);
  state.resizeTimer = setTimeout(() => {
    setZoom(1);
    initPageFlip(state.currentPage);
  }, 220);
}

window.addEventListener('resize', handleResize);

/* ================= BOOTSTRAP ================= */
async function bootstrap() {
  try {
    const savedTheme = localStorage.getItem('tdm-flipbook-theme');
    if (savedTheme === 'dark' || savedTheme === 'light') {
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
    loaderStatusEl.textContent = 'Đang dựng trang sách...';

    const firstPage = await state.pdfDoc.getPage(1);
    const vp = firstPage.getViewport({ scale: 1 });
    state.pageAspect = vp.width / vp.height;

    pageInputEl.max = String(state.totalPages);
    pageSliderEl.max = String(state.totalPages);
    pageTotalEl.textContent = String(state.totalPages);

    const initialPage = Math.min(state.totalPages, getInitialPageFromUrl());
    buildThumbnails();
    initPageFlip(initialPage);

    await renderAroundPage(initialPage);

    loaderBarEl.style.width = '100%';
    loaderEl.classList.add('is-hidden');

    // Brief onboarding hint
    setTimeout(() => {
      gestureHintEl.classList.add('is-visible');
      setTimeout(() => gestureHintEl.classList.remove('is-visible'), 4600);
    }, 600);
  } catch (err) {
    console.error('Không thể tải PDF:', err);
    loaderStatusEl.textContent =
      'Không thể tải tệp PDF. Vui lòng kiểm tra kết nối mạng hoặc tải lại trang.';
    loaderBarEl.style.background = '#c62828';
  }
}

bootstrap();

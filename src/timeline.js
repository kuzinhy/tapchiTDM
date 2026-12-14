const DATA_URL = './data/timeline-2026.json';

const MONTH_NAMES = {
  1: 'Tháng 1',
  2: 'Tháng 2',
  3: 'Tháng 3',
  4: 'Tháng 4',
  5: 'Tháng 5',
  6: 'Tháng 6',
  7: 'Tháng 7',
  8: 'Tháng 8',
  9: 'Tháng 9',
  10: 'Tháng 10',
  11: 'Tháng 11',
  12: 'Tháng 12',
};

function stripAccents(str) {
  return String(str || '')
    .toLocaleLowerCase('vi-VN')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatNumber(n) {
  const num = Number(n || 0);
  if (num >= 1000) return `${(num / 1000).toFixed(1).replace('.0', '')}k`;
  return String(num);
}

export class TimelineView {
  constructor(rootEl, { onClose, onShowToast } = {}) {
    this.rootEl = rootEl;
    this.onClose = onClose;
    this.onShowToast = onShowToast;

    this.data = null;
    this.loading = false;
    this.isOpen = false;

    this.filters = {
      month: 'all', // 'all' or '2026-12'
      category: 'all', // 'all', 'featured', or category id
      query: '',
    };

    this.categoryMap = new Map();
    this._bound = false;
  }

  async open() {
    if (!this.rootEl) return;
    this.isOpen = true;
    this.rootEl.hidden = false;
    requestAnimationFrame(() => {
      this.rootEl.classList.add('is-open');
    });
    document.body.classList.add('is-timeline-open');

    if (!this.data && !this.loading) {
      await this.loadData();
    } else if (this.data) {
      this.renderFeed();
    }
  }

  close() {
    if (!this.rootEl || !this.isOpen) return;
    this.isOpen = false;
    this.rootEl.classList.remove('is-open');
    document.body.classList.remove('is-timeline-open');
    setTimeout(() => {
      if (!this.isOpen) this.rootEl.hidden = true;
    }, 240);
    if (typeof this.onClose === 'function') this.onClose();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  async loadData() {
    this.loading = true;
    const bodyEl = this.rootEl.querySelector('#tl-feed');
    if (bodyEl) {
      bodyEl.innerHTML = `
        <div class="tl-loading">
          <div class="tl-spinner"></div>
          <p>Đang tải Nhật ký hoạt động năm 2026...</p>
        </div>
      `;
    }

    try {
      const res = await fetch(DATA_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.data = await res.json();
      this.categoryMap.clear();
      for (const cat of this.data.categories || []) {
        this.categoryMap.set(cat.id, cat);
      }
      this.renderShell();
      this.bindEvents();
      this.renderFeed();
    } catch (err) {
      console.error('Lỗi tải dữ liệu Timeline:', err);
      if (bodyEl) {
        bodyEl.innerHTML = `
          <div class="tl-empty">
            <p>Không thể tải dữ liệu Nhật ký 2026. Vui lòng thử tải lại trang.</p>
          </div>
        `;
      }
    } finally {
      this.loading = false;
    }
  }

  renderShell() {
    if (!this.data) return;
    const { meta, categories, monthCounts } = this.data;

    // Update hero stats
    const statCurated = this.rootEl.querySelector('#tl-stat-curated');
    const statFeatured = this.rootEl.querySelector('#tl-stat-featured');
    const statRaw = this.rootEl.querySelector('#tl-stat-raw');
    const dateRangeEl = this.rootEl.querySelector('#tl-date-range');

    if (statCurated) statCurated.textContent = String(meta.curatedCount || 0);
    if (statFeatured) statFeatured.textContent = String(meta.featuredCount || 0);
    if (statRaw) statRaw.textContent = String(meta.rawScrapedCount || 0);
    if (dateRangeEl && meta.dateFrom && meta.dateTo) {
      const fmt = (d) => d.split('-').reverse().join('/');
      dateRangeEl.textContent = `Tổng hợp từ ${meta.rawScrapedCount} bài đăng thực tế (${fmt(meta.dateFrom)} – ${fmt(meta.dateTo)}) • Lọc tự động tin lặp`;
    }

    // Month pills (12 down to 1, showing covered months active and missing months subtle)
    const monthBar = this.rootEl.querySelector('#tl-month-pills');
    if (monthBar) {
      const covered = new Set(meta.coveredMonths || []);
      let html = `<button type="button" class="tl-pill is-active" data-month="all">Tất cả <span>${meta.curatedCount}</span></button>`;
      for (let m = 12; m >= 1; m--) {
        const key = `2026-${String(m).padStart(2, '0')}`;
        const count = monthCounts[key] || 0;
        if (covered.has(m) && count > 0) {
          html += `<button type="button" class="tl-pill" data-month="${key}">T${m} <span>${count}</span></button>`;
        } else {
          html += `<button type="button" class="tl-pill is-muted" data-month="${key}" disabled title="Chưa nhập dữ liệu Tháng ${m}/2026">T${m}</button>`;
        }
      }
      monthBar.innerHTML = html;
    }

    // Category pills
    const catBar = this.rootEl.querySelector('#tl-category-pills');
    if (catBar) {
      let html = `
        <button type="button" class="tl-chip is-active" data-cat="all">Tất cả lĩnh vực</button>
        <button type="button" class="tl-chip tl-chip-featured" data-cat="featured">★ Dấu ấn nổi bật (${meta.featuredCount})</button>
      `;
      for (const cat of categories || []) {
        html += `
          <button type="button" class="tl-chip" data-cat="${escapeHtml(cat.id)}">
            <span class="tl-dot" style="background:${escapeHtml(cat.color)}"></span>
            ${escapeHtml(cat.label)} (${cat.count})
          </button>
        `;
      }
      catBar.innerHTML = html;
    }
  }

  bindEvents() {
    if (this._bound) return;
    this._bound = true;

    const btnBack = this.rootEl.querySelector('#btn-tl-back');
    if (btnBack) btnBack.addEventListener('click', () => this.close());

    const monthBar = this.rootEl.querySelector('#tl-month-pills');
    if (monthBar) {
      monthBar.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-month]');
        if (!btn || btn.disabled) return;
        this.filters.month = btn.dataset.month;
        monthBar.querySelectorAll('.tl-pill').forEach((b) => b.classList.toggle('is-active', b === btn));
        this.renderFeed();
      });
    }

    const catBar = this.rootEl.querySelector('#tl-category-pills');
    if (catBar) {
      catBar.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-cat]');
        if (!btn) return;
        this.filters.category = btn.dataset.cat;
        catBar.querySelectorAll('.tl-chip').forEach((b) => b.classList.toggle('is-active', b === btn));
        this.renderFeed();
      });
    }

    const searchInput = this.rootEl.querySelector('#tl-search-input');
    const clearBtn = this.rootEl.querySelector('#tl-search-clear');
    let timer = null;
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        clearTimeout(timer);
        if (clearBtn) clearBtn.hidden = !searchInput.value;
        timer = setTimeout(() => {
          this.filters.query = searchInput.value.trim();
          this.renderFeed();
        }, 160);
      });
    }
    if (clearBtn && searchInput) {
      clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearBtn.hidden = true;
        this.filters.query = '';
        this.renderFeed();
        searchInput.focus();
      });
    }
  }

  getFilteredItems() {
    if (!this.data || !Array.isArray(this.data.items)) return [];
    const { month, category, query } = this.filters;
    const normQ = query ? stripAccents(query) : '';

    return this.data.items.filter((item) => {
      if (month !== 'all' && item.month !== month) return false;
      if (category === 'featured' && !item.featured) return false;
      if (category !== 'all' && category !== 'featured' && item.category !== category) return false;
      if (normQ) {
        const hay = stripAccents(`${item.title} ${item.summary} ${item.displayDate}`);
        if (!hay.includes(normQ)) return false;
      }
      return true;
    });
  }

  renderFeed() {
    const feedEl = this.rootEl.querySelector('#tl-feed');
    const countEl = this.rootEl.querySelector('#tl-result-count');
    if (!feedEl) return;

    const items = this.getFilteredItems();
    if (countEl) {
      countEl.textContent = `Hiển thị ${items.length} hoạt động`;
    }

    if (items.length === 0) {
      feedEl.innerHTML = `
        <div class="tl-empty">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="40" height="40">
            <circle cx="11" cy="11" r="7.5" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <p>Không tìm thấy hoạt động nào phù hợp với bộ lọc hiện tại.</p>
          <button type="button" class="secondary-btn" id="tl-reset-filters">Đặt lại bộ lọc</button>
        </div>
      `;
      const resetBtn = feedEl.querySelector('#tl-reset-filters');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => this.resetFilters());
      }
      return;
    }

    // Group by month
    const groups = new Map();
    for (const item of items) {
      if (!groups.has(item.month)) groups.set(item.month, []);
      groups.get(item.month).push(item);
    }

    let html = '';
    for (const [monthKey, list] of groups.entries()) {
      const mNum = list[0]?.monthNum || Number(monthKey.split('-')[1]);
      const monthLabel = `${MONTH_NAMES[mNum] || monthKey} / 2026`;

      html += `
        <section class="tl-month-group" data-month-group="${escapeHtml(monthKey)}">
          <div class="tl-month-header">
            <div class="tl-month-badge">
              <span class="tl-month-dot"></span>
              <h3>${escapeHtml(monthLabel)}</h3>
            </div>
            <span class="tl-month-count">${list.length} hoạt động</span>
          </div>
          <div class="tl-cards-grid">
            ${list.map((item) => this.renderCard(item)).join('')}
          </div>
        </section>
      `;
    }

    feedEl.innerHTML = html;
  }

  renderCard(item) {
    const cat = this.categoryMap.get(item.category) || { label: 'Hoạt động', color: '#1565c0' };
    const mediaHtml = item.image
      ? `
        <div class="tl-card-media">
          <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" decoding="async" />
          <div class="tl-card-date-pill">${escapeHtml(item.displayDate)}</div>
          ${item.featured ? '<span class="tl-featured-badge">★ Nổi bật</span>' : ''}
          ${item.isVideo ? '<span class="tl-video-badge">▶ Video</span>' : ''}
        </div>
      `
      : `
        <div class="tl-card-media tl-card-media-empty">
          <div class="tl-card-date-pill">${escapeHtml(item.displayDate)}</div>
          ${item.featured ? '<span class="tl-featured-badge">★ Nổi bật</span>' : ''}
        </div>
      `;

    const hasSummary = item.summary && item.summary !== item.title;

    return `
      <article class="tl-card ${item.featured ? 'is-featured' : ''}">
        ${mediaHtml}
        <div class="tl-card-body">
          <div class="tl-card-meta">
            <span class="tl-cat-tag" style="--cat-color:${escapeHtml(cat.color)}">
              <span class="tl-dot" style="background:${escapeHtml(cat.color)}"></span>
              ${escapeHtml(cat.label)}
            </span>
          </div>
          <h4 class="tl-card-title">${escapeHtml(item.title)}</h4>
          ${hasSummary ? `<p class="tl-card-summary">${escapeHtml(item.summary)}</p>` : ''}
          <div class="tl-card-footer">
            <div class="tl-card-stats" aria-label="Tương tác bài viết">
              <span title="Lượt thích">👍 ${formatNumber(item.likes)}</span>
              ${item.shares > 0 ? `<span title="Lượt chia sẻ">↗ ${formatNumber(item.shares)}</span>` : ''}
            </div>
            <a
              class="tl-fb-link"
              href="${escapeHtml(item.url)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              Xem bài gốc
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            </a>
          </div>
        </div>
      </article>
    `;
  }

  resetFilters() {
    this.filters = { month: 'all', category: 'all', query: '' };
    const searchInput = this.rootEl.querySelector('#tl-search-input');
    const clearBtn = this.rootEl.querySelector('#tl-search-clear');
    if (searchInput) searchInput.value = '';
    if (clearBtn) clearBtn.hidden = true;
    this.rootEl.querySelectorAll('#tl-month-pills .tl-pill').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.month === 'all');
    });
    this.rootEl.querySelectorAll('#tl-category-pills .tl-chip').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.cat === 'all');
    });
    this.renderFeed();
  }
}

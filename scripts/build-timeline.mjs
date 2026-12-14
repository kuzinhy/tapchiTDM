import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DATA_PATH = path.join(ROOT, 'public', 'data', 'timeline-2026.json');
const OUT_IMG_DIR = path.join(ROOT, 'public', 'timeline-images');

const DEFAULT_INPUT =
  process.argv[2] ||
  'C:\\Users\\nguye\\.gemini\\antigravity\\brain\\c87b2edf-384e-4e64-b22f-210f057aa8d2\\scratch\\fb_posts_2026_raw.json';

const MAX_PER_MONTH = 26;

const CATEGORIES = [
  {
    id: 'an-sinh',
    label: 'An sinh & Nghĩa tình',
    color: '#d97706',
    keywords: [
      'san sẻ yêu thương', 'nghĩa tình', 'trao quà', 'tặng quà', 'học bổng',
      'hộ nghèo', 'cận nghèo', 'hoàn cảnh khó khăn', 'đại đoàn kết', 'người cao tuổi',
      'khám sức khỏe', 'tư vấn sức khỏe', 'y tế', 'bảo hiểm y tế', 'thiện nguyện',
      'lớp học tình thương', 'ủng hộ', 'hiến máu', 'chăm lo', 'trung thu', 'suất ăn',
      'tương thân tương ái', 'đồng bào', 'bão lũ', 'thương binh', 'liệt sĩ',
      'gia đình chính sách', 'trẻ em', 'học sinh có hoàn cảnh', 'an sinh', 'nhà tình thương',
      'hạt gạo', 'bác sĩ', 'bệnh nhân', 'tiêm chủng', 'sốt xuất huyết'
    ],
  },
  {
    id: 'van-hoa-the-thao',
    label: 'Văn hóa – Giáo dục – Thể thao',
    color: '#7c3aed',
    keywords: [
      'pháo hoa', 'văn nghệ', 'nghệ thuật', 'ngày văn hóa', 'lễ hội', 'rằm tháng giêng',
      'khai giảng', 'năm học mới', 'trường học', 'trường thpt', 'trường thcs', 'trường tiểu học',
      'mầm non', 'giáo dục', 'giáo viên', 'nhà giáo', 'thể thao', 'thể dục',
      'bóng đá', 'chung kết', 'cổ động viên', 'võ cổ truyền', 'cầu lông', 'chạy bộ',
      'phố đi bộ', 'văn hóa', 'hội thi', 'triển lãm', 'du lịch', 'di tích', 'bản sắc',
      'trăng rằm', 'thành phố học tập', 'sách', 'khuyến học', 'thiếu nhi', 'đêm hội'
    ],
  },
  {
    id: 'do-thi-moi-truong',
    label: 'Đô thị – Môi trường – Số hóa',
    color: '#059669',
    keywords: [
      'vệ sinh môi trường', 'môi trường', 'cây xanh', 'đường hoa', 'tuyến hẻm', 'chủ nhật xanh',
      'thứ bảy văn minh', 'rác thải', 'phân loại rác', 'chỉnh trang', 'mỹ quan đô thị',
      'đường sắt đô thị', 'thu hồi đất', 'quy hoạch', 'hạ tầng', 'ngập úng', 'thoát nước',
      'chuyển đổi số', 'mã qr', 'tin giả', '1022', 'công nghệ số', 'dịch vụ công',
      'trực tuyến', 'thủ dầu một số', 'kinh tế', 'ngân sách', 'doanh nghiệp', 'hộ kinh doanh',
      'thuế', 'cấp phép', 'xây dựng đô thị', 'công viên', 'nước sạch', 'điện lực', 'số hóa'
    ],
  },
  {
    id: 'quoc-phong-an-ninh',
    label: 'Quốc phòng – An ninh – Dân vận',
    color: '#1d4ed8',
    keywords: [
      'công an', 'quân sự', 'chqs', 'dân quân', 'nhập ngũ', 'nghĩa vụ quân sự',
      'tuyển quân', 'sơ tuyển', 'khám nghĩa vụ', 'diễn tập', 'quốc phòng', 'an ninh',
      'trật tự', 'ma túy', 'không ma túy', 'pccc', 'phòng cháy', 'chữa cháy',
      'an toàn giao thông', 'tuần tra', 'tội phạm', 'lừa đảo', 'dân vận', 'quân dân',
      'công binh', 'cảnh sát', 'cứu nạn', 'cứu hộ', 'bảo vệ tổ quốc'
    ],
  },
  {
    id: 'xay-dung-dang',
    label: 'Xây dựng Đảng & Chính quyền',
    color: '#c62828',
    keywords: [
      'đảng ủy', 'đảng bộ', 'chi bộ', 'đảng viên', 'kết nạp đảng', 'huy hiệu đảng',
      'bầu cử', 'trưởng khu phố', 'hđnd', 'hội đồng nhân dân', 'cử tri', 'đối thoại',
      'tiếp công dân', 'học tập và làm theo', 'hồ chí minh', 'tư tưởng', 'sắp xếp khu phố',
      'cải cách hành chính', 'hành chính công', 'nghị quyết', 'đại hội',
      'tuyên giáo', 'kiểm tra giám sát', 'tiếp xúc cử tri', 'ứng cử', 'tổ chức đảng'
    ],
  },
];

function toVnDate(isoStr) {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return null;
  const vn = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const yyyy = vn.getUTCFullYear();
  const mm = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vn.getUTCDate()).padStart(2, '0');
  return {
    date: `${yyyy}-${mm}-${dd}`,
    month: `${yyyy}-${mm}`,
    monthNum: vn.getUTCMonth() + 1,
    dayNum: vn.getUTCDate(),
    displayDate: `${dd}/${mm}/${yyyy}`,
    year: yyyy,
  };
}

function getBestImageUrl(post) {
  if (!Array.isArray(post.media)) return null;
  for (const m of post.media) {
    if (m?.image?.uri) return m.image.uri;
    if (m?.photo_image?.uri) return m.photo_image.uri;
    if (m?.thumbnail) return m.thumbnail;
    if (m?.preferred_thumbnail?.image?.uri) return m.preferred_thumbnail.image.uri;
    if (m?.thumbnailImage?.uri) return m.thumbnailImage.uri;
  }
  return null;
}

function stripLeadingEmojiAndPunct(str) {
  return str
    .replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F\u200D\s✨🔥🔴🛑📢📌🗳️🌟👉▶️🔹🔸⭐🎉🎊💐🏆❤️💙💚💛💜🖤🤍🧡⚡✅☑️❗‼️📍🗓️⏰🔔📰📻🎥📷🎬•–—-]+/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function removeHashtags(str) {
  return str
    .replace(/(^|\s)#[\p{L}\p{N}_-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeAllCaps(line) {
  const letters = line.replace(/[^\p{L}]/gu, '');
  if (letters.length < 12) return line;
  const upperCount = [...letters].filter((ch) => ch === ch.toUpperCase() && ch !== ch.toLowerCase()).length;
  if (upperCount / letters.length < 0.78) return line;
  const lower = line.toLocaleLowerCase('vi-VN');
  let result = lower.charAt(0).toLocaleUpperCase('vi-VN') + lower.slice(1);
  const keepCaps = [
    [/\bthủ dầu một\b/gi, 'Thủ Dầu Một'],
    [/\bđất thủ\b/gi, 'Đất Thủ'],
    [/\bthành phố hồ chí minh\b/gi, 'Thành phố Hồ Chí Minh'],
    [/\btp\.?\s*hcm\b/gi, 'TP.HCM'],
    [/\btphcm\b/gi, 'TP.HCM'],
    [/\bviệt nam\b/gi, 'Việt Nam'],
    [/\bthái lan\b/gi, 'Thái Lan'],
    [/\bhồ chí minh\b/gi, 'Hồ Chí Minh'],
    [/\bđảng ủy\b/gi, 'Đảng ủy'],
    [/\bđảng bộ\b/gi, 'Đảng bộ'],
    [/\bđảng\b/gi, 'Đảng'],
    [/\bubnd\b/gi, 'UBND'],
    [/\bhđnd\b/gi, 'HĐND'],
    [/\bmttq\b/gi, 'MTTQ'],
    [/\bchqs\b/gi, 'CHQS'],
    [/\bpccc\b/gi, 'PCCC'],
    [/\bthpt\b/gi, 'THPT'],
    [/\bthcs\b/gi, 'THCS'],
    [/\basean\b/gi, 'ASEAN'],
    [/\bnhân dân\b/gi, 'Nhân dân'],
    [/\btrực tiếp\b/gi, 'Trực tiếp'],
    [/\bngày văn hóa việt nam\b/gi, 'Ngày Văn hóa Việt Nam'],
    [/\bbác hồ\b/gi, 'Bác Hồ'],
    [/\bqr\b/gi, 'QR'],
  ];
  for (const [re, rep] of keepCaps) {
    result = result.replace(re, rep);
  }
  return result;
}

function extractTitleAndSummary(rawText) {
  const cleanLines = rawText
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => stripLeadingEmojiAndPunct(l))
    .map((l) => removeHashtags(l))
    .filter((l) => l.length > 0)
    .filter((l) => !/^(nguồn|ảnh|video|clip|thực hiện|bài và ảnh|xem thêm|link|chi tiết tại)\s*[:：]/i.test(l))
    .filter((l) => !/^https?:\/\//i.test(l));

  if (cleanLines.length === 0) return { title: '', summary: '' };

  let title = cleanLines[0];
  if (title.length > 135) {
    const firstSentence = title.match(/^(.{35,135}?)[.!?…](?:\s|$)/);
    if (firstSentence) {
      title = firstSentence[1].trim();
    } else {
      title = title.slice(0, 128).replace(/\s+\S*$/, '') + '…';
    }
  }
  title = normalizeAllCaps(title).replace(/[.:;,\s]+$/, '');

  const bodyLines = cleanLines.slice(1);
  let body = bodyLines.join(' ').replace(/\s+/g, ' ').trim();
  if (!body && cleanLines[0].length > title.length + 15) {
    body = cleanLines[0].slice(title.length).replace(/^[\s.:;–—-]+/, '').trim();
  }

  let summary = '';
  if (body) {
    const sentences = body.split(/(?<=[.!?])\s+/).filter((s) => s.length > 12);
    for (const s of sentences) {
      if ((summary + ' ' + s).trim().length <= 265) {
        summary = (summary + ' ' + s).trim();
      } else {
        break;
      }
    }
    if (!summary) {
      summary = body.length > 240 ? body.slice(0, 235).replace(/\s+\S*$/, '') + '…' : body;
    }
  } else {
    summary = title;
  }

  return { title, summary };
}

function classifyCategory(title, body) {
  const tLower = title.toLocaleLowerCase('vi-VN');
  const bLower = body.toLocaleLowerCase('vi-VN');
  let best = CATEGORIES[CATEGORIES.length - 1];
  let bestScore = 0;
  for (const cat of CATEGORIES) {
    let score = 0;
    for (const kw of cat.keywords) {
      if (tLower.includes(kw)) score += kw.length > 9 ? 9 : 6;
      else if (bLower.includes(kw)) score += kw.length > 9 ? 3 : 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = cat;
    }
  }
  return best.id;
}

function normalizeKey(str) {
  return str
    .toLocaleLowerCase('vi-VN')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 48);
}

async function downloadImage(url, destPath) {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return false;
    const ct = res.headers.get('content-type') || '';
    if (!ct.startsWith('image/')) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1500) return false;
    fs.writeFileSync(destPath, buf);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  if (!fs.existsSync(DEFAULT_INPUT)) {
    console.error('Input file not found:', DEFAULT_INPUT);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(DEFAULT_INPUT, 'utf8'));
  fs.mkdirSync(path.dirname(OUT_DATA_PATH), { recursive: true });
  fs.mkdirSync(OUT_IMG_DIR, { recursive: true });

  const candidates = [];
  const seenUrls = new Set();
  const seenDayTitle = new Set();
  let filteredRadio = 0;
  let filteredShort = 0;

  for (const post of raw) {
    const url = post.url || post.topLevelUrl || '';
    if (!url || seenUrls.has(url)) continue;

    const rawText = (post.text || '').trim();
    if (/CHƯƠNG TRÌNH PHÁT THANH/i.test(rawText)) {
      filteredRadio++;
      continue;
    }
    if (rawText.length < 45) {
      filteredShort++;
      continue;
    }

    const vn = toVnDate(post.time || (post.timestamp ? new Date(post.timestamp * 1000).toISOString() : ''));
    if (!vn || vn.year !== 2026) continue;

    const { title, summary } = extractTitleAndSummary(rawText);
    if (!title || title.length < 14) {
      filteredShort++;
      continue;
    }

    const dedupeKey = `${vn.date}|${normalizeKey(title)}`;
    if (seenDayTitle.has(dedupeKey)) continue;
    seenDayTitle.add(dedupeKey);
    seenUrls.add(url);

    const likes = Number(post.likes || post.reactionLikeCount || 0);
    const shares = Number(post.shares || 0);
    const comments = Number(post.comments || 0);
    const engagement = likes + comments * 2 + shares * 3;
    const imgUrl = getBestImageUrl(post);
    const category = classifyCategory(title, `${summary} ${rawText.slice(0, 600)}`);
    const id = String(post.postId || post.facebookId || `${vn.date}-${candidates.length}`);

    candidates.push({
      id,
      date: vn.date,
      month: vn.month,
      monthNum: vn.monthNum,
      dayNum: vn.dayNum,
      displayDate: vn.displayDate,
      title,
      summary,
      category,
      url,
      likes,
      shares,
      comments,
      engagement,
      isVideo: Boolean(post.isVideo),
      rawImgUrl: imgUrl,
      textLen: rawText.length,
    });
  }

  // Group by month and select top MAX_PER_MONTH per month (preserving chronological variety + top engagement)
  const byMonth = new Map();
  for (const item of candidates) {
    if (!byMonth.has(item.month)) byMonth.set(item.month, []);
    byMonth.get(item.month).push(item);
  }

  const selected = [];
  for (const [month, list] of [...byMonth.entries()].sort((a, b) => b[0].localeCompare(a[0]))) {
    // Score: engagement + has image bonus + richer text bonus
    const ranked = [...list].sort((a, b) => {
      const sa = a.engagement + (a.rawImgUrl ? 12 : 0) + Math.min(a.textLen / 80, 10);
      const sb = b.engagement + (b.rawImgUrl ? 12 : 0) + Math.min(b.textLen / 80, 10);
      return sb - sa;
    });
    const picked = ranked.slice(0, MAX_PER_MONTH);
    // Mark top 3 per month (or engagement >= 180) as featured
    picked.forEach((item, idx) => {
      item.featured = idx < 3 || item.engagement >= 200;
    });
    selected.push(...picked);
  }

  // Sort final timeline newest-first
  selected.sort((a, b) => b.date.localeCompare(a.date) || b.engagement - a.engagement);

  // Download images concurrently (batch of 10)
  let imgOk = 0;
  let imgFail = 0;
  const BATCH = 10;
  for (let i = 0; i < selected.length; i += BATCH) {
    const chunk = selected.slice(i, i + BATCH);
    await Promise.all(
      chunk.map(async (item) => {
        const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '');
        const fileName = `${safeId}.jpg`;
        const destPath = path.join(OUT_IMG_DIR, fileName);
        if (fs.existsSync(destPath) && fs.statSync(destPath).size > 1500) {
          item.image = `./timeline-images/${fileName}`;
          imgOk++;
          return;
        }
        if (item.rawImgUrl) {
          const ok = await downloadImage(item.rawImgUrl, destPath);
          if (ok) {
            item.image = `./timeline-images/${fileName}`;
            imgOk++;
            return;
          }
        }
        item.image = null;
        imgFail++;
      })
    );
  }

  // Clean output items
  const items = selected.map(({ rawImgUrl, textLen, ...rest }) => rest);

  // Month summary (1..12)
  const monthCounts = {};
  const categoryCounts = {};
  for (const it of items) {
    monthCounts[it.month] = (monthCounts[it.month] || 0) + 1;
    categoryCounts[it.category] = (categoryCounts[it.category] || 0) + 1;
  }

  const output = {
    meta: {
      sourceName: 'Fanpage Đất Thủ quê hương tôi',
      sourceUrl: 'https://www.facebook.com/datthuquehuongtoi',
      updatedAt: '2026-12-14',
      dateFrom: items[items.length - 1]?.date || '2026-08-10',
      dateTo: items[0]?.date || '2026-12-14',
      rawScrapedCount: raw.length,
      filteredRadioCount: filteredRadio,
      curatedCount: items.length,
      featuredCount: items.filter((i) => i.featured).length,
      coveredMonths: [...new Set(items.map((i) => i.monthNum))].sort((a, b) => a - b),
    },
    categories: CATEGORIES.map(({ id, label, color }) => ({
      id,
      label,
      color,
      count: categoryCounts[id] || 0,
    })),
    monthCounts,
    items,
  };

  fs.writeFileSync(OUT_DATA_PATH, JSON.stringify(output, null, 2), 'utf8');
  console.log('TIMELINE_BUILT:', JSON.stringify({
    raw: raw.length,
    filteredRadio,
    filteredShort,
    candidates: candidates.length,
    curated: items.length,
    featured: output.meta.featuredCount,
    imgOk,
    imgFail,
    monthCounts,
    categoryCounts,
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

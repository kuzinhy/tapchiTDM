export const TOC_ITEMS = [
  {
    page: 1,
    badge: 'Bìa',
    title: 'Bìa trước – Tập san Thủ Dầu Một – Dấu ấn năm 2026',
    group: 'Mở đầu',
  },
  {
    page: 2,
    badge: '02',
    title: 'Mục lục',
    group: 'Mở đầu',
  },
  {
    page: 3,
    badge: '03',
    title: 'Lời ngỏ',
    group: 'Mở đầu',
  },
  {
    page: 4,
    badge: '01',
    title: 'Xây dựng phường hạnh phúc từ những việc làm vì nhân dân',
    group: 'Nội dung chính',
  },
  {
    page: 9,
    badge: '02',
    title: 'Củng cố tổ chức đảng, nâng cao năng lực lãnh đạo từ cơ sở',
    group: 'Nội dung chính',
  },
  {
    page: 13,
    badge: '03',
    title: 'Ngày hội của niềm tin và trách nhiệm',
    group: 'Nội dung chính',
  },
  {
    page: 16,
    badge: '04',
    title: 'Đối thoại số – từ lắng nghe đến hành động vì nhân dân',
    group: 'Nội dung chính',
  },
  {
    page: 19,
    badge: '05',
    title: 'Phát huy nguồn lực ngân sách cho phát triển địa phương',
    group: 'Nội dung chính',
  },
  {
    page: 21,
    badge: '06',
    title: 'Để người dân thấy gần hơn với chính quyền',
    group: 'Nội dung chính',
  },
  {
    page: 23,
    badge: '07',
    title: 'Đất Thủ – Lan tỏa sức sống văn hóa, thể thao',
    group: 'Nội dung chính',
  },
  {
    page: 30,
    badge: '08',
    title: 'Học tập và làm theo Bác từ trách nhiệm lãnh đạo đến hiệu quả phục vụ nhân dân',
    group: 'Nội dung chính',
  },
  {
    page: 35,
    badge: '09',
    title: '“Lễ hội miễn phí” – Nét đẹp nghĩa tình Đất Thủ',
    group: 'Nội dung chính',
  },
  {
    page: 39,
    badge: '10',
    title: 'San sẻ yêu thương – Nghĩa tình Đất Thủ',
    group: 'Nội dung chính',
  },
  {
    page: 41,
    badge: '11',
    title: 'Chăm lo trường lớp, vun đắp tương lai',
    group: 'Nội dung chính',
  },
  {
    page: 43,
    badge: '12',
    title: 'Sống vui – Sống khỏe – Sống hạnh phúc',
    group: 'Nội dung chính',
  },
  {
    page: 45,
    badge: '13',
    title: 'Dân vận khéo từ những việc gần dân',
    group: 'Nội dung chính',
  },
  {
    page: 47,
    badge: '14',
    title: 'Từ những tuyến hẻm nở hoa đến khát vọng phường hạnh phúc',
    group: 'Nội dung chính',
  },
  {
    page: 50,
    badge: '15',
    title: 'Chung sức xây dựng địa bàn không ma túy',
    group: 'Nội dung chính',
  },
  {
    page: 53,
    badge: '16',
    title: 'Vững quốc phòng, giữ bình yên từ cơ sở',
    group: 'Nội dung chính',
  },
  {
    page: 57,
    badge: '57',
    title: 'Lời cảm ơn',
    group: 'Kết thúc',
  },
  {
    page: 58,
    badge: 'Bìa',
    title: 'Bìa sau – Ban Biên tập & Thông tin phát hành',
    group: 'Kết thúc',
  },
];

export function getSectionForPage(pageNum) {
  let current = TOC_ITEMS[0];
  for (const item of TOC_ITEMS) {
    if (item.page <= pageNum) {
      current = item;
    } else {
      break;
    }
  }
  return current;
}

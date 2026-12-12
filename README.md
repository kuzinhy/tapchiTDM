# Tập san Thủ Dầu Một – Dấu ấn năm 2026 (Sách lật trang điện tử)

Website đọc sách lật trang điện tử (Digital Flipbook) giới thiệu ấn phẩm **Tập san “Thủ Dầu Một – Dấu ấn năm 2026”** của **Ban Chấp hành Đảng bộ Phường Thủ Dầu Một** (52 trang).

**Xem trực tuyến:** https://kuzinhy.github.io/tapchiTDM/

## Điểm nổi bật về giao diện & công nghệ

- **Giao diện hiện đại (Liquid Glass + Ambient Lighting):** 3 không gian đọc **Sáng xanh thanh lịch • Giấy ấm dịu mắt (Sepia) • Đêm sâu tập trung (Dark)**, thanh tiến độ đọc siêu mảnh, hiệu ứng chồng trang giấy 3D hai bên rìa sách và chế độ đọc tập trung **Zen Mode** (`Z`).
- **Hiệu ứng lật trang chân thực (`StPageFlip` + `PDF.js`):** Bìa cứng, trang mềm, đổ bóng gáy sách, tự động nâng độ nét **Ultra-HD** khi phóng to (`>= 150%`), chuyển đổi linh hoạt giữa **2 trang mở đôi** và **1 trang phóng lớn** (`D`).
- **Tìm kiếm toàn văn trong 52 trang PDF (`Ctrl+K` hoặc `/`):** Lập chỉ mục văn bản trực tiếp trên trình duyệt, hỗ trợ tìm tiếng Việt có dấu và không dấu, hiển thị đoạn trích ngữ cảnh và nhảy thẳng tới trang chứa từ khóa.
- **Nghe đọc trang bằng giọng nói (`V`):** Ứng dụng Web Speech API tiếng Việt (`vi-VN`), cho phép tạm dừng/tiếp tục và chỉnh tốc độ đọc (`0.85x / 1.0x / 1.25x`).
- **Chia sẻ thông minh & Mã QR tức thì:** Tự động sinh mã QR cho đúng trang đang mở (`?page=N`), hỗ trợ tải ảnh QR `.png` và chia sẻ nhanh qua Web Share API trên điện thoại.
- **Đánh dấu trang (`B`) & Ghi nhớ vị trí đọc:** Lưu các trang yêu thích và tự động gợi ý tiếp tục đọc ở trang đang xem dở.
- **Cài đặt như ứng dụng (PWA):** Hỗ trợ `manifest.webmanifest` và Service Worker để thêm vào màn hình chính điện thoại.

## Chạy cục bộ

```bash
npm install
npm run dev
```

## Đóng gói Production

```bash
npm run build
npm run preview
```

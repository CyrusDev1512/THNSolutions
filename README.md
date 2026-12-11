# THN Solutions — bản demo

Bản giao diện độc lập. Mở từ tệp thì chạy hoàn toàn bằng **dữ liệu giả**, không có backend. Bản trên Cloudflare (`cloud/`) đọc số thật qua một Worker và hiển thị dưới tên thay thế.

- Mở nhanh: nhấp đúp `THN-Solutions-demo.html` (một file, chạy thẳng trong trình duyệt).
- Chạy để sửa: `npm ci` rồi `npx vite` → http://127.0.0.1:4220
- Đóng gói lại file HTML:
  `OUT_DIR=dist-single npx vite build --config scripts/vite.single.config.ts && python scripts/pack.py dist-single THN-Solutions-demo.html`

Cấu trúc:
- `src/demo/` — server giả chặn mọi lời gọi `/api` (org.ts: công ty, Team, nhân sự giả; erp-*.ts, crm-*.ts: dữ liệu từng màn; location.ts: chạy được từ file://).
- `src/theme/thn.css` — theme tối "Signal room": nền xanh đen, một màu nhấn xanh chanh (đang tự động chạy), nền có các đường luồng tín hiệu mờ (`thn-traces.svg`).
- `public/brand/thn-logo.svg` — logo: luồng 3 nút, nút cuối sáng.

Mọi thay đổi khi bấm thử chỉ giữ trong bộ nhớ; tải lại trang là về dữ liệu ban đầu.

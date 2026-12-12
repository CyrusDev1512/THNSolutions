# THN Kho

Theo dõi tồn kho gộp từ nhiều shop Pancake POS. Kho chỉ đọc POS (GET) và không ghi gì lên POS.

Các màn: Tồn kho, Đơn hàng, Xuất nhập, Đối soát hàng, Cảnh báo sắp hết, Nối POS.

## Chạy trên máy

Cần Node.js 22.13 trở lên.

```
cd kho
npm install
copy config.example.json config.json   # sửa danh sách Team và người dùng
npm start                              # mở http://127.0.0.1:4321/
```

- `config.json` gồm danh sách Team và người được mở trang:
  - `owner` xem và sửa mọi Team.
  - `leader` nối POS cho Team của mình.
  - `staff` chỉ xem.
- Khóa POS nhập trên trang. Mỗi shop lưu riêng một tệp trong `data/keys/`.
- Kho chỉ nghe ở 127.0.0.1, nên chỉ máy đang chạy mở được trang.
- `npm run snapshot -- --data data --out dist`: xuất bản chụp tĩnh (trang + JSON) cho nơi không chạy được Node. Bản chụp không mang tên, số điện thoại hay địa chỉ khách.
- `npm test`: chạy bộ test.

`data/`, `dist/` và `config.json` không được đưa lên git.

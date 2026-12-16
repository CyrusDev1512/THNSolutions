# THN — chuyển Worker sang tài khoản Cloudflare khác (handoff cho Cline / AI coding)

Tài liệu này dành cho người hoặc AI (Cline, Cursor, Claude Code…) nhận việc deploy THN lên **một tài khoản Cloudflare mới**,
ví dụ khi tài khoản cũ hết hạn mức D1 miễn phí (5 triệu dòng đọc/ngày, 100.000 dòng ghi/ngày; tính lại 00:00 UTC = 07:00 giờ VN).

## 0. Bạn đang có gì

| Tệp | Lấy ở đâu | Chứa gì |
|---|---|---|
| `thn-worker.zip` | `https://<worker cũ>/handoff/thn-worker.zip` (cần đăng nhập) | Toàn bộ mã đã commit: Worker ở `THN-Solutions/cloud/`, nguồn trang ở `THN-Solutions/src/`, trang đã build ở `cloud/public/index.html`, và tệp này. |
| `thn-handoff-YYYYMMDD-HHMM.json` | `https://<worker cũ>/api/handoff` (cần đăng nhập; đọc từ KV nên vẫn tải được khi D1 hết lượt) | `config`: mọi bảng cấu hình D1 (Team, nhân sự, bí danh, tài khoản QC, shop POS, page, khóa đã mã hóa, luật Tự động) và trạng thái cron. `live`: số liệu cuối cùng đã dựng. |
| Các secret | **Chủ sở hữu tự đưa**, qua kênh riêng. Không bao giờ có trong zip, trong gói JSON, trong Git hay trong chat. | Xem bước 3. |

Gói **không** chứa đơn POS và chi phí quảng cáo: Worker mới tự đọc lại từ POS, Facebook và Google (bước 6).

## 1. Chuẩn bị máy

- Node.js 20 trở lên, Python 3 (chỉ để build lại zip).
- Giải nén `thn-worker.zip`, rồi:

```
cd THN-Solutions/cloud
npm install
npx wrangler login          # đăng nhập TÀI KHOẢN CLOUDFLARE MỚI
```

## 2. Tạo D1 và KV trên tài khoản mới

```
npx wrangler d1 create thn-demo
npx wrangler kv namespace create thn-live
```

Sửa `cloud/wrangler.toml`:
- `[[d1_databases]]`: `database_id` = id vừa tạo (giữ `binding = "DB"`, `database_name = "thn-demo"`).
- `[[kv_namespaces]]`: `id` và `preview_id` = id KV vừa tạo (giữ `binding = "LIVE"`).

Tạo bảng:

```
npx wrangler d1 execute thn-demo --remote --file schema.sql
```

(`schema.sql` đã gồm mọi cột của `migrate-20261214-*.sql`; không chạy lại các tệp migrate.)

## 3. Đặt secret (chủ sở hữu làm, hoặc đưa giá trị qua kênh riêng)

```
npx wrangler secret put SEAL_KEY       # PHẢI y hệt khóa cũ, nếu không các khóa trong conn_key không mở được
npx wrangler secret put FB_TOKENS      # JSON { "<team id>": ["token", …] }
npx wrangler secret put GOOGLE_CREDS   # JSON { "<team id>": { mcc, key } }
npx wrangler secret put POS_KEYS       # JSON [{ team_id, shop_id, api_key }]
npx wrangler secret put SYNC_KEY       # chuỗi ngẫu nhiên bất kỳ, dùng cho /api/sync
npx wrangler secret put LOGIN_USER
npx wrangler secret put LOGIN_PASS
```

Trên máy chủ sở hữu, các giá trị nằm ở `cloud/secrets/` (thư mục bị Git bỏ qua); `cloud/secrets/remote.json` dùng được với
`npx wrangler secret bulk secrets/remote.json`. **AI không được in, dán vào chat hay commit các giá trị này.**

## 4. Nạp cấu hình từ gói

```
node restore_handoff.mjs ../../thn-handoff-YYYYMMDD-HHMM.json     # ghi restore.sql và live.json
npx wrangler d1 execute thn-demo --remote --file restore.sql
npx wrangler kv key put live --path live.json --binding LIVE --remote   # để trang có số ngay khi chưa đọc xong
```

`restore.sql` chỉ có vài nghìn dòng, xa giới hạn ghi. Nó đặt lại con trỏ POS về ngày 1 của tháng để cron đọc lại đơn tháng này.
Xóa `restore.sql` và `live.json` sau khi nạp (có tên Team, page, id tài khoản).

## 5. Deploy

```
npm run deploy        # tsc + test + build lại zip handoff + wrangler deploy
```

Địa chỉ mới là `https://thn-automation.<tên subdomain của tài khoản mới>.workers.dev`. Các cron (POS mỗi phút, quảng cáo mỗi
2 phút, dựng số mỗi 10 phút) tự chạy sau vài phút.

## 6. Đọc lại đơn và chi phí

- **POS**: tự đọc từ đầu tháng. Mỗi tháng có thể hơn 100.000 đơn, nên có thể mất 1–2 ngày vì giới hạn 100.000 dòng ghi/ngày.
  Đừng nạp lại hai lần trong một ngày.
- **Facebook / Google**: chạy một lần lượt đọc bù từ đầu tháng:

```
curl -X POST -H "x-sync-key: <SYNC_KEY>" "https://<worker mới>/api/sync?lane=ads&from=YYYY-MM-01&drain=1"
```

## 7. Kiểm

1. Mở địa chỉ mới, đăng nhập, xem Báo cáo / Quảng cáo / Quản lý đơn hàng có số.
2. `https://<worker mới>/api/live` trả 200 (sau khi đăng nhập).
3. Trên Windows: `irm https://<worker mới>/kiem.ps1 -UserAgent THN | iex` đối chiếu với Facebook, Google, POS.
4. Đo mức đọc D1 (không tốn lượt đọc): `npx wrangler d1 insights thn-demo --sort-by reads --timePeriod 1d`. Một ngày bình thường
   phải dưới 5 triệu dòng; nếu có truy vấn đọc hàng chục nghìn dòng mỗi lần, xem `EXPLAIN QUERY PLAN` trước.

## 8. Sau khi chuyển

- Chỉ để **một** tài khoản chạy cron. Tắt Worker cũ (`npx wrangler delete` trên tài khoản cũ, hoặc xóa trigger) để không gọi
  POS / Facebook / Google hai lần.
- Không tạo nhiều tài khoản miễn phí chỉ để cộng dồn hạn mức: có thể trái điều khoản Cloudflare. Nếu cần nhiều hơn, dùng gói
  Workers Paid hoặc giảm lượt đọc.

## Lưu ý cho AI

- Khi D1 hết lượt, Worker trả `503 {"error":"d1_limit","detail":…,"reset_at":…}` (xem `src/fail.ts`), không phải 500.
- `/api/live` lúc đó trả số cuối từ KV với `"stale"`; trang hiện dải "Đang xem số liệu lúc …".
- Mọi lượt đọc đi qua `src/snapshot.ts` (`orSnap`): D1 trước, D1 hết lượt thì đọc bản lưu KV (`live`, `kiem`, `snap`;
  `config` là bản đầy đủ cho gói này). Cấu hình vào KV mỗi 3 giờ và sau mỗi lần sửa, số liệu mỗi 10 phút.
- Thử chế độ hết lượt trên máy: `npx wrangler dev --local --var OPEN:1 --var D1_LIMIT_TEST:1` (mọi câu D1 báo lỗi 7500;
  chỉ có tác dụng cùng `OPEN:1`, không bao giờ đặt trên bản thật). Chạy một lần bản thường với `--test-scheduled` và gọi
  `/__scheduled?cron=*/10+*+*+*+*` trước để KV cục bộ có bản lưu.
- Đừng đổi tên cột thành `value` hay `key` trong câu dùng `json_each` mà không đặt bí danh (`json_each(?) j`, `j.value`):
  lỗi này từng làm mỗi lượt ghi đơn POS quét cả bảng (17 triệu dòng đọc/ngày).

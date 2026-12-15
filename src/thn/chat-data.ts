// @ts-nocheck
// Sample answers of the Tổng quan chat: ERP (whose screens are sample too) and the page off the Worker. The live
// CRM answers are counted in chat-live.ts. Sample figures, the same ones the sample screens show.
// An answer: src = the sources Copilot read ([source key, what it read]), lead = the short answer where
// [**4 yêu cầu**](rq) links a figure to citation rq, cites = the records behind each figure (contract in sources.ts),
// blocks = what backs it up, acts = sources to open, next = questions to ask after. Block kinds are drawn by chat.ts.

const D7 = ['09/12', '10/12', '11/12', '12/12', '13/12', '14/12', '15/12']
const D9 = ['07/12', '08/12', ...D7]

const ALERTS = { kind: 'alerts', items: [
  { t: 'bad', h: 'Hoàng Gia Huy', v: '%CPQC 31,2%', d: 'Vượt ngưỡng 30% ba ngày liền, chi 4,1 tr hôm nay', at: '10:30', ask: 'Vì sao CPQC của Huy cao?' },
  { t: 'bad', h: 'Tạ Quỳnh Anh', v: 'Ngừng chạy', d: 'Không có chi phí 2 ngày, 3 tài khoản đứng', at: '09:00' },
  { t: 'warn', h: 'Token Facebook Thái Lan', v: 'Hết hạn 18/12', d: '8 tài khoản đang dùng token này', at: '08:00', ask: 'Kết nối ra sao?' },
] }

// Citations: the records behind each linked figure. On the real app the server sends these with the answer.
const REQ = [
  ['YC-0205', 'Quảng cáo Facebook tuần 2, Việt Nam', '185 tr', 'CEO duyệt', ['Hạn ngày mai', 'bad']],
  ['YC-0211', 'Thuê KOC review, Malaysia', '24 tr', 'CEO duyệt', ['Còn 2 ngày', 'warn']],
  ['YC-0212', 'Hợp đồng thuê văn phòng 2027', 'Không có', 'Nhân sự kiểm tra', ['Còn 3 ngày', '']],
  ['YC-0202', '3 màn hình 27 inch, Thái Lan', '12,6 tr', 'Trưởng bộ phận mua', ['Còn 4 ngày', '']]]
const CAL = [['Giao ban đầu tuần', '09:00', 'Phòng họp lớn', ['Đã xong', '']], ['Gặp đối tác GiaoNhanh', '10:30', 'Online', ['Đang diễn ra', 'ok']],
  ['Duyệt mẫu quảng cáo tháng 1', '14:00', 'Phòng họp nhỏ', ['Sắp tới', '']], ['Chốt bảng công tuần', '16:30', 'Phòng họp lớn', ['Sắp tới', '']]]
const LATE = [['Đối soát COD tháng 11 với đơn vị vận chuyển', 'Lâm Ngọc Trâm', 'Văn phòng', ['Trễ 2 ngày', 'bad']], ['Duyệt mẫu quảng cáo tháng 1', 'Lý Bảo Ngọc', 'Thái Lan', ['Trễ 1 ngày', 'warn']],
  ['Kiểm lại 3 tài khoản Google đang tắt', 'Lý Bảo Ngọc', 'Thái Lan', ['Trễ 1 ngày', 'warn']], ['Gọi lại đối tác GiaoNhanh về phí tuyến Malaysia', 'Lý Bảo Ngọc', 'Thái Lan', ['Trễ 1 ngày', 'warn']],
  ['Cập nhật bảng mã Ads cho người mới', 'Võ Thị Mai', 'Việt Nam 1', ['Trễ 1 ngày', 'warn']]]
const OFF = [['Võ Thị Mai', 'Việt Nam 1', 'Phép năm', '15/12 đến 16/12', ['Đã duyệt', 'ok']], ['Lý Bảo Ngọc', 'Thái Lan', 'Phép năm', '15/12 đến 16/12', ['Đã duyệt', 'ok']],
  ['Phan Hải Yến', 'Malaysia', 'Phép năm', 'Cả ngày 15/12', ['Đã duyệt', 'ok']]]
const LATE3 = [['Lý Bảo Ngọc', 'Thái Lan', '4', '92,0%'], ['Ngô Minh Tú', 'Thái Lan', '3', '94,0%'], ['Trần Hữu Phát', 'Thái Lan', '3', '94,0%'], ['Võ Thị Mai', 'Việt Nam 1', '3', '94,0%']]
const CPQC = [['Hoàng Gia Huy', 'Việt Nam 1', '4,1 tr', '13,1 tr', ['31,2%', 'bad']], ['Ngô Phương Linh', 'Thái Lan', '2,6 tr', '9,2 tr', ['28,3%', 'warn']],
  ['Phan Hải Yến', 'Malaysia', '1,9 tr', '7,3 tr', ['26,0%', '']], ['Lý Bảo Ngọc', 'Thái Lan', '2,2 tr', '8,6 tr', ['25,6%', '']],
  ['Võ Thị Mai', 'Việt Nam 1', '2,9 tr', '11,4 tr', ['25,4%', '']], ['Đặng Quốc Bảo', 'Việt Nam 2', '2,5 tr', '11,7 tr', ['21,4%', '']]]
const TOP5 = [['Đặng Quốc Bảo', 'Việt Nam 2', '45,9 tr', '214,6 tr', ['21,4%', '']], ['Võ Thị Mai', 'Việt Nam 1', '43,7 tr', '181,9 tr', ['24,0%', '']],
  ['Hoàng Gia Huy', 'Việt Nam 1', '52,5 tr', '168,3 tr', ['31,2%', 'bad']], ['Lý Bảo Ngọc', 'Thái Lan', '39,1 tr', '152,0 tr', ['25,7%', '']],
  ['Phan Hải Yến', 'Malaysia', '36,4 tr', '139,4 tr', ['26,1%', '']]]
const HUY_ACC = [['VN-HUY03-FB3', 'Hoàng Gia Huy', '1,9 tr', ['Tăng ngân sách 11/12', 'bad']], ['VN-HUY03-FB1', 'Hoàng Gia Huy', '1,0 tr', ['Ổn', 'ok']], ['VN-HUY03-FB2', 'Hoàng Gia Huy', '0,7 tr', ['Ổn', 'ok']]]
const TL_ACC = ['01', '02', '03', '04', '05', '06', '07', '08'].map((k, i) => ['FB-TL-' + k, ['Ngô Phương Linh', 'Lý Bảo Ngọc', 'Ngô Minh Tú', 'Trần Hữu Phát'][i % 4], ['1,2 tr', '0,9 tr', '1,4 tr', '0,8 tr'][i % 4], ['Token hết hạn 18/12', 'warn']])
const ORD = [['#12873', 'Collagen C+', '10:44', '389.000 đ', ['Mới', '']], ['#12872', 'Trà Thảo Mộc T7', '10:43', '520.000 đ', ['Mới', '']],
  ['#12870', 'Serum Sáng Da A1', '10:41', '450.000 đ', ['Đã báo', 'ok']], ['#12868', 'Collagen C+', '10:40', '778.000 đ', ['Đã báo', 'ok']],
  ['#12866', 'POS Shop Hà Nội', '10:38', '610.000 đ', ['Đã báo', 'ok']], ['#12865', 'Trà Thảo Mộc T7', '10:37', '520.000 đ', ['Đã báo', 'ok']]]
const C = {
  reqs: { src: 'erp.requests', q: { state: 'open' }, title: '4 yêu cầu chờ duyệt, tổng 221,6 tr', total: 4, rows: REQ },
  r205: { src: 'erp.requests', q: { id: 'YC-0205' }, title: 'YC-0205, quảng cáo Facebook tuần 2', total: 1, rows: [REQ[0]] },
  road: { src: 'erp.approvers', q: { id: 'YC-0205' }, title: 'Đường duyệt YC-0205', total: 8, keys: ['YC-0205'], rows: [
    ['Leader Team', 'Nguyễn Đức Long', '13/12 09:10', ['Xong', 'ok']], ['Trưởng bộ phận mua', 'Lê Thu Hà', '13/12 11:02', ['Xong', 'ok']],
    ['KT thanh toán', 'Lâm Ngọc Trâm', '13/12 15:40', ['Xong', 'ok']], ['KT tổng hợp', 'Lâm Ngọc Trâm', '14/12 08:55', ['Xong', 'ok']],
    ['Kế toán trưởng', 'Phạm Văn Hùng', '14/12 14:20', ['Xong', 'ok']], ['Trợ lý CEO', 'Đỗ Khánh Vy', '15/12 08:30', ['Xong', 'ok']],
    ['CEO duyệt', 'Trần Hoàng Nam', '', ['Tới lượt', 'warn']], ['Thủ quỹ chi', 'Phan Thị Hoa', '', ['Chưa tới', '']]] },
  cal: { src: 'erp.calendar', q: { day: 'today' }, title: '4 lịch hôm nay', total: 4, rows: CAL },
  calNow: { src: 'erp.calendar', q: { day: 'today' }, title: 'Gặp đối tác GiaoNhanh, 10:30 đến 11:30', total: 1, rows: [CAL[1]] },
  calPm: { src: 'erp.calendar', q: { day: 'today', part: 'afternoon' }, title: '2 lịch buổi chiều', total: 2, rows: CAL.slice(2) },
  late: { src: 'erp.task', q: { state: 'late' }, title: '5 task trễ hạn', total: 5, rows: LATE },
  open: { src: 'erp.task', q: { state: 'open' }, title: '38 task đang mở', total: 38, rows: [...LATE, ['Lên lịch livestream 20/12', 'Võ Thị Mai', 'Việt Nam 1', ['Còn 3 ngày', '']], ['Chốt quà Year End Party', 'Đỗ Khánh Vy', 'Văn phòng', ['Còn 5 ngày', '']]] },
  done: { src: 'erp.task', q: { state: 'done' }, title: '21 task xong tuần này', total: 21, rows: [['Đổi token Facebook Việt Nam', 'Nguyễn Đức Long', 'Việt Nam 1', ['Xong 15/12', 'ok']], ['Chốt bảng công tuần 49', 'Lê Thu Hà', 'Văn phòng', ['Xong 14/12', 'ok']],
    ['Quay video Collagen C+', 'Võ Thị Mai', 'Việt Nam 1', ['Xong 13/12', 'ok']], ['Báo giá vận chuyển Malaysia', 'Phan Hải Yến', 'Malaysia', ['Xong 12/12', 'ok']]] },
  off: { src: 'erp.leave', q: { day: 'today' }, title: '3 người nghỉ hôm nay', total: 3, rows: OFF },
  pend: { src: 'erp.leave', q: { state: 'pending' }, title: '2 đơn nghỉ chờ duyệt', total: 2, rows: [['Trần Thị Hoa', 'Văn phòng', 'Việc riêng', '18/12', ['Chờ duyệt', 'warn']], ['Trần Hoàng Nam', 'Văn phòng', 'Phép năm', 'Chiều 24/12', ['Chờ duyệt', 'warn']]] },
  next7: { src: 'erp.leave', q: { day: 'next7' }, title: '12 lượt xin nghỉ 7 ngày tới', total: 12, rows: [['Trần Hoàng Nam', 'Văn phòng', 'Phép năm', 'Chiều 24/12', ['Chờ duyệt', 'warn']], ['Đinh Quang Huy', 'Việt Nam 1', 'Phép năm', '24/12', ['Đã duyệt', 'ok']],
    ['Lý Bảo Ngọc', 'Thái Lan', 'Phép năm', '24/12', ['Đã duyệt', 'ok']], ['Đỗ Khánh Vy', 'Văn phòng', 'Phép năm', '24/12', ['Đã duyệt', 'ok']], ['Cao Minh Khang', 'Việt Nam 2', 'Việc riêng', '24/12', ['Đã duyệt', 'ok']],
    ['Trần Thị Hoa', 'Văn phòng', 'Việc riêng', '18/12', ['Chờ duyệt', 'warn']]] },
  week: { src: 'erp.attend', q: { week: 'this' }, title: 'Đúng giờ tuần này', total: 48, rows: LATE3 },
  late3: { src: 'erp.attend', q: { week: 'this', late: '3' }, title: '4 người đi muộn 3 lần trở lên', total: 4, rows: LATE3 },
  ppl: { src: 'erp.people', q: { state: 'working' }, title: '48 người đang làm việc', total: 48, rows: [['Nguyễn Đức Long', 'Việt Nam 1', 'Leader', ['', '']], ['Võ Thị Mai', 'Việt Nam 1', 'Nhân sự Ads', ['', '']],
    ['Đặng Quốc Bảo', 'Việt Nam 2', 'Nhân sự Ads', ['', '']], ['Lý Bảo Ngọc', 'Thái Lan', 'Leader', ['', '']], ['Phan Hải Yến', 'Malaysia', 'Leader', ['', '']], ['Lê Thu Hà', 'Văn phòng', 'Hành chính', ['', '']]] },
  newbie: { src: 'erp.people', q: { state: 'new' }, title: '3 người mới tháng 12', total: 3, rows: [['Trần Hữu Phát', 'Thái Lan', 'Nhân sự Ads', ['Vào 02/12', '']], ['Cao Minh Khang', 'Việt Nam 2', 'Kế toán', ['Vào 05/12', '']], ['Dương Mỹ Linh', 'Malaysia', 'Nhân sự Ads', ['Vào 09/12', '']]] },
  left: { src: 'erp.people', q: { state: 'left' }, title: '1 người nghỉ việc tháng 12', total: 1, rows: [['Bùi Văn Lực', 'Việt Nam 1', 'Nhân sự Ads', ['Nghỉ 06/12', '']]] },
  vn1: { src: 'erp.people', q: { state: 'working', team: 'Việt Nam 1' }, title: '14 người ở Việt Nam 1', total: 14, rows: [['Nguyễn Đức Long', 'Việt Nam 1', 'Leader', ['', '']], ['Võ Thị Mai', 'Việt Nam 1', 'Nhân sự Ads', ['', '']], ['Hoàng Gia Huy', 'Việt Nam 1', 'Nhân sự Ads', ['', '']], ['Trịnh Văn An', 'Việt Nam 1', 'Nhân sự Ads', ['', '']]] },

  ordToday: { src: 'crm.orders', q: { day: 'today' }, title: '412 đơn hôm nay', total: 412, rows: ORD },
  ordDone: { src: 'crm.orders', q: { day: 'today', state: 'done' }, title: '256 đơn đã giao hôm nay', total: 256, rows: ORD.slice(2).map(r => [...r.slice(0, 4), ['Đã giao', 'ok']]) },
  ordOut: { src: 'crm.orders', q: { day: 'today', state: 'out' }, title: '3 đơn tự loại hôm nay', total: 3, rows: [['#12839', 'Serum Sáng Da A1', '09:12', '450.000 đ', ['Số đen', 'bad']], ['#12811', 'Collagen C+', '08:47', '389.000 đ', ['Trùng đơn', 'warn']], ['#12797', 'POS Shop Hà Nội', '08:20', '610.000 đ', ['POS đã huỷ', '']]] },
  ordHuy: { src: 'crm.orders', q: { day: 'today', who: 'Hoàng Gia Huy' }, title: '19 đơn của Hoàng Gia Huy hôm nay', total: 19, rows: [['#12873', 'Collagen C+', '10:44', '389.000 đ', ['Mới', '']], ['#12868', 'Collagen C+', '10:40', '778.000 đ', ['Đã báo', 'ok']], ['#12851', 'Collagen C+', '10:12', '389.000 đ', ['Đã báo', 'ok']], ['#12840', 'Collagen C+', '09:58', '389.000 đ', ['Đã giao', 'ok']]] },
  ordBao: { src: 'crm.orders', q: { month: '12', who: 'Đặng Quốc Bảo' }, title: '536 đơn của Đặng Quốc Bảo tháng 12', total: 536, rows: [['#12872', 'Trà Thảo Mộc T7', '10:43', '520.000 đ', ['Mới', '']], ['#12865', 'Trà Thảo Mộc T7', '10:37', '520.000 đ', ['Đã báo', 'ok']], ['#12844', 'Trà Thảo Mộc T7', '10:02', '1.040.000 đ', ['Đã giao', 'ok']]] },
  revenue: { src: 'crm.report', q: { day: 'today' }, title: 'Doanh số hôm nay theo người', total: 48, rows: [...CPQC].sort((a, b) => parseFloat(b[3]) - parseFloat(a[3])) },
  cpqc: { src: 'crm.report', q: { day: 'today' }, title: '%CPQC hôm nay theo người', total: 48, rows: CPQC },
  vn1c: { src: 'crm.report', q: { day: 'today', team: 'Việt Nam 1' }, title: 'Việt Nam 1 hôm nay', total: 14, rows: [CPQC[0], CPQC[4], ['Trịnh Văn An', 'Việt Nam 1', '1,8 tr', '7,4 tr', ['24,3%', '']], ['Nguyễn Đức Long', 'Việt Nam 1', '1,6 tr', '6,9 tr', ['23,2%', '']]] },
  two: { src: 'crm.report', q: { day: 'today' }, title: '2 nhân sự cần xem', total: 2, rows: [CPQC[0], ['Tạ Quỳnh Anh', 'Việt Nam 2', '0 đ', '2,4 tr', ['Ngừng chạy', 'bad']]] },
  huy9: { src: 'crm.report', q: { who: 'Hoàng Gia Huy', day: 'd9' }, title: 'Hoàng Gia Huy 9 ngày qua', total: 9, unit: 'ngày', keys: ['Hoàng Gia Huy'], cols: [['Ngày'], ['Chi phí', 'num'], ['Doanh số', 'num'], ['%CPQC', 'st']],
    rows: [['15/12', '4,1 tr', '13,1 tr', ['31,2%', 'bad']], ['14/12', '4,0 tr', '12,9 tr', ['31,0%', 'bad']], ['13/12', '3,9 tr', '12,8 tr', ['30,5%', 'bad']], ['12/12', '3,6 tr', '12,4 tr', ['29,0%', 'warn']], ['11/12', '2,9 tr', '12,2 tr', ['23,8%', '']], ['10/12', '2,9 tr', '11,9 tr', ['24,4%', '']]] },
  top5: { src: 'crm.report', q: { month: '12', rank: 'top5' }, title: 'Top 5 doanh số tháng 12', total: 5, rows: TOP5 },
  huyAcc: { src: 'crm.facebook', q: { who: 'Hoàng Gia Huy' }, title: '3 tài khoản Facebook của Hoàng Gia Huy', total: 3, rows: HUY_ACC },
  acc03: { src: 'crm.facebook', q: { id: 'VN-HUY03-FB3' }, title: 'VN-HUY03-FB3', total: 1, rows: [HUY_ACC[0]] },
  idle: { src: 'crm.facebook', q: { state: 'idle' }, title: '3 tài khoản đứng từ hôm qua', total: 3, rows: ['1', '2', '3'].map(k => ['VN-ANH06-FB' + k, 'Tạ Quỳnh Anh', '0 đ', ['Đứng từ 14/12', 'bad']]) },
  tl8: { src: 'crm.facebook', q: { team: 'Thái Lan' }, title: '8 tài khoản dùng token Thái Lan', total: 8, rows: TL_ACC },
  fbAll: { src: 'crm.facebook', q: { platform: 'fb' }, title: '42 tài khoản Facebook', total: 42, rows: [...HUY_ACC, TL_ACC[0], TL_ACC[1], ['VN-ANH06-FB1', 'Tạ Quỳnh Anh', '0 đ', ['Đứng từ 14/12', 'bad']]] },
  conn: { src: 'crm.connect', title: '4 kết nối đang chạy', total: 4, rows: [['Facebook Ads', '4 Team', '10:30', ['Ổn', 'ok']], ['Google Ads', '4 Team', '10:30', ['Ổn', 'ok']], ['Page bán hàng', '4 Team', '10:41', ['Ổn', 'ok']], ['POS', '4 Team', '10:38', ['Ổn', 'ok']]] },
  tok: { src: 'crm.connect', q: { kind: 'token' }, title: '6 token Facebook', total: 6, rows: [['Token Facebook 1', 'Việt Nam 1', '10:30', ['Ổn', 'ok']], ['Token Facebook 2', 'Việt Nam 1', '10:30', ['Ổn', 'ok']], ['Token Facebook 1', 'Việt Nam 2', '10:30', ['Ổn', 'ok']],
    ['Token Facebook 1', 'Thái Lan', '10:30', ['Hết hạn 18/12', 'warn']], ['Token Facebook 1', 'Malaysia', '10:30', ['Ổn', 'ok']], ['Token Facebook 2', 'Malaysia', '10:30', ['Ổn', 'ok']]] },
  tokTL: { src: 'crm.connect', q: { kind: 'token', team: 'Thái Lan' }, title: 'Token Facebook Thái Lan hết hạn 18/12', total: 1, rows: [['Token Facebook 1', 'Thái Lan', '10:30', ['Hết hạn 18/12', 'warn']]] },
  fired: { src: 'crm.rules', title: '3 việc cần xem hôm nay', total: 3, keys: ['%CPQC vượt 30%', 'Nhân sự ngừng chạy 2 ngày', 'Token sắp hết hạn'], rows: [['%CPQC vượt ngưỡng: Hoàng Gia Huy', 'Leader Việt Nam 1', '10:30', ['Đã báo', 'ok']], ['Ngừng chạy: Tạ Quỳnh Anh', 'Leader Việt Nam 2', '09:00', ['Đã báo', 'ok']], ['Token sắp hết hạn: Thái Lan', 'Leader Thái Lan', '08:00', ['Đã báo', 'ok']]] },
}

const CRM = {
  sum: {
    src: [['crm.orders', '412 đơn'], ['crm.facebook', '42 tài khoản'], ['crm.google', '6 tài khoản'], ['crm.report', '48 nhân sự'], ['crm.rules', '3 việc']],
    lead: 'Đến **10:45** có [**412 đơn**](od), doanh số [**186,9 tr**](rv), %CPQC [**25,8%**](cp). Đơn tăng **8%** so với cùng giờ hôm qua, nhưng chi phí tăng nhanh hơn doanh số. Có [**3 việc**](al) anh nên xem.',
    cites: { od: C.ordToday, rv: C.revenue, cp: C.cpqc, al: C.fired },
    blocks: [
      { kind: 'kpi', items: [['Đơn', '412', '▲ 8% so với hôm qua', 'good'], ['Doanh số', '186,9 tr', '▲ 2%', 'good'], ['Chi phí QC', '48,2 tr', '▲ 6%', 'bad'], ['%CPQC', '25,8%', '▲ 0,9 điểm', 'bad']] },
      { kind: 'line', title: 'Doanh số 7 ngày', u: ' tr', d: 0, x: ['08/12', '09/12', '10/12', '11/12', '12/12', '13/12', '14/12'], series: [{ n: 'Doanh số', data: [598, 612, 588, 640, 655, 602, 671], hi: true }] },
      { ...ALERTS, title: 'Cần xem' },
    ],
    acts: ['crm.report'],
    next: ['Có cảnh báo nào?', '%CPQC ra sao?', 'Đơn hôm nay'],
  },
  cpqc: {
    src: [['crm.facebook', '42 tài khoản'], ['crm.google', '6 tài khoản'], ['crm.report', '48 nhân sự']],
    lead: '%CPQC hôm nay là [**25,8%**](cp), vẫn dưới ngưỡng **30%**. Cả 4 Team đều dưới ngưỡng, riêng [**Việt Nam 1**](vn1) tăng **6 ngày liền**, từ 22,1% lên **26,4%**. Cứ đà này thì khoảng **19/12** Team sẽ chạm ngưỡng.',
    cites: { cp: C.cpqc, vn1: C.vn1c },
    blocks: [
      { kind: 'kpi', items: [['%CPQC', '25,8%', '▲ 0,9 điểm so với hôm qua', 'bad'], ['Chi phí QC', '48,2 tr', '▲ 6%', 'bad'], ['Doanh số', '186,9 tr', '▲ 2%', 'good']] },
      { kind: 'line', title: '%CPQC theo Team, 7 ngày và dự báo', u: '%', d: 1, x: D7, xp: ['16/12', '17/12', '18/12', '19/12'], lim: 30, series: [
        { n: 'Việt Nam 1', data: [22.1, 22.8, 23.0, 23.9, 24.6, 25.5, 26.4], proj: [27.3, 28.2, 29.1, 30.0], hi: true },
        { n: 'Thái Lan', data: [27.2, 26.8, 26.9, 26.1, 26.5, 26.0, 26.3] },
        { n: 'Malaysia', data: [25.1, 25.4, 24.8, 25.6, 25.9, 26.2, 26.0] },
        { n: 'Việt Nam 2', data: [24.0, 23.6, 23.9, 23.1, 23.4, 23.0, 23.2] }] },
      { kind: 'bars', title: 'Hôm nay theo Team', u: '%', d: 1, lim: 30, max: 34, rows: [
        { n: 'Việt Nam 1', v: 26.4, s: '14,6 tr trên 55,3 tr' }, { n: 'Thái Lan', v: 26.3, s: '11,2 tr trên 42,6 tr' },
        { n: 'Malaysia', v: 26.0, s: '9,1 tr trên 35,0 tr' }, { n: 'Việt Nam 2', v: 23.2, s: '13,3 tr trên 54,0 tr' }] },
      { kind: 'why', title: 'Vì sao Việt Nam 1 tăng', items: [
        ['Hoàng Gia Huy', 'lên 31,2%: chi phí tăng 40% từ 11/12 mà số đơn gần như đứng yên.'],
        ['Giá mỗi đơn của Team', 'từ 182.000 đ lên 214.000 đ trong 5 ngày.'],
        ['Đơn Webcake', 'giảm 11% sau khi đổi page ngày 11/12.']] },
    ],
    acts: ['crm.report'],
    next: ['Vì sao CPQC của Huy cao?', 'Có cảnh báo nào?', 'Top doanh số'],
  },
  warn: {
    src: [['crm.rules', '4 luật đang bật'], ['crm.report', '48 nhân sự'], ['crm.connect', '6 token']],
    lead: 'Có [**3 việc**](al) cần xem: [**2 nhân sự**](ps) có vấn đề và [**1 token**](tk) sắp hết hạn. Leader các Team đã nhận tin lúc **10:30**.',
    cites: { al: C.fired, ps: C.two, tk: C.tokTL },
    blocks: [
      ALERTS,
      { kind: 'plan', title: 'Nên làm', items: ['Giảm 20% ngân sách hôm nay của Hoàng Gia Huy', 'Nhắn Leader Thái Lan đổi token Facebook trước 18/12', 'Hỏi Tạ Quỳnh Anh vì sao dừng chạy'] },
    ],
    acts: ['crm.report'],
    next: ['Vì sao CPQC của Huy cao?', 'Kết nối ra sao?', '%CPQC ra sao?'],
  },
  huy: {
    src: [['crm.facebook', '3 tài khoản của Huy'], ['crm.orders', 'đơn của Huy'], ['crm.report', '9 ngày']],
    lead: '[**Hoàng Gia Huy**](me) đang ở **31,2%** vì chi phí tăng [**40%**](ac) từ 11/12 mà doanh số chỉ tăng [**6%**](or). Phần tăng gần như nằm hết ở tài khoản [**VN-HUY03-FB3**](a3).',
    cites: { me: C.huy9, ac: C.huyAcc, or: C.ordHuy, a3: C.acc03 },
    blocks: [
      { kind: 'kpi', items: [['Chi phí hôm nay', '4,1 tr', '▲ 41% so với tuần trước', 'bad'], ['Đơn', '19', '▲ 1', 'good'], ['Giá mỗi đơn', '216.000 đ', '▲ 28%', 'bad']] },
      { kind: 'line', title: 'Chi phí và doanh số 9 ngày', u: ' tr', d: 1, x: D9, series: [
        { n: 'Doanh số', data: [11.2, 11.6, 11.0, 11.9, 12.2, 12.4, 12.8, 12.9, 13.1] },
        { n: 'Chi phí', data: [2.6, 2.8, 2.7, 2.9, 2.9, 3.6, 3.9, 4.0, 4.1], hi: true, t: 'bad' }] },
      { kind: 'table', title: 'Tài khoản của Huy', cols: ['Tài khoản', 'Ngân sách/ngày', 'Chi hôm nay', 'Đơn', ''], rows: [
        ['VN-HUY03-FB3', '2,0 tr', '1,9 tr', '6', ['Tăng từ 1,2 tr ngày 11/12', 'bad']],
        ['VN-HUY03-FB1', '1,0 tr', '1,0 tr', '7', ['Ổn', 'ok']],
        ['VN-HUY03-FB2', '0,8 tr', '0,7 tr', '4', ['Ổn', 'ok']],
        ['VN-HUY03-GG1', '0,5 tr', '0,5 tr', '2', ['Ổn', 'ok']]] },
      { kind: 'why', title: 'Vì sao', items: [
        ['VN-HUY03-FB3', 'được nâng ngân sách từ 1,2 tr lên 2,0 tr/ngày hôm 11/12 nhưng mỗi ngày chỉ thêm 1 đơn.'],
        ['Giá mỗi đơn', 'từ 168.000 đ lên 216.000 đ.'],
        ['Tỉ lệ chốt', 'của page Collagen C+ tụt từ 34% xuống 27%.']] },
      { kind: 'plan', title: 'Nên làm', items: ['Đưa ngân sách VN-HUY03-FB3 về 1,2 tr/ngày', 'Nhắn Huy xem lại page Collagen C+'] },
    ],
    acts: ['crm.report', 'crm.facebook'],
    next: ['Có cảnh báo nào?', 'Top doanh số', '%CPQC ra sao?'],
  },
  top: {
    src: [['crm.orders', 'tháng 12'], ['crm.pos', '5 shop'], ['crm.report', '48 nhân sự']],
    lead: 'Tháng 12 tới giờ, [**Đặng Quốc Bảo**](bao) dẫn đầu với **214,6 tr**, hơn người thứ hai **18%**. [**Top 5**](t5) chiếm **22%** doanh số cả công ty.',
    cites: { bao: C.ordBao, t5: C.top5 },
    blocks: [
      { kind: 'bars', title: 'Top 5 doanh số tháng 12', u: ' tr', d: 1, rank: true, rows: [
        { n: 'Đặng Quốc Bảo', v: 214.6, s: 'Việt Nam 2, %CPQC 21,4%' }, { n: 'Võ Thị Mai', v: 181.9, s: 'Việt Nam 1, %CPQC 24,0%' },
        { n: 'Hoàng Gia Huy', v: 168.3, s: 'Việt Nam 1, %CPQC 31,2%', t: 'bad' }, { n: 'Lý Bảo Ngọc', v: 152.0, s: 'Thái Lan, %CPQC 25,7%' },
        { n: 'Phan Hải Yến', v: 139.4, s: 'Malaysia, %CPQC 26,1%' }] },
      { kind: 'kpi', items: [['Doanh số tháng', '3,81 tỷ', '▲ 12% so với cùng kỳ tháng 11', 'good'], ['Top 5', '856,2 tr', '22% tổng', ''], ['Người bán', '48', '▲ 3 người mới', 'good']] },
      { kind: 'why', title: 'Đáng chú ý', items: [
        ['Võ Thị Mai', 'lên 2 bậc trong 7 ngày nhờ page Trà Thảo Mộc T7.'],
        ['Hoàng Gia Huy', 'đứng thứ 3 nhưng %CPQC cao nhất trong top 5.']] },
    ],
    acts: ['crm.report'],
    next: ['Vì sao CPQC của Huy cao?', 'Đơn hôm nay', '%CPQC ra sao?'],
  },
  orders: {
    src: [['crm.orders', 'LadiPage, Webcake'], ['crm.pos', '5 shop'], ['crm.blacklist', '4 Team']],
    lead: 'Hôm nay có [**412 đơn**](od), hơn cùng giờ hôm qua **8%**. [**256 đơn**](dn) đã giao (**62%**), [**3 đơn**](out) bị loại tự động. Đông nhất là khoảng **10 đến 11 giờ**.',
    cites: { od: C.ordToday, dn: C.ordDone, out: C.ordOut },
    blocks: [
      { kind: 'kpi', items: [['Đơn mới', '412', '▲ 8% so với hôm qua', 'good'], ['Đã giao', '256', '62%', ''], ['Tự loại', '3', '▼ 2', 'good']] },
      { kind: 'line', title: 'Đơn theo giờ', u: '', d: 0, x: ['08h', '09h', '10h', '11h', '12h', '13h', '14h', '15h', '16h'], series: [
        { n: 'Hôm qua', data: [19, 33, 51, 58, 47, 40, 49, 44, 40] },
        { n: 'Hôm nay', data: [21, 38, 55, 62, 48, 41, 57, 49, 41], hi: true }] },
      { kind: 'bars', title: 'Theo nguồn', u: ' đơn', d: 0, rows: [{ n: 'LadiPage', v: 214, s: '52%' }, { n: 'Webcake', v: 131, s: '32%' }, { n: 'POS', v: 67, s: '16%' }] },
      { kind: 'table', title: 'Bị loại tự động', cols: ['Đơn', 'Nguồn', 'Lý do'], rows: [['#12839', 'Webcake', ['Số đen', 'bad']], ['#12811', 'LadiPage', ['Trùng đơn', 'warn']], ['#12797', 'POS', ['POS đã huỷ', '']]] },
    ],
    acts: ['crm.orders'],
    next: ['Top doanh số', 'Có cảnh báo nào?', 'Kết nối ra sao?'],
  },
  conn: {
    src: [['crm.connect', '4 kết nối'], ['crm.facebook', '42 tài khoản'], ['crm.pos', '5 shop']],
    lead: 'Cả [**4 kết nối**](cn) đều chạy bình thường, lần đọc mới nhất lúc **10:41**. [Token Facebook của **Thái Lan**](tk) hết hạn ngày **18/12**; không đổi kịp thì [**8 tài khoản**](tl) sẽ ngừng tính chi phí.',
    cites: { cn: C.conn, tk: C.tokTL, tl: C.tl8 },
    blocks: [
      { kind: 'table', cols: ['Nguồn', 'Đang đọc', 'Lần cuối', ''], rows: [
        ['Facebook Ads', '42 tài khoản', '10:30', ['Ổn', 'ok']], ['Google Ads', '6 tài khoản', '10:30', ['Ổn', 'ok']],
        ['Page bán hàng', '40 page', '10:41', ['Ổn', 'ok']], ['POS', '5 shop', '10:38', ['Ổn', 'ok']],
        ['Token Facebook Thái Lan', '8 tài khoản', '10:30', ['Hết hạn 18/12', 'warn']]] },
      { kind: 'plan', title: 'Nên làm', items: ['Nhắn Leader Thái Lan đổi token Facebook trước 18/12'] },
    ],
    acts: ['crm.connect'],
    next: ['Facebook Ads đang đọc gì?', 'Có cảnh báo nào?', 'Đơn hôm nay'],
  },
  fb: {
    src: [['crm.facebook', '42 tài khoản'], ['crm.connect', '6 token']],
    lead: 'Đang đọc [**42 tài khoản**](all) Facebook của 4 Team qua [**6 token**](tok), 30 phút một lần. Hôm nay đọc **21 lần**, lần cuối lúc **10:30**, không lỗi. Có [**3 tài khoản**](idle) của Tạ Quỳnh Anh đứng từ hôm qua.',
    cites: { all: C.fbAll, tok: C.tok, idle: C.idle },
    blocks: [
      { kind: 'kpi', items: [['Chi phí Facebook', '41,3 tr', '86% tổng chi phí', ''], ['Tài khoản đứng', '3', '▲ 3 so với hôm qua', 'bad'], ['Lỗi đọc', '0', '', '']] },
      { kind: 'bars', title: 'Tài khoản theo Team', u: '', d: 0, rows: [{ n: 'Việt Nam 1', v: 14, s: '14,1 tr hôm nay' }, { n: 'Việt Nam 2', v: 11, s: '11,9 tr' }, { n: 'Thái Lan', v: 9, s: '8,4 tr, token hết hạn 18/12', t: 'warn' }, { n: 'Malaysia', v: 8, s: '6,9 tr' }] },
    ],
    acts: ['crm.connect', 'crm.facebook'],
    next: ['Kết nối ra sao?', '%CPQC ra sao?', 'Có cảnh báo nào?'],
  },
}

const PAY = ['Leader Team', 'Trưởng bộ phận mua', 'KT thanh toán', 'KT tổng hợp', 'Kế toán trưởng', 'Trợ lý CEO', 'CEO duyệt', 'Thủ quỹ chi']
const AGENDA = [{ at: '09:00', h: 'Giao ban đầu tuần', s: 'Phòng họp lớn, 6 người', st: 'past' }, { at: '10:30', h: 'Gặp đối tác GiaoNhanh', s: 'Online, đến 11:30', st: 'now' }, { at: '14:00', h: 'Duyệt mẫu quảng cáo tháng 1', s: 'Team Thái Lan, phòng họp nhỏ' }, { at: '16:30', h: 'Chốt bảng công tuần', s: 'Lê Thu Hà' }]

const ERP = {
  sum: {
    src: [['erp.requests', '4 đang chờ'], ['erp.calendar', '4 lịch'], ['erp.leave', '3 người'], ['erp.task', '38 đang mở']],
    lead: 'Hôm nay có [**4 yêu cầu**](rq) chờ duyệt, tổng **221,6 tr**, [**4 lịch**](cal), [**3 người**](lv) nghỉ và [**5 task**](tk) trễ hạn. Gấp nhất là [**YC-0205**](r205) (185 tr), hạn ngày mai.',
    cites: { rq: C.reqs, cal: C.cal, lv: C.off, tk: C.late, r205: C.r205 },
    blocks: [
      { kind: 'kpi', items: [['Chờ duyệt', '4', '221,6 tr', ''], ['Lịch', '4', '1 đang diễn ra', ''], ['Nghỉ', '3', '▲ 1 so với hôm qua', ''], ['Task trễ', '5', '▲ 2', 'bad']] },
      { kind: 'time', title: 'Lịch hôm nay', items: AGENDA },
      { kind: 'plan', title: 'Nên làm', items: ['Duyệt YC-0205, quảng cáo Facebook tuần 2', 'Nhắc Lý Bảo Ngọc 3 task trễ'] },
    ],
    acts: ['erp.requests'],
    next: ['Yêu cầu chờ duyệt', 'Task ra sao?', 'Nghỉ phép'],
  },
  reqs: {
    src: [['erp.requests', '4 đang chờ'], ['erp.approvers', '8 bước']],
    lead: 'Có [**4 yêu cầu**](rq) đang chờ, tổng **221,6 tr**. [**YC-0205**](r205) (185 tr) hạn **ngày mai** và đang chờ anh ở bước [**CEO duyệt**](road); 6 bước trước đã xong trong 2 ngày.',
    cites: { rq: C.reqs, r205: C.r205, road: C.road },
    blocks: [
      { kind: 'table', cols: ['Mã', 'Nội dung', 'Số tiền', 'Đang ở', ''], rows: REQ },
      { kind: 'flow', title: 'Đường duyệt YC-0205', steps: PAY, cur: 6 },
      { kind: 'plan', title: 'Nên làm', items: ['Duyệt YC-0205 (185 tr)', 'Duyệt YC-0211 (24 tr)'] },
    ],
    acts: ['erp.requests'],
    next: ['Tóm tắt hôm nay', 'Lịch hôm nay', 'Task ra sao?'],
  },
  cal: {
    src: [['erp.calendar', '4 lịch hôm nay']],
    lead: 'Hôm nay có [**4 lịch**](cal). [**Gặp đối tác GiaoNhanh**](now) đang diễn ra. Chiều còn [**2 lịch**](pm), anh trống từ **11:30 đến 14:00**.',
    cites: { cal: C.cal, now: C.calNow, pm: C.calPm },
    blocks: [{ kind: 'time', items: AGENDA }],
    acts: ['erp.calendar'],
    next: ['Yêu cầu chờ duyệt', 'Task ra sao?', 'Nghỉ phép'],
  },
  task: {
    src: [['erp.task', '38 đang mở']],
    lead: 'Đang mở [**38 task**](op), trong đó [**5 task**](late) trễ hạn, Thái Lan nhiều nhất (3). Tuần này xong [**21 task**](done), hơn tuần trước **4**.',
    cites: { op: C.open, late: C.late, done: C.done },
    blocks: [
      { kind: 'kpi', items: [['Đang mở', '38', '', ''], ['Xong tuần này', '21', '▲ 4 so với tuần trước', 'good'], ['Trễ hạn', '5', '▲ 2', 'bad']] },
      { kind: 'bars', title: 'Task đang mở theo Team', u: '', d: 0, rows: [{ n: 'Việt Nam 1', v: 12, s: '1 trễ' }, { n: 'Thái Lan', v: 10, s: '3 trễ', t: 'bad' }, { n: 'Việt Nam 2', v: 9, s: '1 trễ' }, { n: 'Malaysia', v: 7, s: '0 trễ' }] },
      { kind: 'table', title: 'Trễ hạn', cols: ['Task', 'Người làm', 'Team', ''], rows: LATE },
    ],
    acts: ['erp.task'],
    next: ['Lịch hôm nay', 'Nhân sự', 'Tóm tắt hôm nay'],
  },
  leave: {
    src: [['erp.leave', '2 đơn chờ'], ['erp.people', '48 người']],
    lead: 'Hôm nay [**3 người**](td) nghỉ, [**2 đơn**](pd) đang chờ duyệt. 7 ngày tới có [**12 lượt**](n7) xin nghỉ, dồn vào **24/12** (5 người, 2 người ở Việt Nam 1).',
    cites: { td: C.off, pd: C.pend, n7: C.next7 },
    blocks: [
      { kind: 'table', title: 'Nghỉ hôm nay', cols: ['Nhân sự', 'Team', 'Thời gian', ''], rows: [['Phan Hải Yến', 'Malaysia', 'Cả ngày', ['Phép năm', '']], ['Đặng Quốc Bảo', 'Việt Nam 2', 'Sáng', ['Việc riêng', '']], ['Lê Thu Hà', 'Văn phòng', 'Chiều', ['Phép năm', '']]] },
      { kind: 'cols', title: 'Số người nghỉ 7 ngày tới', u: '', x: ['16/12', '17/12', '18/12', '19/12', '22/12', '23/12', '24/12'], v: [1, 0, 2, 1, 1, 2, 5] },
    ],
    acts: ['erp.leave'],
    next: ['Chấm công', 'Nhân sự', 'Lịch hôm nay'],
  },
  att: {
    src: [['erp.attend', 'file Excel 14/12'], ['erp.people', '48 người']],
    lead: 'Tuần này [**96,4%**](wk) công đúng giờ, thấp hơn tuần trước **1,2 điểm**. [**4 người**](l3) đi muộn từ 3 lần trở lên, 3 người ở Thái Lan.',
    cites: { wk: C.week, l3: C.late3 },
    blocks: [
      { kind: 'line', title: 'Tỉ lệ đúng giờ 6 tuần', u: '%', d: 1, x: ['T45', 'T46', 'T47', 'T48', 'T49', 'T50'], series: [{ n: 'Đúng giờ', data: [97.1, 97.8, 97.4, 98.0, 97.6, 96.4], hi: true }] },
      { kind: 'table', title: 'Đi muộn 3 lần trở lên', cols: ['Nhân sự', 'Team', 'Lần muộn'], rows: LATE3.map(r => r.slice(0, 3)) },
    ],
    acts: ['erp.attend'],
    next: ['Nghỉ phép', 'Nhân sự', 'Task ra sao?'],
  },
  ppl: {
    src: [['erp.people', '48 người']],
    lead: 'Đang có [**48 người**](all) ở 4 Team và Văn phòng. Tháng này [**3 người**](nw) mới vào, [**1 người**](lf) nghỉ việc. [**Việt Nam 1**](vn1) đông nhất, 14 người.',
    cites: { all: C.ppl, nw: C.newbie, lf: C.left, vn1: C.vn1 },
    blocks: [
      { kind: 'kpi', items: [['Đang làm', '48', '▲ 2 so với tháng 11', 'good'], ['Người mới', '3', 'tháng 12', ''], ['Nghỉ việc', '1', 'tháng 12', '']] },
      { kind: 'bars', title: 'Theo Team', u: ' người', d: 0, rows: [{ n: 'Việt Nam 1', v: 14 }, { n: 'Việt Nam 2', v: 12 }, { n: 'Thái Lan', v: 11 }, { n: 'Malaysia', v: 8 }, { n: 'Văn phòng', v: 3 }] },
    ],
    acts: ['erp.people'],
    next: ['Nghỉ phép', 'Chấm công', 'Task ra sao?'],
  },
}

export const MISS = p => ({ miss: true, src: [], lead: 'Câu này tôi chưa trả lời được. Anh thử hỏi một trong mấy câu dưới đây.', blocks: [], cites: {}, acts: [], next: p === 'erp' ? ['Tóm tắt hôm nay', 'Yêu cầu chờ duyệt', 'Lịch hôm nay'] : ['Tóm tắt hôm nay', '%CPQC ra sao?', 'Có cảnh báo nào?'] })

const RULES = {
  crm: [[/huy|vi sao/, 'huy'], [/canh bao|can xem/, 'warn'], [/cpqc|chi phi/, 'cpqc'], [/top|doanh so|xep hang/, 'top'], [/ket noi|token|pos/, 'conn'], [/facebook|fb/, 'fb'], [/don/, 'orders'], [/tom tat|hom nay/, 'sum']],
  erp: [[/duyet|yeu cau/, 'reqs'], [/lich/, 'cal'], [/task|viec/, 'task'], [/nghi/, 'leave'], [/cham cong|di muon|dung gio/, 'att'], [/nhan su|nguoi/, 'ppl'], [/tom tat|hom nay/, 'sum']],
}

/** The answer to q on product p (fold = text without accents, lower case). */
export function pick(p, q, fold) {
  const f = fold(q), hit = RULES[p].find(([re]) => re.test(f))
  return (hit && (p === 'erp' ? ERP : CRM)[hit[1]]) || MISS(p)
}

// Today's figures under the greeting: [text before, figure, text after, the question it asks].
export const PULSE = {
  crm: [['', '412', ' đơn', 'Đơn hôm nay'], ['%CPQC ', '25,8%', '', '%CPQC ra sao?'], ['', '3', ' việc cần xem', 'Có cảnh báo nào?']],
  erp: [['', '4', ' yêu cầu chờ duyệt', 'Yêu cầu chờ duyệt'], ['', '4', ' lịch', 'Lịch hôm nay'], ['', '3', ' người nghỉ', 'Nghỉ phép']],
}
export const SUGGEST = {
  crm: [['spark', 'Tóm tắt hôm nay'], ['alert', 'Vì sao CPQC của Huy cao?'], ['chart', 'Top doanh số'], ['link', 'Kết nối ra sao?']],
  erp: [['spark', 'Tóm tắt hôm nay'], ['doc', 'Yêu cầu chờ duyệt'], ['check', 'Task ra sao?'], ['user', 'Nghỉ phép']],
}

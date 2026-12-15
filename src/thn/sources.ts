// @ts-nocheck
// The catalogue of places a Copilot figure can come from. Nothing else in the chat knows a screen, a column or a
// filter word: an answer only names a source key and hands over the records it counted. Adding a source = one entry.
//
// Contract of one citation (what the server sends with an answer, keyed by the id used in the text):
//   { src: 'erp.requests', q: { state: 'mine' }, title: '4 yêu cầu chờ duyệt', total: 4, rows: [[...], ...], at: '10:45' }
//   src   = a key of SOURCES             q    = the filter Copilot used (keys and values the source declares)
//   rows  = the records behind the figure, in the source's column order; the first column is the record key
//   total = how many records match (rows may be the first few of them)
//   keys  = the records to mark on the full screen, when they are not the first column of rows (optional)
//   cols, unit = columns and record word for this citation, when they differ from the source's (optional)
//   scope = where the full screen should stand to show them: { team, kind, open, idle } (optional; the screen reads it)
// In the answer text a figure is written [**4 yêu cầu**](rq): rq is the citation id.

export type Cite = { src: string, q?: Record<string, string>, title: string, total?: number, rows: any[][], keys?: string[], cols?: [string, string?][], unit?: string, scope?: Record<string, any>, at?: string }

type Source = {
  name: string
  /** What one record is called, for "Xem đủ 38 task". */
  unit: string
  product: 'crm' | 'erp'
  /** Where the full list lives: 'more:<screen>' (Mở rộng) or 'view:<screen>' (a main screen). */
  screen: string
  /** [header, kind]; kind 'num' aligns right, 'st' is a status coloured by its second value. */
  cols: [string, string?][]
  /** Words for the filter values, so the panel can say what was counted. */
  filters?: Record<string, Record<string, string>>
}

export const SOURCES: Record<string, Source> = {
  'erp.requests': { name: 'Yêu cầu', unit: 'yêu cầu', product: 'erp', screen: 'more:requests', cols: [['Mã'], ['Nội dung'], ['Số tiền', 'num'], ['Đang ở'], ['Hạn', 'st']],
    filters: { state: { mine: 'Tới lượt tôi duyệt', open: 'Đang duyệt' }, id: {} } },
  'erp.approvers': { name: 'Vị trí phê duyệt', unit: 'bước', product: 'erp', screen: 'more:requests', cols: [['Bước'], ['Người giữ'], ['Xong lúc'], ['Trạng thái', 'st']] },
  'erp.calendar': { name: 'Lịch', unit: 'lịch', product: 'erp', screen: 'more:calendar', cols: [['Lịch'], ['Giờ'], ['Ở đâu'], ['Trạng thái', 'st']],
    filters: { day: { today: 'Hôm nay' }, part: { afternoon: 'Buổi chiều' } } },
  'erp.leave': { name: 'Nghỉ phép', unit: 'lượt nghỉ', product: 'erp', screen: 'more:leave', cols: [['Nhân sự'], ['Team'], ['Loại'], ['Ngày'], ['Trạng thái', 'st']],
    filters: { day: { today: 'Hôm nay', next7: '7 ngày tới' }, state: { pending: 'Chờ duyệt' } } },
  'erp.task': { name: 'Quản lý Task', unit: 'task', product: 'erp', screen: 'more:task', cols: [['Task'], ['Người làm'], ['Team'], ['Hạn', 'st']],
    filters: { state: { open: 'Đang mở', late: 'Trễ hạn', done: 'Xong tuần này' } } },
  'erp.attend': { name: 'Chấm công', unit: 'người', product: 'erp', screen: 'more:attend', cols: [['Nhân sự'], ['Team'], ['Đi muộn', 'num'], ['Đúng giờ', 'num']],
    filters: { week: { this: 'Tuần này' }, late: { '3': 'Đi muộn từ 3 lần' } } },
  'erp.people': { name: 'Nhân sự', unit: 'người', product: 'erp', screen: 'more:people', cols: [['Nhân sự'], ['Team'], ['Vị trí'], ['Ghi chú', 'st']],
    filters: { state: { working: 'Đang làm việc', new: 'Vào tháng này', left: 'Nghỉ tháng này' }, team: {} } },

  'crm.facebook': { name: 'Facebook Ads', unit: 'tài khoản', product: 'crm', screen: 'more:ads', cols: [['Tài khoản'], ['Nhân sự'], ['Chi hôm nay', 'num'], ['Trạng thái', 'st']],
    filters: { platform: { fb: 'Facebook' }, who: {}, team: {}, state: { idle: 'Đứng từ hôm qua' } } },
  'crm.google': { name: 'Google Ads', unit: 'tài khoản', product: 'crm', screen: 'more:ads', cols: [['Tài khoản'], ['Nhân sự'], ['Chi hôm nay', 'num'], ['Trạng thái', 'st']],
    filters: { platform: { gg: 'Google' } } },
  'crm.orders': { name: 'Quản lý đơn hàng', unit: 'đơn', product: 'crm', screen: 'more:orders', cols: [['Mã đơn'], ['Nguồn'], ['Giờ'], ['Giá trị', 'num'], ['Trạng thái', 'st']],
    filters: { day: { today: 'Hôm nay' }, state: { done: 'Đã giao', out: 'Tự loại' }, month: { '12': 'Tháng 12' }, who: {} } },
  'crm.pos': { name: 'POS', unit: 'shop', product: 'crm', screen: 'more:connect', cols: [['Shop'], ['Team'], ['Đơn hôm nay', 'num'], ['Lần đọc']] },
  'crm.report': { name: 'Báo cáo chi phí', unit: 'người', product: 'crm', screen: 'more:report', cols: [['Nhân sự'], ['Team'], ['Chi phí', 'num'], ['Doanh số', 'num'], ['%CPQC', 'st']],
    filters: { day: { today: 'Hôm nay', d9: '9 ngày' }, month: { '12': 'Tháng 12' }, team: {}, who: {}, rank: { top5: 'Top 5' } } },
  'crm.connect': { name: 'Cấu hình kết nối', unit: 'kết nối', product: 'crm', screen: 'more:connect', cols: [['Kết nối'], ['Team'], ['Lần đọc'], ['Trạng thái', 'st']],
    filters: { kind: { token: 'Token' }, team: {} } },
  'crm.rules': { name: 'Luật cảnh báo', unit: 'việc', product: 'crm', screen: 'view:auto', cols: [['Luật'], ['Báo cho'], ['Lần cuối'], ['Trạng thái', 'st']] },
  'crm.blacklist': { name: 'Danh sách đen', unit: 'đơn', product: 'crm', screen: 'more:connect', cols: [['Mã đơn'], ['Team'], ['Lý do'], ['Giờ']] },
}

const ANY = { team: 'Team', who: 'Nhân sự', id: 'Mã' }
/** What was counted, in words: the filter values the source declares, joined by commas. */
export function filterText(c: Cite) {
  const s = SOURCES[c.src], f = s?.filters ?? {}
  return Object.entries(c.q ?? {}).map(([k, v]) => f[k]?.[v] ?? (k in ANY ? `${ANY[k]} ${v}` : v)).join(', ')
}

/** Asks the shell to open the full list behind a citation; the records it counted are passed along to be marked. */
export function openSource(c: Cite) {
  const s = SOURCES[c.src]; if (!s) return
  window.dispatchEvent(new CustomEvent('thn:open', { detail: { screen: s.screen, product: s.product, keys: c.keys ?? c.rows.map(r => String(r[0])), scope: c.scope ?? null, name: s.name } }))
}

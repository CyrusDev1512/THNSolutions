// @ts-nocheck
// "Chấm công": the HR app's three attendance pages in one screen. "Chấm công" is the monthly hub (summary, report,
// month grid with the per-person sheet and day edit, Excel import, settings); "Chấm công của tôi" is the phone clock
// page as a computer sees it; "Duyệt chấm công" is the review of flagged punches and devices. Sample month: 12/2026.
import css from './erp-attend.css?inline'
import { TODAY, esc, ico, I, money, fd } from './erp-kit'
import { rnDeep } from './names'

const TD = 11, WORK = [1, 2, 3, 4, 7, 8, 9, 10, 11]
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5), hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973; return h }
const SYM = { present: ['✓', 'ok', 'Đúng giờ'], late: ['M', 'warn', 'Đi muộn'], absent: ['V', 'bad', 'Vắng mặt'], half_day: ['½', 'warn', 'Nửa ngày'], leave: ['P', 'purple', 'Nghỉ phép'] }
// What was not an ordinary day: [staff code, day, check-in, check-out, status]
const ODD = [['THN007', 3, '08:47', '18:05'], ['THN007', 8, '08:39', '18:02'], ['THN007', 11, '08:47', ''], ['THN018', 11, '08:39', ''], ['THN011', 2, '08:36', '18:10'], ['THN016', 4, '09:12', '18:00'],
  ['THN010', 10, '', '', 'leave'], ['THN010', 11, '', '', 'leave'], ['THN009', 11, '', '', 'leave'], ['THN014', 8, '', '', 'absent'], ['THN015', 11, null], ['THN019', 7, '08:22', ''], ['THN008', 9, '08:18', '17:20']]
const FLAG = { duplicate_in: 'Chấm vào nhiều lần trong ngày', out_without_in: 'Chấm ra nhưng chưa chấm vào', photo_stale: 'Ảnh chụp không khớp thời điểm', fp_changed: 'Cấu hình máy khác với lúc đăng ký', cookie_mismatch: 'Mã thiết bị trong trình duyệt không khớp', remote: 'Làm việc remote' }
const EV_ST = { ok: ['Đã ghi nhận', 'green'], review: ['Cần duyệt', 'yellow'], approved: ['Đã duyệt', 'sky'], rejected: ['Bị từ chối', 'red'] }

export function mountAttend(k) {
  const { R, $, $$, ME, PEOPLE, who, fold, badge } = k
  k.css(css)
  const STAFF = PEOPLE.filter(p => p.code !== ME.code)
  const S = { start: '08:30', end: '18:00', late: [15, 30, 20000, 50000, 100000], early: [15, 30, 20000, 50000, 100000], miss: 50000, annual: 12, sick: 5, personal: 3 }
  const HOL = [{ date: '01-01', name: 'Tết Dương lịch', type: 'national', yearly: 1 }, { date: '2027-02-06', name: 'Tết Nguyên Đán', type: 'national' }, { date: '2026-12-27', name: 'Year End Party', type: 'company' }]
  const REC = {}
  for (const p of STAFF) { REC[p.code] = {}; for (const d of WORK) { const h = hash(p.code + d); REC[p.code][d] = { in: hm(485 + h % 24), out: d === TD ? '' : hm(1080 + (h >> 3) % 26) } } }
  for (const [c, d, i, o, st] of ODD) { if (i === null) delete REC[c][d]; else REC[c][d] = { in: i, out: o, ...(st ? { st } : {}) } }
  function calc(r, day) {
    if (!r) return null
    const i = r.in ? mins(r.in) : null, o = r.out ? mins(r.out) : null
    if (i == null && o == null) return { st: r.st ?? 'absent', late: 0, early: 0, pen: 0, hours: 0 }
    const late = i == null ? 0 : Math.max(0, i - mins(S.start)), early = o == null ? 0 : Math.max(0, mins(S.end) - o), tier = (m, t) => !m ? 0 : m < t[0] ? t[2] : m < t[1] ? t[3] : t[4]
    return { st: r.st ?? (late ? 'late' : 'present'), late, early, pen: tier(late, S.late) + tier(early, S.early) + (i != null && o == null && day !== TD ? S.miss : 0), hours: i != null && o != null ? Math.round((o - i) / 6) / 10 : 0 }
  }
  let page = 'hub', tab = 'attendance', mo = 12, yr = 2026, find = '', sort = ['code', 1], file = '', busy = false, result = null, wm = 12
  const picked = new Set(), paid = new Set(), IMPORTS = [{ id: 2, name: 'ChamCong_T12_tuan2.xlsx', at: '17:42 08/12/2026', by: 'thuha', ok: 22, all: 22, rec: 110, miss: 0 }, { id: 1, name: 'ChamCong_T12_tuan1.xlsx', at: '17:30 04/12/2026', by: 'thuha', ok: 21, all: 22, rec: 84, miss: 1 }]
  const has = () => mo === 12 && yr === 2026
  const sum = p => { const o = { p, present: 0, absent: 0, late: 0, leave: 0, hours: 0, pen: 0 }; if (!has()) return o
    for (const d in REC[p.code]) { const c = calc(REC[p.code][d], +d); if (c.st === 'absent') o.absent++; else { o.present++; if (c.st === 'late') o.late++; if (c.st === 'leave') o.leave++ } o.hours += c.hours; o.pen += c.pen }
    o.hours = Math.round(o.hours * 10) / 10; return o }
  const WD = new Set(WORK.concat([14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 28, 29, 30, 31])); let wdSaved = false

  /* ── Chấm công (hub) ── */
  const TABS = [['attendance', 'Chấm công', 'clipok'], ['report', 'Báo cáo', 'chart'], ['grid', 'Bảng công tháng', 'table'], ['import', 'Import từ máy', 'up'], ['settings', 'Cài đặt', 'gear']]
  const stat = (v, l, tone, icon) => `<div class="at-stat ${tone}"><span>${ico(I[icon])}</span><div><b class="num">${v}</b><small>${l}</small></div></div>`
  function tabAttendance() {
    const rows = has() ? STAFF.map(sum) : []
    return `${picked.size ? `<div class="at-bulk"><b>Đã chọn ${picked.size} nhân viên</b><button class="btn pri sm" data-at="payall">${ico(I.okc, 'sm')}Duyệt lương</button><button class="z-link pri" data-at="unpick">Bỏ chọn</button></div>` : ''}
      <div class="z-scroll"><table class="z-tbl"><thead><tr><th><input type="checkbox" data-at-all ${rows.length && rows.every(r => picked.has(r.p.code)) ? 'checked' : ''} aria-label="Chọn tất cả"></th><th>Nhân viên</th><th>Phòng ban</th><th class="c">Ngày công</th><th class="c">Vắng mặt</th><th class="c">Đi muộn</th><th class="c">Tổng giờ</th><th class="c">Tổng phạt</th><th>Thao tác</th></tr></thead><tbody>${rows.map(r =>
        `<tr class="${picked.has(r.p.code) ? 'on' : ''}"><td><input type="checkbox" data-at-pick="${r.p.code}" ${picked.has(r.p.code) ? 'checked' : ''} aria-label="Chọn ${r.p.name}"></td><td class="nw"><b>${r.p.name}</b><small>${r.p.code}</small></td><td>${r.p.team}</td><td class="c num t-green"><b style="color:inherit">${r.present}</b></td><td class="c num t-red">${r.absent}</td><td class="c num t-orange">${r.late}</td><td class="c num">${r.hours}h</td><td class="c num t-red">${r.pen ? money(r.pen) : '—'}</td>
          <td>${paid.has(r.p.code) ? '<span class="z-badge green">Đã chuyển duyệt lương</span>' : `<button class="btn pri sm" data-at="pay:${r.p.code}">Duyệt lương</button>`}</td></tr>`).join('') || '<tr class="none"><td colspan="9">Không có dữ liệu</td></tr>'}</tbody></table></div>`
  }
  function tabReport() {
    const all = has() ? STAFF.map(sum) : [], t = key => all.reduce((a, r) => a + r[key], 0), s = fold(find.trim())
    const key = { code: r => r.p.code, team: r => r.p.team, present: r => r.present, leave: r => r.leave, absent: r => r.absent, late: r => r.late, hours: r => r.hours, pen: r => r.pen }[sort[0]]
    const rows = all.filter(r => !s || fold(`${r.p.name} ${r.p.code} ${r.p.team}`).includes(s)).sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * sort[1])
    const th = (id, l, c = 'c') => `<th class="${c} sort" data-at="sort:${id}">${l}${sort[0] === id ? `<i>${sort[1] > 0 ? '▲' : '▼'}</i>` : ''}</th>`, z = (n, tone, pre = '') => n ? `<span class="${tone}">${pre}${n}</span>` : '<span class="z-mute">0</span>'
    return `<div class="at-pad"><div class="at-stats five">${stat(t('present'), 'Tổng ngày công', 'green', 'okc')}${stat(t('absent'), 'Tổng ngày nghỉ', 'red', 'xc')}${stat(t('leave'), 'Tổng nghỉ phép', 'purple', 'cal')}${stat(t('late'), 'Tổng ngày đi muộn', 'orange', 'clock')}${stat(money(t('pen')), 'Tổng tiền phạt', 'red', 'money')}</div>
      <div class="z-row" style="margin:16px 0 12px"><label class="z-find" style="width:260px">${ico(I.search, 'sm')}<input id="atFind" value="${esc(find)}" placeholder="Tìm nhân viên..." aria-label="Tìm nhân viên"></label><span class="z-mute z-xs" id="atCount">${rows.length} nhân viên</span></div></div>
      <div class="z-scroll"><table class="z-tbl"><thead><tr>${th('code', 'Nhân viên', '')}${th('team', 'Phòng ban', '')}${th('present', 'Ngày công')}${th('leave', 'Nghỉ phép')}${th('absent', 'Ngày nghỉ')}${th('late', 'Đi muộn')}${th('hours', 'Tổng giờ')}${th('pen', 'Tiền phạt')}</tr></thead><tbody id="atRep">${rows.map(r =>
        `<tr><td class="nw"><b>${r.p.name}</b><small>${r.p.code}</small></td><td>${r.p.team}</td><td class="c num t-green"><b style="color:inherit">${r.present}</b></td><td class="c num">${z(r.leave, 't-purple')}</td><td class="c num">${z(r.absent, 't-red')}</td><td class="c num">${z(r.late, 't-orange', '◷ ')}</td><td class="c num">${r.hours}h</td><td class="c num">${r.pen ? `<span class="t-red">${money(r.pen)}</span>` : '<span class="z-mute">—</span>'}</td></tr>`).join('') || '<tr class="none"><td colspan="8">Không có dữ liệu</td></tr>'}</tbody></table></div>`
  }
  const cellOf = (code, d) => { const c = has() ? calc(REC[code][d], d) : null, r = REC[code][d]; if (!c) return '<i class="at-c">–</i>'
    const tip = c.st === 'leave' ? 'Nghỉ phép (đã duyệt)' : `${r.in || '?'} – ${r.out || '?'}${c.late ? ` | Muộn ${c.late}p` : ''}${c.pen ? ` | Phạt ${money(c.pen)}đ` : ''}`
    return `<i class="at-c ${SYM[c.st][1]}" title="${tip}">${SYM[c.st][0]}</i>` }
  function tabGrid() {
    if (!has()) return `<div class="z-none">${ico(I.clipok)}<p style="margin-top:8px"><b>Chưa có dữ liệu chấm công</b></p><p>Hãy import file từ máy chấm công</p></div>`
    const days = Array.from({ length: 31 }, (_, i) => i + 1)
    return `<div class="at-pad"><div class="at-legend">${Object.values(SYM).map(([s, t, l]) => `<span class="at-chip ${t}">${s} ${l}</span>`).join('')}<span class="at-chip">– Không có dữ liệu</span></div></div>
      <div class="z-scroll"><table class="z-tbl at-grid"><thead><tr><th class="stick">Nhân viên</th>${days.map(d => `<th class="c ${d === TD ? 'now' : ''}">${d}</th>`).join('')}<th class="c">Công</th><th class="c t-purple">NP</th><th class="c">Muộn</th><th class="r">Phạt (đ)</th></tr></thead><tbody>${STAFF.map(p => { const s = sum(p)
        return `<tr><td class="stick nw"><button class="at-name" data-at="sheet:${p.code}">${p.name}</button><small>${p.code}</small></td>${days.map(d => `<td class="c">${cellOf(p.code, d)}</td>`).join('')}<td class="c num t-green"><b style="color:inherit">${s.present}</b></td><td class="c num t-purple">${s.leave || '–'}</td><td class="c num t-orange">${s.late}</td><td class="r num t-red">${s.pen ? money(s.pen) : '–'}</td></tr>` }).join('')}</tbody></table></div>`
  }
  function tabImport() {
    const n = has() ? STAFF.reduce((a, p) => a + Object.keys(REC[p.code]).length, 0) : 0
    return `<div class="at-pad" style="display:grid;gap:16px"><label class="at-drop ${file ? 'has' : ''}"><input type="file" id="atFile" accept=".xlsx,.xls" hidden>${file ? `${ico(I.okc)}<b>${esc(file.name)}</b><small>${Math.round(file.size / 1024)} KB · Click để đổi file</small>` : `${ico(I.cloud)}<b>Kéo thả file Excel vào đây</b><small>hoặc click để chọn file · Hỗ trợ .xlsx từ máy chấm công</small>`}</label>
      <button class="btn pri block" data-at="import" ${file && !busy ? '' : 'disabled'}>${busy ? '<i class="z-spin" style="width:14px;height:14px;border-width:2px;border-color:#fff;border-top-color:transparent"></i>Đang xử lý...' : `${ico(I.up, 'sm')}Import dữ liệu tháng ${mo}/${yr}`}</button>
      ${result ? `<div class="at-result"><h4>${ico(I.okc, 'sm')}Import thành công</h4><div class="four"><div><b class="num t-blue">${result.all}</b><small>Nhân viên trong file</small></div><div><b class="num t-green">${result.ok}</b><small>Khớp được</small></div><div><b class="num">${result.rec}</b><small>Bản ghi</small></div><div><b class="num t-red">${result.miss.length}</b><small>Không khớp</small></div></div>
        ${result.miss.length ? `<div class="z-strip warn" style="display:block;margin-top:10px">Tên không khớp với hệ thống:<div class="z-row wrap" style="margin-top:6px">${result.miss.map(x => `<span class="z-badge yellow">${x}</span>`).join('')}</div></div>` : ''}</div>` : ''}
      <div><div class="z-row" style="justify-content:space-between;margin-bottom:10px"><h4 class="at-h4">Lịch sử import${n ? ` <small>(${n} bản ghi hiện có)</small>` : ''}</h4>${n ? `<button class="btn sm" style="color:var(--t-bad);border-color:#F5C2BE" data-at="wipe">${ico(I.trash, 'sm')}Xóa toàn bộ tháng ${mo}/${yr}</button>` : ''}</div>
        <div class="at-hist">${(has() ? IMPORTS : []).map(x => `<div><span class="z-grow"><b>${esc(x.name)}</b><small>${x.at} · by ${x.by}</small></span><span class="t-green z-xs">${x.ok} khớp / ${x.all} NV</span><span class="z-xs z-mute">${x.rec} bản ghi</span>${x.miss ? `<span class="t-orange z-xs">${x.miss} không khớp</span>` : ''}<button class="z-x" data-at="unimport:${x.id}" title="Xóa lần import này">${ico(I.trash, 'sm')}</button></div>`).join('') || '<p class="z-none" style="padding:24px">Chưa có lịch sử import tháng này</p>'}</div></div></div>`
  }
  function tabSettings() {
    const tier = (t, key) => `<div class="z-cols"><div><label class="z-lbl">Bậc 1 — từ (phút)</label><input class="z-in" type="number" min="1" value="${t[0]}" data-at-s="${key}.0"></div><div><label class="z-lbl">Mức phạt (đồng)</label><input class="z-in" type="number" min="0" value="${t[2]}" data-at-s="${key}.2"></div>
        <div><label class="z-lbl">Bậc 2 — từ (phút)</label><input class="z-in" type="number" min="1" value="${t[1]}" data-at-s="${key}.1"></div><div><label class="z-lbl">Mức phạt (đồng)</label><input class="z-in" type="number" min="0" value="${t[3]}" data-at-s="${key}.3"></div>
        <div><label class="z-lbl">Bậc 3 — vượt bậc 2</label><div class="z-in off" style="display:flex;align-items:center;background:var(--t-sunk)">Trên ${t[1]} phút</div></div><div><label class="z-lbl">Mức phạt (đồng)</label><input class="z-in" type="number" min="0" value="${t[4]}" data-at-s="${key}.4"></div></div>`
    const card = (icon, tone, title, sub, body, extra = '') => `<section class="z-card"><h4 class="at-h4"><span class="${tone}">${ico(I[icon])}</span>${title}${extra}</h4>${sub ? `<p class="z-xs z-mute" style="margin:-4px 0 12px 28px">${sub}</p>` : ''}${body}</section>`
    const first = (new Date(yr, wm - 1, 1).getDay() + 6) % 7, dim = new Date(yr, wm, 0).getDate(), holDay = d => HOL.some(h => h.date === `${String(wm).padStart(2, '0')}-${String(d).padStart(2, '0')}` || h.date === `${yr}-${String(wm).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
    const on = d => wm === 12 ? WD.has(d) : (first + d - 1) % 7 < 5 && !holDay(d), nOn = Array.from({ length: dim }, (_, i) => i + 1).filter(on).length
    return `<div class="at-set">${card('clock', 't-blue', 'Giờ làm việc', '', `<div class="z-cols"><div><label class="z-lbl">Giờ vào làm</label><input class="z-in" type="time" value="${S.start}" data-at-s="start"><p class="z-xs z-mute" style="margin-top:4px">Đến sau giờ này → đi muộn</p></div><div><label class="z-lbl">Giờ tan làm</label><input class="z-in" type="time" value="${S.end}" data-at-s="end"><p class="z-xs z-mute" style="margin-top:4px">Ra trước giờ này → về sớm</p></div></div>`)}
      ${card('warn', 't-orange', 'Phạt đi muộn', 'Phân cấp theo số phút đi muộn', tier(S.late, 'late'))}${card('out', 't-purple', 'Phạt về sớm', 'Phân cấp theo số phút về sớm', tier(S.early, 'early'))}
      ${card('xc', 't-red', 'Quên chấm công', '', `<label class="z-lbl">Mức phạt mỗi lần quên (đồng)</label><input class="z-in" type="number" min="0" value="${S.miss}" data-at-s="miss">`)}
      ${card('cal', 't-green', 'Hạn mức nghỉ phép / năm', '', `<div class="z-cols" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><label class="z-lbl">Nghỉ phép năm (ngày)</label><input class="z-in" type="number" value="${S.annual}" data-at-s="annual"></div><div><label class="z-lbl">Nghỉ ốm (ngày)</label><input class="z-in" type="number" value="${S.sick}" data-at-s="sick"></div><div><label class="z-lbl">Việc riêng (ngày)</label><input class="z-in" type="number" value="${S.personal}" data-at-s="personal"></div></div>`)}
      ${card('okc', 't-green', 'Ngày nghỉ lễ có lương', '', `${holNew ? `<div class="at-holnew"><div class="z-cols"><div><label class="z-lbl">Ngày (YYYY-MM-DD hoặc MM-DD)</label><input class="z-in" id="holDate" placeholder="vd: 2026-01-27 hoặc 01-27"></div><div><label class="z-lbl">Tên ngày nghỉ</label><input class="z-in" id="holName" placeholder="vd: Tết Nguyên Đán"></div></div>
          <div class="z-row" style="margin-top:10px"><select class="z-in auto" id="holType"><option value="national">Lễ quốc gia</option><option value="company" selected>Công ty</option></select><label class="z-check"><input type="checkbox" id="holYear">Hàng năm</label><span class="z-grow"></span><button class="btn sm" data-at="holnew">Hủy</button><button class="btn pri sm" data-at="holsave">Lưu</button></div></div>` : ''}
        <div class="at-hist">${HOL.map((h, i) => `<div><b class="z-grow">${esc(h.name)}</b><span class="z-xs z-mute">${h.date.length === 5 ? `${h.date.slice(3)}/${h.date.slice(0, 2)} (hàng năm)` : fd(h.date)}</span>${h.type === 'national' ? '<span class="z-badge red">Quốc gia</span>' : '<span class="z-badge blue">Công ty</span>'}<button class="z-x" data-at="holdel:${i}" aria-label="Xóa">${ico(I.x, 'sm')}</button></div>`).join('') || '<p class="z-mute z-xs">Chưa có ngày nghỉ lễ nào</p>'}</div>`, '<button class="z-link pri" style="margin-left:auto" data-at="holnew">+ Thêm</button>')}
      ${card('calc', 't-purple', 'Lịch công tháng', 'Chọn những ngày làm việc trong tháng. Tự động gợi ý từ lịch làm việc và ngày nghỉ lễ.', `<div class="z-row" style="margin-bottom:12px"><select class="z-in auto sm" data-at-wm>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${wm === i + 1 ? 'selected' : ''}>Tháng ${i + 1}</option>`).join('')}</select><select class="z-in auto sm"><option>2025</option><option selected>2026</option><option>2027</option></select></div>
        <div class="at-cal">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d, i) => `<span class="h ${i > 4 ? 'we' : ''}">${d}</span>`).join('')}${'<span></span>'.repeat(first)}${Array.from({ length: dim }, (_, i) => i + 1).map(d => `<button class="${on(d) ? 'on' : (first + d - 1) % 7 > 4 ? 'we' : ''}" ${wm === 12 ? `data-at="wd:${d}"` : ''}>${d}${holDay(d) ? '<i title="Ngày lễ"></i>' : ''}</button>`).join('')}</div>
        <div class="at-legend" style="margin-top:12px"><span><i class="sq on"></i>Ngày công</span><span><i class="sq we"></i>Cuối tuần</span><span><i class="dotx"></i>Ngày lễ</span></div>
        <div class="z-row" style="margin-top:12px;justify-content:space-between"><span>Số công: <b class="t-purple">${nOn}</b> ngày</span><span class="z-row">${wdSaved ? '<button class="z-link bad" data-at="wdreset">Đặt lại mặc định</button>' : ''}<button class="btn pri sm" data-at="wdsave">${wdSaved ? 'Cập nhật lịch công' : 'Lưu lịch công'}</button></span></div>`)}
      <button class="btn pri block" data-at="save">Lưu cài đặt</button></div>`
  }
  let holNew = false
  function hub() {
    const body = { attendance: tabAttendance, report: tabReport, grid: tabGrid, import: tabImport, settings: tabSettings }[tab]()
    return `<div class="z-head"><div><h2>Chấm công</h2><p>Tháng ${mo}/${yr}</p></div></div>
      <div class="z-card flush"><div class="at-bar"><select class="z-in auto sm" data-at-mo>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${mo === i + 1 ? 'selected' : ''}>Tháng ${i + 1}</option>`).join('')}</select><select class="z-in auto sm" data-at-yr>${[2025, 2026, 2027].map(y => `<option ${yr === y ? 'selected' : ''}>${y}</option>`).join('')}</select>
        <div class="at-tabs">${TABS.map(([id, l, ic]) => `<button aria-pressed="${tab === id}" data-at="tab:${id}">${ico(I[ic], 'sm')}<span>${l}</span></button>`).join('')}</div></div><div id="atBody">${body}</div></div>`
  }

  /* ── The sheet of one person, and the edit of one day ── */
  let sheetOf = '', ed = null
  const dur = m => !m ? '–' : m < 60 ? `${m} phút` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
  function sheet() {
    const p = who(sheetOf), days = Array.from({ length: 31 }, (_, i) => i + 1), c = d => calc(REC[p.code][d], d), all = days.map(c)
    const tot = f => all.reduce((a, x) => a + (x ? f(x) : 0), 0), mu = v => v === '–' || v === '0' || v === '' ? 'z-mute' : ''
    const row = (label, f, total, tone = '') => `<tr><th class="stick">${label}</th><td class="tot ${tone}">${total}</td>${days.map(d => { const v = f(REC[p.code][d], c(d), d); return `<td class="${tone} ${mu(v)} ${label.startsWith('Đi muộn') && c(d)?.late ? 'hit' : ''}" data-at="day:${d}">${v}</td>` }).join('')}</tr>`
    return `<div class="at-sheet"><div class="z-scroll"><table><thead><tr><th class="stick">Chỉ số</th><th class="tot">Tổng</th>${days.map(d => `<th data-at="day:${d}" title="Chỉnh sửa ngày ${d}">${d}<i>✎</i></th>`).join('')}</tr></thead><tbody>
      ${row('Vào', (r, x) => !r ? '' : r.in || '–', '', 'g mono')}${row('Ra', (r, x) => !r ? '' : r.out || '–', '', 'r mono')}${row('Ngày công', (r, x) => !x ? '' : x.st === 'absent' ? '0' : '1', all.filter(x => x && x.st !== 'absent').length)}
      ${row('Đi muộn (phút)', (r, x) => !x ? '' : x.late ? dur(x.late) : '0', dur(tot(x => x.late)), 'o')}${row('Về sớm (phút)', (r, x) => !x ? '' : x.early ? dur(x.early) : '0', dur(tot(x => x.early)), 'p')}
      ${row('Phạt (đ)', (r, x) => !x ? '' : x.pen ? money(x.pen) : '–', tot(x => x.pen) ? money(tot(x => x.pen)) : '–', 'r')}${row('Quên chấm công', (r, x) => !r ? '' : !!r.in !== !!r.out ? '1' : '0', days.filter(d => REC[p.code][d] && !!REC[p.code][d].in !== !!REC[p.code][d].out).length)}
      </tbody></table></div><p class="z-xs z-mute" style="margin-top:10px">Nhấn vào cột ngày để chỉnh sửa dữ liệu chấm công cho ngày đó.</p></div>`
  }
  function openSheet(code) {
    sheetOf = code; ed = null; const p = who(code), all = Object.entries(REC[code]).map(([d, r]) => calc(r, +d))
    k.modal(`${p.name}<small>${p.code} · Tháng ${mo}/${yr}</small><span class="at-kpi"><span><b class="t-green">${all.filter(x => x.st !== 'absent').length}</b>Ngày công</span><span><b class="t-orange">${all.reduce((a, x) => a + x.late, 0)}</b>Tổng muộn</span><span><b class="t-red">${money(all.reduce((a, x) => a + x.pen, 0))}đ</b>Tổng phạt</span></span>`, sheet(), 'xxl', () => { if (!ed) draw() })
  }
  function openDay(d) {
    const r = REC[sheetOf][d]; ed = { d, in: r?.in ?? '', out: r?.out ?? '', st: r ? calc(r, d).st : 'present', isNew: !r }
    k.box(`<h3 class="at-edh">Chỉnh sửa chấm công</h3><p class="z-xs z-mute" style="margin-bottom:14px">Ngày ${d}/${mo}/${yr} · ${who(sheetOf).name}</p>
      <div style="display:grid;gap:12px"><div class="z-cols"><div><label class="z-lbl">Giờ vào</label><input class="z-in" type="time" id="edIn" value="${ed.in}"></div><div><label class="z-lbl">Giờ ra</label><input class="z-in" type="time" id="edOut" value="${ed.out}"></div></div>
      <div><label class="z-lbl">Trạng thái</label><select class="z-in" id="edSt">${Object.entries(SYM).map(([v, s]) => `<option value="${v}" ${ed.st === v ? 'selected' : ''}>${s[2]}</option>`).join('')}</select></div>
      <p class="z-xs z-mute">Phạt và giờ muộn sẽ được tính lại tự động theo cài đặt.</p></div><div class="z-foot even"><button class="btn" data-at="edx">Hủy</button><button class="btn pri" data-at="edsave">Lưu thay đổi</button></div>`, 'box wide')
  }

  /* ── Chấm công của tôi ── */
  function clock() {
    const li = (icon, tone, text, extra = '') => `<div class="ck-row"><span class="${tone}">${ico(I[icon])}</span><div class="z-grow">${text}${extra}</div></div>`
    return `<div class="ck"><div><h2 class="ck-h">${ico(I.shield)}Chấm công của tôi</h2><p class="z-mute" style="margin-top:4px">${ME.name} · hình thức <b>Văn phòng</b> · hôm nay ${fd(TODAY)}</p></div>
      <div class="z-strip warn">${ico(I.phone)}<span>Chỉ chấm công bằng <b>điện thoại cá nhân</b>. Hãy mở Work trên điện thoại của bạn. Trang này trên máy tính chỉ để xem.</span></div>
      <div class="z-card flush">${li('phone', 't-green', '<b class="t-green">Thiết bị đã đăng ký và bảo mật Face ID / vân tay</b>')}${li('wifi', 't-green', '<b class="t-green">Đã xác nhận đúng wifi văn phòng</b>', '<button class="z-link pri" style="float:right" data-at="wifi">Kiểm tra lại</button><p class="z-xs z-mute" style="margin-top:2px">IP mạng hiện tại: 203.0.113.24</p>')}${li('camera', 'z-mute', 'Chụp selfie trực tiếp khi chấm công')}</div>
      <div class="z-card"><p style="margin-bottom:12px">Bạn đã chấm vào. Nhớ chấm ra khi hết giờ làm.</p><div class="z-cols"><button class="btn pri block" style="height:46px" disabled>${ico(I.in, 'sm')}Chấm vào</button><button class="btn block" style="height:46px" disabled>${ico(I.out, 'sm')}Chấm ra</button></div>
        <p class="z-xs z-mute" style="margin-top:12px">Mỗi lần chấm cần chụp selfie và xác thực Face ID / vân tay của điện thoại. Ảnh chỉ chụp trực tiếp, không chọn từ thư viện.</p></div>
      <div class="z-card"><h4 class="at-h4">Hôm nay</h4><div class="ck-ev"><b>Vào</b><span class="num">08:21:14</span><span class="z-badge green">Đã ghi nhận</span></div></div></div>`
  }

  /* ── Duyệt chấm công ── */
  const EV = [
    { id: 41, who: 'THN007', date: TODAY, type: 'in', t: '08:47:05', mode: 'office', flags: ['fp_changed'], st: 'review', dev: 'Android Chrome', ip: '203.0.113.24' },
    { id: 40, who: 'THN019', date: '2026-12-10', type: 'out', t: '18:07:32', mode: 'office', flags: ['out_without_in'], st: 'review', dev: 'iPhone Safari', ip: '203.0.113.24' },
    { id: 39, who: 'THN020', date: TODAY, type: 'in', t: '08:19:40', mode: 'remote', flags: ['remote'], st: 'ok', dev: 'iPhone Safari', ip: '198.51.100.7' },
    ...['THN004', 'THN005', 'THN012', 'THN013', 'THN017', 'THN002'].map((c, i) => ({ id: 30 + i, who: c, date: TODAY, type: 'in', t: `${REC[c][TD].in}:${String(11 + i * 7).padStart(2, '0')}`, mode: 'office', flags: [], st: 'ok', dev: i % 2 ? 'Android Chrome' : 'iPhone Safari', ip: '203.0.113.24' })),
    { id: 22, who: 'THN016', date: '2026-12-09', type: 'in', t: '08:26:51', mode: 'office', flags: ['photo_stale'], st: 'rejected', dev: 'Android Chrome', ip: '203.0.113.24', note: 'Ảnh không rõ mặt, đã chấm lại' },
  ]
  const DEV = [{ id: 1, who: 'THN011', from: 'iPhone Safari', to: 'Android Chrome', at: '2026-12-11 08:02', key: 1, why: 'Đổi điện thoại mới' }]
  const MODE = Object.fromEntries(STAFF.map(p => [p.code, p.code === 'THN020' ? 'remote' : 'office']))
  const LOG = rnDeep([['namth', 'review_approve', 'Vũ Thu Hà', '2026-12-09', '2026-12-09 09:14', ''], ['thuha', 'manual_update', 'Mai Thanh Tùng', '2026-12-07', '2026-12-08 08:40', 'Quên chấm ra, có xác nhận của Leader'], ['thuha', 'device_approved', 'Dương Mỹ Linh', '2026-12-05', '2026-12-05 10:22', '']])
  let rtab = 'queue', rf = '2026-12-05', rt = TODAY, ips = '203.0.113.24', chain = ''
  const evRow = e => { const p = who(e.who)
    return `<div class="rv-ev"><div class="id"><b>${p.name}</b> · ${p.code}<small>${fd(e.date)} · ${e.type === 'in' ? 'Vào' : 'Ra'} <b>${e.t}</b> · ${e.mode === 'remote' ? 'Remote' : 'Văn phòng'}</small></div>
      <div class="z-grow">${e.flags.filter(f => f !== 'remote').map(f => `<span class="z-badge yellow">${FLAG[f]}</span>`).join(' ')}<small class="z-xs z-mute" style="display:block;margin-top:3px">${e.dev} · IP ${e.ip || '—'}</small></div>
      <button class="z-link pri" data-at="photo">${ico(I.image, 'xs')} Xem ảnh</button>${badge(EV_ST[e.st][0], EV_ST[e.st][1])}
      ${e.st === 'review' ? `<span class="z-row"><button class="btn sm" data-at="evok:${e.id}">${ico(I.okc, 'sm')}Duyệt</button><button class="btn sm" style="color:var(--t-bad)" data-at="evno:${e.id}">${ico(I.xc, 'sm')}Từ chối</button></span>` : ''}${e.note ? `<p class="note">Ghi chú: ${esc(e.note)}</p>` : ''}</div>` }
  function review() {
    const q = EV.filter(e => e.st === 'review'), all = EV.filter(e => e.date >= rf && e.date <= rt)
    const body = rtab === 'queue' ? (q.map(evRow).join('') || '<p class="z-none">Không có dữ liệu.</p>')
      : rtab === 'all' ? `<div class="at-bar"><input class="z-in auto sm" type="date" value="${rf}" max="${rt}" data-at-rf><span>–</span><input class="z-in auto sm" type="date" value="${rt}" min="${rf}" data-at-rt><span class="z-xs z-mute">${all.length} lần chấm</span></div>${all.map(evRow).join('') || '<p class="z-none">Không có dữ liệu.</p>'}`
      : rtab === 'people' ? `${DEV.length ? `<div class="rv-dev"><h4>${ico(I.phone, 'sm')}Thiết bị chờ duyệt — đối chiếu selfie với ảnh hồ sơ</h4>${DEV.map(d => `<div class="rv-ev"><span class="face">${k.ini(who(d.who).name)}</span><div class="z-grow"><b>${who(d.who).name}</b> · ${d.who}<small>Đổi từ ${d.from} sang ${d.to} · ${d.at} · ${d.key ? 'đã có khoá Face ID / vân tay' : 'chưa tạo khoá'}</small><small>Lý do: ${esc(d.why)}</small></div><button class="z-link pri" data-at="photo">Xem selfie đăng ký</button><button class="btn sm" data-at="devok:${d.id}">Duyệt (thay máy cũ)</button><button class="btn sm" style="color:var(--t-bad)" data-at="devno:${d.id}">Từ chối</button></div>`).join('')}</div>` : ''}
        <div class="z-scroll"><table class="z-tbl"><thead><tr><th>Nhân viên</th><th>Phòng ban</th><th>Hình thức</th><th class="c">Đã đồng ý</th><th>Thiết bị</th><th></th></tr></thead><tbody>${[...STAFF].sort((a, b) => a.name.localeCompare(b.name, 'vi')).map(p => `<tr><td><b>${p.name}</b><small>${p.code}</small></td><td>${p.team}</td><td><select class="z-in auto sm" data-at-mode="${p.code}"><option value="office" ${MODE[p.code] === 'office' ? 'selected' : ''}>Văn phòng</option><option value="remote" ${MODE[p.code] === 'remote' ? 'selected' : ''}>Remote</option></select></td><td class="c">${p.code === 'THN007' ? '<span class="z-mute">—</span>' : '✓'}</td><td>${MODE[p.code + ':reset'] ? 0 : 1}${DEV.some(d => d.who === p.code) ? ' <span class="t-orange">(+1 chờ duyệt)</span>' : ''}</td><td class="r"><button class="z-link pri" data-at="reset:${p.code}">Đặt lại thiết bị</button></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="at-pad" style="display:grid;gap:22px;max-width:640px"><div><h4 class="at-h4">Mạng wifi văn phòng (bắt buộc với nhân viên "Văn phòng")</h4><p class="z-xs z-mute" style="margin-bottom:10px">Hệ thống nhận biết wifi văn phòng qua địa chỉ IP công khai của mạng. Hãy mở trang này khi đang kết nối wifi văn phòng rồi bấm "Thêm IP đang dùng". IP hiện tại của bạn: <b>203.0.113.24</b>. Nhân viên chưa kết nối wifi văn phòng sẽ không chấm công được.</p>
          <label class="z-lbl">Danh sách IP (hoặc đầu IP), cách nhau dấu phẩy</label><input class="z-in" id="rvIps" value="${esc(ips)}" placeholder="Để trống = chưa kiểm tra wifi"><div class="z-row" style="margin-top:10px"><button class="btn sm" data-at="ipadd">Thêm IP đang dùng</button><button class="btn pri sm" data-at="ipsave">Lưu</button></div>
          <p class="z-xs z-mute" style="margin-top:8px">Nếu nhà mạng đổi IP của văn phòng, nhân viên sẽ bị báo chưa kết nối wifi. Khi đó thêm IP mới vào danh sách.</p></div>
        <div><div class="z-row" style="justify-content:space-between"><h4 class="at-h4" style="margin:0">Kiểm tra toàn vẹn dữ liệu chấm công</h4><button class="btn sm" data-at="chain">Kiểm tra ngay</button></div>${chain ? `<p class="t-green" style="margin-top:8px">${chain}</p>` : ''}</div>
        <div><h4 class="at-h4">Nhật ký sửa công và duyệt</h4><div class="rv-log">${LOG.map(([u, a, n, d, t, why]) => `<div><b>${u}</b> · ${a} · ${n} · ${d} · ${t}${why ? `<small>Lý do: ${esc(why)}</small>` : ''}</div>`).join('') || '<p class="z-mute">Chưa có.</p>'}</div></div></div>`
    return `<div class="z-head"><div><h2>${ico(I.shield)}Duyệt chấm công</h2></div></div>
      <div class="z-pills">${[['queue', `Cần duyệt${q.length ? ` (${q.length})` : ''}`], ['all', 'Tất cả chấm công'], ['people', `Nhân viên & thiết bị${DEV.length ? ` (${DEV.length})` : ''}`], ['setup', 'Thiết lập & nhật ký']].map(([id, l]) => `<button class="z-pill soft" aria-pressed="${rtab === id}" data-at="rtab:${id}">${l}</button>`).join('')}</div>
      <div class="z-card flush">${body}</div>`
  }

  function draw() {
    $('#p-attend').innerHTML = `<div class="z"><div class="z-toggle soft at-pages">${[['hub', 'Chấm công'], ['clock', 'Chấm công của tôi'], ['review', 'Duyệt chấm công']].map(([id, l]) => `<button aria-pressed="${page === id}" data-at="page:${id}">${l}</button>`).join('')}</div>${page === 'hub' ? hub() : page === 'clock' ? clock() : review()}</div>`
  }
  const log = (a, name, why = '') => LOG.unshift(['namth', a, name, TODAY, `${TODAY} 10:05`, why])

  R.addEventListener('click', e => {
    const pk = e.target.closest('[data-at-pick]'), al = e.target.closest('[data-at-all]')
    if (pk) { const c = pk.dataset.atPick; picked.has(c) ? picked.delete(c) : picked.add(c); return draw() }
    if (al) { STAFF.every(p => picked.has(p.code)) ? picked.clear() : STAFF.forEach(p => picked.add(p.code)); return draw() }
    const t = e.target.closest('[data-at]'); if (!t || t.disabled) return
    const [a, v] = t.dataset.at.split(':')
    if (a === 'page') { page = v; return draw() }
    if (a === 'tab') { tab = v; return draw() }
    if (a === 'rtab') { rtab = v; return draw() }
    if (a === 'unpick') { picked.clear(); return draw() }
    if (a === 'pay') { paid.add(v); picked.delete(v); draw(); return k.toast('Đã chuyển 1 nhân viên sang Duyệt lương') }
    if (a === 'payall') { const n = picked.size; picked.forEach(c => paid.add(c)); picked.clear(); draw(); return k.toast(`Đã chuyển ${n} nhân viên sang Duyệt lương`) }
    if (a === 'sort') { sort = sort[0] === v ? [v, -sort[1]] : [v, 1]; return draw() }
    if (a === 'sheet') return openSheet(v)
    if (a === 'day') return openDay(+v)
    if (a === 'edx') { ed = null; return openSheet(sheetOf) }
    if (a === 'edsave') {
      const x = { ...ed, in: $('#edIn').value, out: $('#edOut').value, st: $('#edSt').value }
      return k.prompt(x.isNew ? 'Lý do nhập công bằng tay (bắt buộc, được ghi vào nhật ký):' : 'Lý do sửa công (bắt buộc, được ghi vào nhật ký):', why => {
        REC[sheetOf][x.d] = { in: x.in, out: x.out, st: x.st, lock: 1 }; log(x.isNew ? 'manual_create' : 'manual_update', who(sheetOf).name, why); ed = null; openSheet(sheetOf); k.toast('Đã cập nhật chấm công') })
    }
    if (a === 'import') { busy = true; draw(); return setTimeout(() => { busy = false; result = { all: 22, ok: 21, rec: 198, miss: ['Hoang Gia Huyy'] }; IMPORTS.unshift({ id: Date.now(), name: file.name, at: '10:05 11/12/2026', by: 'namth', ok: 21, all: 22, rec: 198, miss: 1 }); draw(); k.toast('Import thành công: 21 nhân viên, 198 bản ghi') }, 1100) }
    if (a === 'unimport') { const x = IMPORTS.find(i => String(i.id) === v); return k.ask(`Xóa lần import "${x.name}"?\n\nToàn bộ dữ liệu chấm công của lần này sẽ bị xóa vĩnh viễn.`, () => { IMPORTS.splice(IMPORTS.indexOf(x), 1); draw(); k.toast(`Đã xóa — ${x.rec} bản ghi chấm công bị xóa`) }, 'Xóa', 'bad') }
    if (a === 'wipe') { const n = STAFF.reduce((s, p) => s + Object.keys(REC[p.code]).length, 0); return k.ask(`Xóa TOÀN BỘ ${n} bản ghi chấm công tháng ${mo}/${yr}?\n\nHành động này không thể hoàn tác.`, () => { STAFF.forEach(p => { REC[p.code] = {} }); IMPORTS.length = 0; result = null; draw(); k.toast(`Đã xóa sạch tháng ${mo}/${yr} — ${n} bản ghi`) }, 'Xóa', 'bad') }
    if (a === 'holnew') { holNew = !holNew; return draw() }
    if (a === 'holsave') { const date = $('#holDate').value.trim(), name = $('#holName').value.trim(); if (!date || !name) return k.toast('Thiếu ngày hoặc tên', 'bad'); HOL.push({ date, name, type: $('#holType').value, yearly: $('#holYear').checked }); holNew = false; draw(); return k.toast('Đã thêm ngày nghỉ!') }
    if (a === 'holdel') { HOL.splice(+v, 1); draw(); return k.toast('Đã xóa') }
    if (a === 'wd') { WD.has(+v) ? WD.delete(+v) : WD.add(+v); return draw() }
    if (a === 'wdsave') { wdSaved = true; draw(); return k.toast('Đã lưu lịch công!') }
    if (a === 'wdreset') { wdSaved = false; WD.clear(); for (let d = 1; d <= 31; d++) if ((d + 0) % 7 !== 5 && d % 7 !== 6) WD.add(d); draw(); return k.toast('Đã đặt lại về mặc định') }
    if (a === 'save') return k.toast('Đã lưu cài đặt chấm công')
    if (a === 'wifi') return draw()
    if (a === 'photo') return k.toast('Không có ảnh (có thể đã quá 90 ngày)', 'bad')
    if (a === 'evok') { const x = EV.find(i => i.id === +v); x.st = 'approved'; log('review_approve', who(x.who).name); draw(); return k.toast('Đã duyệt') }
    if (a === 'evno') { const x = EV.find(i => i.id === +v); return k.prompt('Lý do từ chối (nhân viên sẽ nhận được):', why => { x.st = 'rejected'; x.note = why; log('review_reject', who(x.who).name, why); draw(); k.toast('Đã từ chối') }) }
    if (a === 'devok' || a === 'devno') { const i = DEV.findIndex(d => d.id === +v), d = DEV[i]; DEV.splice(i, 1); log(a === 'devok' ? 'device_approved' : 'device_blocked', who(d.who).name); draw(); return k.toast(a === 'devok' ? 'Đã duyệt thiết bị' : 'Đã từ chối thiết bị') }
    if (a === 'reset') return k.ask(`Xoá toàn bộ thiết bị đã đăng ký của ${who(v).name}? Thiết bị đầu tiên họ chấm công sau đó sẽ được tin lại.`, () => { MODE[v + ':reset'] = 1; log('reset_devices', who(v).name, 'HR đặt lại thiết bị'); draw(); k.toast('Đã đặt lại') })
    if (a === 'ipadd') { const f = $('#rvIps'); if (!f.value.includes('203.0.113.24')) f.value = [f.value.trim(), '203.0.113.24'].filter(Boolean).join(', '); return }
    if (a === 'ipsave') { ips = $('#rvIps').value.trim(); log('office_network', '—'); draw(); return k.toast('Đã lưu mạng văn phòng') }
    if (a === 'chain') { chain = `Toàn vẹn: ${EV.length + 412} sự kiện không bị sửa.`; return draw() }
  })
  R.addEventListener('change', e => {
    const d = e.target.dataset, v = e.target.value
    if ('atMo' in d) { mo = +v; return draw() }
    if ('atYr' in d) { yr = +v; return draw() }
    if ('atWm' in d) { wm = +v; return draw() }
    if ('atRf' in d) { rf = v; return draw() }
    if ('atRt' in d) { rt = v; return draw() }
    if (d.atMode) { MODE[d.atMode] = v; return log('work_mode', who(d.atMode).name) }
    if (d.atS) { const [key, i] = d.atS.split('.'); if (i === undefined) S[key] = e.target.type === 'number' ? +v : v; else S[key][+i] = +v; if (i === '1') draw(); return }
    if (e.target.id === 'atFile') { const f = e.target.files[0]; if (!f) return; if (!/\.xlsx?$/i.test(f.name)) return k.toast('Vui lòng chọn file Excel (.xlsx)', 'bad'); file = f; result = null; draw() }
  })
  R.addEventListener('input', e => { if (e.target.id === 'atFind') { find = e.target.value; const pos = e.target.selectionStart; draw(); const f = $('#atFind'); f.focus(); f.setSelectionRange(pos, pos) } })
  draw()
}

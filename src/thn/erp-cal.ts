// @ts-nocheck
// "Lịch": the HR app's Calendar page. One card: on the left the create button, "Lịch của tôi", a small month and the
// event types; on the right the toolbar and the day, week or month grid, or the table of my events. An event opens a
// detail box (answer, edit, delete); the create and edit form and the type settings are dialogs.
import css from './erp-cal.css?inline'
import { TODAY, NOW, dOf, isoOf, addDays, fd, esc, ico, I } from './erp-kit'

const HOUR = 52, WD = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'], WS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const PAL = ['#2563EB', '#7C3AED', '#059669', '#DC2626', '#D97706', '#0891B2', '#DB2777', '#64748B', '#0F766E', '#4F46E5'], GRAY = '#64748B'
const REMIND = [[0, 'Không nhắc'], [5, 'Trước 5 phút'], [15, 'Trước 15 phút'], [30, 'Trước 30 phút'], [60, 'Trước 1 giờ'], [1440, 'Trước 1 ngày']]
const RSVP = { yes: ['Tham gia', 'green'], maybe: ['Chưa chắc', 'yellow'], no: ['Từ chối', 'red'], '': ['Chưa trả lời', 'gray'] }
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5), hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const sunday = s => addDays(s, -dOf(s).getDay()), dm = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`

export function mountCal(k) {
  const { R, $, ME, PEOPLE, who, face, fold, badge } = k
  k.css(css)
  const TYPES = [{ id: 1, name: 'Họp', color: '#2563EB' }, { id: 2, name: 'Đào tạo', color: '#7C3AED' }, { id: 3, name: 'Sự kiện công ty', color: '#059669' }, { id: 4, name: 'Phỏng vấn', color: '#D97706' }, { id: 5, name: 'Cá nhân', color: '#DB2777' }]
  const A = (...c) => c.map(x => { const [code, r = ''] = x.split(':'); return { code, r } })
  const EV = [
    { id: 1, title: 'Giao ban đầu tuần', type: 1, date: '2026-12-11', s: '09:00', e: '09:45', by: 'THN001', att: A('THN004:yes', 'THN012:yes', 'THN017:yes', 'THN022:yes', 'THN002:yes'), loc: 'Phòng họp lớn', link: 'https://meet.google.com/thn-giao-ban', remind: 15, desc: 'Kết quả tuần, việc tuần tới.' },
    { id: 2, title: 'Duyệt ngân sách quảng cáo tháng 1', type: 1, date: '2026-12-14', s: '14:00', e: '15:00', by: 'THN003', att: A('THN001', 'THN004:yes', 'THN012:maybe', 'THN017:yes'), loc: 'Phòng họp nhỏ', remind: 30 },
    { id: 3, title: 'Phỏng vấn Ads Facebook', type: 4, date: '2026-12-10', s: '09:30', e: '10:30', by: 'THN002', att: A('THN001:yes', 'THN004:yes'), loc: 'Phòng họp nhỏ', remind: 15 },
    { id: 4, title: 'Đào tạo đặt tên campaign', type: 2, date: '2026-12-08', s: '09:30', e: '11:00', by: 'THN004', att: A('THN005:yes', 'THN006:yes', 'THN007:yes', 'THN008:yes', 'THN010:no', 'THN011:yes'), loc: 'Phòng đào tạo', remind: 15 },
    { id: 5, title: 'Họp đối soát COD tháng 11', type: 1, date: '2026-12-09', s: '15:00', e: '16:00', by: 'THN003', att: A('THN001:yes', 'THN009:yes', 'THN021:yes'), link: 'https://meet.google.com/thn-doi-soat', remind: 15 },
    { id: 6, title: 'Gặp đối tác GiaoNhanh', type: 1, date: '2026-12-11', s: '10:30', e: '11:30', by: 'THN001', att: A('THN017:yes', 'THN004:yes', 'THN022:yes'), link: 'https://meet.google.com/thn-giao-nhanh', remind: 15 },
    { id: 7, title: 'Họp Team Thái Lan', type: 1, date: '2026-12-10', s: '14:00', e: '15:00', by: 'THN012', att: A('THN013:yes', 'THN014:yes', 'THN015:yes', 'THN016:yes'), link: 'https://meet.google.com/thn-thai', remind: 15 },
    { id: 8, title: 'Khám sức khoẻ định kỳ', type: 5, date: '2026-12-12', s: '08:00', e: '10:00', by: 'THN001', att: [], loc: 'Phòng khám Hoàn Mỹ', remind: 1440 },
    { id: 9, title: 'Chốt kế hoạch Q1/2027', type: 1, date: '2026-12-14', s: '09:00', e: '11:00', by: 'THN001', att: A('THN004', 'THN012:yes', 'THN017', 'THN003:yes', 'THN022:yes'), loc: 'Phòng họp lớn', remind: 60 },
    { id: 10, title: 'Đào tạo người mới: tuần đầu tiên', type: 2, date: '2026-12-15', s: '13:30', e: '15:00', by: 'THN002', att: A('THN007:yes'), loc: 'Phòng đào tạo', remind: 15 },
    { id: 11, title: 'Phỏng vấn Ads Google', type: 4, date: '2026-12-16', s: '10:00', e: '11:00', by: 'THN002', att: A('THN001', 'THN012:yes'), remind: 15 },
    { id: 12, title: 'Year End Party', type: 3, date: '2026-12-27', allDay: 1, s: '00:00', e: '23:59', by: 'THN002', att: A('THN001:yes'), loc: 'Nhà hàng Riverside', remind: 1440 },
    { id: 13, title: 'Hạn nộp đề nghị thanh toán tháng 12', type: 0, date: '2026-12-11', allDay: 1, s: '00:00', e: '23:59', by: 'THN003', att: A('THN009', 'THN021'), remind: 0 },
    { id: 14, title: 'Họp 1-1 với Leader Malaysia', type: 1, date: '2026-12-07', s: '10:00', e: '10:45', by: 'THN001', att: A('THN017:yes'), link: 'https://meet.google.com/thn-1-1', remind: 15 },
    { id: 15, title: 'Tổng kết tháng 11', type: 3, date: '2026-12-02', s: '16:00', e: '17:30', by: 'THN001', att: A('THN004:yes', 'THN012:yes', 'THN017:yes'), loc: 'Phòng họp lớn', remind: 15 },
    { id: 16, title: 'Duyệt mẫu quảng cáo tháng 1', type: 1, date: '2026-12-11', s: '14:00', e: '15:00', by: 'THN012', att: A('THN001', 'THN013:yes', 'THN016:yes'), loc: 'Phòng họp lớn', remind: 15 },
    { id: 17, title: 'Chốt bảng công tuần', type: 1, date: '2026-12-11', s: '16:30', e: '17:00', by: 'THN002', att: A('THN001:yes'), loc: 'Phòng Nhân sự', remind: 15 },
    { id: 18, title: 'Họp Team Việt Nam', type: 1, date: '2026-12-11', s: '14:30', e: '15:30', by: 'THN004', att: A('THN005:yes', 'THN006:yes', 'THN008:yes'), remind: 15 },
  ]
  let view = 'week', cur = TODAY, mineOnly = false, seq = 40, f = null, fq = '', mq = '', mst = 'open', mrole = 'all', mtype = 'all'
  const off = new Set()
  const typeOf = id => TYPES.find(t => t.id === id), colorOf = e => typeOf(e.type)?.color ?? GRAY
  const mine = e => e.by === ME.code || e.att.some(a => a.code === ME.code)
  const shown = () => EV.filter(e => !off.has(typeOf(e.type) ? e.type : 0) && (!mineOnly || mine(e)))
  const onDay = d => shown().filter(e => e.date === d).sort((a, b) => a.s.localeCompare(b.s))
  const state = e => { const a = `${e.date}T${e.s}`, b = `${e.date}T${e.e}`, n = `${TODAY}T${NOW}`; return n < a ? ['Sắp tới', 'blue'] : n > b ? ['Đã kết thúc', 'gray'] : ['Đang diễn ra', 'green'] }
  const myR = e => e.by === ME.code ? null : e.att.find(a => a.code === ME.code)?.r ?? ''
  const tint = c => `background:color-mix(in srgb, ${c} 16%, #fff);border-left-color:${c};color:color-mix(in srgb, ${c} 70%, #0D1321)`

  /* ── Grids ── */
  function lanes(list) { // side by side when two events overlap
    const out = []; let group = [], end = 0
    const flush = () => { const cols = []; for (const e of group) { let i = cols.findIndex(c => c <= mins(e.s)); if (i < 0) i = cols.length; cols[i] = mins(e.e); out.push([e, i]) } const n = cols.length; out.slice(-group.length).forEach(x => x.push(n)); group = [] }
    for (const e of list) { if (group.length && mins(e.s) >= end) flush(); group.push(e); end = Math.max(end, mins(e.e)) }
    if (group.length) flush(); return out
  }
  function timeGrid(days) {
    const hours = Array.from({ length: 24 }, (_, h) => h), allDay = days.some(d => onDay(d).some(e => e.allDay))
    return `<div class="cl-grid" style="--n:${days.length}"><div class="cl-gh"><span class="gut">GMT+7</span>${days.map(d => `<button class="${d === TODAY ? 'now' : ''}" data-cl="day:${d}"><small>${WS[dOf(d).getDay()]}</small><b>${+d.slice(8)}</b></button>`).join('')}</div>
      ${allDay ? `<div class="cl-all"><span class="gut">Cả ngày</span>${days.map(d => `<div>${onDay(d).filter(e => e.allDay).map(e => `<button class="cl-chip" style="${tint(colorOf(e))}" data-cl="open:${e.id}">${esc(e.title)}</button>`).join('')}</div>`).join('')}</div>` : ''}
      <div class="cl-scroll" id="clScroll"><div class="cl-body"><div class="gut">${hours.map(h => `<span>${h ? `${String(h).padStart(2, '0')}:00` : ''}</span>`).join('')}</div>
        ${days.map(d => `<div class="cl-col ${d === TODAY ? 'now' : ''}" data-cl-slot="${d}">${d === TODAY ? `<i class="cl-line" style="top:${mins(NOW) / 60 * HOUR}px"></i>` : ''}${lanes(onDay(d).filter(e => !e.allDay)).map(([e, i, n]) =>
          `<button class="cl-ev" style="top:${mins(e.s) / 60 * HOUR}px;height:${Math.max(22, (mins(e.e) - mins(e.s)) / 60 * HOUR - 2)}px;left:calc(${i / n * 100}% + 2px);width:calc(${100 / n}% - 4px);${tint(colorOf(e))}" data-cl="open:${e.id}"><b>${esc(e.title)}</b><small>${e.s} – ${e.e}</small>${e.loc ? `<small>${esc(e.loc)}</small>` : ''}</button>`).join('')}</div>`).join('')}</div></div></div>`
  }
  function monthGrid() {
    const first = `${cur.slice(0, 8)}01`, start = sunday(first)
    return `<div class="cl-month"><div class="h">${WS.map(d => `<span>${d}</span>`).join('')}</div><div class="cells">${Array.from({ length: 42 }, (_, i) => addDays(start, i)).map(d => { const l = onDay(d)
      return `<div class="${d.slice(0, 7) === cur.slice(0, 7) ? '' : 'out'} ${d === TODAY ? 'now' : ''}" data-cl-cell="${d}"><b>${+d.slice(8)}</b>${l.slice(0, 3).map(e => `<button class="cl-chip" style="${tint(colorOf(e))}" data-cl="open:${e.id}">${e.allDay ? '' : `<i>${e.s}</i> `}${esc(e.title)}</button>`).join('')}${l.length > 3 ? `<button class="more" data-cl="day:${d}">+${l.length - 3} nữa</button>` : ''}</div>` }).join('')}</div></div>`
  }
  function mineRows() {
    const s = fold(mq.trim())
    return EV.filter(mine).filter(e => { const st = state(e)[0]; return (mst === 'all' || (mst === 'open' ? st !== 'Đã kết thúc' : mst === 'past' ? st === 'Đã kết thúc' : true)) && (mrole === 'all' || (mrole === 'host') === (e.by === ME.code)) && (mtype === 'all' || e.type === +mtype) && (!s || fold(e.title).includes(s)) })
      .sort((a, b) => (a.date + a.s).localeCompare(b.date + b.s))
  }
  function mineTable() {
    const rows = mineRows()
    return `<div class="cl-mine"><div class="z-row wrap bar"><label class="z-find" style="width:230px">${ico(I.search, 'sm')}<input id="clFind" value="${esc(mq)}" placeholder="Tìm sự kiện…" aria-label="Tìm sự kiện"></label>
        <select class="z-in auto sm" data-cl-m="mst">${[['open', 'Sắp tới & đang diễn ra'], ['past', 'Đã kết thúc'], ['all', 'Tất cả trạng thái']].map(([v, l]) => `<option value="${v}" ${mst === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select class="z-in auto sm" data-cl-m="mrole">${[['all', 'Mọi vai trò'], ['host', 'Tôi tổ chức'], ['guest', 'Tôi được mời']].map(([v, l]) => `<option value="${v}" ${mrole === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select class="z-in auto sm" data-cl-m="mtype"><option value="all">Mọi loại lịch</option>${TYPES.map(t => `<option value="${t.id}" ${mtype === String(t.id) ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select><span class="z-xs z-mute" style="margin-left:auto">${rows.length} sự kiện</span></div>
      <div class="z-scroll"><table class="z-tbl"><thead><tr><th>Sự kiện</th><th>Loại</th><th>Trạng thái</th><th>Thời gian</th><th>Người tham gia</th><th>Phản hồi của tôi</th></tr></thead><tbody>${rows.map(e => { const t = typeOf(e.type), r = myR(e), st = state(e)
        return `<tr data-cl="open:${e.id}" style="cursor:pointer"><td><b>${esc(e.title)}</b>${e.loc ? `<small>${esc(e.loc)}</small>` : ''}</td><td><span class="cl-type"><i style="background:${t?.color ?? GRAY}"></i>${esc(t?.name ?? 'Chưa phân loại')}</span></td><td>${badge(st[0], st[1])}</td><td class="nw">${fd(e.date)}<small>${e.allDay ? 'Cả ngày' : `${e.s} – ${e.e}`}</small></td>
          <td><span class="cl-stack">${[e.by, ...e.att.map(a => a.code)].slice(0, 4).map(c => face(who(c).name)).join('')}${e.att.length > 3 ? `<i>+${e.att.length - 3}</i>` : ''}</span></td><td>${r === null ? '<span class="z-mute">Người tổ chức</span>' : badge(RSVP[r][0], RSVP[r][1])}</td></tr>` }).join('') || '<tr class="none"><td colspan="6">Không có sự kiện nào</td></tr>'}</tbody></table></div></div>`
  }
  function label() {
    if (view === 'day') return `${WD[dOf(cur).getDay()]}, ${fd(cur)}`
    if (view === 'week') { const s = sunday(cur); return `${dm(s)} – ${dm(addDays(s, 6))}/${addDays(s, 6).slice(0, 4)}` }
    return `Tháng ${+cur.slice(5, 7)}, ${cur.slice(0, 4)}`
  }
  function mini() {
    const first = `${cur.slice(0, 8)}01`, start = sunday(first), has = new Set(shown().map(e => e.date))
    return `<div class="cl-mini"><div class="z-row"><b class="z-grow">Tháng ${+cur.slice(5, 7)}, ${cur.slice(0, 4)}</b><button class="z-x" data-cl="mm:-1" aria-label="Tháng trước">${ico(I.left, 'sm')}</button><button class="z-x" data-cl="mm:1" aria-label="Tháng sau">${ico(I.right, 'sm')}</button></div>
      <div class="g">${WS.map(d => `<span>${d}</span>`).join('')}${Array.from({ length: 42 }, (_, i) => addDays(start, i)).map(d => `<button class="${d.slice(0, 7) === cur.slice(0, 7) ? '' : 'out'} ${d === TODAY ? 'now' : ''} ${d === cur && d !== TODAY ? 'on' : ''}" data-cl="pick:${d}">${+d.slice(8)}${has.has(d) ? '<i></i>' : ''}</button>`).join('')}</div></div>`
  }
  function draw() {
    const top = $('#clScroll')?.scrollTop
    const days = view === 'day' ? [cur] : Array.from({ length: 7 }, (_, i) => addDays(sunday(cur), i))
    $('#p-calendar').innerHTML = `<div class="z"><div class="z-card flush cl"><aside class="cl-side"><button class="btn dark block" data-cl="new">${ico(I.plus, 'sm')}Tạo sự kiện</button>
        <button class="cl-my" aria-pressed="${mineOnly}" data-cl="my">${ico(I.users, 'sm')}Lịch của tôi<i></i></button>${mini()}
        <div class="cl-types"><h4>Loại lịch</h4>${[...TYPES, { id: 0, name: 'Chưa phân loại', color: GRAY }].map(t => `<label><input type="checkbox" data-cl-type="${t.id}" ${off.has(t.id) ? '' : 'checked'} style="accent-color:${t.color}"><span>${esc(t.name)}</span></label>`).join('')}<button class="z-link" data-cl="types">${ico(I.gear, 'xs')} Cài đặt</button></div></aside>
      <section class="cl-main"><div class="cl-bar"><button class="btn sm" data-cl="today">Hôm nay</button><button class="btn ghost icon sm" data-cl="go:-1" aria-label="Trước">${ico(I.left, 'sm')}</button><button class="btn ghost icon sm" data-cl="go:1" aria-label="Sau">${ico(I.right, 'sm')}</button><b>${view === 'mine' ? 'Lịch của tôi' : label()}</b>
          <div class="z-toggle soft">${[['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng'], ['mine', 'Lịch của tôi']].map(([v, l]) => `<button aria-pressed="${view === v}" data-cl="view:${v}">${l}</button>`).join('')}</div></div>
        ${view === 'month' ? monthGrid() : view === 'mine' ? mineTable() : timeGrid(days)}</section></div></div>`
    const sc = $('#clScroll'); if (sc) sc.scrollTop = top ?? 7.5 * HOUR
  }

  /* ── The detail box ── */
  function detail(id) {
    const e = EV.find(x => x.id === id), t = typeOf(e.type), own = e.by === ME.code, r = myR(e), line = (icon, html) => `<div class="cl-dl">${ico(I[icon], 'sm')}<div>${html}</div></div>`
    k.box(`<header class="cl-dh"><span class="cl-type badge" style="background:color-mix(in srgb, ${t?.color ?? GRAY} 14%, #fff);color:${t?.color ?? GRAY}"><i style="background:${t?.color ?? GRAY}"></i>${esc(t?.name ?? 'Chưa phân loại')}</span><span class="z-grow"></span>${own ? `<button class="z-x" data-cl="edit:${id}" title="Sửa">${ico(I.pen, 'sm')}</button><button class="z-x" data-cl="del:${id}" title="Xoá">${ico(I.trash, 'sm')}</button>` : ''}<button class="z-x" data-z-close aria-label="Đóng">${ico(I.x)}</button></header>
      <h3 class="cl-dt">${esc(e.title)}</h3>
      ${line('clock', `${WD[dOf(e.date).getDay()]}, ${fd(e.date)}<small>${e.allDay ? 'Cả ngày' : `${e.s} – ${e.e}`}</small>`)}${e.loc ? line('pin', esc(e.loc)) : ''}${e.link ? line('video', `<button class="btn pri sm" data-cl="join">Tham gia họp online</button><small class="mono">${esc(e.link.replace('https://', ''))}</small>`) : ''}
      ${e.desc ? line('list', esc(e.desc)) : ''}${e.remind ? line('bell', REMIND.find(x => x[0] === e.remind)[1]) : ''}
      ${line('users', `<b>${e.att.length + 1} người tham gia</b><div class="cl-att"><div>${face(who(e.by).name)}<span class="z-grow">${who(e.by).name}</span><span class="z-badge yellow">${ico(I.crown, 'xs')}Người tổ chức</span></div>${e.att.map(a => `<div>${face(who(a.code).name)}<span class="z-grow">${who(a.code).name}</span>${badge(RSVP[a.r][0], RSVP[a.r][1])}</div>`).join('')}</div>`)}
      ${r !== null ? `<div class="cl-rsvp"><span>Bạn tham dự?</span>${['yes', 'maybe', 'no'].map(v => `<button class="btn sm" aria-pressed="${r === v}" data-cl="rsvp:${id}:${v}">${RSVP[v][0]}</button>`).join('')}</div>` : ''}`, 'box cl-detail')
  }

  /* ── Create / edit ── */
  function form() {
    const found = fq.trim() ? PEOPLE.filter(p => p.code !== ME.code && !f.att.includes(p.code) && fold(p.name).includes(fold(fq.trim()))).slice(0, 6) : []
    return `<input class="cl-title" id="clTitle" value="${esc(f.title)}" placeholder="Thêm tiêu đề sự kiện">
      <div class="z-row wrap">${TYPES.map(t => `<button class="cl-tchip" aria-pressed="${f.type === t.id}" style="--c:${t.color}" data-cl="ftype:${t.id}"><i></i>${esc(t.name)}</button>`).join('')}</div>
      <div class="cl-fl">${ico(I.clock, 'sm')}<div class="z-row wrap"><input class="z-in auto sm" type="date" id="clDate" value="${f.date}">${f.allDay ? '' : `<input class="z-in auto sm" type="time" id="clS" value="${f.s}" step="900"><span>→</span><input class="z-in auto sm" type="time" id="clE" value="${f.e}" step="900">`}<label class="z-check"><input type="checkbox" id="clAll" ${f.allDay ? 'checked' : ''}>Cả ngày</label></div></div>
      <div class="cl-fl">${ico(I.users, 'sm')}<div><div class="z-row wrap" style="margin-bottom:6px"><span class="cl-pp host">${ico(I.crown, 'xs')}${ME.name}</span>${f.att.map(c => `<span class="cl-pp">${who(c).name}<button data-cl="funatt:${c}" aria-label="Bỏ">${ico(I.x, 'xs')}</button></span>`).join('')}</div>
        <input class="z-in sm" id="clWho" value="${esc(fq)}" placeholder="Thêm người tham gia" autocomplete="off">${found.length ? `<div class="dc-drop">${found.map(p => `<button data-cl="fatt:${p.code}">${face(p.name)}<span><b>${p.name}</b><small>${p.role} · ${p.team}</small></span></button>`).join('')}</div>` : ''}</div></div>
      <div class="cl-fl">${ico(I.pin, 'sm')}<input class="z-in sm" id="clLoc" value="${esc(f.loc)}" placeholder="Địa điểm (phòng họp, địa chỉ…)"></div>
      <div class="cl-fl">${ico(I.video, 'sm')}<input class="z-in sm" id="clLink" value="${esc(f.link)}" placeholder="Link họp online (Meet, Zoom…)"></div>
      <div class="cl-fl">${ico(I.list, 'sm')}<textarea class="z-in" id="clDesc" placeholder="Mô tả" style="height:72px">${esc(f.desc)}</textarea></div>
      <div class="cl-fl">${ico(I.clip, 'sm')}<div class="z-row wrap">${f.files.map((x, i) => `<span class="cl-pp">${esc(x)}<button data-cl="funfile:${i}" aria-label="Bỏ">${ico(I.x, 'xs')}</button></span>`).join('')}<button class="btn sm" data-cl="ffile:up">${ico(I.up, 'sm')}Tải tệp lên</button><button class="btn sm" data-cl="ffile:doc">${ico(I.file, 'sm')}Từ Tài liệu</button><button class="btn sm" data-cl="ffile:link">${ico(I.link, 'sm')}Thêm link</button></div></div>
      <div class="cl-fl">${ico(I.bell, 'sm')}<select class="z-in auto sm" id="clRemind">${REMIND.map(([v, l]) => `<option value="${v}" ${f.remind === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="z-foot">${f.id ? `<button class="btn" style="margin-right:auto;color:var(--t-bad);border-color:#F5C2BE" data-cl="del:${f.id}">Xoá</button>` : ''}<button class="btn" data-z-close>Huỷ</button><button class="btn dark" data-cl="fsave">${f.id ? 'Lưu' : 'Tạo sự kiện'}</button></div>`
  }
  const keep = () => { if (!$('#clTitle')) return; Object.assign(f, { title: $('#clTitle').value, date: $('#clDate').value || f.date, loc: $('#clLoc').value, link: $('#clLink').value, desc: $('#clDesc').value, remind: +$('#clRemind').value }); if ($('#clS')) { f.s = $('#clS').value || f.s; f.e = $('#clE').value || f.e } fq = $('#clWho').value }
  function openForm(e, date = cur, s = '09:00', en = '10:00') {
    f = e ? { ...e, att: e.att.map(a => a.code), old: e.att, files: [...(e.files ?? [])], loc: e.loc ?? '', link: e.link ?? '', desc: e.desc ?? '' } : { id: 0, title: '', type: TYPES[0]?.id ?? 0, date, s, e: en, allDay: 0, att: [], files: [], loc: '', link: '', desc: '', remind: 15 }
    fq = ''; k.modal(e ? 'Sửa sự kiện' : 'Tạo sự kiện', form(), 'lg'); setTimeout(() => $('#clTitle')?.focus(), 30)
  }
  const reform = () => { keep(); k.body(form()) }
  function typesBody() {
    return `<div class="cl-tlist">${TYPES.map(t => `<div><span class="cl-pal">${PAL.map(c => `<button style="background:${c}" aria-pressed="${t.color === c}" data-cl="tcol:${t.id}:${c}" aria-label="Màu ${c}"></button>`).join('')}</span><input class="z-in sm" value="${esc(t.name)}" data-cl-tname="${t.id}" style="border-left:4px solid ${t.color}"><button class="z-x" data-cl="tdel:${t.id}" aria-label="Xoá">${ico(I.trash, 'sm')}</button></div>`).join('') || '<p class="z-mute">Chưa có loại lịch nào</p>'}</div>
      <button class="btn sm" style="justify-self:start" data-cl="tadd">${ico(I.plus, 'sm')}Thêm loại lịch</button><div class="z-foot"><button class="btn dark" data-z-close>Xong</button></div>`
  }

  R.addEventListener('click', ev => {
    const t = ev.target.closest('[data-cl]')
    if (!t) {
      const slot = ev.target.closest('[data-cl-slot]'), cell = ev.target.closest('[data-cl-cell]')
      if (slot) { const m = Math.max(0, Math.min(23 * 60, Math.floor((ev.clientY - slot.getBoundingClientRect().top) / HOUR * 2) * 30)); return openForm(null, slot.dataset.clSlot, hm(m), hm(m + 60)) }
      if (cell) return openForm(null, cell.dataset.clCell)
      return
    }
    if (t.disabled) return
    const [a, v, w] = t.dataset.cl.split(':')
    if (a === 'view') { view = v; return draw() }
    if (a === 'today') { cur = TODAY; return draw() }
    if (a === 'go') { if (view === 'day') cur = addDays(cur, +v); else if (view === 'week') cur = addDays(cur, 7 * +v); else { const d = dOf(cur); d.setDate(1); d.setMonth(d.getMonth() + +v); cur = isoOf(d) } return draw() }
    if (a === 'mm') { const d = dOf(cur); d.setDate(1); d.setMonth(d.getMonth() + +v); cur = isoOf(d); return draw() }
    if (a === 'pick') { cur = v; if (view === 'mine') view = 'day'; return draw() }
    if (a === 'day') { cur = v; view = 'day'; return draw() }
    if (a === 'my') { mineOnly = !mineOnly; return draw() }
    if (a === 'new') return openForm(null)
    if (a === 'open') return detail(+v)
    if (a === 'join') return k.toast('Đã mở link họp')
    if (a === 'edit') return openForm(EV.find(e => e.id === +v))
    if (a === 'del') return k.ask('Xoá sự kiện này?', () => { EV.splice(EV.findIndex(e => e.id === +v), 1); draw(); k.toast('Đã xoá sự kiện') }, 'Xoá', 'bad')
    if (a === 'rsvp') { EV.find(e => e.id === +v).att.find(x => x.code === ME.code).r = w; detail(+v); draw(); return k.toast('Đã ghi nhận phản hồi') }
    if (a === 'ftype') { f.type = +v; return reform() }
    if (a === 'fatt') { keep(); f.att.push(v); fq = ''; k.body(form()); return $('#clWho').focus() }
    if (a === 'funatt') { keep(); f.att = f.att.filter(c => c !== v); return k.body(form()) }
    if (a === 'ffile') { keep(); f.files.push({ up: 'Chuong-trinh-hop.pdf', doc: 'Biên bản giao ban tuần 50', link: 'docs.google.com/…' }[v]); return k.body(form()) }
    if (a === 'funfile') { keep(); f.files.splice(+v, 1); return k.body(form()) }
    if (a === 'fsave') {
      keep(); if (!f.title.trim()) { k.toast('Vui lòng nhập tiêu đề', 'bad'); return $('#clTitle').focus() }
      if (!f.allDay && f.e <= f.s) return k.toast('Giờ kết thúc phải sau giờ bắt đầu', 'bad')
      const rec = { id: f.id || ++seq, title: f.title.trim(), type: f.type, date: f.date, s: f.allDay ? '00:00' : f.s, e: f.allDay ? '23:59' : f.e, allDay: f.allDay, by: f.id ? f.by : ME.code, att: f.att.map(c => ({ code: c, r: f.old?.find(o => o.code === c)?.r ?? '' })), loc: f.loc.trim(), link: f.link.trim(), desc: f.desc.trim(), remind: f.remind, files: f.files }
      const i = EV.findIndex(e => e.id === rec.id); i < 0 ? EV.push(rec) : (EV[i] = rec); cur = rec.date; k.close(); draw(); return k.toast(f.id ? 'Đã lưu sự kiện' : 'Đã tạo sự kiện')
    }
    if (a === 'types') return k.modal('Cài đặt lịch', typesBody(), 'md', draw)
    if (a === 'tcol') { typeOf(+v).color = t.dataset.cl.slice(t.dataset.cl.indexOf('#')); return k.body(typesBody()) }
    if (a === 'tadd') { TYPES.push({ id: ++seq, name: 'Loại lịch mới', color: PAL[TYPES.length % PAL.length] }); return k.body(typesBody()) }
    if (a === 'tdel') return k.ask('Xoá loại lịch này? Sự kiện thuộc loại này sẽ thành "Chưa phân loại".', () => { TYPES.splice(TYPES.findIndex(x => x.id === +v), 1); draw(); k.modal('Cài đặt lịch', typesBody(), 'md', draw) }, 'Xoá', 'bad')
  })
  R.addEventListener('change', ev => {
    const d = ev.target.dataset
    if (d.clType !== undefined) { const id = +d.clType; ev.target.checked ? off.delete(id) : off.add(id); return draw() }
    if (d.clM) { if (d.clM === 'mst') mst = ev.target.value; else if (d.clM === 'mrole') mrole = ev.target.value; else mtype = ev.target.value; return draw() }
    if (d.clTname) { typeOf(+d.clTname).name = ev.target.value.trim() || 'Loại lịch'; return }
    if (ev.target.id === 'clAll') { keep(); f.allDay = ev.target.checked ? 1 : 0; return k.body(form()) }
    if (ev.target.id === 'clS' && f) { const len = mins(f.e) - mins(f.s); keep(); f.e = hm(Math.min(23 * 60 + 59, mins(f.s) + Math.max(15, len))); return k.body(form()) }
  })
  R.addEventListener('input', ev => {
    if (ev.target.id === 'clWho') { keep(); k.body(form()); const w = $('#clWho'); w.focus(); return w.setSelectionRange(fq.length, fq.length) }
    if (ev.target.id === 'clFind') { mq = ev.target.value; draw(); const w = $('#clFind'); w.focus(); w.setSelectionRange(mq.length, mq.length) }
  })
  draw()
  return { today: () => EV.filter(e => e.date === TODAY && mine(e)).length }
}

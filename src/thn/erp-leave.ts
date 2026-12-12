// @ts-nocheck
// "Xin nghỉ": the HR app's Phê duyệt page (title "Nghỉ phép"): leave balance, status pills, list or cards, filters for
// approvers, approve / reject / cancel, the "Đăng ký làm bù" section, and the two request dialogs. The viewer is the
// CEO, who approves everyone's requests but not their own.
import { TODAY, dOf, isoOf, addDays, fd, fdt, esc, ico, I, workdays } from './erp-kit'

const TYPES = [['annual', 'Nghỉ có lương', 1], ['sick', 'Nghỉ ốm', 0], ['personal', 'Nghỉ việc riêng', 0], ['maternity', 'Nghỉ thai sản', 0]]
const tOf = v => TYPES.find(t => t[0] === v) ?? [v, v, 0]
const ST = { pending: ['Chờ duyệt', 'yellow'], approved: ['Đã duyệt', 'green'], rejected: ['Từ chối', 'red'] }
const TABS = [['', 'Tất cả'], ['pending', 'Chờ duyệt'], ['approved', 'Đã duyệt'], ['rejected', 'Từ chối']]
const QUOTA = 12
const LV = [
  { id: 15, who: 'THN001', type: 'annual', s: '2026-12-24', e: '2026-12-24', days: .5, half: 'afternoon', reason: 'Việc gia đình', st: 'pending', at: '2026-12-11T09:30' },
  { id: 14, who: 'THN021', type: 'personal', s: '2026-12-18', e: '2026-12-18', days: 1, reason: 'Khám sức khỏe định kỳ', st: 'pending', at: '2026-12-11T09:12' },
  { id: 13, who: 'THN005', type: 'annual', s: '2026-12-15', e: '2026-12-16', days: 2, reason: 'Về quê', st: 'pending', at: '2026-12-11T08:40' },
  { id: 12, who: 'THN012', type: 'annual', s: '2026-12-15', e: '2026-12-16', days: 2, reason: 'Việc gia đình', st: 'pending', at: '2026-12-10T16:20' },
  { id: 11, who: 'THN015', type: 'sick', s: '2026-12-11', e: '2026-12-11', days: 1, reason: 'Sốt, có giấy khám', st: 'approved', at: '2026-12-11T07:05', done: '2026-12-11T07:40' },
  { id: 10, who: 'THN009', type: 'annual', s: '2026-12-11', e: '2026-12-11', days: 1, reason: 'Việc riêng', st: 'approved', at: '2026-12-09T14:02', done: '2026-12-09T15:30' },
  { id: 9, who: 'THN010', type: 'annual', s: '2026-12-10', e: '2026-12-11', days: 2, reason: 'Du lịch cùng gia đình', st: 'approved', at: '2026-12-04T10:15', done: '2026-12-04T11:00' },
  { id: 8, who: 'THN014', type: 'personal', s: '2026-12-08', e: '2026-12-08', days: 1, reason: 'Việc riêng', st: 'approved', at: '2026-12-05T17:20', done: '2026-12-07T08:35' },
  { id: 7, who: 'THN018', type: 'annual', s: '2026-12-24', e: '2026-12-25', days: 2, reason: 'Về quê dịp Giáng sinh', st: 'rejected', at: '2026-12-03T11:48', done: '2026-12-03T15:10', why: 'Trùng đợt chạy quảng cáo cuối năm' },
  { id: 5, who: 'THN001', type: 'annual', s: '2026-11-02', e: '2026-11-04', days: 3, reason: 'Nghỉ phép năm', st: 'approved', at: '2026-10-26T09:00', done: '2026-10-26T10:20' },
]
const OT = [
  { id: 4, who: 'THN007', date: '2026-12-12', reason: 'Bù 3 buổi đi muộn trong tuần', st: 'pending' },
  { id: 3, who: 'THN019', date: '2026-12-19', reason: 'Bù ngày quên chấm công 07/12', st: 'pending' },
  { id: 2, who: 'THN014', date: '2026-12-12', reason: 'Bù ngày nghỉ việc riêng 08/12', st: 'approved' },
  { id: 1, who: 'THN011', date: '2026-12-06', reason: 'Bù buổi sáng 02/12', st: 'rejected', why: 'Chủ nhật văn phòng đóng cửa' },
]

export function mountLeave(k) {
  const { R, $, ME, who, badge } = k
  let tab = '', view = innerWidth >= 768 ? 'list' : 'card', emp = '', time = 'all', month = TODAY.slice(0, 7), from = '', to = '', otTab = '', seq = 20
  let f = null, o = null // the two open forms

  const inTime = l => {
    const hit = (a, b) => l.s <= b && l.e >= a
    if (time === 'week') { const mon = addDays(TODAY, -((dOf(TODAY).getDay() + 6) % 7)); return hit(mon, addDays(mon, 6)) }
    if (time === 'month') return hit(month + '-01', month + '-31')
    if (time === 'range') return !from || !to || hit(from, to)
    return true
  }
  const dayText = l => `${l.days} ngày${l.half ? ` (${l.half === 'morning' ? 'Sáng' : 'Chiều'})` : ''}`
  const stBadge = st => badge(ST[st][0], ST[st][1])
  const lvActs = (l, line = '') => l.st !== 'pending' ? '' : l.who === ME.code ? `<button class="z-link ${line}" data-lv="cancel:${l.id}">Hủy</button>`
    : `<button class="z-link ok ${line}" data-lv="ok:${l.id}">Duyệt</button><button class="z-link bad ${line}" data-lv="no:${l.id}">Từ chối</button>`
  const pills = (cur, list, attr, cls = '') => `<div class="z-pills">${TABS.map(([v, l]) => { const n = list.filter(x => !v || x.st === v).length
    return `<button class="z-pill ${cls}" aria-pressed="${cur === v}" ${attr}="${v}">${l}${n ? `<span class="n">${n}</span>` : ''}</button>` }).join('')}</div>`

  function draw() {
    const mine = LV.filter(l => l.who === ME.code && l.type === 'annual' && l.st === 'approved' && l.s.startsWith('2026')), used = mine.reduce((a, l) => a + l.days, 0)
    const list = LV.filter(l => (!tab || l.st === tab) && (!emp || l.who === emp) && inTime(l)).sort((a, b) => b.at.localeCompare(a.at))
    const ots = OT.filter(x => !otTab || x.st === otTab)
    const paid = l => tOf(l.type)[2]
    const two = t => t ? `${fd(t)}<small>${t.slice(11, 16)}</small>` : '—'
    const table = `<div class="z-card flush"><div class="z-scroll"><table class="z-tbl lv-tbl"><thead><tr><th>Nhân viên</th><th>Loại phép</th><th>Từ ngày</th><th>Đến ngày</th><th>Số ngày</th><th>Lý do</th><th>Ngày tạo đơn</th><th>Ngày duyệt</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${list.map(l =>
      `<tr><td class="nw"><b>${who(l.who).name}</b><small>${l.who}</small></td><td class="nw"><b>${tOf(l.type)[1]}</b><small class="${paid(l) ? 't-green' : 't-orange'}" style="font-weight:500">${paid(l) ? 'Tính công' : 'Không tính công'}</small></td>
        <td class="nw">${fd(l.s)}</td><td class="nw">${fd(l.e)}</td><td class="nw"><b>${dayText(l)}</b></td><td><span class="lv-why">${esc(l.reason) || '—'}</span>${l.st === 'rejected' && l.why ? `<small class="t-red">❌ ${esc(l.why)}</small>` : ''}</td>
        <td class="nw">${two(l.at)}</td><td class="nw">${two(l.done)}</td><td>${stBadge(l.st)}</td><td><span class="z-row" style="gap:2px">${lvActs(l)}</span></td></tr>`).join('') || '<tr class="none"><td colspan="10">Không có đơn nghỉ phép nào</td></tr>'}</tbody></table></div></div>`
    const cards = `<div class="z-card flush lv-cards">${list.map(l => `<div><div class="top"><div><b style="color:var(--t-ink);font-weight:600">${who(l.who).name}</b><span class="z-xs z-mute" style="margin-left:6px">${l.who}</span>
        <div class="z-row wrap" style="margin-top:3px"><b style="font-weight:500">${tOf(l.type)[1]}</b>${badge(paid(l) ? 'Tính công' : 'Không tính công', paid(l) ? 'green' : 'orange')}<span class="z-mute">·</span><span>${dayText(l)}</span></div>
        <div class="z-xs z-mute" style="margin-top:2px">${fd(l.s)} → ${fd(l.e)}</div>${l.reason ? `<div class="z-xs z-mute" style="margin-top:4px">${esc(l.reason)}</div>` : ''}</div>${stBadge(l.st)}</div>
        ${l.st === 'rejected' && l.why ? `<div class="no">❌ Lý do từ chối: ${esc(l.why)}</div>` : ''}${l.st === 'pending' ? `<div class="z-row" style="margin-top:8px">${lvActs(l, 'line')}</div>` : ''}</div>`).join('') || '<div class="z-none">Không có đơn nghỉ phép nào</div>'}</div>`
    $('#p-leave').innerHTML = `<div class="z">
      <div class="z-head"><div><h2>Nghỉ phép</h2><p>${LV.length} đơn</p></div><div class="z-acts"><button class="btn" data-lv="otnew">${ico(I.clock, 'sm')}Đăng ký làm bù</button><button class="btn pri" data-lv="new">${ico(I.plus, 'sm')}Đăng ký nghỉ phép</button></div></div>
      <div class="lv-bal"><div class="z-card lv-left"><span class="sq num">${QUOTA - used}</span><div class="z-grow"><b>Nghỉ có lương còn lại</b><small>Đã dùng ${used} / ${QUOTA} ngày trong năm</small><div class="lv-bar"><i class="${used >= QUOTA ? 'full' : ''}" style="width:${Math.min(used / QUOTA * 100, 100)}%"></i></div></div></div>
        <div class="z-card sunk lv-other"><h4>Các loại nghỉ khác</h4>${TYPES.slice(1).map(t => `<div>${t[1]}<span>Không tính ngày công</span></div>`).join('')}</div></div>
      <div class="z-row">${pills(tab, LV, 'data-lv-tab').replace('class="z-pills"', 'class="z-pills z-grow"')}<div class="z-toggle"><button aria-pressed="${view === 'card'}" data-lv="view:card" title="Card view">${ico(I.grid, 'sm')}</button><button aria-pressed="${view === 'list'}" data-lv="view:list" title="List view">${ico(I.list, 'sm')}</button></div></div>
      <div class="lv-filter"><div><label class="z-lbl">Nhân viên</label><select class="z-in sm auto" data-lvc="emp">${k.peopleOpts('Tất cả nhân viên', emp)}</select></div>
        <div><label class="z-lbl">Thời gian</label><div class="z-row">${[['all', 'Tất cả'], ['week', 'Tuần này'], ['month', 'Tháng'], ['range', 'Khoảng']].map(([v, l]) => `<button class="z-pill sm" aria-pressed="${time === v}" data-lv="time:${v}">${l}</button>`).join('')}</div></div>
        ${time === 'month' ? `<div><label class="z-lbl">Chọn tháng</label><input class="z-in sm auto" type="month" value="${month}" data-lvc="month"></div>` : ''}
        ${time === 'range' ? `<div><label class="z-lbl">Từ ngày</label><input class="z-in sm auto" type="date" value="${from}" data-lvc="from"></div><div><label class="z-lbl">Đến ngày</label><input class="z-in sm auto" type="date" value="${to}" min="${from}" data-lvc="to"></div>` : ''}
        ${emp || time !== 'all' ? '<button class="z-link" data-lv="clear">Xóa lọc</button>' : ''}</div>
      ${view === 'list' ? table : cards}
      <div class="lv-h3" style="margin-top:8px"><h3>${ico(I.clock)}Đăng ký làm bù</h3><span class="z-mute">${OT.length} đơn</span></div>
      ${pills(otTab, OT, 'data-ot-tab', 'or')}
      <div class="z-card flush"><div class="z-scroll"><table class="z-tbl"><thead><tr><th>Nhân viên</th><th>Ngày làm bù</th><th>Lý do</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${ots.map(x =>
        `<tr><td class="nw"><b>${who(x.who).name}</b><small>${x.who}</small></td><td class="nw"><b>${fd(x.date)}</b></td><td>${esc(x.reason) || '—'}${x.st === 'rejected' && x.why ? `<small class="t-red">❌ ${esc(x.why)}</small>` : ''}</td><td>${stBadge(x.st)}</td>
          <td><span class="z-row" style="gap:2px">${x.st !== 'pending' ? '—' : x.who === ME.code ? `<button class="z-link" data-lv="otcancel:${x.id}">Hủy</button>` : `<button class="z-link ok" data-lv="otok:${x.id}">Duyệt</button><button class="z-link bad" data-lv="otno:${x.id}">Từ chối</button>`}</span></td></tr>`).join('') || '<tr class="none"><td colspan="5">Không có đơn làm bù nào</td></tr>'}</tbody></table></div></div>
    </div>`
  }

  /* The leave request dialog */
  const count = () => !f.s || !f.e ? null : f.half ? (workdays(f.s, f.s) ? .5 : 0) : workdays(f.s, f.e)
  function form() {
    const n = count(), part = f.period === 'afternoon' ? 'Buổi chiều' : 'Buổi sáng'
    const info = n === null ? '' : f.half ? (n ? `<div class="z-strip">${ico(I.cal, 'sm')}<span>Số ngày nghỉ: <b>0.5 ngày</b> (${part})</span></div>` : `<div class="z-strip bad">${ico(I.warn, 'sm')}<span>Ngày này không phải ngày làm việc. Vui lòng chọn ngày khác.</span></div>`)
      : n ? `<div class="z-strip">${ico(I.cal, 'sm')}<span>Số ngày làm việc: <b>${n} ngày</b></span></div>` : `<div class="z-strip bad">${ico(I.warn, 'sm')}<span>Khoảng thời gian này không có ngày làm việc. Vui lòng chọn lại.</span></div>`
    return `<div><label class="z-lbl">Nhân viên</label><select class="z-in" data-lvf="emp">${k.peopleOpts('-- Chọn nhân viên --', f.emp)}</select></div>
      <div><label class="z-lbl">Loại phép</label><select class="z-in" data-lvf="type">${TYPES.map(t => `<option value="${t[0]}" ${f.type === t[0] ? 'selected' : ''}>${t[1]}</option>`).join('')}</select></div>
      <div class="z-cols"><div><label class="z-lbl">Từ ngày</label><input class="z-in" type="date" value="${f.s}" data-lvf="s"></div><div><label class="z-lbl">Đến ngày</label><input class="z-in" type="date" value="${f.e}" min="${f.s}" ${f.half ? 'disabled' : ''} data-lvf="e"></div></div>
      <div><label class="z-check"><input type="checkbox" ${f.half ? 'checked' : ''} data-lvf="half">Nghỉ nửa ngày</label>${f.half ? `<div class="lv-half"><button aria-pressed="${f.period !== 'afternoon'}" data-lv="period:morning">🌅 Buổi sáng</button><button aria-pressed="${f.period === 'afternoon'}" data-lv="period:afternoon">🌇 Buổi chiều</button></div>` : ''}</div>
      ${info}<div><label class="z-lbl">Lý do</label><textarea class="z-in" placeholder="Lý do nghỉ phép..." data-lvf="reason">${esc(f.reason)}</textarea></div>
      <div class="z-foot"><button class="btn" data-z-close>Hủy</button><button class="btn pri" data-lv="send" ${n ? '' : 'disabled'}>Gửi đơn</button></div>`
  }
  function otForm() {
    return `<div><label class="z-lbl">Nhân viên</label><select class="z-in" data-otf="emp">${k.peopleOpts('-- Chọn nhân viên --', o.emp)}</select></div>
      <div><label class="z-lbl">Lý do làm bù</label><textarea class="z-in" placeholder="Mô tả lý do cần làm bù..." data-otf="reason">${esc(o.reason)}</textarea></div>
      <div><label class="z-lbl">Ngày làm bù</label><input class="z-in" type="date" min="${addDays(TODAY, 1)}" value="${o.date}" data-otf="date"><p class="z-xs z-mute" style="margin-top:4px">Chỉ được chọn ngày sau hôm nay</p></div>
      <div class="z-foot" style="padding-top:8px"><button class="btn" data-z-close>Hủy</button><button class="btn pri" data-lv="otsend" ${o.reason.trim() && o.date ? '' : 'disabled'}>Gửi đăng ký</button></div>`
  }
  const reject = (title, hint, done) => {
    k.box(`<h3 style="font-size:16px;font-weight:700;color:var(--t-ink);margin-bottom:12px">${title}</h3><textarea class="z-in" id="lvWhy" placeholder="${hint}"></textarea>
      <div class="z-foot even"><button class="btn" data-z-close>Hủy</button><button class="btn bad" data-lv="whyok">Xác nhận từ chối</button></div>`)
    rejecting = done; setTimeout(() => $('#lvWhy')?.focus(), 30)
  }
  let rejecting = null

  R.addEventListener('click', e => {
    const tb = e.target.closest('[data-lv-tab]'), ob = e.target.closest('[data-ot-tab]')
    if (tb) { tab = tb.dataset.lvTab; return draw() }
    if (ob) { otTab = ob.dataset.otTab; return draw() }
    const t = e.target.closest('[data-lv]'); if (!t || t.disabled) return
    const [a, v] = t.dataset.lv.split(':'), l = LV.find(x => x.id === +v), x = OT.find(y => y.id === +v)
    if (a === 'view') { view = v; return draw() }
    if (a === 'time') { time = v; return draw() }
    if (a === 'clear') { emp = ''; time = 'all'; return draw() }
    if (a === 'new') { f = { emp: '', type: 'annual', s: '', e: '', half: false, period: '', reason: '' }; return k.modal('Đăng ký nghỉ phép', form()) }
    if (a === 'otnew') { o = { emp: '', reason: '', date: '' }; return k.modal('Đăng ký làm bù', otForm()) }
    if (a === 'period') { f.period = v; return k.body(form()) }
    if (a === 'send') {
      if (!f.s || !f.e) return k.toast('Vui lòng chọn ngày', 'bad')
      LV.unshift({ id: ++seq, who: f.emp || ME.code, type: f.type, s: f.s, e: f.half ? f.s : f.e, days: count(), half: f.half ? f.period || 'morning' : '', reason: f.reason.trim(), st: 'pending', at: `${TODAY}T10:05` })
      k.close(); tab = ''; draw(); return k.toast('Đã gửi đơn nghỉ phép!')
    }
    if (a === 'otsend') {
      if (o.date <= TODAY) return k.toast('Ngày làm bù phải sau ngày hôm nay', 'bad')
      OT.unshift({ id: ++seq, who: o.emp || ME.code, date: o.date, reason: o.reason.trim(), st: 'pending' }); k.close(); otTab = ''; draw(); return k.toast('Đã gửi đăng ký làm bù!')
    }
    if (a === 'ok') { l.st = 'approved'; l.done = `${TODAY}T10:05`; draw(); return k.toast('Đã duyệt!') }
    if (a === 'no') return reject('Lý do từ chối', 'Nhập lý do từ chối đơn nghỉ phép...', why => { l.st = 'rejected'; l.why = why; l.done = `${TODAY}T10:05` })
    if (a === 'cancel') return k.ask('Hủy đơn nghỉ phép này?', () => { LV.splice(LV.indexOf(l), 1); draw(); k.toast('Đã hủy đơn!') })
    if (a === 'otok') { x.st = 'approved'; draw(); return k.toast('Đã duyệt!') }
    if (a === 'otno') return reject('Lý do từ chối làm bù', 'Nhập lý do từ chối đăng ký làm bù...', why => { x.st = 'rejected'; x.why = why })
    if (a === 'otcancel') return k.ask('Hủy đăng ký làm bù này?', () => { x.st = 'rejected'; x.why = 'Tự hủy'; draw() })
    if (a === 'whyok') {
      const why = $('#lvWhy').value.trim(); if (!why) return k.toast('Vui lòng nhập lý do từ chối', 'bad')
      rejecting(why); rejecting = null; k.close(); draw(); return k.toast('Đã từ chối!')
    }
  })
  R.addEventListener('change', e => {
    const d = e.target.dataset
    if (d.lvc) { const v = e.target.value; if (d.lvc === 'emp') emp = v; else if (d.lvc === 'month') month = v; else if (d.lvc === 'from') { from = v; if (to && to < v) to = v } else to = v; return draw() }
    if (d.lvf && f) {
      const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value
      if (d.lvf === 'reason') return void (f.reason = v)
      f[d.lvf] = v
      if (d.lvf === 'half') { f.period = v ? 'morning' : ''; f.e = f.s }
      if (d.lvf === 's' && (f.half || !f.e || f.e < f.s)) f.e = f.s
      return k.body(form())
    }
    if (d.otf && o) { o[d.otf] = e.target.value; if (d.otf !== 'reason') k.body(otForm()) }
  })
  R.addEventListener('input', e => {
    const d = e.target.dataset
    if (d.lvf === 'reason' && f) f.reason = e.target.value
    if (d.otf === 'reason' && o) { o.reason = e.target.value; const b = $('#zModal [data-lv="otsend"]'); if (b) b.disabled = !(o.reason.trim() && o.date) }
  })
  addEventListener('resize', () => { const v = innerWidth >= 768 ? 'list' : 'card'; if (innerWidth < 768 && view !== 'card' || innerWidth >= 768 && view === 'card' && v !== view) { view = v; draw() } })
  draw()
  /** Figures other parts of the page may show. */
  return { waiting: () => LV.filter(l => l.st === 'pending' && l.who !== ME.code).length }
}

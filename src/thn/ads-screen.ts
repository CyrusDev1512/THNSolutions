// @ts-nocheck
// Quảng cáo (mockup output/thn-redesign/thn-quang-cao-tu-dong.html, approved 15/12/2026; after mrecom.vn's Quảng cáo).
// Two tabs: Sổ chi phí (one line per account per day, plus cost rows typed by hand) and Tài khoản (accounts needing a
// look first). One screen for both data sources: the sample (more.ts) and /api/live (more-live.ts) hand it the same
// shapes through `src`, so a new source is one more adapter, not another screen.
import css from './ops.css?inline'

export type AdAcc = {
  id: string; pf: 'fb' | 'gg'; name: string; who: string; today: number; month: number
  days: Record<string, number> // VND per day of this month
  bars: number[] // the last days, oldest first
  st: 'ok' | 'warn' | 'bad'; why?: string
  act?: { label: string; run: () => void | Promise<void> } // one fix the source can do (read again)
  pick?: boolean // needs a person: the screen offers the Team's people
}
export type AdMan = { date: string; note: string; kind: string; who: string; amt: number }
type Src = {
  teams: () => { id: string; name: string }[]; first?: () => string
  accounts: (team: string) => AdAcc[]; people: (team: string) => string[]
  manual: { list: (team: string) => AdMan[]; add: (team: string, m: AdMan) => void; del: (team: string, i: number) => void }
  sales?: (team: string) => number // month sales (shown value), for %CPQC
  read?: () => string // when the costs were last read, "14:30"
  give?: (team: string, acc: string, who: string) => void
  addAccount?: (team: string, id: string) => string | null // null when added, else what is wrong
}
type Opts = { host: HTMLElement; root: ShadowRoot | Document; icon: (n: string, c?: string) => string; fold: (s: string) => string; src: Src }

const KINDS = ['Nhập tay', 'AGENCY']
const SVG = {
  down: '<svg class="i sm" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>',
  trash: '<svg class="i sm" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
}
const vnDay = (off = 0) => new Date(Date.now() + 7 * 3600e3 - off * 86400e3).toISOString().slice(0, 10)
const dm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const f = n => Math.round(n).toLocaleString('vi-VN')
const tr = n => (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr'
const ini = n => String(n).trim().split(/\s+/).slice(-2).map(w => w[0]).join('').toUpperCase()
const pfTag = p => `<span class="o-pf ${p}">${p === 'fb' ? 'f' : 'G'}</span>`
const who = n => n ? `<span class="o-who"><span class="o-face">${ini(n)}</span>${esc(n)}</span>` : '<span class="o-who none">Chưa có người giữ</span>'

export function mountAds({ host, root, icon, fold, src }: Opts) {
  if (!root.querySelector('style[data-ops]')) { const s = document.createElement('style'); s.dataset.ops = ''; s.textContent = css; ((root as Document).head ?? root).append(s) }
  let team = '', tab = 'led', day = 'all', q = '', per = '', pf = '', adding = false, pick = '', busy = '', err = ''
  const draft = { date: vnDay(), note: '', kind: KINDS[0], who: '', amt: '' }

  const ledger = (acc: AdAcc[], man: AdMan[]) => {
    const want = day === 'today' ? vnDay() : day === 'yest' ? vnDay(1) : ''
    const rows = [...man.map((m, i) => ({ date: m.date, man: m, i, who: m.who, v: m.amt })),
      ...acc.flatMap(a => Object.entries(a.days).filter(([, v]) => v > 0).map(([date, v]) => ({ date, acc: a, who: a.who, v })))]
    return rows.filter(r => (!want || r.date === want) && (!per || r.who === per) && (!pf || r.acc?.pf === pf)
      && (!q || fold([r.acc?.name, r.acc?.id, r.man?.note, r.man?.kind, r.who].join(' ')).includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date) || (a.man ? -1 : 0) - (b.man ? -1 : 0) || b.v - a.v)
  }

  function draw() {
    const T = src.teams(); if (!T.some(t => t.id === team)) team = src.first?.() || T[0]?.id || ''
    const acc = src.accounts(team), man = src.manual.list(team), ppl = src.people(team)
    const manT = man.filter(m => m.date === vnDay()).reduce((a, m) => a + m.amt, 0), manM = man.filter(m => m.date.slice(0, 7) === vnDay().slice(0, 7)).reduce((a, m) => a + m.amt, 0)
    const today = acc.reduce((a, x) => a + x.today, 0) + manT, month = acc.reduce((a, x) => a + x.month, 0) + manM
    const sales = src.sales?.(team) ?? 0, need = acc.filter(a => a.st !== 'ok'), running = acc.filter(a => a.st === 'ok' && a.today > 0).length
    const keepFind = root.activeElement?.dataset?.ad === 'q'
    const head = `<div class="o-h"><div><h2>Quảng cáo</h2>${src.read ? `<div class="o-sub"><span class="o-dot"></span>${esc(src.read())}</div>` : ''}</div>
      <div class="o-acts"><button class="o-btn" data-ad="csv">${SVG.down}Xuất Excel</button></div></div>
      <div class="o-k"><div><b class="num">${tr(today)}</b><small>Chi phí hôm nay</small></div><div><b class="num">${tr(month)}</b><small>Tháng ${+vnDay().slice(5, 7)}</small></div>
      <div class="${sales && month / sales * 100 >= 30 ? 'bad' : ''}"><b class="num">${sales ? (month / sales * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%' : '—'}</b><small>%CPQC tháng</small></div>
      <div><b class="num">${running}</b><small>Có chi phí hôm nay</small></div><div class="${need.length ? 'warn' : ''}"><b class="num">${need.length}</b><small>Cần xem</small></div></div>
      <div class="o-tabs" role="tablist"><button role="tab" aria-selected="${tab === 'led'}" data-ad="tab:led">Sổ chi phí</button><button role="tab" aria-selected="${tab === 'acc'}" data-ad="tab:acc">Tài khoản · ${acc.length}</button></div>
      <div class="o-bar"><label class="o-find">${icon('search', 'sm')}<input data-ad="q" value="${esc(q)}" placeholder="Tài khoản, ID, ghi chú" aria-label="Tìm"></label>
        <select class="o-sel" data-ad="team" aria-label="Team">${T.map(t => `<option value="${t.id}" ${t.id === team ? 'selected' : ''}>Team ${esc(t.name)}</option>`).join('')}</select>
        <select class="o-sel" data-ad="per" aria-label="Nhân sự"><option value="">Mọi nhân sự</option>${ppl.map(p => `<option ${p === per ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
        <select class="o-sel" data-ad="pf" aria-label="Nền tảng"><option value="">Facebook + Google</option><option value="fb" ${pf === 'fb' ? 'selected' : ''}>Facebook</option><option value="gg" ${pf === 'gg' ? 'selected' : ''}>Google</option></select>
        <span class="o-end">${tab === 'led' ? `<span class="o-seg" role="group" aria-label="Ngày">${[['all', 'Cả tháng'], ['today', 'Hôm nay'], ['yest', 'Hôm qua']].map(([k, l]) => `<button aria-pressed="${day === k}" data-ad="day:${k}">${l}</button>`).join('')}</span>
          <button class="o-btn" data-ad="add">${icon('plus', 'sm')}Dòng nhập tay</button>` : src.addAccount ? `<input class="o-f mono" data-ad="newid" placeholder="act_… hoặc 123-456-7890" aria-label="ID tài khoản" style="width:220px"><button class="o-btn" data-ad="addacc">${icon('plus', 'sm')}Thêm tài khoản</button>` : ''}</span></div>
      ${err ? `<p class="o-err" role="alert">${esc(err)}</p>` : ''}`
    host.innerHTML = `<div class="o">${head}${tab === 'led' ? led(acc, man, ppl) : accounts(acc, ppl)}</div>`
    if (keepFind) { const i = host.querySelector('[data-ad=q]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length) }
  }

  function led(acc, man, ppl) {
    const rows = ledger(acc, man), tot = rows.reduce((a, r) => a + r.v, 0)
    const editRow = adding ? `<tr class="edit"><td><input class="o-f" type="date" data-dr="date" value="${draft.date}"></td><td><select class="o-f" data-dr="kind">${KINDS.map(k => `<option ${k === draft.kind ? 'selected' : ''}>${k}</option>`).join('')}</select></td>
      <td><select class="o-f" data-dr="who">${ppl.map(p => `<option ${p === draft.who ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></td><td><input class="o-f num" data-dr="amt" value="${esc(draft.amt)}" placeholder="Số tiền" style="text-align:right"></td>
      <td><input class="o-f" data-dr="note" value="${esc(draft.note)}" placeholder="Ghi chú"></td><td class="r"><button class="o-btn sm pri" data-ad="save">Lưu</button> <button class="o-ib" data-ad="cancel" aria-label="Huỷ">${icon('x', 'sm')}</button></td></tr>` : ''
    const tr_ = r => `<tr class="${r.man ? 'man' : ''}"><td class="num">${dm(r.date)}</td>
      <td>${r.man ? `<span class="o-tag ${r.man.kind === 'AGENCY' ? 'act' : 'warn'}">${esc(r.man.kind)}</span>` : `<div class="o-acc">${pfTag(r.acc.pf)}<div><b>${esc(r.acc.name)}</b><small class="mono">${esc(r.acc.id)}</small></div></div>`}</td>
      <td>${who(r.who)}</td><td class="r"><b class="num">${f(r.v)}</b></td><td style="color:var(--t-ink-3)">${r.man ? esc(r.man.note) : ''}</td>
      <td class="r">${r.man ? `<button class="o-ib" data-ad="del:${r.i}" aria-label="Xoá dòng">${SVG.trash}</button>` : ''}</td></tr>`
    return `<div class="o-tb"><table><thead><tr><th>Ngày</th><th>Tài khoản chạy</th><th>Nhân sự</th><th class="r">CPQC (VND)</th><th>Ghi chú</th><th></th></tr></thead>
      <tbody>${editRow}${rows.slice(0, 400).map(tr_).join('') || (adding ? '' : '<tr><td colspan="6" class="empty">Chưa có chi phí</td></tr>')}</tbody>
      <tfoot><tr><td colspan="3">${f(rows.length)} dòng</td><td class="r num">${f(tot)}</td><td colspan="2"></td></tr></tfoot></table></div>
      <div class="o-cards">${rows.slice(0, 120).map(r => `<div class="o-card ${r.man ? 'man' : ''}"><div class="l1">${r.man ? `<span class="o-tag warn">${esc(r.man.kind)}</span>` : pfTag(r.acc.pf)}<b>${esc(r.man ? r.man.note : r.acc.name)}</b><span class="num">${f(r.v)}</span></div><div class="l2"><span>${dm(r.date)}</span><span>${esc(r.who || 'Chưa có người giữ')}</span></div></div>`).join('')}</div>`
  }

  function accounts(acc, ppl) {
    const L = acc.filter(a => (!per || a.who === per) && (!pf || a.pf === pf) && (!q || fold(a.name + ' ' + a.id).includes(q)))
    const need = L.filter(a => a.st !== 'ok'), run = L.filter(a => a.st === 'ok').sort((a, b) => b.today - a.today || b.month - a.month)
    const btn = a => a.pick ? `<button class="o-btn sm ${pick === a.id ? '' : 'pri'}" data-ad="pick:${a.id}">Gán người</button>`
      : a.act ? `<button class="o-btn sm pri" data-ad="act:${a.id}" ${busy === a.id ? 'disabled' : ''}>${busy === a.id ? 'Đang đọc…' : esc(a.act.label)}</button>` : ''
    const row = a => { const top = Math.max(...a.bars, 1)
      return `<tr><td><div class="o-acc">${pfTag(a.pf)}<div><b>${esc(a.name)}</b><small class="mono">${esc(a.id)}</small></div></div></td><td>${who(a.who)}${pick === a.id ? `<div class="o-pick">${ppl.map(p => `<button class="o-btn sm" data-ad="give:${esc(p)}">${esc(p)}</button>`).join('')}</div>` : ''}</td>
        <td>${a.st === 'ok' ? '<span class="o-tag ok">Đang đọc</span>' : `<span class="o-tag ${a.st}">${esc(a.why || 'Cần xem')}</span>`}</td>
        <td><span class="o-spark" role="img" aria-label="Chi phí ${a.bars.length} ngày">${a.bars.map(v => `<i style="height:${Math.max(3, v / top * 22)}px"></i>`).join('')}</span></td>
        <td class="r"><b class="num">${f(a.today)}</b></td><td class="r num">${f(a.month)}</td><td class="r">${btn(a)}</td></tr>` }
    return `<div class="o-tb"><table><thead><tr><th>Tài khoản</th><th>Người giữ</th><th>Đọc chi phí</th><th>${L[0]?.bars.length ?? ''} ngày</th><th class="r">Hôm nay</th><th class="r">Tháng ${+vnDay().slice(5, 7)}</th><th></th></tr></thead><tbody>
      ${need.length ? `<tr class="grp"><td colspan="7"><b>Cần xem</b> · ${need.length}</td></tr>${need.map(row).join('')}` : ''}
      ${run.length ? `<tr class="grp"><td colspan="7"><b>Đang chạy</b> · ${run.length}</td></tr>${run.map(row).join('')}` : ''}
      ${L.length ? '' : '<tr><td colspan="7" class="empty">Không có tài khoản</td></tr>'}</tbody>
      <tfoot><tr><td colspan="4">${L.length} tài khoản</td><td class="r num">${f(L.reduce((s, a) => s + a.today, 0))}</td><td class="r num">${f(L.reduce((s, a) => s + a.month, 0))}</td><td></td></tr></tfoot></table></div>
      <div class="o-cards">${[...need, ...run].map(a => `<div class="o-card"><div class="l1">${pfTag(a.pf)}<b>${esc(a.name)}</b><span class="num">${f(a.today)}</span></div><div class="l2"><span>${esc(a.who || 'Chưa có người giữ')}</span><span>Tháng ${f(a.month)}</span></div>${a.st !== 'ok' ? `<div class="l3"><span class="o-tag ${a.st}">${esc(a.why || 'Cần xem')}</span> ${btn(a)}</div>` : ''}</div>`).join('')}</div>`
  }

  function csv() {
    const acc = src.accounts(team), rows = tab === 'led' ? ledger(acc, src.manual.list(team)).map(r => [r.date, r.man ? r.man.kind : r.acc.name, r.man ? '' : r.acc.id, r.who, r.v, r.man?.note ?? ''])
      : acc.map(a => [a.name, a.id, a.pf === 'fb' ? 'Facebook' : 'Google', a.who, a.today, a.month])
    const head = tab === 'led' ? ['Ngày', 'Tài khoản chạy', 'ID', 'Nhân sự', 'CPQC (VND)', 'Ghi chú'] : ['Tài khoản', 'ID', 'Nền tảng', 'Người giữ', 'Hôm nay', 'Tháng']
    const body = [head, ...rows].map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + body], { type: 'text/csv' }))
    a.download = `quang-cao-${tab === 'led' ? 'so-chi-phi' : 'tai-khoan'}-${vnDay()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  host.addEventListener('click', async e => {
    const el = e.target.closest('[data-ad]'); if (!el || el.disabled || el.tagName === 'INPUT' || el.tagName === 'SELECT') return
    const [k, ...rest] = el.dataset.ad.split(':'), v = rest.join(':')
    err = ''
    if (k === 'tab') { tab = v; pick = ''; return draw() }
    if (k === 'day') { day = v; return draw() }
    if (k === 'csv') return csv()
    if (k === 'add') { adding = true; Object.assign(draft, { date: vnDay(), note: '', amt: '', who: draft.who || src.people(team)[0] || '' }); return draw() }
    if (k === 'cancel') { adding = false; return draw() }
    if (k === 'save') { const amt = +String(draft.amt).replace(/\D/g, '')
      if (!amt || !draft.note.trim()) { err = 'Cần ghi chú và số tiền'; return draw() }
      src.manual.add(team, { date: draft.date, note: draft.note.trim(), kind: draft.kind, who: draft.who || src.people(team)[0] || '', amt }); adding = false; return draw() }
    if (k === 'del') { src.manual.del(team, +v); return draw() }
    if (k === 'pick') { pick = pick === v ? '' : v; return draw() }
    if (k === 'give') { src.give?.(team, pick, v); pick = ''; return draw() }
    if (k === 'act') { const a = src.accounts(team).find(x => x.id === v); if (!a?.act) return; busy = v; draw(); await a.act.run(); busy = ''; return draw() }
    if (k === 'addacc') { const id = host.querySelector('[data-ad=newid]')?.value.trim() ?? ''; err = src.addAccount?.(team, id) ?? ''; return draw() }
  })
  host.addEventListener('input', e => {
    const t = e.target
    if (t.dataset.ad === 'q') { q = fold(t.value.trim()); return draw() }
    if (t.dataset.dr) draft[t.dataset.dr] = t.value
  })
  host.addEventListener('change', e => {
    const t = e.target, k = t.dataset.ad
    if (k === 'team') { team = t.value; per = ''; pick = ''; adding = false; return draw() }
    if (k === 'per') { per = t.value; return draw() }
    if (k === 'pf') { pf = t.value; return draw() }
    if (t.dataset.dr) draft[t.dataset.dr] = t.value
  })
  host.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.dr) host.querySelector('[data-ad=save]')?.click(); if (e.key === 'Enter' && e.target.dataset.ad === 'newid') host.querySelector('[data-ad=addacc]')?.click() })
  draw()
  return {
    draw,
    /** A Copilot citation points here: stand on its Team; `idle` opens the account list. */
    focus(s: { team?: string; idle?: boolean } = {}) { if (s.team) team = s.team; if (s.idle) tab = 'acc'; draw() },
  }
}

// @ts-nocheck
// Tự động (mockup output/thn-redesign/thn-quang-cao-tu-dong.html, approved 15/12/2026). Tab Luật: one table of rules
// (Khi · Thì · runs today · last run · switch), a click shows the rule and today's runs, Sửa opens the editor
// (Khi / Nếu / Thì / Giờ). Tab Kênh thông báo: Telegram, Zalo, WhatsApp and who each reaches.
// With `api` (the live page, /api/notify) Telegram is real: the bot token goes to the Worker, which seals it, finds the
// groups the bot was added to and sends what the switched-on CRM rules say (cloud/src/notify.ts); rules are saved there.
// What a rule can listen to, test, do and send through are catalogs below (per product), so a new trigger, field,
// action or channel is one line, not new screen code. The demo keeps rules and channel state in the page: nothing
// is sent out and no token leaves the form.
import css from './ops.css?inline'

export type Act = { type: string; ch?: string[]; to?: string[]; msg?: string; opt?: string[] }
export type Rule = {
  p: 'crm' | 'erp'; g: string; when: string; conds: [string, string, string][]; acts: Act[]; then: string; on: boolean
  key?: string; n?: number; last?: string; err?: string; from?: string; to?: string; once?: boolean; limit?: boolean
}

export const CATALOG = {
  crm: {
    when: ['Đơn mới về', 'Đơn mới về từ POS', 'Đơn đổi trạng thái', 'Đơn bị huỷ', 'Đơn giao thành công', 'Đơn bị hoàn', 'Sau mỗi lần đọc chi phí', 'Mỗi 30 phút', 'Mỗi giờ', 'Mỗi sáng 08:00', 'Token sắp hết hạn', 'Nhân sự ngừng chạy'],
    field: ['Tổng tiền', 'Nguồn đơn', 'Team', 'Người chạy', 'Trạng thái', 'SĐT khách', 'Link có mã Ads', '%CPQC người chạy', 'Token còn (ngày)', 'Chi phí hôm nay', 'Số ngày không chạy'],
    to: ['Người chạy', 'Leader', 'CEO', 'Sale giữ đơn', 'Nhóm Team'],
    acts: ['Gửi thông báo', 'Gán người chạy', 'Tạo việc', 'Tự loại đơn', 'Đổi trạng thái đơn', 'Đọc chi phí Facebook, Google'],
    vars: ['{ma_don}', '{khach}', '{sdt}', '{tong_tien}', '{goi}', '{nguoi_chay}', '{team}', '{trang}', '{cpqc}'],
  },
  erp: {
    when: ['Yêu cầu tới lượt', 'Yêu cầu bị trả lại', 'Trước lịch 15 phút', 'Task quá hạn', 'Thử việc còn 7 ngày', 'Có người mới vào Team', 'Mỗi sáng 08:00'],
    field: ['Loại yêu cầu', 'Số tiền', 'Team', 'Người tạo', 'Số ngày quá hạn'],
    to: ['Người duyệt', 'Người tham gia', 'Người làm', 'Leader', 'Nhân sự', 'CEO'],
    acts: ['Gửi thông báo', 'Tạo việc'],
    vars: ['{ma}', '{noi_dung}', '{nguoi_tao}', '{han}', '{team}'],
  },
}
const OPS = ['lớn hơn', 'nhỏ hơn', 'bằng', 'khác', 'có chứa', 'từ', 'trùng trong 7 ngày']
// Notification channels. `fields` is what connecting asks for; `secret` fields are password inputs.
export const CHANNELS = [
  { id: 'tg', name: 'Telegram', mark: 'TG', c: '#229ED9', on: true, sub: '@thn_vanhanh_bot', fields: [['Token bot', 'secret']], list: [['VN · Ads', 1], ['Thái Lan · Ads', 1], ['CEO', 1]] },
  { id: 'zl', name: 'Zalo', mark: 'Z', c: '#0068FF', on: true, sub: 'THN Vận hành', fields: [['Zalo OA ID', ''], ['Access token', 'secret']], list: [] },
  { id: 'wa', name: 'WhatsApp', mark: 'WA', c: '#25D366', on: false, sub: '', fields: [['Phone number ID', ''], ['Access token', 'secret'], ['Mẫu tin', '']], list: [] },
  { id: 'ap', name: 'Trong app', mark: '•', c: '#3D4759', on: true, sub: '', fields: [], list: [], always: true },
]
const CH = Object.fromEntries(CHANNELS.map(c => [c.id, c]))
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const f = n => Math.round(n).toLocaleString('vi-VN')
const opt = (L, v) => L.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')
const lg = c => `<span class="o-lg" style="background:${CH[c].c}" title="${CH[c].name}">${CH[c].mark}</span>`
const ini = n => String(n).trim().split(/\s+/).slice(-2).map(w => w[0]).join('').toUpperCase()
/** "Báo Leader, CEO" from what the rule does. */
export const thenOf = (acts: Act[]) => acts.map(a => a.type === 'Gửi thông báo' ? 'Báo ' + (a.to?.length ? a.to.join(', ') : '…') : a.type).join(', ')
const condTxt = c => `${c[0]} ${c[1]} ${c[2]}`.trim()

type Opts = {
  host: HTMLElement; root: ShadowRoot | Document; icon: (n: string, c?: string) => string
  rules: Rule[]; prod: () => 'crm' | 'erp'; runs: (r: Rule) => number; people: () => string[]
  limit?: { get: () => number; set: (v: number) => void }
  onChange?: (r: Rule, what: string) => void
  api?: { get: () => Promise<any>; post: (b: any) => Promise<any> }
  teams?: () => { id: string; name: string }[]
}
const ROLES = [['', '—'], ['CEO', 'CEO'], ['Leader', 'Leader'], ['Nhóm Team', 'Nhóm Team']]
const vnHm = (iso: string) => new Date(Date.parse(iso) + 7 * 3600e3).toISOString().slice(11, 16)
const vnDay = (iso?: string) => new Date((iso ? Date.parse(iso) : Date.now()) + 7 * 3600e3).toISOString().slice(0, 10)

export function mountAuto({ host, root, icon, rules, prod, runs: fakeRuns, people, limit, onChange, api, teams }: Opts) {
  if (!root.querySelector('style[data-ops]')) { const s = document.createElement('style'); s.dataset.ops = ''; s.textContent = css; ((root as Document).head ?? root).append(s) }
  let tab = 'rules', pick = -1, ed = null, conn = null
  const drw = document.createElement('div'); host.after(drw)
  const mine = () => rules.map((r, i) => [r, i]).filter(([r]) => r.p === prod())
  rules.forEach((r, i) => { r.id ??= r.p + i })
  // Live: the Worker's state. null until it answered (or always, on the sample page).
  let srv = null, note = '', busy = false
  const tgOf = () => { CH.tg.on = !!srv?.tg?.on; CH.tg.sub = srv?.tg?.bot ?? ''; CH.tg.list = [] }
  if (api) {
    CH.zl.on = CH.wa.on = false; CH.zl.sub = ''; tgOf()
    api.get().then(v => {
      srv = v; tgOf()
      for (const x of v.rules ?? []) {
        const r = rules.find(r => r.id === x.id)
        if (r) Object.assign(r, { when: x.when, conds: x.conds, acts: x.acts, on: x.on, from: x.from, to: x.to, once: x.once, then: thenOf(x.acts) || r.then })
        else if (String(x.id).startsWith('n')) rules.push({ ...x, g: 'Mới tạo', then: thenOf(x.acts) })
      }
      draw()
    }).catch(() => {})
  }
  const keep = () => api && srv?.tg?.on && api.post({ op: 'rules', rules: rules.map(({ id, p, when, conds, acts, on, from, to, once }) => ({ id, p, when, conds, acts, on, from, to, once })) }).catch(() => {})
  const liveLog = r => (srv?.log ?? []).filter(l => l[1] === r.id && vnDay(l[0]) === vnDay())
  const runs = r => srv ? liveLog(r).length : fakeRuns(r)
  async function call(body) {
    busy = true; note = ''; drawDrw(); draw()
    const v = await api.post(body).catch(() => ({ ok: false, err: 'Chưa làm được, thử lại sau' }))
    busy = false
    if (!v.ok) note = v.err ?? 'Lỗi'
    else { if (v.tg) { srv = { ...srv, ...v }; tgOf() } if (v.sent) note = `Đã gửi ${v.sent} nhóm` }
    return v
  }

  function log(r: Rule) {
    if (srv) return liveLog(r).slice(0, 6).map(l => [vnHm(l[0]), l[2], l[3]])
    const n = runs(r); if (!n && !r.err) return []
    const [h, m] = (r.last || '10:30').split(':').map(Number), at = k => { const t = Math.max(0, h * 60 + m - k * 17); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` }
    const what = k => r.g === 'Đơn hàng' ? `Đơn #${12871 - k}` : r.then
    const L = n ? Array.from({ length: Math.min(4, n) }, (_, k) => [at(k), k === 2 && r.g === 'Đơn hàng' ? 'skip' : 'ok', what(k)]) : []
    return r.err ? [[r.last, 'bad', r.err], ...L.slice(1)] : L
  }
  function draw() {
    const M = mine(); if (!M.some(([, i]) => i === pick)) pick = M[0]?.[1] ?? -1
    const bad = M.filter(([r]) => r.err && r.on)
    host.innerHTML = `<div class="o"><div class="o-h"><div><h2>Tự động</h2></div><div class="o-acts">${tab === 'rules' ? `<button class="o-btn pri" data-au="new">${icon('plus', 'sm')}Thêm luật</button>` : ''}</div></div>
      <div class="o-tabs" role="tablist"><button role="tab" aria-selected="${tab === 'rules'}" data-au="tab:rules">Luật</button><button role="tab" aria-selected="${tab === 'ch'}" data-au="tab:ch">Kênh thông báo</button></div>
      ${tab === 'rules' ? rulesTab(M, bad) : chTab()}</div>`
  }
  function rulesTab(M, bad) {
    let g = ''
    const row = ([r, i]) => `${r.g !== g ? `<tr class="grp"><td colspan="5"><b>${esc(g = r.g)}</b></td></tr>` : ''}<tr class="${r.on ? '' : 'off'}" aria-selected="${pick === i}" data-au="pick:${i}">
      <td><b>${esc(r.when)}</b>${r.conds.length ? `<span class="o-cond">nếu ${esc(r.conds.map(condTxt).join(' và '))}</span>` : ''}</td>
      <td>${esc(r.then)}${chOf(r).length ? `<span class="o-chs">${chOf(r).map(lg).join('')}</span>` : ''}</td>
      <td class="r num">${runs(r) ? f(runs(r)) : '—'}</td><td class="num">${r.err && r.on ? `<span class="o-bad">Lỗi ${esc(r.last)}</span>` : esc(r.last || '—')}</td>
      <td><button class="o-sw" role="switch" aria-checked="${r.on}" data-au="sw:${i}" aria-label="Bật tắt"></button></td></tr>`
    const r = rules[pick], L = r ? log(r) : []
    return `${bad.map(([r, i]) => `<div class="o-alert"><b>Lỗi ${esc(r.last)}</b><span>${esc(r.err)}</span><button class="o-btn sm" data-au="edit:${i}">Mở luật</button></div>`).join('')}
      <div class="o-au"><div class="o-tb"><table class="o-rt"><thead><tr><th>Khi</th><th>Thì</th><th class="r">Hôm nay</th><th>Lần cuối</th><th style="width:56px">Bật</th></tr></thead><tbody>${M.map(row).join('')}</tbody></table></div>
      ${r ? `<aside class="o-det"><div class="hd"><h3>${esc(r.when)}</h3><button class="o-btn sm" data-au="edit:${pick}">Sửa</button></div>
        <dl><dt>Khi</dt><dd>${esc(r.when)}</dd>${r.conds.length ? `<dt>Nếu</dt><dd>${esc(r.conds.map(condTxt).join(' và '))}</dd>` : ''}<dt>Thì</dt><dd>${esc(r.then)}</dd></dl>
        <h4>Hôm nay</h4>${L.length ? `<table class="o-log">${L.map(x => `<tr><td class="t">${esc(x[0])}</td><td>${esc(x[2])}</td><td class="s ${x[1]}">${x[1] === 'ok' ? 'Xong' : x[1] === 'bad' ? 'Lỗi' : 'Bỏ qua'}</td></tr>`).join('')}</table>` : '<p class="o-none">—</p>'}</aside>` : ''}</div>
      <div class="o-cards">${M.map(([r, i]) => `<div class="o-card" data-au="edit:${i}" style="${r.on ? '' : 'opacity:.6'}"><div class="l1"><b style="white-space:normal">${esc(r.when)}</b><button class="o-sw" role="switch" aria-checked="${r.on}" data-au="sw:${i}" aria-label="Bật tắt"></button></div>
        <div class="l3">${r.conds.length ? 'Nếu ' + esc(r.conds.map(condTxt).join(' và ')) + ' → ' : '→ '}${esc(r.then)}</div><div class="l2"><span>Hôm nay ${runs(r) ? f(runs(r)) : '—'}</span><span>${r.err && r.on ? `<b class="o-bad">Lỗi ${esc(r.last)}</b>` : esc(r.last || '')}</span></div></div>`).join('')}</div>`
  }
  const chOf = r => [...new Set(r.acts.flatMap(a => a.ch ?? []))]
  function chTab() {
    if (srv) {
      const T = teams?.() ?? [], C = srv.chats ?? []
      return `<div class="o-cn">${CHANNELS.filter(c => !c.always).map(c => `<div>${lg(c.id)}<div><b>${c.name}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ''}</div>
        <div class="r2">${c.on ? '<span class="o-tag ok">Đã nối</span>' : '<span class="o-tag mute">Chưa nối</span>'}${c.id === 'tg' ? `<button class="o-btn sm ${c.on ? '' : 'pri'}" data-au="conn:tg">${c.on ? 'Sửa' : 'Nối'}</button>` : ''}</div></div>`).join('')}</div>
      ${CH.tg.on ? `<div class="o-h" style="margin-top:18px"><div><h3 style="margin:0;font-size:15px">Nhóm Telegram · ${C.length}</h3></div><div class="o-acts">${note ? `<span class="o-tag ${/Đã/.test(note) ? 'ok' : 'bad'}">${esc(note)}</span>` : ''}<button class="o-btn sm" data-au="tgfind" ${busy ? 'disabled' : ''}>Tìm nhóm</button><button class="o-btn sm" data-au="tgtest" ${busy || !C.some(c => c.role) ? 'disabled' : ''}>Gửi tin thử</button></div></div>
      <div class="o-tb" style="max-height:none;min-height:0"><table><thead><tr><th>Nhóm</th><th>Nhận tin của</th><th>Team</th></tr></thead><tbody>
        ${C.length ? C.map(c => `<tr><td><span class="o-who">${lg('tg')}${esc(c.title)}</span></td>
          <td><select class="o-sel" data-tgrole="${esc(c.id)}">${ROLES.map(([v, l]) => `<option value="${v}" ${c.role === v ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
          <td><select class="o-sel" data-tgteam="${esc(c.id)}" ${c.role === 'CEO' ? 'disabled' : ''}><option value="">Mọi Team</option>${T.map(t => `<option value="${esc(t.id)}" ${c.team === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></td></tr>`).join('')
        : '<tr><td colspan="3" style="color:var(--mute,#6b7280)">Chưa thấy nhóm nào</td></tr>'}</tbody></table></div>` : ''}`
    }
    const P = people().slice(0, 12), reach = (p, c) => !c.on ? 0 : (p.length + c.id.length) % 4 !== 0
    return `<div class="o-cn">${CHANNELS.filter(c => !c.always).map(c => `<div>${lg(c.id)}<div><b>${c.name}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ''}</div>
        <div class="r2">${c.on ? '<span class="o-tag ok">Đã nối</span>' : '<span class="o-tag mute">Chưa nối</span>'}<button class="o-btn sm ${c.on ? '' : 'pri'}" data-au="conn:${c.id}">${c.on ? 'Sửa' : 'Nối'}</button></div></div>`).join('')}</div>
      <div class="o-tb o-ppl" style="max-height:none;min-height:0;margin-top:16px"><table><thead><tr><th>Người nhận</th>${CHANNELS.filter(c => !c.always).map(c => `<th>${c.name}</th>`).join('')}<th></th></tr></thead>
        <tbody>${P.map(p => `<tr><td><span class="o-who"><span class="o-face">${ini(p)}</span>${esc(p)}</span></td>${CHANNELS.filter(c => !c.always).map(c => `<td class="${reach(p, c) ? 'y' : 'n'}">${reach(p, c) ? 'Nhận được' : 'Chưa liên kết'}</td>`).join('')}<td class="r"><button class="o-btn sm">Gửi link</button></td></tr>`).join('')}</tbody></table></div>`
  }

  function drawDrw() {
    if (conn && srv) { const c = CH.tg
      drw.innerHTML = `<div class="o-scrim" data-au="close"></div><div class="o-dr" role="dialog" aria-label="Telegram"><header>${lg('tg')}<input value="Telegram" readonly aria-label="Kênh"><button class="o-ib" data-au="close" aria-label="Đóng">${icon('x', 'sm')}</button></header><div class="sc">
        <div class="o-lbl">Token bot</div><input class="o-f mono" data-tgtok type="password" autocomplete="off" placeholder="${c.on ? '••••••••  (đã lưu)' : '123456:ABC…'}">
        ${note ? `<div class="o-lbl" style="color:${/Đã/.test(note) ? '#15803d' : '#b91c1c'}">${esc(note)}</div>` : ''}</div>
        <footer>${c.on ? `<button class="o-btn" data-au="tgoff" ${busy ? 'disabled' : ''}>Ngắt</button>` : ''}<span class="sp"><button class="o-btn" data-au="close">Huỷ</button><button class="o-btn pri" data-au="tgsave" ${busy ? 'disabled' : ''}>${busy ? 'Đang nối…' : 'Lưu'}</button></span></footer></div>`
      return }
    if (conn) { const c = CH[conn]
      drw.innerHTML = `<div class="o-scrim" data-au="close"></div><div class="o-dr" role="dialog" aria-label="${c.name}"><header>${lg(c.id)}<input value="${c.name}" readonly aria-label="Kênh"><button class="o-ib" data-au="close" aria-label="Đóng">${icon('x', 'sm')}</button></header><div class="sc">
        ${c.fields.map(([l, t]) => `<div class="o-lbl">${l}</div><input class="o-f ${t ? 'mono' : ''}" type="${t === 'secret' ? 'password' : 'text'}" autocomplete="off" ${t === 'secret' && c.on ? 'placeholder="••••••••  (đã lưu)"' : ''}>`).join('')}
        ${c.list.length ? `<div class="o-lbl">Nhóm đã thêm bot</div><table class="o-log">${c.list.map(([n, ok]) => `<tr><td>${esc(n)}</td><td class="s ${ok ? 'ok' : 'skip'}">${ok ? 'Đã thấy' : 'Chưa thấy'}</td></tr>`).join('')}</table>` : ''}</div>
        <footer><button class="o-btn">Gửi tin thử</button><span class="sp"><button class="o-btn" data-au="close">Huỷ</button><button class="o-btn pri" data-au="connsave">Lưu</button></span></footer></div>`
      return }
    if (!ed) { drw.innerHTML = ''; return }
    const C = CATALOG[ed.r.p], e = ed.d
    drw.innerHTML = `<div class="o-scrim" data-au="close"></div><div class="o-dr" role="dialog" aria-label="Sửa luật"><header><input data-ed="name" value="${esc(e.when)}" readonly tabindex="-1" aria-label="Luật"><button class="o-ib" data-au="close" aria-label="Đóng">${icon('x', 'sm')}</button></header><div class="sc">
      <div class="o-ln"><span class="k">Khi</span><div class="o-fl"><select class="o-f" data-ed="when">${opt([...new Set([e.when, ...C.when])], e.when)}</select><select class="o-f" data-ed="team">${opt(['Mọi Team', ...(e.teams ?? [])], e.team)}</select></div></div>
      <div class="o-ln"><span class="k">Nếu</span><div>${e.conds.map((c, j) => `<div class="o-fl c3"><select class="o-f" data-c="${j}:0">${opt([...new Set([c[0], ...C.field])], c[0])}</select><select class="o-f" data-c="${j}:1">${opt([...new Set([c[1], ...OPS])], c[1])}</select><input class="o-f" data-c="${j}:2" value="${esc(c[2])}"><button class="o-ib" data-au="cdel:${j}" aria-label="Xoá">${icon('x', 'sm')}</button></div>`).join('')}<button class="o-add" data-au="cadd">+ Điều kiện</button></div></div>
      <div class="o-ln"><span class="k">Thì</span><div>${e.acts.map((a, j) => `<div class="o-act"><div class="o-fl c2x"><select class="o-f" data-at="${j}">${opt([...new Set([a.type, ...C.acts])], a.type)}</select><button class="o-ib" data-au="adel:${j}" aria-label="Xoá">${icon('x', 'sm')}</button></div>
        ${a.type === 'Gửi thông báo' ? `<div class="o-fl o-chrow">${CHANNELS.map(c => `<button class="o-ci" style="--c:${c.c}" aria-pressed="${a.ch.includes(c.id)}" data-au="ch:${j}:${c.id}" ${c.on ? '' : 'disabled'} title="${c.name}">${c.mark}</button>`).join('')}<span style="width:6px"></span>${C.to.map(w => `<button class="o-to" aria-pressed="${a.to.includes(w)}" data-au="to:${j}:${w}">${w}</button>`).join('')}</div>
          <textarea class="o-f" rows="3" data-msg="${j}">${esc(a.msg ?? '')}</textarea><select class="o-f o-ins" data-ins="${j}"><option value="">{ } Chèn</option>${C.vars.map(v => `<option>${v}</option>`).join('')}</select>`
        : a.type === 'Tạo việc' ? `<div class="o-fl"><select class="o-f">${opt(C.to, (a.opt ?? [])[0])}</select><select class="o-f">${opt(['30 phút', '2 giờ', 'Cuối ngày'], (a.opt ?? [])[1])}</select></div>`
        : a.type === 'Gán người chạy' ? `<div class="o-fl"><select class="o-f">${opt(['Theo mã Ads', 'Theo campaign', 'Theo page'], (a.opt ?? [])[0])}</select><span></span></div>`
        : a.type === 'Đổi trạng thái đơn' ? `<div class="o-fl"><select class="o-f">${opt(['Chờ xác nhận', 'Đã xác nhận'], (a.opt ?? [])[0])}</select><span></span></div>`
        : a.type === 'Đọc chi phí Facebook, Google' ? '' : `<div class="o-fl"><input class="o-f" placeholder="Lý do" value="${esc((a.opt ?? [])[0] ?? '')}"><span></span></div>`}</div>`).join('')}<button class="o-add" data-au="aadd">+ Việc</button></div></div>
      <div class="o-ln"><span class="k">Giờ</span><div class="o-fl lim"><input class="o-f" data-ed="from" value="${esc(e.from)}"><span>–</span><input class="o-f" data-ed="to" value="${esc(e.to)}"><label class="o-chk"><input type="checkbox" data-ed="once" ${e.once ? 'checked' : ''}>1 lần/đơn</label></div></div>
      </div><footer><button class="o-btn" data-au="test">Chạy thử</button><span class="sp"><button class="o-btn" data-au="close">Huỷ</button><button class="o-btn pri" data-au="save">Lưu</button></span></footer></div>`
  }
  function open(i) {
    const r = i < 0 ? { id: 'n' + Date.now(), p: prod(), g: 'Mới tạo', when: CATALOG[prod()].when[0], conds: [], acts: [{ type: 'Gửi thông báo', ch: ['tg'], to: [CATALOG[prod()].to[0]], msg: '' }], then: '', on: true, n: 0 } : rules[i]
    ed = { i, r, d: { when: r.when, team: 'Mọi Team', teams: [], conds: r.conds.map(c => [...c]), acts: r.acts.map(a => ({ ...a, ch: [...(a.ch ?? [])], to: [...(a.to ?? [])] })), from: r.from ?? '08:00', to: r.to ?? '22:00', once: r.once ?? true } }
    drawDrw()
  }
  function save() {
    const { i, r, d } = ed
    Object.assign(r, { when: d.when, conds: d.conds, acts: d.acts, then: thenOf(d.acts) || r.then, from: d.from, to: d.to, once: d.once })
    if (r.limit && limit) { const v = parseFloat(String(r.conds[0]?.[2] ?? '').replace(',', '.')); if (v > 0) limit.set(v) }
    if (i < 0) { rules.unshift(r); pick = 0 } else pick = i
    onChange?.(r, i < 0 ? 'new' : 'edit'); ed = null; drawDrw(); draw(); keep()
  }

  host.addEventListener('click', clk); drw.addEventListener('click', clk)
  function clk(e) {
    const el = e.target.closest('[data-au]'); if (!el || el.disabled) return
    const [k, a, b] = el.dataset.au.split(':')
    if (k === 'sw') { e.stopPropagation(); const r = rules[+a]; r.on = !r.on; onChange?.(r, 'switch'); keep(); return draw() }
    if (k === 'tab') { tab = a; return draw() }
    if (k === 'pick') { pick = +a; return draw() }
    if (k === 'edit') return open(+a)
    if (k === 'new') return open(-1)
    if (k === 'conn') { conn = a; return drawDrw() }
    if (k === 'connsave') { CH[conn].on = true; conn = null; drawDrw(); return draw() }
    if (k === 'close') { ed = null; conn = null; note = ''; return drawDrw() }
    if (k === 'tgsave') {
      const tok = drw.querySelector('[data-tgtok]').value.trim()
      if (!tok) { if (CH.tg.on) { conn = null; return drawDrw() } note = 'Dán token bot'; return drawDrw() }
      return call({ op: 'tg_connect', token: tok }).then(v => { if (v.ok) { conn = null; tab = 'ch'; keep() } drawDrw(); draw() })
    }
    if (k === 'tgoff') return call({ op: 'tg_off' }).then(v => { if (v.ok) conn = null; drawDrw(); draw() })
    if (k === 'tgfind') return call({ op: 'tg_find' }).then(() => draw())
    if (k === 'tgtest') return call({ op: 'tg_test' }).then(() => draw())
    if (!ed) return
    const d = ed.d
    if (k === 'cadd') { d.conds.push([CATALOG[ed.r.p].field[0], OPS[0], '']); return drawDrw() }
    if (k === 'cdel') { d.conds.splice(+a, 1); return drawDrw() }
    if (k === 'aadd') { d.acts.push({ type: 'Gửi thông báo', ch: ['tg'], to: [CATALOG[ed.r.p].to[0]], msg: '' }); return drawDrw() }
    if (k === 'adel') { d.acts.splice(+a, 1); return drawDrw() }
    if (k === 'ch' || k === 'to') { const x = d.acts[+a], L = k === 'ch' ? x.ch : x.to; const j = L.indexOf(b); j < 0 ? L.push(b) : L.splice(j, 1); return drawDrw() }
    if (k === 'test') { el.textContent = 'Đã chạy thử'; return }
    if (k === 'save') return save()
  }
  host.addEventListener('change', e => {
    const t = e.target, id = t.dataset.tgrole ?? t.dataset.tgteam; if (!id || !srv) return
    const c = srv.chats.find(c => c.id === id), role = t.dataset.tgrole != null ? t.value : c.role, team = t.dataset.tgteam != null ? t.value : c.team
    call({ op: 'tg_role', chat: id, role, team: role === 'CEO' ? '' : team }).then(() => draw())
  })
  drw.addEventListener('input', e => {
    const t = e.target; if (!ed) return
    if (t.dataset.msg) ed.d.acts[+t.dataset.msg].msg = t.value
    if (t.dataset.c) { const [j, k] = t.dataset.c.split(':').map(Number); ed.d.conds[j][k] = t.value }
    if (t.dataset.ed === 'from' || t.dataset.ed === 'to') ed.d[t.dataset.ed] = t.value
  })
  drw.addEventListener('change', e => {
    const t = e.target; if (!ed) return
    if (t.dataset.c) { const [j, k] = t.dataset.c.split(':').map(Number); ed.d.conds[j][k] = t.value }
    if (t.dataset.ed === 'when') { ed.d.when = t.value; drw.querySelector('[data-ed=name]').value = t.value }
    if (t.dataset.ed === 'once') ed.d.once = t.checked
    if (t.dataset.at) { const j = +t.dataset.at; ed.d.acts[j] = t.value === 'Gửi thông báo' ? { type: t.value, ch: ['tg'], to: [CATALOG[ed.r.p].to[0]], msg: '' } : { type: t.value }; drawDrw() }
    if (t.dataset.ins && t.value) { const j = +t.dataset.ins, m = drw.querySelector(`[data-msg="${j}"]`); m.value += t.value; ed.d.acts[j].msg = m.value; t.value = '' }
  })
  return { draw }
}

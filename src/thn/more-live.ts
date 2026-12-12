// @ts-nocheck
// Bệ phóng on the Worker's real figures (/api/live): Nhân sự, Báo cáo chi phí, Quảng cáo, Quản lý đơn hàng, Cấu hình kết nối.
// The demo only reads Facebook, Google and POS and says who an order or a cost belongs to. So these screens show and explain;
// they offer no button that would have to write somewhere. The six other screens have no real source here and stay sample screens.
import { LIVE } from './source'
import { srcMark, srcOff } from './more-logos'
import { MK_KINDS, mkRow, mkOffLine, mkMount, mkLine } from './market'

const SAMPLE = ['feed', 'requests', 'leave', 'attend', 'calendar', 'task', 'docs', 'notes', 'rewards']
const LIMIT = 30, DAYS = 11
const vn = d => new Date(d.getTime() + 7 * 3600e3)
const utc = s => new Date(/Z$|[+-]\d\d:\d\d$/.test(s) ? s : s.slice(0, 19) + 'Z')
const hm = s => s ? vn(utc(s)).toISOString().slice(11, 16) : '—'
const dm = iso => `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}`
const today = () => vn(new Date()).toISOString().slice(0, 10)
const lastDays = () => Array.from({ length: DAYS }, (_, i) => vn(new Date(Date.now() - (DAYS - 1 - i) * 86400e3)).toISOString().slice(0, 10))
const tr = n => (n / 1e6).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' triệu'
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const last = name => name.trim().split(/\s+/).pop()

export function mountMoreLive({ R, $, $$, say, icon, fmt, pct, ini, fold, APPS, drawRuler, isOpen }) {
  const team = id => LIVE.teams.find(t => t.uuid === id), person = id => LIVE.people.find(p => p.uuid === id)
  const real = p => !String(p.uuid).startsWith('unk:')
  let T = '', repOpen = '', repDrawn = false, adIdle = false, adMore = false, pMore = false, picked = '', ordF = '', ordPick = '', ordMore = false, cnOpen = '', cnMore = false

  /** Month to date per person: sales (90%), cost, orders, and the same per day. */
  function tally() {
    const m = today().slice(0, 7), by = new Map()
    for (const [pid, date, n, v, c] of LIVE.days) {
      if (!date.startsWith(m)) continue
      const x = by.get(pid) ?? { s: 0, c: 0, n: 0, d: new Map() }
      x.s += v; x.c += c; x.n += n; x.d.set(date, { s: v, c, n }); by.set(pid, x)
    }
    return by
  }
  /** Cost per ad account: today, month to date, and the last days. */
  function accounts() {
    const t = today(), m = t.slice(0, 7), days = lastDays(), by = new Map()
    for (const [k, date, c] of LIVE.acc_days) { const x = by.get(k) ?? { today: 0, month: 0, d: new Map() }; if (date === t) x.today += c; if (date.startsWith(m)) x.month += c; x.d.set(date, c); by.set(k, x) }
    const off = new Set((LIVE.sources?.log ?? []).filter(l => l[0] === 'google' && !l[4] && /NOT_ENABLED/.test(l[5] ?? '') && Date.now() - utc(l[2]) < 3 * 3600e3).map(l => String(l[1])))
    return LIVE.accounts.map(a => { const x = by.get(`${a.platform}:${a.account_id}`) ?? { today: 0, month: 0, d: new Map() }
      return { ...a, pf: a.platform === 'google' ? 'GG' : 'FB', who: person(a.employee_uuid)?.name ?? '', today: x.today, month: x.month, bars: days.map(d => x.d.get(d) ?? 0), off: a.platform === 'google' && off.has(String(a.account_id).replace(/-/g, '')) } })
  }
  const intake = () => { const r = (LIVE.intake ?? []).find(x => x[0] === today()); return r ? { all: r[1], wait: r[2], cancel: r[3], ok: r[4] } : { all: 0, wait: 0, cancel: 0, ok: 0 } }
  const unheldToday = () => LIVE.days.filter(r => String(r[0]).startsWith('unk:') && r[1] === today()).reduce((a, r) => a + r[2], 0)
  /** How far POS is read: the shop read least far, and how many minutes that is behind now. */
  const posAt = t => { const at = (LIVE.sources?.pos ?? []).filter(s => !t || s[1] === t).map(s => +s[2] || 0); if (!at.length || !Math.min(...at)) return null
    const min = Math.min(...at); return { iso: new Date(min * 1000).toISOString(), lag: Math.max(0, Math.round((Date.now() / 1000 - min) / 60)) } }
  const logOf = (src, ok) => (LIVE.sources?.log ?? []).filter(l => l[0] === src && /\.\./.test(l[1]) && (ok == null || !!l[4] === ok)).sort((a, b) => a[2] < b[2] ? 1 : -1)[0]
  const teamBar = attr => `<div class="seg" role="group" aria-label="Team">${LIVE.teams.map(t => `<button aria-pressed="${t.uuid === T}" data-lv="${attr}:${t.uuid}">${esc(t.name)}</button>`).join('')}</div>`
  const holder = a => a.who ? `<span class="face">${ini(a.who)}</span>${esc(a.who)}` : '<span class="tag act">Theo campaign</span>'

  /* ── Báo cáo chi phí ── */
  function report() {
    const by = tally(), t = team(T), days = lastDays()
    const rows = LIVE.people.filter(p => p.team_uuid === T).map(p => ({ p, ...(by.get(p.uuid) ?? { s: 0, c: 0, n: 0, d: new Map() }) })).filter(r => r.s > 0 || r.c > 0)
    const P = r => r.s > 0 ? r.c / r.s * 100 : Infinity
    const S = rows.reduce((a, r) => a + r.s, 0), C = rows.reduce((a, r) => a + r.c, 0), O = rows.reduce((a, r) => a + r.n, 0)
    const sorted = [...rows].sort((a, b) => S ? P(b) - P(a) || b.c - a.c : b.c - a.c)
    const over = rows.filter(r => r.s > 0 && P(r) >= LIMIT), worst = sorted.find(r => real(r.p) && r.s > 0 && P(r) >= LIMIT)
    // The ruler ends where the Team's highest person is (between 45% and 120%), so people far over the limit still differ.
    const MAXP = Math.min(120, Math.max(45, Math.ceil(Math.max(0, ...rows.filter(r => r.s > 0).map(P)) / 15) * 15)), lim = LIMIT / MAXP * 100
    const pos = p => Math.min(p, MAXP) / MAXP * 100
    const line = (r, sum) => { const p = P(r), isOver = p >= LIMIT && (r.s > 0 || !sum), id = sum ? '' : r.p.uuid, w = pos(p)
      const cells = days.map(d => { const x = r.d?.get(d); return [d, x && x.s > 0 ? x.c / x.s * 100 : x && x.c > 0 ? Infinity : null] })
      const sold = cells.filter(c => c[1] != null && isFinite(c[1])), hot = sold.filter(c => c[1] >= LIMIT), top = sold.sort((a, b) => b[1] - a[1])[0]
      const why = !r.s ? `<b>${esc(r.name)}</b> · chi phí <b>${fmt(r.c)}</b> đ · chưa có đơn`
        : hot.length ? `<b>${esc(r.name)}</b> · vượt ngưỡng <b>${hot.length}/${sold.length} ngày</b> · cao nhất ${dm(top[0])}: ${pct(top[1])}%`
        : `<b>${esc(r.name)}</b> · trong ngưỡng ${sold.length} ngày`
      return `<button class="r-row r-line ${sum ? 'sum' : ''} ${isOver ? 'over' : ''}" ${sum ? 'tabindex="-1" style="cursor:default"' : `data-lv="rep:${id}" aria-expanded="${repOpen === id}"`}><span class="nm"><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></span><span class="track" data-p="${w}"><i ${repDrawn ? `style="width:${w}%"` : ''}></i><u ${repDrawn ? `style="left:${w}%"` : ''}></u></span><span class="p num">${isFinite(p) ? pct(p) + '%' : '—'}</span><span class="v num">${fmt(r.s)}</span><span class="v num">${fmt(r.c)}</span><span class="v num">${fmt(r.n)}</span></button>`
        + (sum ? '' : `<div class="r-days ${repOpen === id ? 'on' : ''}"><p>${why}</p><div class="bars">${cells.map(([d, v]) => `<div><div class="col">${v == null ? '' : `<i class="${v >= LIMIT ? 'over' : ''}" style="height:${pos(v)}%"></i>`}</div><b class="num">${v == null ? '—' : isFinite(v) ? Math.round(v) + '%' : '∞'}</b>${dm(d)}</div>`).join('')}</div></div>`) }
    $('#p-report').innerHTML = say(!rows.length ? [['—', 'Chưa có số']] : [[S ? pct(C / S * 100) + '%' : '—', '%CPQC', S && C / S * 100 >= LIMIT ? 'bad' : ''], [S ? tr(S) : '—', 'Doanh số'], [tr(C), 'Chi phí QC'], [fmt(O), 'Đơn'], S ? [over.length, `Vượt ngưỡng ${LIMIT}%`, over.length ? 'bad' : ''] : null],
        worst ? `<button class="btn pri" data-lv="rep:${worst.p.uuid}">Vì sao ${esc(last(worst.p.name))} cao?</button>` : '')
      + `<div class="rep-bar">${teamBar('team')}<span class="when">Tháng ${+today().slice(5, 7)}/${today().slice(0, 4)} · tính tới ${dm(today())} · ${hm(LIVE.synced_at)}</span></div>`
      + (rows.length ? `<div class="ruler" style="--lim:${lim}%"><div class="r-row r-head"><span>Nhân sự</span><span class="r-scale"><span style="left:0">0%</span><span class="lim" style="left:${lim}%">ngưỡng ${LIMIT}%</span><span style="left:100%;transform:translate(-100%,-50%)">${MAXP}%${MAXP === 120 ? ' trở lên' : ''}</span></span><span class="r">%CPQC</span><span class="r">Doanh số</span><span class="r">Chi phí QC</span><span class="r">Đơn</span></div>
        ${line({ name: `Cả Team ${t.name}`, sub: `${rows.length} dòng nhân sự`, s: S, c: C, n: O }, true)}${sorted.map(r => line({ ...r, name: r.p.name, sub: [r.p.ads_code, r.p.title].filter(Boolean).join(' · ') })).join('')}</div>` : '')
  }

  /* ── Quảng cáo ── */
  function ads() {
    const t = team(T), acc = accounts().filter(a => a.team_uuid === T), days = lastDays()
    const off = acc.filter(a => a.off), run = acc.filter(a => !a.off && a.today > 0).sort((a, b) => b.today - a.today), idle = acc.filter(a => !a.off && !a.today && a.month > 0).sort((a, b) => b.month - a.month), none = acc.filter(a => !a.off && !a.today && !a.month)
    const sumT = acc.reduce((a, x) => a + x.today, 0), sumM = acc.reduce((a, x) => a + x.month, 0), fb = logOf('facebook', true)
    const row = a => { const top = Math.max(...a.bars, 1)
      return `<div class="ad-row ad-line"><span class="ad-acc"><span class="ad-pf mono">${a.pf}</span><span><b>${esc(a.name || a.account_id)}</b><small class="mono">${esc(a.account_id)}</small></span></span>
        <span class="ad-who">${holder(a)}</span>
        <span class="ad-hours" role="img" aria-label="Chi phí ${DAYS} ngày gần nhất">${a.bars.map((v, i) => `<i class="${i === DAYS - 1 ? 'now' : ''}" style="height:${Math.max(6, v / top * 100)}%" title="${dm(days[i])}: ${fmt(v)} đ"></i>`).join('')}</span>
        <span class="v num">${fmt(a.today)}</span><span class="v m num">${fmt(a.month)}</span><span class="ad-act"></span></div>`
        + (a.off ? `<div class="ad-note"><span>Đang tắt · CUSTOMER_NOT_ENABLED</span></div>` : '') }
    $('#p-ads').innerHTML = say([[acc.length, 'Tài khoản'], [tr(sumT), 'Hôm nay'], [tr(sumM), `Tháng ${+today().slice(5, 7)}`], off.length ? [off.length, 'Google đang tắt', 'warn'] : [idle.length, 'Hôm nay chưa chạy']],
        acc.length ? `<button class="more" data-lv="admore" aria-expanded="${adMore}">Chi tiết</button>` : '')
      + `<div class="extra" ${adMore ? '' : 'hidden'}><span><b>${acc.filter(a => a.pf === 'FB').length}</b> tài khoản Facebook</span><span><b>${acc.filter(a => a.pf === 'GG').length}</b> tài khoản Google</span><span><b>${run.length}</b> có chi phí hôm nay</span><span><b>${none.length}</b> chưa có chi phí trong tháng</span><span>Đọc mỗi giờ${fb ? ` · gần nhất <b>${hm(fb[2])}</b>` : ''}</span></div>`
      + `<div class="rep-bar">${teamBar('team')}<span class="when">Chỉ đọc · cập nhật ${hm(LIVE.synced_at)}</span></div>`
      + (acc.length ? `<div class="ruler"><div class="ad-row r-head"><span>Tài khoản</span><span>Người giữ</span><span>${DAYS} ngày gần nhất</span><span class="r">Hôm nay</span><span class="r">Tháng ${+today().slice(5, 7)}</span><span></span></div>
        ${off.length ? `<h3 class="ad-sec need">Cần xem<small>${off.length} tài khoản Google bị tắt</small></h3>${off.map(row).join('')}` : ''}
        ${run.length ? `<h3 class="ad-sec">Có chi phí hôm nay<small>${run.length} tài khoản, xếp theo chi phí hôm nay</small></h3>${run.map(row).join('')}` : ''}
        ${idle.length ? `<h3 class="ad-sec">Hôm nay chưa có chi phí<small>${idle.length} tài khoản đã chạy trong tháng</small><button class="more" style="margin-left:auto" data-lv="adidle" aria-expanded="${adIdle}">${adIdle ? 'Thu gọn' : 'Xem danh sách'}</button></h3>${adIdle ? idle.map(row).join('') : ''}` : ''}
        </div>` : '')
  }

  /* ── Nhân sự ── */
  function people() {
    const by = tally(), all = LIVE.people.filter(real), active = all.filter(p => by.has(p.uuid)), noCode = all.filter(p => !p.ads_code).length
    const row = p => `<button class="who" aria-pressed="${picked === p.uuid}" data-lv="who:${p.uuid}" data-name="${fold(p.name)}"><span class="face">${ini(p.name)}</span><span><b>${esc(p.name)}</b><small>${esc(p.title || 'Nhân sự')}${p.ads_code ? `<span class="mono">${esc(p.ads_code)}</span>` : ''}</small></span>${by.has(p.uuid) ? '' : '<span class="tag" style="background:var(--t-sunk);color:var(--t-ink-3)">Chưa chạy</span>'}</button>`
    const keep = R.activeElement?.id === 'whoFind' ? R.activeElement.value : ''
    $('#p-people').innerHTML = say([[all.length, 'Người'], [LIVE.teams.length, 'Team'], [all.length - noCode, 'Có mã Ads'], [active.length, `Có số tháng ${+today().slice(5, 7)}`]],
        `<label class="find">${icon('search', 'sm')}<input id="whoFind" placeholder="Tìm người" aria-label="Tìm người"></label><button class="more" data-lv="pmore" aria-expanded="${pMore}">Chi tiết</button>`)
      + `<div class="extra" ${pMore ? '' : 'hidden'}>${LIVE.teams.map(t => `<span><b>${all.filter(p => p.team_uuid === t.uuid).length}</b> ở ${esc(t.name)}</span>`).join('')}<span><b>${noCode}</b> chưa có mã Ads</span></div>`
      + `<div class="org"><div class="teams" style="grid-template-columns:repeat(${LIVE.teams.length}, minmax(0, 1fr))">${LIVE.teams.map(t => { const ps = all.filter(p => p.team_uuid === t.uuid).sort((a, b) => (by.get(b.uuid)?.s ?? -1) - (by.get(a.uuid)?.s ?? -1) || (by.get(b.uuid)?.c ?? -1) - (by.get(a.uuid)?.c ?? -1) || a.name.localeCompare(b.name, 'vi'))
        return `<section class="team"><h3>${esc(t.name)}<small>${ps.length} người</small></h3>${ps.map(row).join('') || '<p style="padding:8px 0;color:var(--t-ink-3)">Chưa có ai.</p>'}</section>` }).join('')}</div></div>`
    if (keep) { const f = $('#whoFind'); f.value = keep; f.focus(); f.dispatchEvent(new Event('input', { bubbles: true })) }
  }
  function card(id) {
    picked = id
    const p = person(id), x = tally().get(id) ?? { s: 0, c: 0, n: 0 }
    $('#card').innerHTML = `<button class="close" data-card-x aria-label="Đóng">${icon('x', 'sm')}</button><span class="face lg">${ini(p.name)}</span><h3>${esc(p.name)}</h3><p class="role">${esc(p.title || 'Nhân sự')} · Team ${esc(team(p.team_uuid)?.name ?? '')}</p>
      <dl>${p.ads_code ? `<div><dt>Mã Ads</dt><dd class="mono">${esc(p.ads_code)}</dd></div>` : ''}<div><dt>Doanh số tháng</dt><dd class="num">${fmt(x.s)}</dd></div><div><dt>Chi phí QC</dt><dd class="num">${fmt(x.c)}</dd></div><div><dt>%CPQC</dt><dd class="num">${x.s ? pct(x.c / x.s * 100) + '%' : '—'}</dd></div><div><dt>Đơn đã tính</dt><dd class="num">${fmt(x.n)}</dd></div></dl>`
    $('#card').classList.add('on'); $$('.who').forEach(w => w.setAttribute('aria-pressed', w.dataset.lv === 'who:' + id))
  }

  /* ── Quản lý đơn hàng ── */
  // LIVE.orders: [id, team, person, Ads code, created, POS status, counted, value (VND), link names a campaign]
  const kind = o => o[5] === '6' ? 'cancel' : !o[6] ? 'wait' : o[2] ? 'ok' : 'unheld'
  const KINDS = { unheld: ['Chưa có người giữ', 'warn'], ok: ['Đã tính', 'ok'], wait: ['Chờ đặt giá', 'act'], cancel: ['Đã huỷ', 'bad'] }
  function orders() {
    const all = [...(LIVE.orders ?? [])].sort((a, b) => a[4] < b[4] ? 1 : -1), k = intake(), un = unheldToday()
    const count = { unheld: un, ok: Math.max(0, k.ok - un), wait: k.wait, cancel: k.cancel }
    if (!ordF) ordF = un ? 'unheld' : 'ok'
    const list = all.filter(o => kind(o) === ordF).slice(0, 30)
    if (!list.some(o => o[0] === ordPick)) ordPick = list[0]?.[0] ?? ''
    const o = all.find(x => x[0] === ordPick), who = o && person(o[2])?.name
    const item = x => `<button class="o-item" aria-pressed="${x[0] === ordPick}" data-lv="ord:${esc(x[0])}"><time class="mono">${hm(x[4])}</time><span><b>#${esc(x[0])}</b><small>${esc(person(x[2])?.name ?? (x[3] ? `Mã ${x[3]} chưa ai giữ` : x[8] ? 'Campaign chưa thuộc về ai' : 'Không có mã Ads'))}</small></span><span class="amt num">${x[7] ? fmt(x[7]) : '—'}<span class="tag ${KINDS[kind(x)][1]}">${KINDS[kind(x)][0]}</span></span></button>`
    const view = !o ? `<div class="o-view"><p class="o-empty">Hôm nay chưa có đơn nào ở mục này.</p></div>` : `<div class="o-view"><span class="id mono">#${esc(o[0])} · hôm nay ${hm(o[4])}</span><h3>${o[7] ? fmt(o[7]) + ' đ' : 'Chưa có giá'}</h3><p class="line">Team ${esc(team(o[1])?.name ?? '')} · trạng thái trên POS: mã ${esc(o[5])}</p>
        <div class="o-facts"><div><small>Giá trị đơn</small><b class="num">${o[7] ? fmt(o[7]) + ' đ' : '—'}</b></div><div><small>Người chạy</small><b>${esc(who ?? 'Chưa nhận diện')}</b></div><div><small>Mã Ads trên đơn</small><b class="mono">${esc(o[3] || '—')}</b></div></div>
        <div class="road"><h4>Đường đi của đơn</h4><ol>
          <li><time class="mono">${hm(o[4])}</time><i></i><span><b>POS gửi về</b></span></li>
          <li class="${who ? '' : 'stop'}"><time class="mono">${hm(o[4])}</time><i></i><span>${who ? `<b>Gán ${esc(who)}</b>${o[3] ? ` · mã <span class="mono">${esc(o[3])}</span>` : o[8] ? ' · campaign trên link' : ''}` : `<b>Chưa gán</b> · ${o[3] ? `mã <span class="mono">${esc(o[3])}</span> chưa ai giữ` : o[8] ? 'campaign chưa thuộc về ai' : 'không có mã Ads'}`}</span></li>
          <li class="${kind(o) === 'ok' || kind(o) === 'unheld' ? '' : 'stop'}"><time class="mono"></time><i></i><span>${o[5] === '6' ? '<b>POS đã huỷ</b>' : o[6] ? `<b>Đã tính doanh số</b> · ${who ? esc(last(who)) : 'Chưa nhận diện'}` : '<b>Chờ đặt giá</b>'}</span></li>
        </ol></div></div>`
    $('#p-orders').innerHTML = say([[fmt(k.all), 'Đơn hôm nay'], [fmt(k.ok), 'Đã tính'], [fmt(k.wait), 'Chờ đặt giá'], [fmt(k.cancel), 'Đã huỷ'], [fmt(un), 'Chưa có người giữ', un ? 'warn' : '']],
        `<button class="more" data-lv="ordmore" aria-expanded="${ordMore}">${hm(LIVE.synced_at)}</button>`)
      + `<div class="extra" ${ordMore ? '' : 'hidden'}><span>POS <b>mỗi phút</b>${posAt() ? ` · tới <b>${hm(posAt().iso)}</b>` : ''}</span><span>Dựng số <b>10 phút</b></span><span><b>30 đơn</b> mới nhất mỗi mục</span><span>Không lưu dữ liệu khách</span></div>`
      + `<div class="ord-bar"><div class="seg" role="group" aria-label="Lọc đơn">${Object.entries(KINDS).map(([key, [l]]) => `<button aria-pressed="${ordF === key}" data-lv="ordf:${key}">${l}<span class="n num">${fmt(count[key])}</span></button>`).join('')}</div><span style="margin-left:auto;color:var(--t-ink-3);font-size:13px">Hôm nay ${dm(today())} · chỉ đọc</span></div>`
      + `<div class="ord"><div class="o-list">${list.length ? `<h3>Hôm nay · ${dm(today())}</h3>${list.map(item).join('')}` : '<p class="o-empty">Hôm nay chưa có đơn nào ở mục này.</p>'}</div>${view}</div>`
  }

  /* ── Cấu hình kết nối ── */
  function sources() {
    const acc = accounts().filter(a => a.team_uuid === T), fb = acc.filter(a => a.pf === 'FB'), gg = acc.filter(a => a.pf === 'GG'), list = []
    const item = a => ({ n: a.name || a.account_id, id: a.account_id, who: a.who || 'Theo campaign', note: a.off ? 'Đang tắt' : a.today ? `${fmt(a.today)} đ hôm nay` : 'chưa có chi phí hôm nay', bad: a.off })
    if (fb.length) { const ok = logOf('facebook', true), bad = logOf('facebook', false), fail = bad && (!ok || bad[2] > ok[2])
      list.push({ k: 'fb', name: 'Facebook Ads', sub: 'Chỉ đọc', unit: 'tài khoản', every: 'đọc mỗi giờ một lượt', last: hm((fail ? bad : ok)?.[2]), items: fb.map(item), st: fail ? 'bad' : 'ok', why: fail ? `Lỗi: ${esc(bad[5])}` : '' }) }
    if (gg.length) { const l = logOf('google'), off = gg.filter(a => a.off)
      list.push({ k: 'gg', name: 'Google Ads', sub: 'Chỉ đọc', unit: 'tài khoản', every: 'đọc mỗi giờ một lượt', last: hm(l?.[2]), items: [...off, ...gg.filter(a => !a.off)].map(item), st: off.length ? 'warn' : 'ok', why: off.length ? `${off.length} tài khoản tắt · CUSTOMER_NOT_ENABLED · ${gg.length - off.length}/${gg.length} đọc được` : '' }) }
    const shops = (LIVE.sources?.pos ?? []).filter(s => s[1] === T)
    if (shops.length) { const at = posAt(T), slow = at && at.lag > 20
      list.push({ k: 'pos', name: 'POS Pancake', sub: 'Chỉ đọc', unit: 'shop', every: 'đọc mỗi phút', last: at ? 'tới ' + hm(at.iso) : '—', items: shops.map(s => ({ n: s[0], id: '', who: '', note: +s[2] ? `đã đọc tới ${hm(new Date(+s[2] * 1000).toISOString())}` : 'chưa đọc lần nào', bad: false })),
        st: slow ? 'warn' : 'ok', why: slow ? `Chậm ${at.lag} phút · tới ${hm(at.iso)}` : '' }) }
    for (const k of MK_KINDS) { const r = mkRow(k, T, LIVE.people.find(p => p.team_uuid === T)?.name); if (r) list.push(r) }
    return list.sort((a, b) => 'bad warn ok'.split(' ').indexOf(a.st) - 'bad warn ok'.split(' ').indexOf(b.st))
  }
  function connect() {
    const t = team(T), list = sources(), bad = list.filter(s => s.st === 'bad'), warn = list.filter(s => s.st === 'warn')
    const count = u => list.filter(s => s.unit === u).reduce((a, s) => a + s.items.length, 0)
    // What this build does not read for the Team: shown as it is, not hidden.
    const off = mkOffLine(srcOff([...['fb', 'gg', 'pos'].filter(k => !list.some(s => s.k === k)).map(k => ({ fb: 'facebook', gg: 'google', pos: 'pos' }[k])), 'webcake', 'ladipage', 'sheet'], 'Chưa nối'), T)
    const rows = list.map(s => { const on = cnOpen === s.k
      return `<div class="cn-row cn-line ${s.st} ${s.busy ? 'busy' : ''}"><button class="cn-src" data-lv="cnopen:${s.k}" aria-expanded="${on}">${srcMark({ fb: 'facebook', gg: 'google', pos: 'pos' }[s.k] ?? s.kind)}<span><b>${s.name}</b><small>${s.sub} · ${s.items.length} ${s.unit}</small></span><svg class="i sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
        <span class="cn-pipe" aria-hidden="true"><i></i>${s.st === 'bad' ? '<u></u>' : ''}</span><span class="cn-read"><b>${s.st === 'bad' ? 'Lỗi lúc ' : ''}<span class="mono">${s.last}</span></b><small>${s.every}</small></span><span class="cn-act">${s.act ?? ''}</span></div>`
        + (s.why ? `<p class="cn-why ${s.st}">${s.why}</p>` : '')
        + (on ? `<div class="cn-items">${s.items.map(i => `<div class="cn-item"><b>${esc(i.n)}</b><span class="mono">${esc(i.id)}</span><span>${esc(i.who)}</span><span class="nt ${i.bad ? 'bad' : ''}">${i.note}</span></div>`).join('')}</div>` : '') }).join('')
    $('#p-connect').innerHTML = say([[list.length, 'Nguồn'], [count('tài khoản'), 'Tài khoản'], [count('shop'), 'Shop'], bad.length ? [bad.length, 'Đang lỗi', 'bad'] : null, warn.length ? [warn.length, 'Cần xem', 'warn'] : null],
        list.length ? `<button class="more" data-lv="cnmore" aria-expanded="${cnMore}">Chi tiết</button>` : '')
      + `<div class="extra" ${cnMore ? '' : 'hidden'}><span><b>${count('tài khoản')}</b> tài khoản quảng cáo</span><span><b>${count('shop')}</b> shop POS</span><span>Chỉ đọc</span></div>`
      + `<div class="rep-bar">${teamBar('team')}<span class="when">Cập nhật ${hm(LIVE.synced_at)}</span></div>`
      + (list.length ? `<div class="ruler cn-map"><div class="cn-row r-head"><span>Nguồn</span><span class="cn-to">chảy về THN</span><span>Lần đọc gần nhất</span><span></span></div>${rows}<div class="cn-end"><span>Báo cáo, Đơn hàng và Copilot</span></div>${off}</div>` : `<div class="ruler cn-map">${off}</div>`)
  }

  /* ── Launch board lines, refresh, events ── */
  function lines() {
    const by = tally(), acc = accounts(), k = intake(), un = unheldToday(), all = LIVE.people.filter(real)
    const S = [...by.values()].reduce((a, x) => a + x.s, 0), C = [...by.values()].reduce((a, x) => a + x.c, 0)
    const over = all.filter(p => { const x = by.get(p.uuid); return x && x.s > 0 && x.c / x.s * 100 >= LIMIT }).length, off = acc.filter(a => a.off).length
    const line = {
      people: `${all.length} người, ${LIVE.teams.length} Team`,
      report: S ? `%CPQC ${pct(C / S * 100)}%, ${over} người vượt ngưỡng` : 'Chưa có doanh số tháng này',
      ads: `${acc.length} tài khoản, ${acc.filter(a => a.today > 0).length} có chi phí hôm nay`,
      orders: `${fmt(k.all)} đơn hôm nay, ${fmt(un)} chưa có người giữ`,
      recon: mkLine(),
      connect: ['Facebook, Google, POS', off ? `${off} Google tắt` : '', posAt()?.lag > 20 ? `POS chậm ${posAt().lag} phút` : ''].filter(Boolean).join(' · '),
    }
    for (const g of APPS) for (const a of g[2]) a[2] = line[a[0]] ?? 'Mẫu'
  }
  const draw = { report, ads, people, orders, connect }
  function render(only) {
    if (!team(T)) T = LIVE.teams.map(t => [t.uuid, LIVE.people.filter(p => p.team_uuid === t.uuid).length ? LIVE.days.filter(r => person(r[0])?.team_uuid === t.uuid).reduce((a, r) => a + r[3], 0) : -1]).sort((a, b) => b[1] - a[1])[0][0]
    lines()
    for (const [k, f] of Object.entries(draw)) if (!only || only === k) f()
  }
  R.addEventListener('click', e => {
    const el = e.target.closest('[data-lv]'); if (!el) return
    const [k, ...rest] = el.dataset.lv.split(':'), v = rest.join(':')
    if (k === 'team') { T = v; repOpen = cnOpen = ''; adIdle = false; report(); ads(); connect(); if (isOpen('report')) requestAnimationFrame(() => requestAnimationFrame(drawRuler)); return }
    if (k === 'rep') { repOpen = repOpen === v ? '' : v; report(); if (repOpen) $(`#p-report .r-line[aria-expanded=true]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return }
    if (k === 'admore') { adMore = !adMore; return ads() }
    if (k === 'adidle') { adIdle = !adIdle; return ads() }
    if (k === 'pmore') { pMore = !pMore; return people() }
    if (k === 'who') return card(v)
    if (k === 'ordf') { ordF = v; return orders() }
    if (k === 'ord') { ordPick = v; return orders() }
    if (k === 'ordmore') { ordMore = !ordMore; return orders() }
    if (k === 'cnopen') { cnOpen = cnOpen === v ? '' : v; return connect() }
    if (k === 'cnmore') { cnMore = !cnMore; return connect() }
  })
  mkMount(R, { team: () => T, teams: () => LIVE.teams.map(t => t.uuid), people: () => LIVE.people.filter(p => p.team_uuid === T).map(p => p.name), redraw: () => connect() })
  for (const id of SAMPLE) $('#p-' + id).classList.add('sample')
  $('#bp').classList.add('live')
  render()
  return {
    /** A screen came to the front: the ruler of Báo cáo chi phí slides in once, then stays drawn. */
    shown(id) { if (id === 'report') requestAnimationFrame(() => requestAnimationFrame(() => { drawRuler(); repDrawn = true })) },
    /** /api/live was read again: redraw with the new figures. */
    refresh() { render(); if ($('#card').classList.contains('on') && person(picked)) card(picked) },
  }
}

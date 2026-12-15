// Menu mockup (VITE_NAV4): the current menu with three small fixes. (1) One door per screen: "Yêu cầu" and "Đơn hàng"
// on the top bar open the full screens, which then leave "Mở rộng". (2) Hướng dẫn becomes a "?" button. (3) Typing a
// screen's name in the Copilot box offers to open it; anything else is still a question for Copilot.
import { HOST } from './more'
type Api = { ROOT: ShadowRoot; go: (v: string) => void; openMore: (id: string) => void; say: (q: string) => void }

// [action, name, other words people type, product]; 'v:x' a view of the shell, 'm:x' a screen of Mở rộng.
const SCREENS: [string, string, string, string][] = [
  ['v:home', 'Tổng quan', 'trang chu home', ''], ['v:auto', 'Tự động', 'luong quy tac', ''], ['v:guide', 'Hướng dẫn', 'help tro giup', ''],
  ['m:requests', 'Yêu cầu', 'duyet de nghi thanh toan', 'erp'], ['m:people', 'Nhân sự', 'nhan vien so do to chuc', 'erp'],
  ['m:attend', 'Chấm công', 'di muon cham cong', 'erp'], ['m:leave', 'Xin nghỉ', 'nghi phep', 'erp'], ['m:task', 'Quản lý Task', 'cong viec task', 'erp'],
  ['m:calendar', 'Lịch', 'lich hop', 'erp'], ['m:feed', 'Bảng tin', 'tin tuc thong bao', 'erp'], ['m:docs', 'Tài liệu', 'file', 'erp'],
  ['m:notes', 'Ghi chú', 'note', 'erp'], ['m:rewards', 'Đổi thưởng', 'sao qua', 'erp'],
  ['m:orders', 'Đơn hàng', 'don pos', 'crm'], ['v:cost', 'Chi phí', 'cpqc chi phi quang cao', 'crm'], ['m:report', 'Báo cáo chi phí', 'bao cao cpqc', 'crm'],
  ['m:ads', 'Quảng cáo', 'tai khoan qc facebook google', 'crm'], ['m:connect', 'Cấu hình kết nối', 'ket noi nguon token page', 'crm'],
  ['m:recon', 'Đối soát sàn', 'shopee tiktok doi soat', 'crm'],
]
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase()
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
const SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>'

const CSS = `
.top .nav [data-view="guide"] { display: none; }
.help-q { width: 32px; height: 32px; flex: none; border-radius: 50%; border: 1px solid var(--t-rule-2); background: var(--t-sheet); color: var(--t-ink-3); font: 600 14px var(--t-font); cursor: pointer; }
.help-q:hover, .help-q[aria-current=page] { color: var(--t-ink); background: var(--t-sunk); }
.top .cmd { position: relative; }
.go4 { position: absolute; left: -1px; right: -1px; top: 42px; min-width: 300px; background: var(--t-sheet); border: 1px solid var(--t-rule-2); border-radius: 12px; box-shadow: 0 16px 36px rgba(15,23,42,.14); padding: 6px; z-index: 30; }
.go4 button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 0; border-radius: 8px; background: none; color: var(--t-ink); font: 500 13.5px var(--t-font); text-align: left; cursor: pointer; }
.go4 button svg { width: 16px; height: 16px; fill: none; stroke: var(--t-ink-3); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex: none; }
.go4 button small { margin-left: auto; color: var(--t-ink-3); font: 400 12px var(--t-font); }
.go4 button.hi { background: var(--t-sunk); }
.go4 button.ask svg { stroke: var(--t-cobalt, #1F3FD8); }
`

export function mountNav4({ ROOT, go, openMore, say }: Api) {
  const $ = (s: string) => ROOT.querySelector(s) as HTMLElement, app = $('.app')
  const st = document.createElement('style'); st.textContent = CSS; ROOT.append(st)
  const prod = () => app.classList.contains('p-crm') ? 'crm' : 'erp'

  // (1) One door: the top bar's Yêu cầu and Đơn hàng open the full screens; those cells leave the Mở rộng board.
  for (const [view, id] of [['approve', 'requests'], ['orders', 'orders']]) {
    const b = $(`.nav [data-view="${view}"]`); if (b) { b.removeAttribute('data-view'); b.dataset.act = 'more:' + id; b.dataset.n4 = id }
  }
  const hide = document.createElement('style'); hide.textContent = '[data-open="requests"], [data-open="orders"] { display: none !important; }'
  HOST.shadowRoot?.append(hide)
  // A screen opened from the top bar lights its own tab, not "Mở rộng".
  const light = (el: Element | null) => setTimeout(() => { ROOT.querySelectorAll('.nav button').forEach(x => x.removeAttribute('aria-current')); el?.setAttribute('aria-current', 'page') })
  ROOT.addEventListener('click', e => { const el = (e.target as Element).closest('.nav [data-n4]'); if (el) light(el) })

  // (2) Hướng dẫn: a "?" next to the avatar.
  $('.av').insertAdjacentHTML('beforebegin', '<button class="help-q" data-view="guide" title="Hướng dẫn" aria-label="Hướng dẫn">?</button>')

  // (3) The Copilot box: words that name a screen offer it first; Enter takes the highlighted line.
  const input = $('#cmdInput') as HTMLInputElement, box = input.closest('.cmd') as HTMLElement
  const drop = document.createElement('div'); drop.className = 'go4'; drop.hidden = true; box.append(drop)
  let lines: string[] = [], hi = 0
  const open = (act: string) => {
    const [k, id] = act.split(':'); k === 'v' ? go(id) : openMore(id)
    light(ROOT.querySelector(`.nav [data-n4="${id}"], .nav [data-view="${id}"]`) ?? (k === 'm' ? $('#moreBtn') : null))
  }
  function draw() {
    const q = fold(input.value.trim()); lines = []
    if (q.length < 2) { drop.hidden = true; return }
    const words = q.split(/\s+/).filter(w => w.length > 1)
    const hits = SCREENS.filter(s => !s[3] || s[3] === prod()).map(s => {
      const name = fold(s[1]), all = name + ' ' + s[2]
      return [s, name.startsWith(q) ? 3 : name.includes(q) ? 2 : words.every(w => all.includes(w)) ? 1 : 0] as const
    }).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3)
    drop.innerHTML = hits.map(([s]) => `<button data-l="${lines.push(s[0]) - 1}">${ARROW}Mở ${s[1]}</button>`).join('')
      + `<button class="ask" data-l="${lines.push('ask') - 1}">${SPARK}Hỏi Copilot: ${input.value.trim().replace(/</g, '&lt;')}<small>Enter</small></button>`
    hi = 0; paint(); drop.hidden = !hits.length
  }
  const paint = () => drop.querySelectorAll<HTMLElement>('[data-l]').forEach(b => b.classList.toggle('hi', +b.dataset.l! === hi))
  const pick = (i: number) => {
    const a = lines[i]; drop.hidden = true
    if (a === 'ask') return say(input.value.trim()), void (input.value = '')
    open(a); input.value = ''; input.blur()
  }
  input.addEventListener('input', draw)
  input.addEventListener('keydown', e => {
    if (drop.hidden) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hi = (hi + (e.key === 'ArrowDown' ? 1 : lines.length - 1)) % lines.length; paint() }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); pick(hi) }
    else if (e.key === 'Escape') drop.hidden = true
  }, true)
  drop.addEventListener('mousedown', e => { const b = (e.target as Element).closest('[data-l]') as HTMLElement; if (b) { e.preventDefault(); pick(+b.dataset.l!) } })
  input.addEventListener('blur', () => setTimeout(() => { drop.hidden = true }, 120))
}

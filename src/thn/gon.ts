// @ts-nocheck
// The tidy main frame: one side panel (Copilot, closed until asked for) that also holds the activity log,
// one bar on top for the latest automatic action and for asking, and one main block per screen.
import css from './gon.css?inline'

const ARROW = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4l4 4-4 4"/></svg>'

export function mountGon({ root, $, $$, openCopilot, fmt, done }) {
  root.append(Object.assign(document.createElement('style'), { textContent: css }))
  $('.app').classList.add('gon', 'gon-b'); $('#frame').classList.add('feed-off', 'copilot-off')

  // The log moves into Copilot as a second tab.
  const cp = $('.copilot'), log = Object.assign(document.createElement('div'), { className: 'gon-log', hidden: true })
  log.append($('.tally'), $('#stream'))
  const tabs = Object.assign(document.createElement('div'), { className: 'gon-tabs', innerHTML: '<button data-gon-tab="chat" role="tab" aria-selected="true">Trò chuyện</button><button data-gon-tab="log" role="tab" aria-selected="false">Đã tự làm<small id="gonDone"></small></button>' })
  tabs.setAttribute('role', 'tablist'); $('.cp-head').after(tabs); $('.cp-foot').before(log)
  const tab = k => { cp.classList.toggle('log-on', k === 'log'); log.hidden = k !== 'log'; for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.gonTab === k)) }
  tabs.addEventListener('click', e => { const b = e.target.closest('[data-gon-tab]'); if (b) tab(b.dataset.gonTab) })
  $('#orb').addEventListener('click', () => tab('chat'))
  const count = () => { $('#gonDone').textContent = fmt(done()) }
  new MutationObserver(count).observe($('#stream'), { childList: true }); count()

  // One bar on top: it shows the latest automatic action and takes questions. The dot opens the log.
  const input = $('#cmdInput'), dot = Object.assign(document.createElement('button'), { type: 'button', className: 'gon-pulse', innerHTML: '<i class="pulse"></i>', title: 'Xem việc hệ thống đã tự làm' })
  dot.setAttribute('aria-label', 'Xem việc hệ thống đã tự làm'); $('.cmd').prepend(dot)
  dot.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openCopilot(); tab('log') })
  const tick = () => { const t = $('#liveTx').textContent.trim(); input.placeholder = t ? `${t} · gõ để hỏi Copilot` : 'Hỏi Copilot…' }
  new MutationObserver(tick).observe($('#liveTx'), { childList: true, characterData: true, subtree: true }); tick()
  input.addEventListener('keydown', e => { if (e.key === 'Enter') tab('chat') })

  // One main block per screen: the secondary ones fold under a line that opens them.
  const FOLDS = [['#v-cost .cx-row', 'Biểu đồ và cơ cấu doanh số', 'cost'], ['#v-orders .orders-grid > .panel:nth-child(2)', 'Tin báo đơn', 'bao']]
  const opened = new Set()
  function fold() {
    for (const [sel, label, key] of FOLDS) {
      const el = $(sel); if (!el) continue
      let btn = el.previousElementSibling?.matches?.(`.gon-fold[data-k="${key}"]`) ? el.previousElementSibling : null
      if (!btn) {
        btn = Object.assign(document.createElement('button'), { className: 'gon-fold', innerHTML: `${ARROW}<span>${label}</span><small></small>` }); btn.dataset.k = key
        btn.onclick = () => { opened.has(key) ? opened.delete(key) : opened.add(key); fold() }
        el.before(btn)
      }
      const on = opened.has(key)
      el.classList.toggle('gon-folded', !on); btn.setAttribute('aria-expanded', String(on)); btn.lastChild.textContent = on ? 'Thu gọn' : 'Mở xem'
    }
    $('.orders-grid')?.classList.add('gon-one')
  }
  let busy = false
  new MutationObserver(() => { if (busy) return; busy = true; fold(); queueMicrotask(() => { busy = false }) }).observe($('#main'), { childList: true, subtree: true })
  fold()
}

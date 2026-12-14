// @ts-nocheck
// Shared pieces of the THN ERP screens drawn after the company's HR app (see more-erp.ts): dates, icons, and the kit
// every screen gets (people, dialog, small box, toast, badge). "Today" is Friday 11/12/2026, 10:05, like the other
// sample screens of "Mở rộng".
export const TODAY = '2026-12-11', NOW = '10:05'
const pad = n => String(n).padStart(2, '0')
export const dOf = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d) }
export const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDays = (s, n) => { const d = dOf(s); d.setDate(d.getDate() + n); return isoOf(d) }
/** dd/mm/yyyy; with a time part: hh:mm dd/mm/yyyy. */
export const fd = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—'
export const fdt = s => s ? `${s.slice(11, 16)} ${fd(s)}` : '—'
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
export const money = n => Math.round(n).toLocaleString('vi-VN')
/** Working days (Monday to Friday) from s to e, both counted. */
export const workdays = (s, e) => { let n = 0; for (const d = dOf(s), end = dOf(e); d <= end; d.setDate(d.getDate() + 1)) if (d.getDay() % 6) n++; return n }
/** An icon from a path (24 box, stroke like svg.i). */
export const ico = (d, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
export const I = {
  clock: 'M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', plus: 'M12 4v16m8-8H4', list: 'M4 6h16M4 12h16M4 18h16',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', cal: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z',
  warn: 'M12 9v2m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', x: 'M6 18L18 6M6 6l12 12', check: 'M5 12.5l4.5 4.5L19 7.5',
  okc: 'M8.5 12.5l2.5 2.5 4.5-5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', xc: 'M9.5 9.5l5 5m0-5l-5 5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', down: 'M6 9l6 6 6-6', back: 'M19 12H5m6-6l-6 6 6 6',
  search: 'M21 21l-4.3-4.3M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z', up: 'M12 16V4m0 0L8 8m4-4l4 4M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2',
  pen: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', gear: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19 12l2-1.2-1.6-3.4-2.3.6-1.5-1.2L15.200 4.500h-3.800L11 6.800 9.500 8 7.200 7.400 5.600 10.800 7.500 12l-1.900 1.200 1.600 3.400 2.300-.6 1.500 1.200.400 2.300h3.800l.400-2.300 1.500-1.200 2.300.6 1.600-3.400z',
  users: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 19v-1a4 4 0 0 0-3-3.9M15.5 3.2a3.5 3.5 0 0 1 0 6.6',
  pin: 'M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.400-6 11-6 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', video: 'M4 7h11v10H4zM15 10.500l5-3v9l-5-3',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.600 13.500l6.800 4M15.400 6.500l-6.800 4',
  link: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1', clip: 'M20 11.500l-8 8a5 5 0 0 1-7-7l8.500-8.500a3.500 3.500 0 0 1 5 5L10 17.500a2 2 0 0 1-3-3l7.500-7.500',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.500 2.500h-15zM10 21h4', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', crown: 'M4 18h16l1-10-5 4-4-7-4 7-5-4z',
  file: 'M7 3h7l4 4v14H7zM14 3v4h4', folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', undo: 'M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2',
  chart: 'M4 20V10m6 10V4m6 16v-8m4 8H2', table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14', clipok: 'M9 4h6v3H9zM7 5.500H5V21h14V5.500h-2M9 13.500l2 2 4-4.500',
  cloud: 'M7 18a4 4 0 0 1-.6-7.960A6 6 0 0 1 18 9.500a4.250 4.250 0 0 1-.5 8.500M12 12v8m0-8l-3 3m3-3l3 3', phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
  shield: 'M12 3l7 3v5c0 5-3.200 8.400-7 10-3.800-1.600-7-5-7-10V6zM9 12l2 2 4-4', wifi: 'M3 9.500a13 13 0 0 1 18 0M6 13a9 9 0 0 1 12 0M9 16.500a4.500 4.500 0 0 1 6 0M12 20h.01',
  camera: 'M4 8h3l1.500-2.500h7L17 8h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9.500h.01',
  in: 'M14 4h5v16h-5M4 12h11m-4-4l4 4-4 4', out: 'M10 4H5v16h5M9 12h11m-4-4l4 4-4 4', dots: 'M5 12h.01M12 12h.01M19 12h.01', flag: 'M5 21V4h11l-1.500 4L16 12H5',
  msg: 'M4 5h16v11H9l-5 4z', star: 'M12 3.500l2.600 5.400 5.900.800-4.300 4.100 1 5.800-5.200-2.800-5.200 2.800 1-5.800L3.500 9.700l5.900-.800z', archive: 'M3 5h18v4H3zM5 9v10h14V9M10 13h4',
  eye: 'M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  money: 'M12 6v12m3-9.500c-.600-.900-1.700-1.500-3-1.500-1.900 0-3 1-3 2.500s1.100 2.200 3 2.500 3 1 3 2.500-1.100 2.500-3 2.500c-1.300 0-2.400-.600-3-1.500M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  help: 'M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.300-1 .900-1 1.700M12 17h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', calc: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
}

/** The kit handed to every screen. `TEAMS` is the Nhân sự screen's [team, [[name, role, ads code, staff code, joined]]]. */
export function makeKit({ R, $, $$, icon, ini, fold, TEAMS, show }) {
  const layer = Object.assign(document.createElement('div'), { className: 'z-layer', innerHTML: '<div id="zModal"></div><div class="z-toasts" id="zToasts" aria-live="polite"></div>' })
  R.querySelector('#bp').append(layer)
  const ME = { name: 'Trần Hoàng Nam', role: 'CEO', code: 'THN001', team: 'Công ty' }
  const PEOPLE = [ME, ...TEAMS.flatMap(([team, ps]) => ps.map(p => ({ name: p[0], role: p[1], code: p[3], team })))]
  let onClose = null, asked = null
  const kit = {
    R, $, $$, icon, ini, fold, ME, PEOPLE, TEAMS, show,
    who: code => PEOPLE.find(p => p.code === code) ?? ME,
    face: (name, c = '') => `<span class="face ${c}">${ini(name)}</span>`,
    badge: (label, tone = 'gray') => `<span class="z-badge ${tone}">${label}</span>`,
    /** <option>s of the people: "Name (code)". */
    peopleOpts: (first, picked = '') => `<option value="">${first}</option>` + PEOPLE.map(p => `<option value="${p.code}" ${p.code === picked ? 'selected' : ''}>${p.name} (${p.code})</option>`).join(''),
    css(text) { R.append(Object.assign(document.createElement('style'), { textContent: text })) },
    /** A dialog with a title bar. size: sm | md | lg | xl | xxl. `closed` runs when it goes away. */
    modal(title, body, size = 'md', closed = null) {
      onClose = closed
      $('#zModal').innerHTML = `<div class="z-over" data-z-close></div><div class="z-modal ${size}" role="dialog" aria-modal="true"><header><h3>${title}</h3><button class="z-x" data-z-close aria-label="Đóng">${ico(I.x)}</button></header><div class="z-body">${body}</div></div>`
    },
    /** A dialog without the title bar: the caller draws everything inside. */
    box(body, cls = 'box', closed = null) { onClose = closed; $('#zModal').innerHTML = `<div class="z-over" data-z-close></div><div class="z-modal ${cls}" role="dialog" aria-modal="true">${body}</div>` },
    /** Redraws the inside of the open dialog (the frame stays, so nothing flickers). */
    body(html) { const b = $('#zModal .z-body'); if (b) b.innerHTML = html },
    close() { $('#zModal').innerHTML = ''; const f = onClose; onClose = null; f?.() },
    get open() { return !!$('#zModal').firstChild },
    /** In place of the browser's confirm box: the same question, two buttons. */
    ask(text, yes, label = 'Đồng ý', tone = 'pri') {
      kit.box(`<p class="z-ask">${text}</p><div class="z-foot even"><button class="btn" data-z-close>Hủy</button><button class="btn ${tone}" data-z-yes>${label}</button></div>`)
      asked = yes
    },
    /** In place of the browser's prompt box: a question and a box to type in; the text goes to `yes`. */
    prompt(text, yes, placeholder = '', need = true, label = 'Xác nhận', tone = 'pri') {
      kit.box(`<p class="z-ask">${text}</p><textarea class="z-in" id="zPrompt" ${need ? 'data-need="1"' : ''} placeholder="${esc(placeholder)}"></textarea><div class="z-foot even"><button class="btn" data-z-close>Hủy</button><button class="btn ${tone}" data-z-yes>${label}</button></div>`)
      asked = yes; setTimeout(() => $('#zPrompt')?.focus(), 30)
    },
    toast(text, tone = 'ok') {
      const t = Object.assign(document.createElement('div'), { className: `z-toast ${tone}`, innerHTML: `${ico(tone === 'ok' ? I.okc : I.warn, 'sm')}<span>${text}</span>` })
      $('#zToasts').append(t); setTimeout(() => t.classList.add('off'), 2400); setTimeout(() => t.remove(), 2800)
    },
  }
  R.addEventListener('click', e => {
    if (e.target.closest('[data-z-yes]')) {
      const v = $('#zPrompt'), text = v?.value.trim() ?? ''
      if (v?.dataset.need && !text) return v.focus()
      const f = asked; asked = null; kit.close(); return f?.(text)
    }
    if (e.target.closest('[data-z-close]')) { asked = null; kit.close() }
  })
  // On the document, not the shadow root: after a dialog redraws, the focus may sit outside it
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && kit.open) { e.stopPropagation(); asked = null; kit.close() } }, true)
  return kit
}

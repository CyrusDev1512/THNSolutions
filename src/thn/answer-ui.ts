// @ts-nocheck
// Tổng quan: Copilot's answer is drawn on the flow map (home.ts onMap); this file reads an answer into what to draw
// and writes the sentence that goes under the map.
const plain = v => String(v).replace(/<[^>]+>/g, '').trim()
const numOf = v => parseFloat(plain(v).replace(/\./g, '').replace(',', '.'))
const tidy = s => s.replace(/^[\s·,.:]+|[\s·,.:]+$/g, '')

/** Reads an answer ({html, table, after, acts}) into what there is to draw. */
export function model(a, o) {
  const html = a.html || ''
  const items = [...html.matchAll(/<li>(.*?)<\/li>/g)].map(m => m[1])
  const parts = items.length ? items : html.split(' · ')
  const stats = [], texts = []
  for (const p of parts) { const b = /<b>([^<]*\d[^<]*)<\/b>/.exec(p) ?? /<b>(.*?)<\/b>/.exec(p); if (b) stats.push({ v: b[1], l: tidy(plain(p.replace(b[0], '')).replace(/\s+([,.:])/g, '$1').replace(/\s{2,}/g, ' ')) }); else if (plain(p)) texts.push(plain(p)) }
  let bars = null, rows = null, say = parts.map(p => tidy(p)).filter(Boolean).join(', ') + '.', hero = stats[0] ?? null, title = o.label ?? plain(o.q).replace(/\?$/, '')
  if (a.table) {
    const [h0, ...r0] = a.table, h = h0.slice(-2), r = r0.map(x => x.slice(-2))
    if (r.length && r.every(x => /^[\d.,]+\s*(%|tr|đ)?$/.test(plain(x[1])))) {
      const lim = Number(/ngưỡng\s*(\d+)\s*%/.exec(plain(h[1]) + ' ' + plain(html))?.[1]) || 0, unit = lim ? '%' : ''
      const list = r.map(x => ({ name: plain(x[0]), val: numOf(x[1]), txt: lim ? plain(x[1]).replace('%', '') + unit : plain(x[1]) })).map(x => ({ ...x, over: !!lim && x.val >= lim }))
      const top = Math.max(...list.map(x => x.val), lim) * 1.1 || 1, max = [...list].sort((p, q) => q.val - p.val)[0], over = list.filter(x => x.over), head = plain(h[0])
      bars = { head, lim, top, list }
      if (!lim && !stats.length) hero = { v: max.txt, l: max.name }
      if (lim) {
        say = (over.length ? `<b>${over.length} ${head}</b> đang vượt ngưỡng <b>${lim}%</b>.` : `Cả <b>${list.length} ${head}</b> đều dưới ngưỡng <b>${lim}%</b>.`) + ` Cao nhất là <b>${max.name}</b>, <b>${max.txt}</b>.` + (a.after ? ' ' + a.after.replace('Cao nhất:', 'Người cao nhất:') : '')
        hero = { v: max.txt, l: `cao nhất · ${max.name}` }; title = plain(html).split(' · ')[0]
      }
    } else rows = r.map(x => ({ name: plain(x[0]), tag: plain(x[1]), bad: /%|ngừng|vượt|quá hạn|lỗi|hết hạn|trễ/i.test(plain(x[1])) }))
  }
  if (!stats.length) texts.length = 0
  if (hero && hero === stats[0]) hero = { v: hero.v, l: hero.l.split(/,\s/)[0] }
  return { q: o.q, say, hero, stats, texts, bars, rows, title, src: o.src ?? [], acts: a.acts ?? [] }
}

let words = 0
const stream = html => { words = 0; return html.replace(/(<[^>]+>)|([^\s<]+)/g, (m, tag, w) => tag ? tag : `<span class="w" style="--i:${words++}">${w}</span>`) }
export const sayOf = m => `<p class="ax-say">${stream(m.say)}</p>`

export const AZ_CSS = `
.w{opacity:0;animation:ax-w .4s forwards;animation-delay:calc(var(--i)*26ms)}
@keyframes ax-w{to{opacity:1}}@keyframes az-draw{from{stroke-dashoffset:1}}@keyframes az-in{from{opacity:0;transform:translateX(-14px)}}
@media (prefers-reduced-motion:reduce){.w,.ax-w,.ax-n{animation:none!important;opacity:1!important}}
.hm-page{display:flex;flex-direction:column}
.hm-page.open .hm-answer{order:1}.hm-page.open .hm-ask{order:2;margin-top:30px}
.hm-page.open .hm-node.r:not(.ax-n),.hm-page.open .hm-wires path:not(.ax-w):not(.src):not(.dim){display:none}
.hm-page.open .hm-wires path[data-hm-k].dim,.hm-page.open .hm-node.dim{opacity:.35}
.hm-page.open .hm-wires path:not([d^="M196"]):not(.ax-w){display:none}
.hm-wires path.src{stroke:var(--t-cobalt);stroke-width:2.2}
.hm-node.src{border-color:var(--t-cobalt-line)}
.hm-wires path.ax-w{stroke:var(--t-cobalt);stroke-linecap:round;stroke-dasharray:1;animation:az-draw .7s var(--t-ease) backwards;animation-delay:calc(var(--k)*90ms)}
.hm-wires path.ax-w.bad{stroke:var(--t-bad)}
.hm-node.ax-n{left:564px;right:auto;width:max-content;min-width:196px;max-width:330px;cursor:default;gap:18px;animation:az-in .45s var(--t-ease) backwards;animation-delay:calc(.25s + var(--k)*90ms)}
.hm-node.ax-n:hover{transform:none;border-color:var(--t-rule)}
.hm-node.ax-n span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--t-ink-2)}
.hm-node.ax-n b{font-size:17px;font-weight:650;letter-spacing:-.01em;color:var(--t-ink);white-space:nowrap}
.hm-node.ax-n.bad b{color:var(--t-bad)}
.az{margin-top:34px;text-align:center}
.az .ax-say{margin:0 auto;max-width:640px;font-size:clamp(22px,2.1vw,27px);line-height:1.45;font-weight:450;letter-spacing:-.018em;color:var(--t-ink-2);text-wrap:balance}.az .ax-say b{font-weight:650;color:var(--t-ink)}
.az-l{margin-top:16px;display:flex;justify-content:center;gap:22px}
.az-l button{border:0;background:none;padding:2px 0;font:500 14px var(--t-font);color:var(--t-cobalt);cursor:pointer;border-bottom:1px solid transparent}
.az-l button:hover{border-bottom-color:currentColor}
.az-l button[data-hm-x]{color:var(--t-ink-3)}
`

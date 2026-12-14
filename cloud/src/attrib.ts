// Who a cost row or an order belongs to: the same rules the CRM uses, shortened.
// Cost: the campaign name starts with the Ads code (followed by the end or a separator), exactly one person.
// Order: note "ads:" field, else the marketer's one code-like word, else the start of utm_source / utm_campaign.

const SEPARATORS = ' -_|:/.,()[]'
const CODE = /^[A-ZĐ][A-ZĐ0-9]{2,15}$/
const NOT_A_CODE = new Set(['ADS', 'LAN', 'THAI', 'MKT', 'TEST', 'SALE', 'PAGE', 'SHOP', 'TEAM', 'LEADER', 'ADMIN', 'FFM'])
const squash = (s: string) => s.toUpperCase().split(/\s+/u).filter(Boolean).join(' ')

export type Refs = { codes: Map<string, string>; fixes: Map<string, string> } // code -> person_id, wrong -> right

// The codes of a Team, squashed once per run (a tick names hundreds of campaigns).
const SQUASHED = new WeakMap<Refs, [string, string][]>()
const codesOf = (refs: Refs) => { let l = SQUASHED.get(refs); if (!l) SQUASHED.set(refs, l = [...refs.codes].map(([code, person]) => [squash(code), person] as [string, string]).filter(x => x[0])); return l }

/** Person owning a campaign, by the Ads code its name starts with; null when none or more than one person matches. */
export function campaignOwner(name: string, refs: Refs): string | null {
  let n = squash(name)
  for (const [wrong, right] of refs.fixes) if (n.startsWith(wrong)) { n = right + n.slice(wrong.length); break }
  let found: string | null = null
  for (const [c, person] of codesOf(refs)) {
    if (n.startsWith(c) && (n.length === c.length || SEPARATORS.includes(n[c.length]))) { if (found !== null && found !== person) return null; found = person }
  }
  return found
}

export function noteFields(text: unknown): Record<string, string> {
  const out: Record<string, string> = {}; let last: string | null = null
  for (const raw of String(text ?? '').replaceAll('\r', '').split('\n')) {
    const line = raw.trim(); if (!line) continue
    const m = /^\s*([^:\n]{1,60}?)\s*:\s?([^\n]*)$/u.exec(line)
    if (m && !m[2].startsWith('//')) { last = m[1].trim(); out[last] = m[2].trim() } else if (last) out[last] += line
  }
  for (const k in out) if (out[k].endsWith(',')) out[k] = out[k].slice(0, -1).trimEnd()
  return out
}

function utmCode(link: string): string {
  try {
    const q = new URL(link).searchParams
    const first = (q.get('utm_source') ?? '').trim().split(/[\s\-_|/]+/u)[0].toUpperCase()
    if (CODE.test(first)) return first
    const camp = (q.get('utm_campaign') ?? '').trim().toUpperCase()
    if (CODE.test(camp)) return camp
  } catch { /* not a link */ }
  return ''
}
function marketerCode(order: any): string {
  const words = new Set(String(order?.marketer?.name ?? '').split(/[\s\-_|/(),.:;]+/u).filter(w => CODE.test(w) && !NOT_A_CODE.has(w)))
  return words.size === 1 ? [...words][0] : ''
}

/** [code, person_id] of a POS order. */
export function orderOwner(order: any, refs: Refs, fields = noteFields(order.note)): [string, string | null] {
  const link = fields.link ?? fields.Link ?? order.link ?? ''
  let code = (fields.ads ?? fields.Ads ?? fields.ADS ?? '').trim().toUpperCase() || marketerCode(order) || utmCode(link)
  code = refs.fixes.get(code) ?? code
  return [code, code ? refs.codes.get(code) ?? null : null]
}

/** The page an order came from: host (no www) + path, lower case, no query or trailing slash, as page.key holds it
 * (make_backup_seed.py writes page.key the same way). Null when the order names no link. */
export function pageKey(link: unknown): string | null {
  const s = String(link ?? '').trim()
  if (!s) return null
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s)
    return (u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '')).toLowerCase() || null
  } catch { return null }
}

/** ADR-0133: the campaign id the order's link names (Google gad_campaignid, Facebook campaign_id / utm_id / a numeric
 * utm_campaign). Matched later against the Team's own campaigns read from Facebook and Google. */
export function campaignRef(order: any, fields = noteFields(order.note)): string | null {
  const link = fields.link ?? fields.Link ?? order.link ?? ''
  try {
    const q = new URL(link).searchParams
    for (const k of ['gad_campaignid', 'campaign_id', 'utm_id', 'utm_campaign']) { const v = (q.get(k) ?? '').trim(); if (/^\d{6,25}$/.test(v)) return v }
  } catch { /* not a link */ }
  return null
}

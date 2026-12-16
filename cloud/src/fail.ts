// What a failed request answers (16/12/2026: "phải trả về đúng log"). D1 Free out of its 5 million reads a day used to
// come back as a bare 500 or "thử lại sau"; it now says what happened and when it opens again, so the page, kiem.ps1
// and anyone reading the response see the real reason. Other errors keep their own words, minus anything like a key.

/** D1 refused because the account used up the day's reads (or writes): Cloudflare error 7500 / "exceeded ... limit". */
export const isD1Limit = (e: unknown) => /\b7500\b|exceeded|daily (row )?(read|write) limit|free tier/i.test(String((e as Error)?.message ?? e))

/** D1's day starts at 00:00 UTC, 07:00 in Vietnam. */
export function resetAt(now = Date.now()) { const d = new Date(now); d.setUTCHours(24, 0, 0, 0); return d.toISOString() }

const noKeys = (s: string) => s.replace(/[A-Za-z0-9_\-]{28,}/g, '…').replace(/\d{8,}/g, m => '••••' + m.slice(-4))

/** [status, body] for an error a request ran into. */
export function failBody(e: unknown, now = Date.now()): [number, { error: string; detail: string; reset_at?: string }] {
  if (isD1Limit(e)) return [503, { error: 'd1_limit', detail: 'Cloudflare D1 (gói miễn phí) đã dùng hết lượt đọc dữ liệu của hôm nay. Mở lại lúc 07:00 giờ Việt Nam.', reset_at: resetAt(now) }]
  const msg = noKeys(String((e as Error)?.message ?? e)).replace(/\s+/g, ' ').trim()
  return [500, { error: 'server', detail: (msg || 'Lỗi không rõ').slice(0, 160) }]
}

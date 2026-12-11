// The marks of the sources in Cấu hình kết nối: the same drawings as src/components/PlatformIcons.tsx (LadiPage is a plain
// mark, not the vendor's logo; so are POS and the accounting Sheet).
const svg = (label: string, body: string, size: number) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${label}">${body}</svg>`
const TIKTOK = 'M15.6 5.5c.3 1.6 1.4 2.7 3 2.9v2.3a5.4 5.4 0 0 1-3-1v4.6a4.3 4.3 0 1 1-3.7-4.3v2.4a2 2 0 1 0 1.4 1.9V5.5z'

export const SOURCES = {
  facebook: ['Facebook Ads', '<circle cx="12" cy="12" r="12" fill="#1877F2"/><path d="M13.4 19.5v-6h2l.3-2.4h-2.3V9.6c0-.7.2-1.2 1.2-1.2h1.2V6.3a16 16 0 0 0-1.8-.1c-1.8 0-3 1.1-3 3.1v1.8H9v2.4h2v6z" fill="#fff"/>'],
  google: ['Google Ads', '<circle cx="12" cy="12" r="11.5" fill="#fff" stroke="#E3E8F0"/><path d="M19.6 12.2c0-.6 0-1.1-.1-1.6H12v3h4.3a3.7 3.7 0 0 1-1.6 2.4v2h2.6c1.5-1.4 2.3-3.4 2.3-5.8z" fill="#4285F4"/><path d="M12 20c2.2 0 4-.7 5.3-1.9l-2.6-2a4.8 4.8 0 0 1-7.2-2.5H4.8v2.1A8 8 0 0 0 12 20z" fill="#34A853"/><path d="M7.5 13.6a4.8 4.8 0 0 1 0-3.1V8.4H4.8a8 8 0 0 0 0 7.3z" fill="#FBBC05"/><path d="M12 7.2c1.2 0 2.3.4 3.2 1.2l2.4-2.4A8 8 0 0 0 4.8 8.4l2.7 2.1A4.8 4.8 0 0 1 12 7.2z" fill="#EA4335"/>'],
  pos: ['POS Pancake', '<rect width="24" height="24" rx="6" fill="#1F2A44"/><path d="M7.5 5.5h9v13l-1.5-1-1.5 1-1.5-1-1.5 1-1.5-1-1.5 1z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 9.5h4M10 12.5h4" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>'],
  webcake: ['Webcake', '<rect width="24" height="24" rx="6" fill="#2D6CDF"/><path d="M5 8l2.4 8.5L10 10.2l2 6.3 2-6.3 2.6 6.3L19 8" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'],
  ladipage: ['LadiPage', '<rect width="24" height="24" rx="6" fill="#F26522"/><path d="M8.5 6.5v11h7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'],
  shopee: ['Shopee', '<rect width="24" height="24" rx="6" fill="#EE4D2D"/><path d="M7 9h10l-.8 9.2a1 1 0 0 1-1 .8H8.8a1 1 0 0 1-1-.8zm2.6 0V8a2.4 2.4 0 0 1 4.8 0v1" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M13.6 12.1c-.4-.4-1-.6-1.6-.6-.8 0-1.4.4-1.4 1 0 1.3 3 .8 3 2.2 0 .7-.7 1.1-1.6 1.1-.7 0-1.3-.2-1.7-.7" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>'],
  tiktok: ['TikTok', `<rect width="24" height="24" rx="6" fill="#111"/><path d="${TIKTOK}" fill="#25F4EE" transform="translate(-.6 -.4)"/><path d="${TIKTOK}" fill="#FE2C55" transform="translate(.6 .4)"/><path d="${TIKTOK}" fill="#fff"/>`],
  sheet: ['Sheet kế toán', '<rect width="24" height="24" rx="6" fill="#188038"/><path d="M6.5 7.5h11v9h-11zM6.5 12h11M11 7.5v9" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>'],
} as const
export type Source = keyof typeof SOURCES

export const srcLogo = (kind: Source, size = 28) => svg(SOURCES[kind][0], SOURCES[kind][1], size)
/** The mark of a source with the dot of its state on its corner (the row's class colours the dot). */
export const srcMark = (kind: Source) => `<span class="cn-logo">${srcLogo(kind)}<i class="cn-dot"></i></span>`
/** The sources a Team has not connected, as one quiet line under the map. */
export const srcOff = (kinds: Source[], label = 'Chưa nối') => kinds.length
  ? `<div class="cn-off"><span>${label}</span>${kinds.map(k => `<span class="cn-chip">${srcLogo(k, 18)}${SOURCES[k][0]}</span>`).join('')}</div>` : ''

import type { ReactNode } from 'react'
import { initials } from './ranking-utils'
import { cx } from '../ui/tw'
import { Avatar, buttonClass, Spinner, th } from '../ui/kit'

/** User 04/12/2026: the ranking tabs share the Bảng tin look — a podium for the top three above the full table. */

export function RankAvatar({ name, size = 'sm' }: { name: string; size?: 'sm' | 'lg' }) {
  return <Avatar name={initials(name)} seed={name} size={size === 'lg' ? 52 : 32}/>
}

export type PodiumEntry = { key: string; rank: number; name: string; team: string; value: ReactNode; label: string; mine: boolean }

const medal: Record<number, string> = { 1: 'text-warning', 2: 'text-ink-3', 3: 'text-orange' }

/** In rank order in the DOM; the grid shows 2 · 1 · 3 side by side and stacks 1 · 2 · 3 on a phone. */
export function Podium({ entries, title }: { entries: PodiumEntry[]; title: string }) {
  if (!entries.length) return null
  return <ol className="mx-auto grid w-full max-w-[920px] grid-cols-3 items-end gap-3.5 max-md:grid-cols-1 max-md:gap-2" aria-label={title}>
    {entries.map((entry, index) => {
      const first = entry.rank === 1
      return <li key={entry.key} className={cx('relative grid min-w-0 justify-items-center gap-1 rounded-card border px-3.5 pt-5 pb-4 text-center transition-shadow md:hover:shadow-card',
        first ? 'border-warning/30 bg-warning-transparent md:pt-7' : 'border-line bg-surface-2',
        index === 0 ? 'md:order-2' : index === 1 ? 'md:order-1' : 'md:order-3',
        entry.mine && 'ring-2 ring-primary/40',
        'max-md:grid-cols-[auto_auto_minmax(0,1fr)_auto] max-md:items-center max-md:justify-items-start max-md:gap-x-3 max-md:gap-y-0.5 max-md:px-3.5 max-md:py-2.5 max-md:text-left')}>
        <span className={cx('leading-none font-semibold tabular-nums max-md:row-span-2 max-md:text-[28px]', first ? 'text-[44px]' : 'text-[36px]', medal[Math.min(entry.rank, 3)] ?? 'text-ink-3')}>{entry.rank}</span>
        <span className="max-md:row-span-2 max-md:[&>span]:size-10!"><RankAvatar name={entry.name} size="lg"/></span>
        <strong className="mt-1.5 flex max-w-full flex-wrap items-center justify-center gap-1.5 text-[15px] leading-snug font-semibold break-words text-ink max-md:mt-0 max-md:justify-start max-md:text-sm">{entry.name}{entry.mine && <em className="rounded-full bg-primary px-1.5 text-[10px] leading-[1.6] font-semibold text-white not-italic">Bạn</em>}</strong>
        <span className="max-w-full text-xs break-words text-ink-3 max-md:col-start-3">{entry.team}</span>
        <span className="mt-1.5 grid max-md:col-start-4 max-md:row-span-2 max-md:row-start-1 max-md:mt-0 max-md:justify-items-end">
          <b className="text-[22px] leading-tight font-semibold text-ink tabular-nums max-md:text-lg">{entry.value}</b>
          <small className="text-[10px] font-semibold tracking-[0.06em] text-ink-3 uppercase">{entry.label}</small>
        </span>
      </li>
    })}
  </ol>
}

export function RankBadge({ rank }: { rank: number | null }) {
  const tone = rank === 1 ? 'bg-warning-transparent text-warning ring-warning/30' : rank === 2 ? 'bg-surface-2 text-ink-2 ring-line-2' : rank === 3 ? 'bg-orange-transparent text-orange ring-orange/25' : 'bg-surface text-ink-3 ring-line'
  return <span className={cx('inline-grid h-7 min-w-7 place-items-center rounded-full px-1.5 text-[13px] font-semibold tabular-nums ring-1 ring-inset', tone)}>{rank ?? '—'}</span>
}

export function RefreshButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return <button type="button" className={cx(buttonClass('secondary', 'md'), 'ml-auto max-md:ml-0')} onClick={onClick} disabled={busy}>
    {busy ? <Spinner size={16}/> : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>}Làm mới
  </button>
}

/* class strings shared by the Ads and Test boards */
export const rankTh = cx(th, 'h-9 text-[11px] tracking-[0.04em] uppercase')
export const rankTd = 'h-14 border-b border-line px-4 align-middle text-[13px] text-ink-2 tabular-nums'
export const rankField = 'grid gap-1 text-[11px] font-semibold tracking-[0.04em] text-ink-3 uppercase'
export const rankTable = 'max-h-[70vh] max-w-full overflow-auto rounded-card border border-line focus-visible:shadow-ring focus-visible:outline-none!'

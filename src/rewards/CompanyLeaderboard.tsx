import { useState } from 'react'
import { AdsLeaderboard } from './AdsLeaderboard'
import { TestLeaderboard } from './TestLeaderboard'
import { rankField } from './RankingParts'
import { cx } from '../ui/tw'
import { control, surface } from '../ui/kit'

export function CompanyLeaderboard({ viewer }: { viewer?: string }) {
  const [kind, setKind] = useState('ads')
  // One month for both boards, so switching Ads ↔ Test keeps the month being looked at.
  const [month, setMonth] = useState(() => new Date().toLocaleDateString('sv-SE').slice(0, 7))
  const seg = (key: string, label: string) => <button type="button" aria-pressed={kind === key} onClick={() => setKind(key)}
    className={cx('h-full min-w-16 cursor-pointer rounded-md! px-3.5 text-[13px] font-medium transition-colors', kind === key ? 'bg-surface text-ink shadow-xs ring-1 ring-line' : 'text-ink-2 hover:text-ink')}>{label}</button>
  return <div className={cx('rk grid min-w-0 gap-4 p-5 max-md:p-4', surface)}>
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="grid gap-0.5"><h3 className="text-[17px] font-semibold text-ink">{kind === 'ads' ? 'Ads · Toàn công ty' : 'Test · Toàn công ty'}</h3><p className="text-[13px] text-ink-3">{kind === 'ads' ? 'Xếp theo doanh số. Top 3 cũng hiện ở Bảng tin.' : 'Xếp theo số mã win đã xác nhận.'}</p></div>
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="inline-flex h-9 items-center gap-0.5 rounded-ctl border border-line bg-surface-2 p-0.5" role="group" aria-label="Loại bảng xếp hạng">{seg('ads', 'Ads')}{seg('test', 'Test')}</div>
        <label className={rankField}>Tháng<input aria-label="Tháng" type="month" required value={month} onChange={e => setMonth(e.target.value)} className={cx(control, 'w-40 normal-case tracking-normal tabular-nums')}/></label>
      </div>
    </header>
    {kind === 'ads' ? <AdsLeaderboard viewer={viewer} month={month} /> : <TestLeaderboard viewer={viewer} month={month} />}
  </div>
}

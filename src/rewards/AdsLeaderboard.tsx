import { useState } from 'react'
import { useRanking } from './useRanking'
import { Podium, RankAvatar, RankBadge, RefreshButton, rankField, rankTable, rankTd, rankTh } from './RankingParts'
import { matchesSearch, money } from './ranking-utils'
import { cx } from '../ui/tw'
import { Badge, Button, EmptyState, Notice, SearchField, Select, Skeleton } from '../ui/kit'

type Row = { employee_uuid: string; employee_code: string; display_name: string; rank: number | null; sales: string | null; ad_cost: string | null; profit: string | null; ratio: string | null; complete: boolean; teams: { team_uuid: string; team_name: string; sales: string | null; ad_cost: string | null }[] }

// Bảng tin's "Top doanh số" (ADR-0135) is the first three rows of this board: Ads · API trực tiếp · by revenue.
export function AdsLeaderboard({ viewer, month }: { viewer?: string; month: string }) {
  const [source, setSource] = useState('facebook_sheet')
  const [search, setSearch] = useState('')
  const sort = 'revenue'
  const { data, error, status, busy, refresh } = useRanking<{ results: Row[] }>(
    month ? `/api/v1/crm/rewards-leaderboard/?${new URLSearchParams({ month, report_source: source, sort })}` : null,
    month && source === 'facebook_sheet' ? `/api/v1/rewards/ranking-snapshot/?${new URLSearchParams({ month, kind: 'ads', sort })}` : null,
  )
  const rows = data?.results
  const teamOf = (row: Row) => row.teams.map(team => team.team_name).join(', ')
  const ranked = (rows ?? []).filter(row => row.rank !== null && row.sales !== null && Number(row.sales) > 0)
  const top = Math.max(1, ...ranked.map(row => Number(row.sales)))
  const shown = (rows ?? []).filter(row => matchesSearch(search, row.display_name, row.employee_code, teamOf(row)))
  const num = 'text-right'
  return <section className="rk-board grid min-w-0 gap-4">
    <div className="flex flex-wrap items-end gap-2.5 border-t border-line pt-4">
      <label className={rankField}>Nguồn<Select aria-label="Nguồn" value={source} onChange={e => setSource(e.target.value)} className="h-9 normal-case tracking-normal"><option value="facebook_sheet">API trực tiếp</option><option value="sheet">Sheet đã xác nhận</option></Select></label>
      <div className={cx(rankField, 'min-w-0 flex-[1_1_220px] md:max-w-xs')}><span aria-hidden="true">Tìm</span><SearchField aria-label="Tìm" value={search} placeholder="Nhân sự hoặc Team" onChange={e => setSearch(e.target.value)} className="normal-case tracking-normal"/></div>
      <RefreshButton busy={busy} onClick={refresh} />
    </div>
    {error && <Notice><span className="flex flex-wrap items-center justify-between gap-2">{error}<Button size="xs" variant="danger-soft" onClick={refresh} disabled={busy}>Thử lại</Button></span></Notice>}
    {status && <p className="inline-flex items-center gap-2 text-[13px] text-ink-3" role="status"><span className="size-1.5 animate-pulse rounded-full bg-info"/>{status}</p>}
    {!month ? <EmptyState icon="calendar" title="Chọn tháng để xem bảng Ads."/> : !rows ? (error ? null : <div className="grid gap-3" role="status"><span className="sr-only">Đang tải bảng Ads…</span><div className="grid grid-cols-3 gap-3.5 max-md:grid-cols-1">{[0, 1, 2].map(key => <Skeleton key={key} className="h-40 rounded-card max-md:h-16"/>)}</div><Skeleton className="h-64 rounded-card"/></div>) : !rows.length ? <EmptyState icon="chart" title="Chưa có dữ liệu Ads trong tháng này."/> : <>
      {!search && <Podium title="Top 3 doanh số" entries={ranked.slice(0, 3).map(row => ({ key: row.employee_uuid, rank: row.rank!, name: row.display_name, team: teamOf(row), value: money(row.sales), label: 'Doanh số', mine: row.employee_uuid === viewer }))} />}
      <div className={cx('rk-table', rankTable)} role="region" aria-label="Bảng xếp hạng Ads toàn công ty" tabIndex={0}>
        <table className="w-full min-w-[860px] border-separate border-spacing-0">
          <thead><tr><th scope="col" className={cx(rankTh, 'w-20 pl-5')}>Hạng</th><th scope="col" className={rankTh}>Nhân sự</th><th scope="col" className={rankTh}>Team</th><th scope="col" className={cx(rankTh, num)}>Doanh số</th><th scope="col" className={cx(rankTh, num)}>CPQC</th><th scope="col" className={cx(rankTh, num)}>Doanh số − CPQC</th><th scope="col" className={cx(rankTh, num, 'pr-5')}>%CPQC</th></tr></thead>
          <tbody>{shown.map(row => {
            const mine = row.employee_uuid === viewer
            return <tr key={row.employee_uuid} className={cx('transition-colors hover:bg-surface-2', mine && 'is-mine bg-primary-transparent hover:bg-primary-transparent')}>
              <td className={cx(rankTd, 'pl-5')}><span className="inline-flex items-center gap-1.5"><RankBadge rank={row.rank} />{mine && <Badge tone="primary" dot={false}>Bạn</Badge>}</span></td>
              <th scope="row" className={cx(rankTd, 'text-left font-normal')}><span className="flex min-w-0 items-center gap-2.5"><RankAvatar name={row.display_name} /><span className="min-w-0 font-semibold text-ink">{row.display_name}<small className="block font-mono text-[11.5px] font-normal text-ink-3">{row.employee_code}{!row.complete && ' · Tạm tính'}</small></span></span></th>
              <td className={rankTd}>{row.teams.length === 1 ? row.teams[0].team_name : <details className="group min-w-[120px]"><summary className="cursor-pointer list-none text-ink marker:hidden"><span className="inline-flex items-center gap-1">{teamOf(row)}<span className="text-ink-3 transition-transform group-open:rotate-90">›</span></span></summary><div className="mt-1.5 grid gap-0.5 text-xs text-ink-3">{row.teams.map(team => <p key={team.team_uuid}>{team.team_name}: {money(team.sales)} / {money(team.ad_cost)}</p>)}</div></details>}</td>
              <td className={cx(rankTd, num, 'font-semibold text-ink')}>{money(row.sales)}{row.sales !== null && Number(row.sales) > 0 && <i aria-hidden="true" className="mt-1.5 ml-auto block h-1 rounded-full bg-primary/70" style={{ width: `${Math.max(4, Number(row.sales) / top * 100)}%` }} />}</td>
              <td className={cx(rankTd, num)}>{money(row.ad_cost)}</td><td className={cx(rankTd, num)}>{money(row.profit)}</td>
              <td className={cx(rankTd, num, 'pr-5')}>{row.ratio === null ? '—' : `${Number(row.ratio).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`}</td>
            </tr>
          })}</tbody></table>
        {!shown.length && <EmptyState title={`Không có ai khớp “${search}”.`} description="Thử tên, mã nhân sự hoặc Team khác."/>}
      </div>
    </>}
  </section>
}

import { useState } from 'react'
import { useRanking } from './useRanking'
import { Podium, RankAvatar, RankBadge, RefreshButton, rankField, rankTable, rankTd, rankTh } from './RankingParts'
import { matchesSearch } from './ranking-utils'
import { cx } from '../ui/tw'
import { Badge, Button, EmptyState, Notice, SearchField, Skeleton } from '../ui/kit'

type Row = { employee_uuid: string; employee_code: string; display_name: string; rank: number; win_count: number; teams: { team_uuid: string; team_name: string; win_count: number }[] }
type Ranking = { results: Row[]; configured: boolean; pending_count: number; total_wins: number; updated_at: string }

export function TestLeaderboard({ viewer, month }: { viewer?: string; month: string }) {
  const [search, setSearch] = useState('')
  const { data, error, status, busy, refresh } = useRanking<Ranking>(
    month ? `/api/v1/rewards/test-leaderboard/?${new URLSearchParams({ month })}` : null,
    month ? `/api/v1/rewards/ranking-snapshot/?${new URLSearchParams({ month, kind: 'test' })}` : null,
  )
  const teamOf = (row: Row) => row.teams.map(team => team.team_name).join(', ')
  const shown = (data?.results ?? []).filter(row => matchesSearch(search, row.display_name, row.employee_code, teamOf(row)))
  return <section className="rk-board test-leaderboard grid min-w-0 gap-4">
    <div className="flex flex-wrap items-end gap-2.5 border-t border-line pt-4">
      <div className={cx(rankField, 'min-w-0 flex-[1_1_220px] md:max-w-xs')}><span aria-hidden="true">Tìm</span><SearchField aria-label="Tìm" value={search} placeholder="Nhân sự hoặc Team" onChange={e => setSearch(e.target.value)} className="normal-case tracking-normal"/></div>
      <RefreshButton busy={busy} onClick={refresh} />
    </div>
    {error && <Notice><span className="flex flex-wrap items-center justify-between gap-2">{error}<Button size="xs" variant="danger-soft" onClick={refresh} disabled={busy}>Thử lại</Button></span></Notice>}
    {status && <p className="inline-flex items-center gap-2 text-[13px] text-ink-3" role="status"><span className="size-1.5 animate-pulse rounded-full bg-info"/>{status}</p>}
    {!month ? <EmptyState icon="calendar" title="Chọn tháng để xem bảng Test."/> : !data ? (error ? null : <div className="grid gap-3" role="status"><span className="sr-only">Đang tải bảng Test…</span><Skeleton className="h-64 rounded-card"/></div>) : <>
      {data.pending_count > 0 && <p className="inline-flex h-7 items-center gap-1.5 justify-self-start rounded-full bg-warning-transparent px-3 text-[13px] font-semibold text-warning ring-1 ring-warning/20 ring-inset" role="status">Cần xác nhận: {data.pending_count} mã</p>}
      {!data.configured ? <EmptyState icon="kanban" title="Chưa cấu hình bảng Trello cho tháng này."/> : !data.results.length ? <EmptyState icon="goal" title="Chưa có mã win đã xác nhận."/> : <>
        {!search && <Podium title="Top 3 mã win" entries={data.results.slice(0, 3).map(row => ({ key: row.employee_uuid, rank: row.rank, name: row.display_name, team: teamOf(row), value: row.win_count, label: 'Mã win', mine: row.employee_uuid === viewer }))} />}
        <div className={cx('rk-table', rankTable)} role="region" aria-label="Bảng xếp hạng Test toàn công ty" tabIndex={0}>
          <table className="w-full border-separate border-spacing-0">
            <thead><tr><th scope="col" className={cx(rankTh, 'w-20 pl-5 max-sm:pl-3')}>Hạng</th><th scope="col" className={cx(rankTh, 'max-sm:px-2')}>Nhân sự</th><th scope="col" className={cx(rankTh, 'max-sm:px-2')}>Team</th><th scope="col" className={cx(rankTh, 'pr-5 text-right max-sm:pr-3 max-sm:whitespace-normal')}>Mã win</th></tr></thead>
            <tbody>{shown.map(row => {
              const mine = row.employee_uuid === viewer
              return <tr key={row.employee_uuid} className={cx('transition-colors hover:bg-surface-2', mine && 'is-mine bg-primary-transparent hover:bg-primary-transparent')}>
                <td className={cx(rankTd, 'pl-5 max-sm:pl-3')}><span className="inline-flex items-center gap-1.5"><RankBadge rank={row.rank} />{mine && <Badge tone="primary" dot={false}>Bạn</Badge>}</span></td>
                <th scope="row" className={cx(rankTd, 'text-left font-normal max-sm:px-2')}><span className="flex min-w-0 items-center gap-2.5"><span className="max-sm:hidden"><RankAvatar name={row.display_name} /></span><span className="min-w-0 font-semibold break-words text-ink">{row.display_name}<small className="block font-mono text-[11.5px] font-normal text-ink-3">{row.employee_code}</small></span></span></th>
                <td className={cx(rankTd, 'break-words max-sm:px-2')}>{row.teams.map((team, index) => <span key={team.team_uuid}>{team.team_name}{row.teams.length > 1 && ` (${team.win_count})`}{index < row.teams.length - 1 ? ', ' : ''}</span>)}</td>
                <td className={cx(rankTd, 'pr-5 text-right font-semibold text-ink max-sm:pr-3')}>{row.win_count}</td>
              </tr>
            })}</tbody>
            <tfoot><tr><th colSpan={3} className="sticky bottom-0 border-t border-line bg-surface-2 px-5 py-3 text-right text-[13px] font-semibold text-ink-2">Tổng</th><td className="sticky bottom-0 border-t border-line bg-surface-2 py-3 pr-5 text-right text-[13px] font-semibold text-ink tabular-nums max-sm:pr-3">{data.total_wins}</td></tr></tfoot>
          </table>
          {!shown.length && <EmptyState title={`Không có ai khớp “${search}”.`} description="Thử tên, mã nhân sự hoặc Team khác."/>}
        </div>
      </>}
    </>}
  </section>
}

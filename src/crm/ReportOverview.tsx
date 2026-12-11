import { memo, useContext, useMemo, type ComponentProps, type ReactNode } from 'react'
import { CRMAdsLedger } from './CRMAdsLedger'
import { money, sheetMoney } from './crm-api'
import { cpqcRatio } from './cpqc-ratio'
import { rankSales } from './sales-ranking'
import { ReportView } from './report-view'
import { LeaderBadge } from './LeaderBadge'
import { isLeader } from './leader'
import { Badge } from '../ui/kit'
import { cx } from '../ui/tw'
import { ReportEmpty, kit, toneBg, toneChip, toneFill } from './report-ui'
import './report-overview.css'

// "Mới" view of Báo cáo chi phí (user 02/12/2026, mockup output/mockups/ui-v2.html). It reads the same report the
// day-by-day ledger reads and only presents it differently: nothing here changes how a number is calculated.
//  - people (Tổng hợp MKT): one row per person, who needs attention first, with the month so far as small columns;
//  - products (Tổng hợp sản phẩm, a person's screen): a daily chart, then one row per product split by week.
type Props = ComponentProps<typeof CRMAdsLedger>
type Cell = { key?: string; date?: string; count?: number | string | null; value?: number | string | null; ad_cost?: number | string | null }
type Person = Cell & { key: string; name?: string; employee_code?: string; employee_uuid?: string | null }
type Tone = 'g' | 'w' | 'b' | 'n'

const dayMs = 86400000
function dayNumber(value?: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const time = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(time) ? Math.floor(time / dayMs) : null
}
const dayISO = (day: number) => new Date(day * dayMs).toISOString().slice(0, 10)
const dayLabel = (day: number) => `${dayISO(day).slice(8)}/${dayISO(day).slice(5, 7)}`
const num = (v: unknown) => v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v)
const plus = (a: number | null, b: number | null) => a == null ? b : b == null ? a : a + b
const fixed = (v: number | null) => v == null ? null : (Math.round(v * 100) / 100).toFixed(2)
const sumOf = (cells: (Cell | undefined)[], key: 'value' | 'ad_cost' | 'count') => cells.reduce<number | null>((total, cell) => plus(total, num(cell?.[key])), null)
const tones: Record<string, Tone> = { blue: 'g', amber: 'w', red: 'b' }
const badgeTone: Record<Tone, string> = { b: 'terminated', w: 'probation', g: 'official', n: 'neutral' }

// Table pieces: header and first column stay put; month columns carry a light primary wash. Each cell gets exactly one
// alignment, one background and one z-index, so no two utilities fight.
type Look = { align?: 'left' | 'right' | 'center'; team?: boolean; month?: boolean; fixed?: boolean; sep?: boolean }
const align = { left: 'text-left', right: 'text-right', center: 'text-center' }
function cell({ align: a = 'right', team, month, fixed, sep }: Look = {}) {
  return cx('h-9 border-b border-line px-2.5 align-middle text-[12.5px] whitespace-nowrap text-ink tabular-nums', align[fixed ? 'left' : a],
    month ? (team ? 'bg-primary-transparent' : 'bg-primary-transparent/60') : team ? 'bg-surface-2' : 'bg-surface group-hover/row:bg-surface-2',
    team || fixed ? 'font-semibold' : 'font-normal', fixed && 'sticky left-0 z-[1] min-w-[150px] border-r', sep && 'border-l')
}
function head({ align: a = 'right', month, fixed, sep }: Look = {}) {
  return cx('sticky top-0 h-9 border-b border-line bg-surface-2 px-2.5 align-middle text-[11px] font-medium whitespace-nowrap', align[fixed ? 'left' : a],
    month ? 'text-primary' : 'text-ink-2', fixed ? 'left-0 z-[3] min-w-[150px] border-r' : 'z-[2]', sep && 'border-l')
}
const empty = <ReportEmpty title="Chưa có dữ liệu bán hàng phù hợp"><p>Kiểm tra bộ lọc hoặc nhập và xác nhận đơn, chi phí.</p></ReportEmpty>
const none = <span className="text-ink-3/70">—</span>

export const ReportOverview = memo(function ReportOverview({ report, context, from, to, sort = 'revenue', groupLabel = 'Nhân sự', onEmployee }: Props) {
  const link = useContext(ReportView)
  const sheet = ['sheet', 'facebook_sheet'].includes(report.source || '')
  const products = groupLabel === 'Sản phẩm'
  const text = (v: number | string | null | undefined) => v == null ? '—' : (sheet ? sheetMoney(v) : money(v)).replace(/\s*₫$/, '')
  const count = (v: number | string | null | undefined) => num(v) == null ? '—' : Number(v).toLocaleString('vi-VN')
  const model = useMemo(() => {
    const today = Math.floor(Date.now() / dayMs)
    const first = dayNumber(from) ?? today, last = Math.max(first, dayNumber(to) ?? first)
    const days = Array.from({ length: last - first + 1 }, (_, i) => first + i)
    const ranked = rankSales((report.groups.employee_uuid ?? []) as Person[], report.groups.employee_date, sort, sheet)
    const people = products ? [...ranked.filter(r => !r.key.endsWith('/unknown')), ...ranked.filter(r => r.key.endsWith('/unknown'))] : ranked
    const index = new Map((report.groups.employee_date ?? []).map(row => [`${row.key}/${row.date}`, row as Cell]))
    const totals = new Map((report.groups.date ?? []).map(row => [row.key, row as Cell]))
    const totalCells = days.map(day => totals.get(dayISO(day)))
    // The newest day that has any number; later days of the month are still empty.
    let latest = -1
    days.forEach((day, i) => { const cell = totalCells[i]; if (day <= today && cell && (num(cell.value) != null || num(cell.ad_cost) != null)) latest = i })
    const weeks = Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => [i * 7, Math.min(days.length, i * 7 + 7) - 1] as const)
    return { days, people, index, totalCells, latest, weeks }
  }, [report, from, to, sort, sheet, products])
  const { days, people, index, totalCells, latest, weeks } = model

  const chip = (cost: number | string | null | undefined, sales: number | string | null | undefined, small = false) => {
    const r = cpqcRatio({ ad_cost: cost, value: sales })
    return <span className={cx('inline-block rounded text-center font-semibold tabular-nums', small ? 'px-1.5 text-[10.5px]' : 'min-w-[54px] px-1.5 py-px text-[11.5px]', toneChip[r.fallback ? 'n' : tones[r.tone] ?? 'n'])} title={r.level}>{r.fallback && num(cost) == null && num(sales) == null ? '—' : r.text}</span>
  }
  const pair = (cells: (Cell | undefined)[]) => {
    const sales = sumOf(cells, 'value'), cost = sumOf(cells, 'ad_cost')
    return sales == null && cost == null ? none : <span className="inline-grid justify-items-end gap-0.5 leading-tight"><span>{text(fixed(sales))}</span>{chip(fixed(cost), fixed(sales), true)}</span>
  }
  const cellsOf = (key: string) => days.map(day => index.get(`${key}/${dayISO(day)}`))
  const identity = (person: Person) => {
    const ref = context.employees.find(e => e.uuid === (sheet ? person.key.split('/').at(-1) : person.key))
    const owner = person.employee_uuid || ref?.uuid || (sheet ? person.key.split('/').at(-1) : person.key) || ''
    const name = person.name || ref?.name || (person.key === 'unassigned' ? 'Chưa phân công / Chi phí chung' : 'Nhân sự lưu trong lịch sử')
    const code = person.employee_code || ref?.code || ''
    return { owner, name, code }
  }
  function status(person: Person, cells: (Cell | undefined)[]): [Tone, string, number] {
    const active = (cell?: Cell) => !!cell && ((num(cell.value) ?? 0) > 0 || (num(cell.ad_cost) ?? 0) > 0)
    if (latest >= 1 && cells.some(active) && !active(cells[latest]) && !active(cells[latest - 1])) return ['n', 'Ngừng 2 ngày', 1]
    const r = cpqcRatio(person)
    if (r.fallback) return ['n', 'Chưa đủ số', 4]
    return r.tone === 'red' ? ['b', 'Vượt ngưỡng', 0] : r.tone === 'amber' ? ['w', 'Cần xem', 2] : ['g', 'Tốt', 3]
  }
  // One row of cells: the sticky first column keeps its own background so it stays opaque while scrolling.
  const month = (data: Cell, team = false) => { const c = cell({ month: true, team }); return <><td className={c}>{text(data.value)}</td><td className={c}>{text(data.ad_cost)}</td><td className={c}>{chip(data.ad_cost, data.value)}</td><td className={c}>{count(data.count)}</td></> }
  const monthHead = <>{['Doanh số', 'CPQC', '%CPQC', 'Số đơn'].map(label => <th key={label} className={head({ month: true })} scope="col">{label}</th>)}</>
  const small = (children: ReactNode) => <small className="block text-[10.5px] font-normal text-ink-3">{children}</small>
  const isEmpty = !people.length
  const frame = 'flex flex-1 flex-col overflow-hidden border-t border-line bg-surface max-[900px]:h-[60dvh]'
  const scroller = 'relative min-h-0 flex-1 overflow-auto outline-none [scrollbar-width:thin] focus-visible:shadow-ring'

  if (products) {
    const top = (() => { const max = Math.max(1, ...totalCells.map(c => num(c?.value) ?? 0)); const p = Math.pow(10, Math.floor(Math.log10(max))), m = max / p; return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(step => m <= step) ?? 10) * p })()
    const cap = 60, y = (x: number) => Math.min(x, cap) / cap * 100
    const short = (v: number) => v >= 1e9 ? `${(v / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ` : v >= 1e6 ? `${Math.round(v / 1e6)} tr` : v.toLocaleString('vi-VN')
    const ratioOf = (cell?: Cell) => { const s = num(cell?.value), c = num(cell?.ad_cost); return s && c != null ? c / s * 100 : null }
    const segments: string[][] = []; let run: string[] = []
    totalCells.forEach((cell, i) => { const x = ratioOf(cell); if (x != null) run.push(`${i + .5},${(100 - y(x)).toFixed(2)}`); else { if (run.length > 1) segments.push(run); run = [] } })
    if (run.length > 1) segments.push(run)
    return <div {...kit} className="ro tw flex min-h-0 min-w-0 flex-1 flex-col" data-view="products">
      {!isEmpty && <figure className="m-0 border-t border-line bg-surface px-3 pt-2.5 pb-2" aria-label="Doanh số và %CPQC theo ngày">
        <figcaption className="mb-2.5 flex flex-wrap items-center gap-x-[18px] gap-y-1 text-[11.5px] text-ink-3">
          <b className="text-xs font-semibold text-ink">Theo ngày</b>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-sm bg-primary/25"/>Doanh số (cột)</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2 rounded-full bg-ink-3"/>%CPQC (chấm)</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block w-4 border-t border-dashed border-danger"/>ngưỡng 30–33%</span>
        </figcaption>
        <div className="grid grid-cols-[54px_minmax(0,1fr)_50px] gap-x-2">
          <div className="-mt-1.5 flex h-[140px] flex-col justify-between text-right text-[10.5px] text-ink-3 tabular-nums"><span>{short(top)}</span><span>{short(top / 2)}</span><span>0</span></div>
          <div className="relative h-[140px] border-b border-line">
            <div className="absolute inset-x-0 top-0 border-t border-line/70"/><div className="absolute inset-x-0 top-1/2 border-t border-line/70"/>
            <div className="absolute inset-x-0 border-t border-dashed border-warning/60" style={{ bottom: `${y(30)}%` }}/><div className="absolute inset-x-0 border-t border-dashed border-danger/60" style={{ bottom: `${y(33)}%` }}/>
            <div className="absolute inset-0 flex">{totalCells.map((cell, i) => { const sales = num(cell?.value), x = ratioOf(cell), r = cpqcRatio(cell ?? {})
              return <div className="group/col relative flex flex-1 items-end justify-center rounded-t-sm hover:bg-surface-2" key={days[i]} title={`${dayLabel(days[i])} · Doanh số ${text(cell?.value)} · CPQC ${text(cell?.ad_cost)}${x == null ? '' : ` · ${r.text}`}`}>
                <div className="w-[58%] max-w-6 rounded-t-[3px] bg-primary/25 transition-colors group-hover/col:bg-primary/60" style={{ height: `${(sales ?? 0) / top * 100}%` }}/>
                {x != null && <i className={cx('absolute left-1/2 z-[2] -mb-1 -ml-1 size-2 rounded-full ring-[1.5px] ring-surface', toneBg[tones[r.tone] ?? 'n'])} style={{ bottom: `${y(x)}%` }}/>}
              </div> })}</div>
            <svg className="pointer-events-none absolute inset-0 z-[1] size-full stroke-ink-3" viewBox={`0 0 ${days.length} 100`} preserveAspectRatio="none" aria-hidden="true">{segments.map((points, i) => <polyline key={i} points={points.join(' ')} fill="none" strokeWidth={1.2} vectorEffect="non-scaling-stroke"/>)}</svg>
          </div>
          <div className="relative h-[140px] text-[10.5px] text-ink-3"><span className="absolute left-0 translate-y-1/2 whitespace-nowrap text-danger" style={{ bottom: `${y(31.5)}%` }}>30–33%</span><span className="absolute bottom-0 left-0 translate-y-1/2">0%</span></div>
          <div className="col-start-2 flex pt-1 text-[10.5px] text-ink-3 tabular-nums">{days.map(day => { const dow = new Date(day * dayMs).getUTCDay(); return <span key={day} className={cx('flex-1 text-center', (dow === 0 || dow === 6) && 'text-danger', dow === 1 && 'font-semibold text-ink')}>{dayISO(day).slice(8)}</span> })}</div>
        </div>
      </figure>}
      <div className={cx(frame, 'h-[calc(100dvh-440px)] min-h-[220px]')}>
        <div className={scroller} tabIndex={0} role="region" aria-label="Bảng sản phẩm theo tuần">
          <table className="w-full border-separate border-spacing-0"><thead><tr><th className={head({ fixed: true })} scope="col">Sản phẩm</th>{monthHead}{weeks.map(([a, b], i) => <th className={head({ sep: true })} key={a} scope="col">Tuần {i + 1}{small(`${dayLabel(days[a])}–${dayLabel(days[b])}`)}</th>)}</tr></thead>
            <tbody>
              <tr className="group/row"><th className={cell({ fixed: true, team: true })} scope="row">Tổng cộng{small(`${people.length} sản phẩm`)}</th>{month(report.metrics, true)}{weeks.map(([a, b]) => <td className={cell({ sep: true, team: true })} key={a}>{pair(totalCells.slice(a, b + 1))}</td>)}</tr>
              {people.map(person => { const cells = cellsOf(person.key), name = person.name || 'Sản phẩm'
                return <tr key={person.key} className="group/row"><th className={cell({ fixed: true })} scope="row">{name}{person.key.endsWith('/unknown') && <button className="ml-2 inline-flex h-[22px] items-center rounded-md border border-line-2 bg-surface px-2 text-[11px] font-medium text-primary hover:bg-primary-transparent" type="button" aria-label={`Xem chi tiết ${name}`} onClick={() => onEmployee(person.key)}>Xem chi tiết</button>}</th>{month(person)}{weeks.map(([a, b]) => <td className={cell({ sep: true })} key={a}>{pair(cells.slice(a, b + 1))}</td>)}</tr> })}
            </tbody></table>
          {isEmpty && empty}
        </div>
      </div>
      <Footer>Mỗi ô tuần: doanh số và %CPQC của tuần đó.</Footer>
    </div>
  }

  const rows = people.map((person, order) => { const cells = cellsOf(person.key); return { person, cells, order, state: status(person, cells), ...identity(person) } })
    .sort((a, b) => a.state[2] - b.state[2] || a.order - b.order)
  const tally = (tone: Tone, label?: string) => rows.filter(r => r.state[0] === tone && (!label || r.state[1] === label)).length
  const bars = (cells: (Cell | undefined)[]) => { const w = 4, gap = 1, h = 24, max = Math.max(1, ...cells.map(c => num(c?.value) ?? 0))
    return <svg className="inline-block align-middle" width={cells.length * (w + gap)} height={h} role="img" aria-label="Doanh số từng ngày, màu theo %CPQC">{cells.map((cell, i) => { const sales = num(cell?.value) ?? 0, r = cpqcRatio(cell ?? {}), hh = sales ? Math.max(3, sales / max * h) : 2
      return <rect key={i} x={i * (w + gap)} y={h - hh} width={w} height={hh} rx={1} className={toneFill[sales ? r.fallback ? 'n' : tones[r.tone] ?? 'n' : 'off']}><title>{`${dayLabel(days[i])} · ${text(cell?.value)} · ${sales ? r.text : 'không có số'}`}</title></rect> })}</svg> }
  const change = (cells: (Cell | undefined)[]) => {
    if (latest < 13) return none
    const now = sumOf(cells.slice(latest - 6, latest + 1), 'value') ?? 0, before = sumOf(cells.slice(latest - 13, latest - 6), 'value') ?? 0
    if (!before) return none
    const delta = (now - before) / before * 100
    return <span className={cx('font-medium', delta >= 0 ? 'text-success' : 'text-danger')}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%</span>
  }
  const latestHead = latest >= 0 ? `Ngày ${dayLabel(days[latest])}` : 'Ngày gần nhất'
  const kpi = (label: string, value: ReactNode) => <span className="inline-flex items-baseline gap-2 border-r border-line pr-5 last:border-r-0">{label}<b className="text-[15px] font-semibold tracking-tight text-ink">{value}</b></span>
  const tag = (tone: Tone, children: ReactNode) => <span className={cx('inline-flex h-[22px] items-center rounded-full px-2 text-[11px] font-medium whitespace-nowrap', toneChip[tone])}>{children}</span>
  return <div {...kit} className="ro tw flex min-h-0 min-w-0 flex-1 flex-col" data-view="people">
    <p className="ro-strip flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line bg-surface-2 px-3 py-2 text-xs whitespace-nowrap text-ink-3 tabular-nums" role="status">
      {kpi('Doanh số', text(report.metrics.value))}{kpi('CPQC', text(report.metrics.ad_cost))}
      <span className="inline-flex items-center gap-2 border-r border-line pr-5">%CPQC {chip(report.metrics.ad_cost, report.metrics.value)}</span>
      {kpi('Số đơn', count(report.metrics.count))}
      <span className="flex flex-wrap gap-1.5 min-[901px]:ml-auto">{tag('b', `${tally('b')} vượt ngưỡng`)}{tag('w', `${tally('w')} cần xem`)}{tag('n', `${tally('n', 'Ngừng 2 ngày')} ngừng chạy`)}{tag('g', `${tally('g')} tốt`)}</span>
    </p>
    <div className={cx(frame, 'h-[calc(100dvh-250px)] min-h-[260px]')}>
      <div className={scroller} tabIndex={0} role="region" aria-label="Bảng tình trạng nhân sự">
        <table className="w-full border-separate border-spacing-0"><thead><tr><th className={head({ fixed: true })} scope="col">{groupLabel}</th><th className={head({ align: 'center' })} scope="col">Tình trạng</th>{monthHead}<th className={head()} scope="col">So 7 ngày trước</th><th className={head({ sep: true, align: 'center' })} scope="col">{days.length} ngày{small('cột cao = doanh số, màu = %CPQC')}</th><th className={head({ sep: true })} scope="col">{latestHead}</th></tr></thead>
          <tbody>
            <tr className="group/row"><th className={cell({ fixed: true, team: true })} scope="row">Tổng cộng{small(`${people.length} nhóm nhân sự`)}</th><td className={cell({ team: true })}/>{month(report.metrics, true)}<td className={cell({ team: true })}>{change(totalCells)}</td><td className={cell({ sep: true, align: 'center', team: true })}>{bars(totalCells)}</td><td className={cell({ sep: true, team: true })}>{latest >= 0 ? pair([totalCells[latest]]) : none}</td></tr>
            {rows.map(({ person, cells, state, owner, name, code }) => <tr key={person.key} className="group/row">
              <th className={cell({ fixed: true })} scope="row"><span className="inline-flex items-center gap-1.5">{owner && link.openable.has(owner) ? <a className="font-semibold text-primary hover:underline" href={link.href(owner)} title={`Mở báo cáo của ${name}`} onClick={e => link.open(e, owner)}>{name}<span aria-hidden="true" className="opacity-50"> ›</span></a> : <span>{name}</span>}{isLeader(context, owner) && <span className="crm-legacy"><LeaderBadge/></span>}</span>{small(code || (person.key.endsWith('/__unassigned__') || person.key === 'unassigned' ? 'Chờ xác nhận nhân sự' : 'Chưa có mã ERP'))}</th>
              <td className={cell({ align: 'center' })}><Badge tone={badgeTone[state[0]]} className="min-w-[96px] justify-center">{state[1]}</Badge></td>{month(person)}<td className={cell()}>{change(cells)}</td><td className={cell({ sep: true, align: 'center' })}>{bars(cells)}</td><td className={cell({ sep: true })}>{latest >= 0 ? pair([cells[latest]]) : none}</td>
            </tr>)}
          </tbody></table>
        {isEmpty && empty}
      </div>
    </div>
    <Footer>Người cần chú ý nằm trên cùng. Bấm tên nhân sự để mở báo cáo riêng của người đó.</Footer>
  </div>
})

function Footer({ children }: { children: ReactNode }) {
  return <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line bg-surface px-3 py-1.5 text-[11.5px] text-ink-3">{children}
    <span className="flex gap-3.5 min-[901px]:ml-auto">{([['g', 'đến 30%'], ['w', '30–33%'], ['b', 'trên 33%']] as const).map(([tone, label]) => <span key={tone} className="inline-flex items-center gap-1.5"><i className={cx('inline-block size-2.5 rounded-[3px]', toneBg[tone])}/>{label}</span>)}</span>
  </p>
}

/** The report table of Báo cáo chi phí: day-by-day ledger ("Cũ") or the overview ("Mới"), per the viewer's switch. */
export const ReportLedger = memo(function ReportLedger(props: Props) {
  const { view } = useContext(ReportView)
  return view === 'new' && props.groupLabel !== 'Team' ? <ReportOverview {...props}/> : <CRMAdsLedger {...props}/>
})

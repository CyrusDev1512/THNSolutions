import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, request } from '../api'
import type { LeaveRequest, Session } from '../types'
import { ActualAttendance } from './ActualAttendance'
import { UnifiedAttendance } from './UnifiedAttendance'
import { AppIcon } from '../components/AppIcon'
import { LeaveTimeField } from './LeaveTimeField'
import type { LeaveTimeRange } from './LeaveTimeField'
import { RewardDialog } from '../rewards/RewardDialog'
import { cx } from '../ui/tw'
import { Badge, Button, EmptyState, Notice, Skeleton, StatCard, surface } from '../ui/kit'
import { CountChip, fieldLabel, input, PressedTabs, pressedTab, textarea } from './ui'

type LeaveView = 'mine' | 'review' | 'actual' | 'team-board'
function formatDate(value: string) {
  return new Intl.DateTimeFormat('vi-VN').format(new Date(`${value}T00:00:00`))
}

function statusTone(status: LeaveRequest['status']) {
  if (status === 'approved') return 'official'
  if (status === 'rejected') return 'terminated'
  return 'probation'
}

export function LeaveWorkspace({ session, target }: { session: Session; target?: {uuid:string;revision:number}|null }) {
  const capabilities = useMemo(() => new Set(session.capabilities ?? []), [session.capabilities])
  const canReview = capabilities.has('leave_domain.review_team_leave_request') || capabilities.has('leave_domain.review_leader_leave_request')
  const canViewAttendance = capabilities.has('leave_domain.view_company_attendance')
  const canAdjustAttendance = capabilities.has('leave_domain.adjust_company_attendance')
  const canActual = canViewAttendance || capabilities.has('leave_domain.view_own_actual_attendance') || capabilities.has('leave_domain.view_team_actual_attendance')
  const canBoard = capabilities.has('leave_domain.view_team_attendance_board')
  const simpleStaff = canBoard && !canReview && !canViewAttendance && !canAdjustAttendance && !capabilities.has('leave_domain.publish_team_attendance_board') && !capabilities.has('leave_domain.view_team_actual_attendance') && !capabilities.has('leave_domain.view_company_attendance_board')
  const [view, setView] = useState<LeaveView>(canBoard ? 'team-board' : 'mine')
  const [requests, setRequests] = useState<LeaveRequest[]>([])
  const [form, setForm] = useState<LeaveTimeRange & { reason: string }>({ start_date: '', end_date: '', start_period: 'am', end_period: 'pm', reason: '' })
  const [timeError, setTimeError] = useState('')
  const [reviewing, setReviewing] = useState<{uuid:string;decision:'approved'|'rejected'} | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [editing, setEditing] = useState<LeaveRequest | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [approvers, setApprovers] = useState<Awaited<ReturnType<typeof api.leaveApprovers>> | null>(null)
  const [approverUuid, setApproverUuid] = useState('')
  const [approverError, setApproverError] = useState('')
  const [targetOpen, setTargetOpen] = useState(false)
  const [targetRequest, setTargetRequest] = useState<LeaveRequest|null>(null)
  const [targetError, setTargetError] = useState('')
  const [targetRevision, setTargetRevision] = useState(0)
  useEffect(() => {
    if (!target) return
    let active = true
    setTargetOpen(true); setTargetRequest(null); setTargetError('')
    request<LeaveRequest>(`/api/v1/leave/requests/${target.uuid}/`)
      .then(value => { if(active) setTargetRequest(value) })
      .catch(reason => { if(active) setTargetError(reason instanceof Error ? reason.message : 'Không mở được đơn nghỉ.') })
    return () => { active = false }
  }, [target, targetRevision])

  const loadApprovers = useCallback(async () => {
    setApproverError('')
    try {
      const options = await api.leaveApprovers()
      setApprovers(options)
      setApproverUuid(current => options.approvers.some(item => item.uuid === current) ? current : options.default_approver_uuid ?? '')
    } catch (reason) {
      setApprovers(null); setApproverUuid('')
      setApproverError(reason instanceof Error ? reason.message : 'Không tải được người duyệt.')
    }
  }, [])
  useEffect(() => { void loadApprovers() }, [loadApprovers])

  const loadRequests = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setRequests((await api.leaveRequests()).results)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không tải được đơn nghỉ.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    api.leaveRequests()
      .then((response) => setRequests(response.results))
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Không tải được đơn nghỉ.'))
      .finally(() => setLoading(false))
  }, [])

  const ownRequests = requests.filter((item) => item.requester_code === session.employee_code)
  const reviewQueue = requests.filter((item) => item.can_review && item.status === 'pending')

  async function submitLeave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.start_date || !form.end_date) {
      setTimeError('Chọn thời gian nghỉ trước khi gửi đơn.')
      event.currentTarget.querySelector<HTMLButtonElement>('[data-leave-time-trigger]')?.focus()
      return
    }
    setBusy(true)
    setError('')
    try {
      if (editing) await api.updateLeave(editing.uuid, { ...form, approver_uuid: approverUuid, expected_version: editing.version })
      else await api.submitLeave({ ...form, approver_uuid: approverUuid })
      setForm({ start_date: '', end_date: '', start_period: 'am', end_period: 'pm', reason: '' })
      setEditing(null)
      await loadRequests()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không gửi được đơn nghỉ.')
    } finally {
      setBusy(false)
    }
  }

  function startEditing(item: LeaveRequest) {
    setTimeError('')
    setEditing(item)
    setApproverUuid(approvers?.approvers.some(person => person.uuid === item.approver_uuid) ? item.approver_uuid! : approvers?.default_approver_uuid ?? '')
    setForm({ start_date: item.start_date, end_date: item.end_date, start_period: item.start_period, end_period: item.end_period, reason: item.reason })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelEditing() {
    setTimeError('')
    setEditing(null)
    setForm({ start_date: '', end_date: '', start_period: 'am', end_period: 'pm', reason: '' })
  }

  async function review(uuid: string, decision: 'approved' | 'rejected') {
    setBusy(true)
    setError('')
    try {
      await api.reviewLeave(uuid, decision, reviewNote)
      setReviewing(null); setReviewNote('')
      if (target?.uuid === uuid) setTargetRevision(value => value + 1)
      window.dispatchEvent(new Event('thn:notifications-changed'))
      await loadRequests()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không xử lý được ticket.')
    } finally {
      setBusy(false)
    }
  }

  function beginReview(uuid:string, decision:'approved'|'rejected') {setReviewing({uuid,decision});setReviewNote('')}
  const visibleRequests = view === 'review' ? reviewQueue : ownRequests

  const pendingCount = canReview ? reviewQueue.length : ownRequests.filter((item) => item.status === 'pending').length
  const approvedCount = ownRequests.filter((item) => item.status === 'approved').length
  const rejectedCount = ownRequests.filter((item) => item.status === 'rejected').length

  return <section className="tw grid min-w-0 gap-5 pb-12">
    {targetOpen&&<RewardDialog title="Đơn xin nghỉ" busy={busy} onClose={()=>{setTargetOpen(false);setReviewing(null)}}>
      {targetError?<p role="alert" className="flex flex-wrap items-center gap-3 text-sm text-danger">{targetError}<Button size="sm" onClick={()=>setTargetRevision(value=>value+1)}>Thử lại</Button></p>:!targetRequest?<p role="status" className="text-sm text-ink-3">Đang tải đơn nghỉ…</p>:<div className="tw grid gap-3">
        <LeaveList title={targetRequest.requester_name||targetRequest.requester_code} requests={[targetRequest]} loading={false} busy={busy} onReview={beginReview} reviewMode />
        {reviewing&&<form className="grid gap-3" onSubmit={event=>{event.preventDefault();void review(reviewing.uuid,reviewing.decision)}}><label className={fieldLabel}>Ghi chú xử lý<textarea className={textarea} value={reviewNote} onChange={event=>setReviewNote(event.target.value)} maxLength={2000}/></label><Button type="submit" variant={reviewing.decision==='approved'?'primary':'danger'} className="justify-self-end" disabled={busy}>Xác nhận {reviewing.decision==='approved'?'duyệt':'từ chối'}</Button></form>}
        {error&&<p role="alert" className="text-sm text-danger">{error}</p>}
      </div>}
    </RewardDialog>}

    {!simpleStaff && view !== 'actual' && view !== 'team-board' && <div className="grid grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] gap-4 max-xl:grid-cols-3 max-sm:grid-cols-2 max-sm:gap-2.5">
      <div className={cx(surface, 'grid content-center gap-1.5 p-4 max-xl:col-span-full')}><p className="text-[11px] font-semibold tracking-[0.06em] text-ink-3 uppercase">Leave & Attendance</p><h2 className="text-[17px] leading-snug font-semibold text-ink">Xin nghỉ, duyệt,<br className="max-xl:hidden" /> cập nhật ngày công.</h2><p className="text-[13px] text-ink-3">Đơn gửi đến người duyệt đã chọn.</p></div>
      <StatCard icon="bell" label="Đang chờ xử lý" tone="warning" loading={loading} value={pendingCount} hint={canReview ? 'Đơn chờ bạn duyệt' : 'Đơn của bạn'}/>
      <StatCard icon="check" label="Đã duyệt" tone="success" loading={loading} value={approvedCount} hint="Đơn của bạn"/>
      <StatCard icon="close" label="Từ chối" tone="danger" loading={loading} value={rejectedCount} hint={`${ownRequests.length} đơn đã gửi`}/>
    </div>}

    {simpleStaff ? <nav className="grid grid-cols-2 gap-3 max-sm:gap-2" aria-label="Nghỉ và công của tôi">
      {([['mine','calendar','Đơn của tôi'],['team-board','documents','Bảng công']] as const).map(([key,icon,text])=><button key={key} type="button" aria-pressed={view===key} onClick={()=>setView(key)} className={cx(surface,'flex cursor-pointer items-center gap-3.5 px-5 py-4 text-left transition-[border-color,box-shadow] duration-150 hover:border-line-2 focus-visible:shadow-ring focus-visible:outline-none max-sm:gap-2.5 max-sm:px-3.5 max-sm:py-3',view===key&&'border-primary! ring-1 ring-primary')}><span className={cx('grid size-10 shrink-0 place-items-center rounded-lg max-sm:size-8',view===key?'bg-primary-transparent text-primary':'bg-surface-2 text-ink-3')}><AppIcon name={icon} size={20}/></span><span className="grid min-w-0 gap-0.5"><b className={cx('text-[15px] font-semibold max-sm:text-sm',view===key?'text-ink':'text-ink-2')}>{text}</b></span></button>)}
    </nav> : <div className="flex flex-wrap items-center justify-between gap-3">
      <PressedTabs label="Chế độ Nghỉ và Công">
        <button type="button" aria-pressed={view === 'mine'} className={pressedTab(view === 'mine')} onClick={() => setView('mine')}>Đơn của tôi</button>
        {canReview && <button type="button" aria-pressed={view === 'review'} className={pressedTab(view === 'review')} onClick={() => setView('review')}>Cần duyệt <b className={cx('rounded-full px-1.5 text-[11px] font-semibold tabular-nums', reviewQueue.length ? 'bg-warning text-white' : 'bg-surface-2 text-ink-3 ring-1 ring-line ring-inset')}>{reviewQueue.length}</b></button>}
        {(canBoard||canActual)&&<button type="button" aria-pressed={view==='team-board'||view==='actual'} className={pressedTab(['team-board','actual'].includes(view))} onClick={()=>setView(canBoard?'team-board':'actual')}>Bảng công</button>}
      </PressedTabs>
      {view !== 'actual' && view !== 'team-board' && <span className="inline-flex items-center gap-1.5 text-xs text-ink-3"><AppIcon name="shield" size={14}/>Quyền và Team được kiểm tra tại server</span>}
    </div>}

    {error && <Notice onClose={() => setError('')}>{error}</Notice>}
    {view === 'actual' && <ActualAttendance session={session} onOpenSource={()=>setView('team-board')} />}
    {view === 'team-board' && <UnifiedAttendance session={session}/>}

    {view === 'mine' && <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(320px,380px)_minmax(0,1fr)]">
      <form className={cx(surface, 'min-w-0 overflow-hidden lg:sticky lg:top-4')} onSubmit={submitLeave}>
        <div className="flex items-center gap-2.5 border-b border-line px-5 py-3.5"><span className="grid size-8 place-items-center rounded-lg bg-primary-transparent text-primary"><AppIcon name={editing ? 'edit' : 'leave'} size={16}/></span><h3 className="text-[15px] font-semibold text-ink">{editing ? 'Sửa đơn đang chờ' : 'Xin nghỉ'}</h3></div>
        <div className="grid min-w-0 gap-4 px-5 py-4">
          <LeaveTimeField key={editing?.uuid ?? 'new-request'} value={{ start_date: form.start_date, end_date: form.end_date, start_period: form.start_period, end_period: form.end_period }} disabled={busy} error={timeError} onChange={time => { setForm(current => ({ ...current, ...time })); setTimeError('') }} />
          <label className={fieldLabel}>Lý do<textarea className={textarea} aria-label="Lý do nghỉ" required maxLength={2000} placeholder="Mô tả ngắn gọn lý do xin nghỉ…" value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} /></label>
          <label className={fieldLabel}>Người duyệt<select className={cx(input, 'cursor-pointer')} required value={approverUuid} disabled={busy || !approvers?.approvers.length} onChange={event => setApproverUuid(event.target.value)}>
            {!approverUuid && <option value="">{approvers ? 'Chưa có người duyệt' : approverError ? 'Không tải được người duyệt' : 'Đang tải…'}</option>}
            {approvers?.approvers.map(person => <option key={person.uuid} value={person.uuid}>{person.display_name || person.employee_code} · {approvers.route === 'ceo' ? 'CEO' : 'Leader'}</option>)}
          </select></label>
          {approverError && <p className="flex flex-wrap items-center gap-2 text-[13px] text-danger" role="alert">{approverError} <Button size="xs" onClick={() => void loadApprovers()}>Thử lại</Button></p>}
          {approvers && !approvers.approvers.length && <p className="text-xs text-ink-3">Liên hệ HR để cấu hình người duyệt.</p>}
        </div>
        <div className="flex gap-2 border-t border-line bg-surface-2 px-5 py-3 [&>button]:flex-1">{editing && <Button disabled={busy} onClick={cancelEditing}>Hủy sửa</Button>}<Button type="submit" variant="primary" disabled={busy || !approverUuid}>{busy ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : 'Gửi đơn xin nghỉ'}</Button></div>
      </form>
      <LeaveList title="Lịch sử đơn của tôi" requests={visibleRequests} loading={loading} busy={busy} onReview={beginReview} onEdit={startEditing} />
    </div>}

    {view === 'review' && <LeaveList title="Ticket cần bạn xử lý" requests={visibleRequests} loading={loading} busy={busy} onReview={beginReview} reviewMode />}

    {reviewing && <form className={cx(surface, 'grid animate-pop-in gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end', reviewing.decision === 'rejected' ? 'border-danger/30!' : 'border-primary/30!')} onSubmit={e=>{e.preventDefault();void review(reviewing.uuid,reviewing.decision)}}><strong className={cx('col-span-full inline-flex items-center gap-2 text-sm font-semibold', reviewing.decision==='approved'?'text-primary':'text-danger')}><AppIcon name={reviewing.decision==='approved'?'check':'close'} size={16}/>{reviewing.decision==='approved'?'Duyệt đơn nghỉ':'Từ chối đơn nghỉ'}</strong><label className={fieldLabel}>Ghi chú {reviewing.decision==='rejected'?'(bắt buộc)':'(tùy chọn)'}<textarea className={cx(textarea, 'min-h-16')} aria-label="Ghi chú duyệt nghỉ" required={reviewing.decision==='rejected'} maxLength={2000} value={reviewNote} onChange={e=>setReviewNote(e.target.value)}/></label><div className="flex gap-2"><Button onClick={()=>setReviewing(null)}>Hủy</Button><Button type="submit" variant={reviewing.decision==='approved'?'primary':'danger'} disabled={busy}>Xác nhận xử lý</Button></div></form>}
  </section>
}

function LeaveList({ title, requests, loading, busy, onReview, onEdit, reviewMode = false }: { title: string; requests: LeaveRequest[]; loading: boolean; busy: boolean; onReview: (uuid: string, decision: 'approved' | 'rejected') => void; onEdit?: (item: LeaveRequest) => void; reviewMode?: boolean }) {
  return <section className={cx(surface, 'min-w-0 overflow-hidden')}>
    <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5"><div className="grid gap-0.5"><p className="text-[11px] font-semibold tracking-[0.06em] text-ink-3 uppercase">{reviewMode ? 'Approval queue' : 'Request history'}</p><h3 className="text-[15px] font-semibold text-ink">{title}</h3></div><CountChip>{requests.length}</CountChip></div>
    {loading ? <div role="status" aria-label="Đang tải đơn nghỉ…">{[0, 1, 2].map(item => <div key={item} className="grid grid-cols-[120px_minmax(0,1fr)] gap-4 border-b border-line px-5 py-4 last:border-b-0"><span className="grid gap-1.5"><Skeleton className="h-2.5 w-16"/><Skeleton className="h-3 w-20"/></span><span className="grid gap-1.5"><Skeleton className="h-3 w-3/5"/><Skeleton className="h-2.5 w-2/5"/></span></div>)}</div>
      : requests.length === 0 ? <EmptyState icon="calendar" title="Chưa có đơn nghỉ" description={reviewMode ? 'Không có đơn nào đang chờ bạn xử lý.' : 'Đơn mới sẽ xuất hiện tại đây.'}/>
      : <div>{requests.map((item) => <article className="leave-ticket grid! grid-cols-[132px_minmax(0,1fr)_auto]! items-center! gap-4! border-0! border-b! border-solid! border-line! px-5! py-3.5! transition-colors last:border-b-0! hover:bg-surface-2 max-md:grid-cols-[110px_minmax(0,1fr)]! max-sm:grid-cols-1! max-sm:gap-2!" key={item.uuid}>
        <div className="leave-ticket__date grid! gap-0.5! border-r border-line pr-3 max-sm:flex! max-sm:flex-wrap max-sm:items-baseline max-sm:gap-x-2! max-sm:border-r-0 max-sm:pr-0"><small className="text-[11px] font-medium text-ink-3">{item.start_period==='am'?'Sáng':'Chiều'} → {item.end_period==='am'?'Sáng':'Chiều'}</small><strong className="text-sm! font-semibold! text-ink tabular-nums">{formatDate(item.start_date)}</strong>{item.start_date !== item.end_date && <span className="text-xs! text-ink-3! tabular-nums">→ {formatDate(item.end_date)}</span>}</div>
        <div className="grid min-w-0 gap-1"><div className="flex min-w-0 flex-wrap items-center gap-2"><strong className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere] text-ink">{reviewMode ? item.requester_name || item.requester_code : item.reason}</strong><Badge tone={statusTone(item.status)}>{item.status_label}</Badge></div>{reviewMode && <p className="text-[13px] [overflow-wrap:anywhere] text-ink-2">{item.reason}</p>}<small className="text-xs [overflow-wrap:anywhere] text-ink-3">{item.review_note && `Ghi chú xử lý: ${item.review_note} · `}{item.team_name ?? 'Chưa vào Team'} · Gửi {formatDate(item.created_at.slice(0, 10))}</small></div>
        <div className="flex flex-wrap justify-end gap-2 max-md:col-start-2 max-sm:col-start-1 max-sm:justify-start empty:hidden">{!reviewMode && item.can_edit && onEdit && <Button size="sm" icon="edit" disabled={busy} onClick={() => onEdit(item)}>Sửa đơn</Button>}{reviewMode && item.can_review && <><Button size="sm" variant="danger-soft" disabled={busy} onClick={() => onReview(item.uuid, 'rejected')}>Từ chối</Button><Button size="sm" variant="primary" disabled={busy} onClick={() => onReview(item.uuid, 'approved')}>Duyệt</Button></>}</div>
      </article>)}</div>}
  </section>
}

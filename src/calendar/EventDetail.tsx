/* Xem chi tiết sự kiện, as work.thn EventDetail.jsx: time, attendees + RSVP, content, attachments; respond; edit/delete. */
import { useEffect, useState, type ReactNode } from 'react'
import { AppIcon } from '../components/AppIcon'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Badge, Button, buttonClass, toast } from '../ui/kit'
import { cx } from '../ui/tw'
import { calendarApi } from './calendarApi'
import { CalIcon, type CalIconName } from './icons'
import type { CalendarEvent, RsvpStatus } from './types'
import { EVENT_COLOR_FALLBACK, REMINDER_OPTIONS, fmtRange, fmtSize, withAlpha } from './calendarUtils'
import { Overlay, PersonAvatar } from './ui'

const STATUS: Record<string, { l: string; tone: string }> = {
  accepted: { l: 'Tham gia', tone: 'official' },
  declined: { l: 'Từ chối', tone: 'terminated' },
  pending: { l: 'Chưa trả lời', tone: 'neutral' },
}

function Row({ icon, app, top, children }: { icon?: CalIconName; app?: 'paperclip' | 'bell'; top?: boolean; children: ReactNode }) {
  return <div className={cx('flex gap-3', top ? 'items-start' : 'items-center')}>
    <span className={cx('shrink-0 text-ink-3', top && 'mt-0.5')}>{icon ? <CalIcon name={icon} size={17}/> : app && <AppIcon name={app} size={17}/>}</span>
    <div className="flex min-w-0 flex-1 flex-wrap items-center">{children}</div>
  </div>
}

export function EventDetail({ eventId, onClose, onEdit, onChanged, onDeleted }: { eventId: string; onClose: () => void; onEdit: (ev: CalendarEvent) => void; onChanged: () => void; onDeleted: (id: string) => void }) {
  const [ev, setEv] = useState<CalendarEvent | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let live = true
    setEv(null); setErr('')
    calendarApi.event(eventId).then(row => { if (live) setEv(row) }).catch(reason => { if (live) setErr(reason instanceof Error ? reason.message : 'Không mở được sự kiện') })
    return () => { live = false }
  }, [eventId])

  const respond = async (status: RsvpStatus) => {
    if (!ev) return
    setBusy(true)
    try { const updated = await calendarApi.respond(ev.id, status); setEv(updated); onChanged() }
    catch (reason) { toast(reason instanceof Error ? reason.message : 'Không gửi được phản hồi', 'danger') }
    setBusy(false)
  }
  const remove = async () => {
    if (!ev) return
    setDeleting(true)
    try { await calendarApi.remove(ev.id); toast('Đã xoá sự kiện'); onDeleted(ev.id); onClose() }
    catch (reason) { toast(reason instanceof Error ? reason.message : 'Không xoá được', 'danger'); setDeleting(false); setConfirmDelete(false) }
  }

  const color = ev?.type_color || EVENT_COLOR_FALLBACK
  const reminder = REMINDER_OPTIONS.find(o => o.v === Number(ev?.reminder_minutes))?.l
  const rsvp = (status: RsvpStatus, label: string, icon: ReactNode, activeClass: string) =>
    <button type="button" disabled={busy} aria-pressed={ev?.my_status === status} onClick={() => void respond(status)}
      className={cx(buttonClass('secondary', 'sm'), ev?.my_status === status && activeClass)}>{icon}{label}</button>

  return <Overlay onClose={onClose} busy={confirmDelete} z="z-[65]" label={ev?.title || 'Sự kiện'} className="max-h-[92vh] max-w-lg">
    {!ev ? <div className="p-10 text-center text-sm text-ink-3">{err || 'Đang tải…'}{err && <div className="mt-3"><Button size="sm" onClick={onClose}>Đóng</Button></div>}</div> : <>
      <div className="shrink-0 px-5 pt-4 pb-3" style={{ borderTop: `4px solid ${color}`, background: withAlpha(color, 0.06) }}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {ev.type_name && <span className="mb-1.5 inline-flex h-[22px] items-center rounded-full px-2 text-xs font-medium text-white" style={{ background: color }}>{ev.type_name}</span>}
            <h3 className="text-lg leading-snug font-semibold [overflow-wrap:anywhere] text-ink">{ev.title}</h3>
          </div>
          <div className="flex shrink-0 gap-1">
            {ev.can_edit ? <>
              <Button variant="ghost" size="sm" square icon="edit" title="Sửa" aria-label="Sửa" onClick={() => onEdit(ev)}/>
              <Button variant="ghost" size="sm" square icon="trash" title="Xoá" aria-label="Xoá" className="text-danger! hover:enabled:bg-danger-transparent!" onClick={() => setConfirmDelete(true)}/>
            </> : null}
            <Button variant="ghost" size="sm" square icon="close" aria-label="Đóng" onClick={onClose}/>
          </div>
        </div>
      </div>

      <div className="grid flex-1 content-start gap-4 overflow-y-auto px-5 py-4 text-sm">
        <Row icon="clock"><span className="font-medium text-ink">{fmtRange(ev)}</span></Row>
        {ev.location && <Row icon="mapPin"><span className="text-ink">{ev.location}</span></Row>}
        {ev.meeting_link && <Row icon="video"><a href={ev.meeting_link} target="_blank" rel="noreferrer" className={buttonClass('primary', 'sm')}>Tham gia họp online</a><span className="ml-2 truncate text-xs text-ink-3">{ev.meeting_link}</span></Row>}
        {reminder && Number(ev.reminder_minutes) > 0 && <Row app="bell"><span className="text-ink-2">{reminder}</span></Row>}

        {ev.description && <div className="border-t border-line pt-3 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] text-ink-2">{ev.description}</div>}

        <Row icon="users" top>
          <div className="grid w-full gap-1.5">
            <p className="text-xs text-ink-3">{1 + (ev.attendees?.length || 0)} người</p>
            <div className="flex items-center gap-2"><PersonAvatar name={ev.creator_name} seed={ev.created_by} avatar={ev.creator_avatar} size={26}/>
              <span className="text-ink">{ev.creator_name || 'Người tạo'}</span><span className="text-warning" title="Người tổ chức"><CalIcon name="crown" size={12} filled/></span></div>
            {ev.attendees.map(a => <div key={a.user_id} className="flex items-center gap-2"><PersonAvatar name={a.full_name} seed={a.user_id} avatar={a.avatar} size={26}/>
              <span className="flex-1 truncate text-ink">{a.full_name}</span><Badge tone={STATUS[a.status]?.tone ?? 'neutral'} dot={false}>{STATUS[a.status]?.l || a.status}</Badge></div>)}
          </div>
        </Row>

        {ev.attachments.length > 0 && <Row app="paperclip" top>
          <ul className="grid w-full gap-1">
            {ev.attachments.map(a => {
              const internal = a.kind === 'doc' && a.url.startsWith('/') && !a.url.startsWith('/api/')
              return <li key={a.id}>
                <a href={a.url} {...(internal ? {} : { target: '_blank', rel: 'noreferrer', download: a.kind === 'file' ? a.title : undefined })}
                  className="flex items-center gap-2 rounded-lg bg-surface-2 px-2.5 py-1.5 no-underline! transition hover:bg-line">
                  <span className={a.kind === 'doc' ? 'text-primary' : a.kind === 'link' ? 'text-info' : 'text-ink-3'}>{a.kind === 'file' ? <AppIcon name="paperclip" size={15}/> : <CalIcon name={a.kind === 'doc' ? 'file' : 'link'} size={15}/>}</span>
                  <span className="flex-1 truncate text-ink">{a.title}</span>
                  <span className="text-xs text-ink-3">{a.kind === 'doc' ? 'Tài liệu' : fmtSize(a.size)}</span>
                </a>
              </li>
            })}
          </ul>
        </Row>}
      </div>

      {!ev.is_owner && ev.my_status && <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-surface-2 px-5 py-3">
        <span className="mr-1 text-xs text-ink-3">Bạn tham dự?</span>
        {rsvp('accepted', 'Tham gia', <AppIcon name="check" size={13}/>, 'border-success! bg-success! text-white!')}
        {rsvp('pending', 'Chưa chắc', <CalIcon name="question" size={13}/>, 'border-ink! bg-ink! text-white!')}
        {rsvp('declined', 'Từ chối', <AppIcon name="close" size={13}/>, 'border-danger! bg-danger! text-white!')}
      </div>}
    </>}
    {confirmDelete && <ConfirmDialog title="Xoá sự kiện?" message="Xoá sự kiện này? Người tham dự sẽ nhận thông báo huỷ." confirmLabel="Xoá sự kiện" busy={deleting} onConfirm={() => void remove()} onCancel={() => setConfirmDelete(false)}/>}
  </Overlay>
}

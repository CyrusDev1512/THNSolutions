import { createPortal } from 'react-dom'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, request } from '../api'
import type { Employee, Team } from '../types'
import { AppIcon } from '../components/AppIcon'
import { alert, btn, cx, field } from '../ui/tw'

export function CreateEmployeeModal({ onClose, onCreated, teams = [] }: { onClose: () => void; onCreated: (employee: Employee) => Promise<void>; teams?: Team[] }) {
  const [form, setForm] = useState({ employee_code: '', create_account: true, username: '' })
  // Plan approved 20/11/2026: a former employee (left, never had a profile) is recorded with no account so reports keep their costs.
  const [mode, setMode] = useState<'new' | 'archived'>('new')
  const [archived, setArchived] = useState({ employee_code: '', display_name: '', team: '', job_title: '', left_on: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (mode === 'archived') {
        if (!archived.team) throw new Error('Chọn Team.')
        await onCreated(await request<Employee>('/api/v1/people/employees/archived/', { method: 'POST', body: JSON.stringify({ ...archived, employee_code: archived.employee_code.trim().toUpperCase() }) }))
        return
      }
      await onCreated(await api.createEmployee({ ...form, username: form.employee_code.trim().toUpperCase() }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tạo nhân sự.')
    } finally {
      setBusy(false)
    }
  }

  const L = field.label, I = field.input
  return createPortal(<div className="tw fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-ink/40 p-4 backdrop-blur-[2px]" onMouseDown={onClose}><form aria-label="Thêm nhân sự" onSubmit={submit} onMouseDown={(event) => event.stopPropagation()} className="grid w-full max-w-lg gap-4 animate-pop-in rounded-2xl border border-line bg-surface p-6 shadow-pop">
    <div className="flex items-center justify-between gap-3"><h2 className="text-base font-semibold text-ink">{mode === 'archived' ? 'Hồ sơ đã nghỉ (lưu trữ)' : 'Thêm nhân sự thử việc'}</h2><button type="button" className={btn.icon} aria-label="Đóng" onClick={onClose}><AppIcon name="close" size={16}/></button></div>
    <div className="inline-flex justify-self-start rounded-[8px] border border-line bg-surface-2 p-0.5" role="group" aria-label="Loại hồ sơ">{([['new', 'Nhân sự mới'], ['archived', 'Hồ sơ đã nghỉ (lưu trữ)']] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={mode === key} className={cx('h-7 cursor-pointer rounded-md! px-3 text-[13px] font-medium', mode === key ? 'bg-surface text-ink shadow-xs ring-1 ring-line' : 'text-ink-2 hover:text-ink')} onClick={() => { setMode(key); setError('') }}>{label}</button>)}</div>
    {mode === 'archived' ? <>
      <p className="text-sm text-ink-2">Dành cho người đã nghỉ nhưng chưa từng có hồ sơ, để báo cáo giữ đúng chi phí của họ. Không tạo tài khoản, không cấp quyền. Mã nhân sự giữ vĩnh viễn: người nghỉ thì mã bị xóa sổ, không cấp cho người khác.</p>
      <label className={L}>Mã nhân sự<input className={I} placeholder="VD: THN020" value={archived.employee_code} onChange={(event) => setArchived({ ...archived, employee_code: event.target.value })} required /></label>
      <label className={L}>Họ tên<input className={I} value={archived.display_name} onChange={(event) => setArchived({ ...archived, display_name: event.target.value })} required /></label>
      <label className={L}>Team<select className={field.select} value={archived.team} onChange={(event) => setArchived({ ...archived, team: event.target.value })} required><option value="">Chọn Team</option>{teams.map((team) => <option key={team.uuid} value={team.uuid}>{team.name}</option>)}</select></label>
      <label className={L}>Chức danh<input className={I} placeholder="VD: Ads Google" value={archived.job_title} onChange={(event) => setArchived({ ...archived, job_title: event.target.value })} /></label>
      <label className={L}>Ngày nghỉ<input className={I} type="date" value={archived.left_on} onChange={(event) => setArchived({ ...archived, left_on: event.target.value })} required /></label>
      <label className={L}>Trạng thái<input className={I} value="Nghỉ việc · không tài khoản" disabled /></label>
    </> : <>
    <p className="text-sm text-ink-2">Employee luôn được tạo ở trạng thái Thử việc. Nếu tạo account, hệ thống sinh mật khẩu tạm và chỉ hiển thị một lần.</p>
    <label className={L}>Mã nhân sự<input className={I} placeholder="VD: THN001" value={form.employee_code} onChange={(event) => setForm({ ...form, employee_code: event.target.value })} required /></label>
    <label className="flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-line p-3.5 transition-colors has-[:checked]:border-primary/40 has-[:checked]:bg-primary-transparent"><input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={form.create_account} onChange={(event) => setForm({ ...form, create_account: event.target.checked })} /><span className="grid"><strong className="text-sm font-semibold text-ink">Tạo tài khoản đăng nhập</strong><small className={field.hint}>Bỏ chọn nếu hiện tại chỉ cần tạo hồ sơ nhân sự.</small></span></label>
    {form.create_account && <label className={L}>Tài khoản<input className={I} value={form.employee_code.trim().toUpperCase()} readOnly /></label>}
    <label className={L}>Trạng thái<input className={I} value="Thử việc" disabled /></label>
    </>}
    {error && <div className={alert.error}>{error}</div>}
    <div className="flex justify-end gap-2 border-t border-line pt-4"><button type="button" className={btn.light} onClick={onClose}>Hủy</button><button className={btn.primary} disabled={busy}>{busy ? 'Đang tạo…' : mode === 'archived' ? 'Lưu hồ sơ' : form.create_account ? 'Tạo tài khoản + Employee' : 'Tạo Employee'}</button></div>
  </form></div>, document.body)
}

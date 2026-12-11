import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import type { AccessAccount, AuditEvent, Session } from '../types'
import { CRMAccess } from './CRMAccess'
import { AppIcon } from '../components/AppIcon'
import { Avatar, Badge, Card, EmptyState, Notice, Select, Skeleton, StatCard, td, th } from '../ui/kit'
import { cx } from '../ui/tw'
import { ScreenHeader } from '../settings/ui'

const initialsOf = (name: string) => { const words = (name || '?').trim().split(/\s+/); return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase() }

const bundleOptions = [
  { value: 'staff', label: 'Staff' },
  { value: 'leader', label: 'Leader' },
  { value: 'hr', label: 'HR' },
  { value: 'ceo', label: 'CEO' },
] as const

function currentBundle(account: AccessAccount) {
  const group = account.groups.find((name) => name.startsWith('People '))
  return (group?.replace('People ', '').toLowerCase() || 'staff') as 'staff' | 'leader' | 'hr' | 'ceo'
}

export function AdminWorkspace({ session }: { session: Session }) {
  const [accounts, setAccounts] = useState<AccessAccount[]>([])
  const [audit, setAudit] = useState<AuditEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [accessRows, auditPage] = await Promise.all([api.accessAccounts(), api.auditEvents()])
      setAccounts(accessRows)
      setAudit(auditPage.results)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không tải được Admin Panel.') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    Promise.all([api.accessAccounts(), api.auditEvents()]).then(([accessRows, auditPage]) => {
      setAccounts(accessRows)
      setAudit(auditPage.results)
    }).catch((reason) => setError(reason instanceof Error ? reason.message : 'Không tải được Admin Panel.')).finally(() => setLoading(false))
  }, [])

  async function changeBundle(account: AccessAccount, bundle: 'staff' | 'leader' | 'hr' | 'ceo') {
    setBusy(account.employee_uuid); setError('')
    try { await api.updateAccessBundle(account.employee_uuid, bundle); await load() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Không cập nhật được access bundle.') }
    finally { setBusy('') }
  }

  if (loading) return <div className="tw grid gap-5" aria-busy="true"><span className="sr-only">Đang tải quyền truy cập và audit…</span>
    <div className="grid gap-2"><Skeleton className="h-3 w-32"/><Skeleton className="h-6 w-60"/></div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((key) => <Skeleton key={key} className="h-[106px] rounded-card!"/>)}</div>
    <Skeleton className="h-72 rounded-card!"/>
  </div>
  const active = accounts.filter((row) => row.account_active).length
  const withAccount = accounts.filter((row) => row.username).length
  const elevated = accounts.filter((row) => ['leader', 'hr', 'ceo'].includes(currentBundle(row))).length
  return <div className="tw grid gap-5 pb-12">
    <ScreenHeader eyebrow="CEO control plane" title="Account & Access" description="Quản lý access bundle cấp cao. Scope dữ liệu vẫn do quan hệ Team và server authorization quyết định."/>
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Tóm tắt quyền truy cập">
      <StatCard icon="profile" tone="success" label="Account hoạt động" value={active} srLabel="account hoạt động" share={accounts.length ? active / accounts.length : 0} hint={`trên ${accounts.length} nhân sự`}/>
      <StatCard icon="lock" tone="neutral" label="Chưa cấp / đã khóa" value={accounts.length - active} hint={`${accounts.length - withAccount} chưa có account`}/>
      <StatCard icon="shield" tone="primary" label="Bundle cấp cao" value={elevated} hint="Leader, HR hoặc CEO"/>
      <StatCard icon="admin" tone="info" label="Audit gần đây" value={audit.length} hint="Thay đổi mới nhất"/>
    </section>
    {error && <Notice tone="danger">{error}</Notice>}
    <Card title="Quyền theo vai trò" description="Access bundle · CEO không được tự đổi bundle của chính mình." flush className="overflow-hidden">
      <div className="max-h-[560px] overflow-auto">
        <table className="w-full min-w-[760px] border-separate border-spacing-0">
          <thead><tr><th scope="col" className={th}>Nhân sự</th><th scope="col" className={th}>Account</th><th scope="col" className={th}>Team</th><th scope="col" className={th}>Bundle</th><th scope="col" className={cx(th, 'text-right')}>Capabilities</th></tr></thead>
          <tbody>{accounts.length === 0 ? <tr><td colSpan={5}><EmptyState icon="people" title="Chưa có nhân sự"/></td></tr> : accounts.map((account) => {
            const own = account.employee_uuid === session.employee_uuid
            return <tr key={account.employee_uuid} className="transition-colors hover:bg-surface-2/70">
              <td className={td}><span className="flex items-center gap-2.5"><Avatar name={initialsOf(account.display_name)} seed={account.employee_uuid} size={30}/><span className="grid min-w-0 leading-tight"><strong className="truncate font-medium text-ink">{account.display_name}</strong><small className="font-mono text-xs text-ink-3">{account.employee_code}</small></span>{own && <Badge tone="primary" dot={false} className="ml-1">Bạn</Badge>}</span></td>
              <td className={td}><span className="grid leading-tight"><strong className={cx('font-mono text-[13px] font-medium', account.username ? 'text-ink' : 'text-ink-3')}>{account.username || 'Chưa cấp'}</strong><small className={cx('text-xs', account.account_active ? 'text-success' : 'text-ink-3')}>{account.account_active ? 'Đang hoạt động' : 'Chưa có / đã khóa'}</small></span></td>
              <td className={td}>{account.team_name || '—'}</td>
              <td className={td}><Select className="h-8 min-w-[110px] text-[13px]" aria-label={`Access bundle ${account.employee_code}`} disabled={!account.username || busy === account.employee_uuid || own} value={currentBundle(account)} onChange={(event) => changeBundle(account, event.target.value as 'staff' | 'leader' | 'hr' | 'ceo')}>{bundleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</Select></td>
              <td className={cx(td, 'text-right')}><span className="inline-flex items-baseline gap-1"><b className="font-semibold text-ink tabular-nums">{account.capabilities.length}</b> quyền</span></td>
            </tr>
          })}</tbody>
        </table>
      </div>
    </Card>
    <CRMAccess ownId={session.employee_uuid}/>
    <Card title="Thay đổi gần đây" description="Security audit · Không lưu password, token hoặc payload nhạy cảm." flush>
      {audit.length === 0 ? <EmptyState icon="admin" title="Chưa có audit event."/> : <ol className="relative grid px-5 py-2">
        {audit.map((event, index) => <li key={event.uuid} className="relative flex items-start gap-3 py-3">
          {index < audit.length - 1 && <span className="absolute top-8 bottom-0 left-[11px] w-px bg-line" aria-hidden="true"/>}
          <span className="relative z-[1] mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary-transparent text-primary ring-4 ring-surface" aria-hidden="true"><AppIcon name="check" size={12}/></span>
          <div className="grid min-w-0 flex-1 gap-0.5"><strong className="text-[13px] font-medium break-words text-ink">{event.action}</strong><small className="text-xs text-ink-3 tabular-nums">{event.actor_name || 'Hệ thống'} · {new Date(event.created_at).toLocaleString('vi-VN')}</small></div>
          <code className="shrink-0 rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-ink-2 ring-1 ring-line ring-inset">{event.target_type}</code>
        </li>)}
      </ol>}
    </Card>
  </div>
}

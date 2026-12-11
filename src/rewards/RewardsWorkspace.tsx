import { useCallback, useEffect, useRef, useState } from 'react'
import { api, request } from '../api'
import type { Session, StarBalance, RewardAudienceMember } from '../types'
import { GiftCatalog } from './GiftCatalog'
import type { RewardGift as Gift } from './GiftCatalog'
import { giftTemplates } from './gift-templates'
import { RewardDialog } from './RewardDialog'
import { StarHistory } from './StarHistory'
import { CompanyLeaderboard } from './CompanyLeaderboard'
import { PerformanceWorkspace } from '../performance/PerformanceWorkspace'
import { AppIcon } from '../components/AppIcon'
import { cx, field } from '../ui/tw'
import { Badge, Button, EmptyState, Notice, PageHeader, Skeleton, StatCard, surface } from '../ui/kit'

type Redemption={uuid:string;employee:string;employee_name:string;gift_title:string;cost:number;status:string;status_label:string;note:string;created_at:string}
type Allowances={teams:{uuid:string;name:string}[];allowances:{team_uuid:string;team_name:string;month:string;limit:number;used:number}[]}
async function allRedemptions() { const rows:Redemption[]=[]; let url:string|null='/api/v1/rewards/redemptions/'; while(url) { const parsed:URL=new URL(url,window.location.origin); const page:{results:Redemption[];next:string|null}=await request<{results:Redemption[];next:string|null}>(parsed.pathname+parsed.search); rows.push(...page.results); url=page.next; } return rows; }
const blank={title:'',description:'',category:'Hằng ngày',cost:0,stock:0,active:false}
const statusTone:Record<string,string>={pending:'probation',approved:'paused',fulfilled:'active'}
const formGrid='store-form grid grid-cols-2 gap-4 max-sm:grid-cols-1'
const checkbox='size-4 accent-primary'

// Local Tailwind kit pass: same tabs, dialogs, permissions and requests as before. The classes rewards-store and
// store-heading stay for theme/winter.css (snowman photo behind the header); reward-dialog, reward-management,
// store-ledger and redemption-item stay for the e2e suites.
export function RewardsWorkspace({session,reviewTarget=0}:{session:Session;reviewTarget?:number}) {
  // User 02/12/2026: "Đánh giá & Đổi thưởng" also holds Đánh giá nhân sự as a tab beside Đổi thưởng and Bảng xếp hạng.
  const rewards=!!session.capabilities?.includes('rewards_domain.view_rewards'),reviews=!!session.capabilities?.some(c=>c.startsWith('performance_domain.'))
  const catalog=!!session.capabilities?.includes('rewards_domain.manage_gift_catalog')
  const [panel,setPanel]=useState('')
  const manager=!!session.capabilities?.includes('rewards_domain.grant_stars_company'),grant=!!session.capabilities?.includes('rewards_domain.grant_stars_scoped')
  const [tab,setTab]=useState(()=>(reviewTarget&&reviews)||!rewards?'review':'gifts'),[gifts,setGifts]=useState<Gift[]>([]),[rows,setRows]=useState<Redemption[]>([]),[balance,setBalance]=useState<StarBalance & {held?:number}>({balance:0,ledger:[]})
  const [limits,setLimits]=useState<Allowances>({teams:[],allowances:[]}),[people,setPeople]=useState<RewardAudienceMember[]>([])
  const [error,setError]=useState(''),[success,setSuccess]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(rewards)
  const [form,setForm]=useState(blank),[edit,setEdit]=useState(''),[notes,setNotes]=useState<Record<string,string>>({})
  const giftTitleInput=useRef<HTMLInputElement>(null)
  const [star,setStar]=useState({employee_uuid:'',amount:1,reason:''}),[quota,setQuota]=useState({team_uuid:'',month:new Date().toLocaleDateString('sv-SE').slice(0,7),limit:0})
  const key=useRef(crypto.randomUUID()),starKey=useRef(crypto.randomUUID())
  const load=useCallback(async()=>{setLoading(true);setError('');try{const [g,r,b,a,p]=await Promise.all([request<Gift[]>('/api/v1/rewards/gifts/'),allRedemptions(),api.myStarBalance(),request<Allowances>('/api/v1/rewards/allowances/'),grant?api.rewardAudience():Promise.resolve([])]);setGifts(g);setRows(r);setBalance(b);setLimits(a);setPeople(p)}catch(e){setError(e instanceof Error?e.message:'Không tải được phần thưởng.')}finally{setLoading(false)}},[grant])
  useEffect(()=>{if(rewards)void load()},[load,rewards])
  useEffect(()=>{if(panel==='manage')giftTitleInput.current?.focus()},[panel])
  async function run(action:()=>Promise<unknown>,message:string){setBusy(true);setError('');setSuccess('');try{await action();setSuccess(message);await load();return true}catch(e){setError(e instanceof Error?e.message:'Không thực hiện được thao tác.');return false}finally{setBusy(false)}}
  const post=(url:string,data:unknown)=>request('/api/v1/rewards/'+url,{method:'POST',body:JSON.stringify(data)})
  const decide=(r:Redemption,action:string)=>run(()=>post(`redemptions/${r.uuid}/decision/`,{action,note:notes[r.uuid]??''}),'Đã cập nhật yêu cầu.')
  const tabs=[...(rewards?[['gifts','Đổi thưởng','rewards'],['ranking','Bảng xếp hạng','chart']]:[]),...(reviews?[['review','Đánh giá nhân sự','goal']]:[])] as [string,string,Parameters<typeof AppIcon>[0]['name']][]
  const panelTitles:Record<string,string>={balance:'Lịch sử sao',mine:'Đổi thưởng của tôi',requests:'Duyệt đổi thưởng',grant:'Cấp sao',manage:'Quản lý quà',quota:'Hạn mức Team'}
  const shownRows=panel==='mine'?rows.filter(row=>row.employee===session.employee_uuid):rows
  const thisMonth=new Date().toLocaleDateString('sv-SE').slice(0,7)
  const openGifts=gifts.filter(g=>g.active).length
  const myOpen=rows.filter(r=>r.employee===session.employee_uuid&&['pending','approved'].includes(r.status)).length
  const waiting=rows.filter(r=>r.status==='pending'&&r.employee!==session.employee_uuid).length
  const notices=<>{error&&<Notice>{error}</Notice>}{success&&<Notice tone="success">{success}</Notice>}</>
  const menuItem='flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg! px-2.5 text-left text-[13.5px] font-medium whitespace-nowrap text-ink-2 hover:bg-surface-2 hover:text-ink'
  return <section className="tw rewards-store grid min-w-0 content-start gap-5 pb-12" aria-busy={busy||loading}>
    <div className="store-heading flex flex-col justify-end">
      <PageHeader title="Đánh giá & Đổi thưởng" crumbs={['THN Solutions','Công ty']} description="Sao thưởng, quà tặng, bảng xếp hạng và đánh giá nhân sự hằng tháng."/>
    </div>
    {rewards&&<div className="grid grid-cols-4 gap-4 max-xl:grid-cols-2 max-sm:gap-2.5">
      <StatCard icon="star" label="Sao khả dụng" srLabel="sao khả dụng" tone="warning" loading={loading} value={balance.balance.toLocaleString('vi-VN')} hint="Dùng để đổi quà đang mở"/>
      <StatCard icon="lock" label="Đang giữ đổi quà" srLabel="sao đang giữ" tone="info" loading={loading} value={(balance.held??0).toLocaleString('vi-VN')} hint="Hoàn lại nếu yêu cầu bị hủy"/>
      <StatCard icon="rewards" label="Quà mở đổi" srLabel="quà mở đổi" tone="primary" loading={loading} value={openGifts} hint={`${giftTemplates.length} gợi ý HR có thể mở`}/>
      <StatCard icon="requests" label={manager?'Chờ duyệt':'Yêu cầu của tôi'} srLabel={manager?'yêu cầu chờ duyệt':'yêu cầu đang xử lý'} tone={manager&&waiting?'danger':'neutral'} loading={loading} value={manager?waiting:myOpen} hint={manager?'Yêu cầu đổi quà cần HR/CEO duyệt':'Đang chờ duyệt hoặc chờ trao'}/>
    </div>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav className="inline-flex h-10 max-w-full items-center gap-0.5 overflow-x-auto rounded-ctl border border-line bg-surface-2 p-0.5" aria-label="Đánh giá và Đổi thưởng">{tabs.map(([id,title,icon])=><button key={id} type="button" disabled={busy} aria-current={tab===id?'page':undefined} onClick={()=>setTab(id)}
        className={cx('inline-flex h-full shrink-0 cursor-pointer items-center gap-1.5 rounded-md! px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 max-sm:px-2.5',tab===id?'bg-surface text-ink shadow-xs ring-1 ring-line':'text-ink-2 hover:text-ink')}><AppIcon name={icon} size={15}/>{title}</button>)}</nav>
      {tab==='gifts'&&<div className="reward-toolbar flex flex-wrap items-center gap-2">
        <Button size="sm" icon="star" onClick={()=>setPanel('balance')}>Lịch sử sao</Button>
        <Button size="sm" icon="receipt" onClick={()=>setPanel('mine')}>Đổi thưởng của tôi</Button>
        {catalog&&<Button size="sm" variant="primary" icon="plus" onClick={()=>{setEdit('');setForm(blank);setPanel('manage')}}>Thêm quà</Button>}
        {(grant||manager||catalog)&&<details className="reward-management group relative">
          <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-ctl border border-line-2 bg-surface px-2.5 text-[13px] font-medium text-ink shadow-xs select-none hover:bg-surface-2 group-open:bg-surface-2 [&::-webkit-details-marker]:hidden">Quản lý<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="opacity-60 transition-transform group-open:rotate-180"><path d="m6 9 6 6 6-6"/></svg></summary>
          <div className="absolute top-[calc(100%+6px)] right-0 z-30 grid min-w-[200px] animate-pop-in gap-0.5 rounded-xl border border-line bg-surface p-1.5 shadow-pop max-sm:right-auto max-sm:left-0">
            {catalog&&<button type="button" className={menuItem} onClick={()=>setPanel('manage')}><AppIcon name="rewards" size={16}/>Quản lý quà</button>}
            {grant&&<button type="button" className={menuItem} onClick={()=>setPanel('grant')}><AppIcon name="star" size={16}/>Cấp sao</button>}
            {manager&&<><button type="button" className={menuItem} onClick={()=>setPanel('quota')}><AppIcon name="coins" size={16}/>Hạn mức Team</button><button type="button" className={menuItem} onClick={()=>setPanel('requests')}><AppIcon name="check" size={16}/>Duyệt đổi thưởng</button></>}
          </div>
        </details>}
      </div>}
    </div>
    {tab==='ranking'&&<CompanyLeaderboard viewer={session.employee_uuid}/>}
    {tab==='review'&&<PerformanceWorkspace session={session}/>}
    {tab==='gifts'&&<>
      {error&&<Notice><span className="flex flex-wrap items-center justify-between gap-2">{error}<Button size="xs" variant="danger-soft" onClick={()=>void load()}>Tải lại</Button></span></Notice>}{success&&<Notice tone="success">{success}</Notice>}
      {loading?<div className={cx(surface,'grid gap-4 p-5')} role="status"><span className="sr-only">Đang tải phần thưởng…</span><Skeleton className="h-6 w-40"/><div className="grid grid-cols-3 gap-4 max-[1060px]:grid-cols-2">{[0,1,2].map(k=><Skeleton key={k} className="h-56 rounded-card"/>)}</div></div>:<>
        {tab==='gifts'&&<GiftCatalog gifts={gifts} balance={balance.balance} manager={catalog} busy={busy}
          onConfigure={template=>{setEdit('');setForm({...blank,title:template.title,category:template.category,description:template.description});setPanel('manage')}}
          onOpenGift={()=>{key.current=crypto.randomUUID()}}
          onRedeem={gift=>run(async()=>{await post('redemptions/',{gift_uuid:gift.uuid,expected_cost:gift.cost,request_key:key.current});key.current=crypto.randomUUID()},'Đã gửi yêu cầu đổi quà.')}/>}
      </>}
    </>}
    {panel&&<RewardDialog title={panelTitles[panel]} busy={busy} onClose={()=>setPanel('')}>
      {notices}
      {panel==='balance'&&<StarHistory/>}
      {(panel==='requests'||panel==='mine')&&<section className="grid gap-3"><h3>{panel==='requests'?'Duyệt và trao phần thưởng':'Yêu cầu của tôi'}</h3>
        {!shownRows.length&&<EmptyState icon="rewards" title="Chưa có yêu cầu đổi thưởng."/>}
        {shownRows.map(r=><article className="redemption-item grid gap-2 rounded-card border border-line p-4" key={r.uuid}>
          <header className="flex flex-wrap items-start justify-between gap-2"><h4 className="text-[15px] font-semibold text-ink">{r.gift_title} · {r.cost} sao</h4><Badge tone={statusTone[r.status]??'neutral'}>{r.status_label}</Badge></header>
          <p className="text-xs text-ink-3 tabular-nums">{manager?`${r.employee_name} · `:''}{new Date(r.created_at).toLocaleDateString('vi-VN')}</p>
          {r.note&&<p className="rounded-ctl bg-surface-2 px-3 py-2 text-[13px] text-ink-2">Lý do: {r.note}</p>}
          {['pending','approved'].includes(r.status)&&<>
            <label className={field.label}>Lý do hủy / từ chối<input className={field.input} maxLength={500} value={notes[r.uuid]??''} onChange={e=>setNotes({...notes,[r.uuid]:e.target.value})}/></label>
            <div className="store-actions flex flex-wrap items-center gap-2 pt-1">
              {manager&&r.employee!==session.employee_uuid&&r.status==='pending'&&<><Button size="sm" variant="primary" disabled={busy} onClick={()=>void decide(r,'approve')}>Duyệt yêu cầu</Button><Button size="sm" disabled={busy||!notes[r.uuid]?.trim()} onClick={()=>void decide(r,'reject')}>Từ chối & hoàn sao</Button></>}
              {manager&&r.employee!==session.employee_uuid&&r.status==='approved'&&<Button size="sm" variant="primary" disabled={busy} onClick={()=>void decide(r,'fulfill')}>Xác nhận đã trao quà</Button>}
              <Button size="sm" variant="danger-soft" disabled={busy||!notes[r.uuid]?.trim()} onClick={()=>void decide(r,'cancel')}>Hủy & hoàn sao</Button>
            </div>
          </>}
        </article>)}
      </section>}
      {panel==='grant'&&<section className="grid gap-4"><h3>Cấp sao cho nhân sự</h3>
        {(()=>{const current=limits.allowances.filter(a=>a.month.startsWith(thisMonth));return current.length>0&&<ul className="grid grid-cols-2 gap-2 max-sm:grid-cols-1">{current.map(a=><li key={a.team_uuid} className="grid gap-1.5 rounded-ctl border border-line bg-surface-2 px-3 py-2.5 text-[13px] text-ink-2"><span>{a.team_name}: đã cấp <b className="font-semibold text-ink tabular-nums">{a.used}/{a.limit}</b> sao</span><span className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true"><span className="block h-full rounded-full bg-warning" style={{width:`${Math.min(100,a.limit?a.used/a.limit*100:0)}%`}}/></span></li>)}</ul>})()}
        <form className={formGrid} onSubmit={e=>{e.preventDefault();void run(async()=>{await post('stars/grant/',{...star,idempotency_key:starKey.current});starKey.current=crypto.randomUUID();setStar({...star,reason:''})},'Đã ghi giao dịch sao.')}}>
          <label className={field.label}>Nhân sự<select className={field.select} required value={star.employee_uuid} onChange={e=>setStar({...star,employee_uuid:e.target.value})}><option value="">Chọn nhân sự</option>{people.map(p=><option key={p.uuid} value={p.uuid}>{p.display_name} · {p.team_name}</option>)}</select></label>
          <label className={field.label}>Số sao<input className={cx(field.input,'tabular-nums')} type="number" required min={manager?-1000000:1} max={1000000} value={star.amount} onChange={e=>setStar({...star,amount:Number(e.target.value)})}/></label>
          <label className={cx(field.label,'col-span-full')}>Lý do<input className={field.input} required maxLength={500} value={star.reason} onChange={e=>setStar({...star,reason:e.target.value})}/></label>
          <div className="col-span-full"><Button type="submit" variant="primary" icon="star" disabled={busy||star.amount===0}>Cấp / điều chỉnh sao</Button></div>
        </form>
      </section>}
      {panel==='manage'&&<section className="grid gap-4"><h3>{edit?'Chỉnh sửa quà':'Thêm quà vào danh mục'}</h3>
        <label className={field.label}>Gợi ý quà<select className={field.select} value="" onChange={e=>{const template=giftTemplates.find(item=>item.id===e.target.value);if(template)setForm({...form,title:template.title,category:template.category,description:template.description})}}><option value="">Chọn gợi ý hoặc tự nhập</option>{giftTemplates.map(template=><option key={template.id} value={template.id}>{template.title}</option>)}</select><span className={field.hint}>Điền sẵn tên, nhóm và mô tả từ một gợi ý.</span></label>
        <form className={cx(formGrid,'rounded-card border border-line bg-surface-2 p-4')} onSubmit={e=>{e.preventDefault();void run(async()=>{await request(`/api/v1/rewards/gifts/${edit?`${edit}/`:''}`,{method:edit?'PATCH':'POST',body:JSON.stringify({...form,...(edit?{updated_at:gifts.find(g=>g.uuid===edit)?.updated_at}:{})})});setForm(blank);setEdit('')},'Đã lưu quà.')}}>
          <label className={field.label}>Tên quà<input className={field.input} ref={giftTitleInput} data-dialog-focus required maxLength={180} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
          <label className={field.label}>Nhóm quà<input className={field.input} required maxLength={80} value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/></label>
          <label className={cx(field.label,'col-span-full')}>Mô tả / điều kiện nhận<textarea className={field.textarea} maxLength={3000} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
          <label className={field.label}>Số sao để đổi<input className={cx(field.input,'tabular-nums')} required type="number" min={1} max={1000000} value={form.cost} onChange={e=>setForm({...form,cost:Number(e.target.value)})}/></label>
          <label className={field.label}>Số lượng còn có thể đổi<input className={cx(field.input,'tabular-nums')} required type="number" min={0} max={1000000} value={form.stock} onChange={e=>setForm({...form,stock:Number(e.target.value)})}/></label>
          <label className="store-check col-span-full inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-ink"><input className={checkbox} type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked})}/>Mở đổi</label>
          <div className="col-span-full flex flex-wrap gap-2"><Button type="submit" variant="primary" disabled={busy}>Lưu quà</Button>{edit&&<Button variant="ghost" onClick={()=>{setEdit('');setForm(blank)}}>Hủy chỉnh sửa</Button>}</div>
        </form>
        <h3 className="mt-2 text-[15px] font-semibold text-ink">Danh mục quản lý</h3>
        {gifts.length===0?<EmptyState icon="rewards" title="Chưa có quà nào trong danh mục."/>:<div className="overflow-hidden rounded-card border border-line">{gifts.map(g=><article className={cx('store-ledger flex items-center justify-between gap-4 border-b border-line px-4 py-3 last:border-b-0',edit===g.uuid?'bg-primary-transparent':'hover:bg-surface-2')} key={g.uuid}>
          <span className="grid min-w-0 flex-1"><strong className="truncate text-sm font-semibold text-ink">{g.title}</strong><small className="text-xs text-ink-3 tabular-nums">{g.cost} sao · Còn {g.stock} · {g.active?'Đang mở':'Đang ẩn'}</small></span>
          <Button size="sm" icon="edit" disabled={busy} onClick={()=>{setEdit(g.uuid);setForm(g)}}>Sửa quà</Button>
        </article>)}</div>}
      </section>}
      {panel==='quota'&&<section className="grid gap-4"><h3>Hạn mức cấp sao theo Team</h3>
        <form className={cx(formGrid,'sm:grid-cols-3')} onSubmit={e=>{e.preventDefault();void run(()=>post('allowances/',{...quota,month:quota.month+'-01'}),'Đã lưu hạn mức.')}}>
          <label className={field.label}>Team<select className={field.select} required value={quota.team_uuid} onChange={e=>setQuota({...quota,team_uuid:e.target.value})}><option value="">Chọn Team</option>{limits.teams.map(t=><option key={t.uuid} value={t.uuid}>{t.name}</option>)}</select></label>
          <label className={field.label}>Tháng<input className={cx(field.input,'tabular-nums')} required type="month" value={quota.month} onChange={e=>setQuota({...quota,month:e.target.value})}/></label>
          <label className={field.label}>Hạn mức sao<input className={cx(field.input,'tabular-nums')} required type="number" min={0} max={1000000} value={quota.limit} onChange={e=>setQuota({...quota,limit:Number(e.target.value)})}/></label>
          <div className="col-span-full"><Button type="submit" variant="primary" disabled={busy}>Lưu hạn mức</Button></div>
        </form>
        {limits.allowances.length>0&&<div className="overflow-hidden rounded-card border border-line">{limits.allowances.map(a=><p key={a.team_uuid+a.month} className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 text-[13px] text-ink-2 last:border-b-0"><span>{a.team_name} · <span className="tabular-nums">{a.month.slice(0,7)}</span></span><span className="tabular-nums"><b className="font-semibold text-ink">{a.used}/{a.limit}</b> sao đã cấp</span></p>)}</div>}
      </section>}
    </RewardDialog>}
  </section>
}

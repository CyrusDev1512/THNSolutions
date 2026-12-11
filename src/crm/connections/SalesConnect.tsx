// Kết nối → Doanh số, kiểu C: cột nguồn tối bên trái, Team là tab trên cùng, page gom theo nhân sự.
// Bảy nguồn đều coi như đã gắn API (dữ liệu giả, giữ cố định theo Team + nguồn).
import {useMemo,useState,type ReactNode} from 'react'
import {PEOPLE} from '../../demo/org'
import './sales-connect.css'

type TeamRef={uuid:string;name:string}
type Pg={who:string;url:string;o:number;v:number;last:string;st:'ok'|'warn'|'idle'}
export const SALES_SOURCES=[
 {id:'webcake',nm:'Webcake',c:'#2563EB',t:'W',host:'webcake.me'},{id:'ladipage',nm:'LadiPage',c:'#F2621F',t:'L',host:'ladi.me'},
 {id:'pancake',nm:'POS Pancake',c:'#0FA37F',t:'P',host:'pos.pages.fm'},{id:'shopee',nm:'Shopee',c:'#EE4D2D',t:'S',host:'shopee.vn'},
 {id:'tiktok',nm:'TikTok Shop',c:'#111111',t:'T',host:'tiktok.shop'},{id:'amazon',nm:'Amazon',c:'#232F3E',t:'a',host:'amazon.com'},
 {id:'alibaba',nm:'Alibaba',c:'#FF6A00',t:'A',host:'alibaba.com'}] as const
const SHOP=['serum-a1','collagen-c','tra-t7','kem-s50','massage-m3','goi-thao-moc','combo-tra','da-sang']
function hash(s:string){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function pagesOf(team:string,src:typeof SALES_SOURCES[number]):Pg[]{
 let seed=hash(team+src.id)%2147483646+1;const r=()=>(seed=(seed*16807)%2147483647)/2147483647,ri=(a:number,b:number)=>a+Math.floor(r()*(b-a+1))
 const out:Pg[]=[]
 for(const p of PEOPLE.filter(p=>p.team_uuid===team&&p.ads_code)){const k=r()<.55?ri(1,2):0
  for(let i=0;i<k;i++){const o=r()<.85?ri(1,14):0
   out.push({who:p.name,url:`${SHOP[ri(0,7)]}-${ri(1,9)}.${src.host}`,o,v:o*ri(380,760)*1000,last:o?`${String(ri(8,14)).padStart(2,'0')}:${String(ri(0,59)).padStart(2,'0')}`:'—',st:o?'ok':r()<.5?'warn':'idle'})}}
 return out
}
const fmt=(n:number)=>n.toLocaleString('vi-VN')
const fold=(s:string)=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').toLowerCase()
const Logo=({s}:{s:typeof SALES_SOURCES[number]})=><span className="sc-logo" style={{background:s.c}}>{s.t}</span>
const I={
 search:<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>,
 gear:<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>,
 check:<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>,
 hist:<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></svg>,
}

export function SalesConnect({teams,team,onTeam,switcher,onCheck,onApi,history}:{
 teams:TeamRef[];team:string;onTeam:(t:string)=>void;switcher:ReactNode;onCheck:()=>void;onApi?:()=>void;history?:(src:string)=>ReactNode
}){
 const [src,setSrc]=useState<string>('webcake'),[q,setQ]=useState(''),[showHist,setShowHist]=useState(false)
 const all=useMemo(()=>Object.fromEntries(SALES_SOURCES.map(s=>[s.id,pagesOf(team,s)])),[team])
 const S=SALES_SOURCES.find(s=>s.id===src)!
 const list=all[src].filter(p=>!q||fold(p.url+' '+p.who).includes(fold(q)))
 const by=new Map<string,Pg[]>();list.forEach(p=>by.set(p.who,[...(by.get(p.who)??[]),p]))
 const todayAll=Object.values(all).flat().reduce((a,p)=>a+p.o,0)
 const hist=history?.(src)
 return <div className="sc crm-legacy">
  <nav className="sc-left" aria-label="Nguồn doanh số">
   <div className="sc-lb">Nguồn</div>
   {SALES_SOURCES.map(s=><button type="button" key={s.id} aria-current={s.id===src} onClick={()=>{setSrc(s.id);setShowHist(false)}}><Logo s={s}/><span>{s.nm}</span><span className="sc-n">{all[s.id].length}</span></button>)}
   <div className="sc-lt"><span>Đơn hôm nay</span><b>{fmt(todayAll)}</b></div>
  </nav>
  <section className="sc-main">
   <div className="sc-bar">
    <div className="sc-tabs" role="tablist" aria-label="Team">
     <button type="button" onClick={()=>onTeam('')}>Tất cả</button>
     {teams.map(t=><button type="button" role="tab" key={t.uuid} aria-selected={t.uuid===team} onClick={()=>onTeam(t.uuid)}>{t.name.replace(/^Team /,'')}</button>)}
    </div>
    <span className="sc-sp"/>
    <label className="sc-search">{I.search}<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Tìm page, nhân sự" aria-label="Tìm page hoặc nhân sự"/></label>
    {switcher}
   </div>
   <div className="sc-title">
    <h2>{S.nm}</h2><span className="sc-meta">{list.length} page · {fmt(list.reduce((a,p)=>a+p.o,0))} đơn · {fmt(list.reduce((a,p)=>a+p.v,0))}</span><span className="sc-sp"/>
    {hist&&<button type="button" className="sc-ibtn" title="Lấy đơn cũ" aria-pressed={showHist} onClick={()=>setShowHist(v=>!v)}>{I.hist}</button>}
    {onApi&&<button type="button" className="sc-ibtn" title="Cấu hình API" onClick={onApi}>{I.gear}</button>}
    <button type="button" className="sc-btn" onClick={onCheck}>{I.check}Kiểm tra</button>
   </div>
   {showHist&&hist&&<div className="sc-hist">{hist}</div>}
   {list.length?<ul className="sc-rows">
    <li className="sc-hd"><span/><span>Page</span><span className="r">Đơn</span><span className="r">Doanh số</span><span className="r">Cuối</span></li>
    {[...by].map(([who,ps])=><li key={who}><div className="sc-who">{who} <span>· {ps.length}</span></div><ul>{ps.map((p,i)=><li key={i} className="sc-pg"><i className={`sc-dot ${p.st}`} title={p.st==='ok'?'Đang nhận đơn':p.st==='warn'?'Lâu chưa có đơn':'Chưa có đơn'}/><span className="u">{p.url}</span><span className="r">{p.o||'—'}</span><span className="r">{p.v?fmt(p.v):'—'}</span><span className="t">{p.last}</span></li>)}</ul></li>)}
   </ul>:<p className="sc-empty">{q?'Không có page khớp.':'Chưa có page gửi đơn.'}</p>}
  </section>
 </div>
}

import { useEffect, useRef, useState } from 'react'
import { AppIcon } from './AppIcon'
import { menuItem, popover } from '../settings/ui'
import { cx } from '../ui/tw'

type Product = { key: string; label: string; note: string; href: string; icon: 'building' | 'chart' | 'kanban' | 'shield'; current?: boolean }

/** User 02/12/2026 (phương án A): the products of THN Solutions sit in one switcher at the top of the menu, not a row of links. */
export function ProductSwitcher({ assets, onHome }: { assets: boolean; onHome: () => void }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const products: Product[] = [
    { key: 'erp', label: 'ERP', note: 'Nhân sự, việc, yêu cầu', href: '/', icon: 'building', current: true },
    { key: 'crm', label: 'CRM', note: 'Đơn hàng, quảng cáo', href: '/crm', icon: 'chart' },
    { key: 'kanban', label: 'Trello', note: 'Bảng việc theo cột', href: '#', icon: 'kanban' },
    ...(assets ? [{ key: 'assets', label: 'Tài sản', note: 'Tài khoản và tài nguyên', href: '#', icon: 'shield' as const }] : []),
  ]
  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus() } }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key) }
  }, [open])
  return <div ref={root} className={`ps ${open ? 'ps--open' : ''}`}>
    <button ref={trigger} type="button" className="product-brand ps-trigger" aria-expanded={open} aria-controls="erp-products" aria-label="THN Solutions · ERP. Chuyển sản phẩm" onClick={() => setOpen(v => !v)}>
      <img src="/brand/thn-logo.svg" alt="" />
      <span className="ps-name"><strong>THN Solutions</strong><small>ERP</small></span>
      <AppIcon name="selector" size={16}/>
    </button>
    {/* trigger keeps the classes theme/dreams-shell.css styles; the menu is the kit's popover */}
    {open && <nav id="erp-products" className={cx(popover, 'top-[calc(100%+6px)] left-0 w-[248px] p-1.5')} aria-label="Hệ sinh thái THN Solutions">
      <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-[0.06em] text-ink-3 uppercase" aria-hidden="true">Sản phẩm THN Solutions</p>
      {products.map(p => {
        const body = <><span className={cx('grid size-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset', p.current ? 'bg-primary-transparent text-primary ring-primary/20' : 'bg-surface-2 text-ink-2 ring-line')}><AppIcon name={p.icon} size={16}/></span><span className="grid min-w-0 flex-1 leading-tight"><b className={cx('text-sm font-semibold', p.current ? 'text-primary' : 'text-ink')}>{p.label}</b><small className="truncate text-xs font-normal text-ink-3">{p.note}</small></span></>
        return p.current
          ? <a key={p.key} href={p.href} className={cx(menuItem, 'bg-primary-transparent/60')} aria-current="page" onClick={e => { e.preventDefault(); setOpen(false); onHome() }}>{body}<span className="text-primary"><AppIcon name="check" size={16}/></span></a>
          : <a key={p.key} href={p.href} className={cx(menuItem, 'group')} target="_blank" rel="noopener noreferrer" aria-label={`${p.label} (mở tab mới)`} onClick={() => setOpen(false)}>{body}<span className="text-ink-3 opacity-60 transition-opacity group-hover:opacity-100"><AppIcon name="external" size={14}/></span></a>
      })}
    </nav>}
  </div>
}

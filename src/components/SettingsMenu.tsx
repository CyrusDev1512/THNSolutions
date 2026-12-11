import { useEffect, useRef, useState } from 'react'
import { AppIcon } from './AppIcon'
import type { Effect } from './effect'
import { popover, SwitchTrack, switchInput } from '../settings/ui'
import { cx } from '../ui/tw'

export type Theme = 'light' | 'dark'

/** User 03/12/2026: the gear keeps only the theme; "Hồ sơ của tôi" and "Đăng xuất" moved to the avatar (UserMenu).
 * User 04/12/2026: a second switch, "Hiệu ứng", turns the winter decoration on or off. */
const toggleRow = 'theme-toggle relative grid! grid-cols-[auto_1fr_auto]! items-center gap-3! rounded-lg! border-0! px-2.5! py-2! text-ink! transition-colors duration-150 hover:bg-surface-2 has-[:focus-visible]:bg-surface-2'
const toggleIcon = 'grid size-8 place-items-center rounded-lg bg-surface-2 text-ink-2 ring-1 ring-line ring-inset'

export function SettingsMenu({ theme, onThemeChange, effect, onEffectChange }: { theme: Theme; onThemeChange: (theme: Theme) => void; effect?: Effect; onEffectChange?: (effect: Effect) => void }) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    function dismiss(event: MouseEvent) { if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false) }
    function escape(event: KeyboardEvent) { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', dismiss)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('mousedown', dismiss); document.removeEventListener('keydown', escape) }
  }, [])

  return <div className="settings-menu" ref={wrapperRef}>
    <button className="chrome-icon-button" aria-label="Cài đặt" aria-expanded={open} aria-controls="settings-popover" onClick={() => setOpen((value) => !value)}><AppIcon name="settings" size={20} /></button>
    {/* `.theme-toggle` stays: the e2e suites click the row. Its legacy rules are unlayered, hence the `!` utilities. */}
    {open && <section id="settings-popover" className={cx(popover, 'settings-popover top-[calc(100%+8px)] right-0 w-[300px]! max-sm:fixed! max-sm:inset-x-2 max-sm:top-16 max-sm:w-auto!')} role="dialog" aria-label="Cài đặt hệ thống">
      <header className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3"><strong className="text-sm font-semibold text-ink">Cài đặt</strong><span className="text-xs text-ink-3">Giao diện</span></header>
      <div className="grid gap-0.5 p-1.5">
        <label className={toggleRow}><span className={toggleIcon}><AppIcon name={theme === 'dark' ? 'moon' : 'sun'} size={16}/></span><span className="grid! min-w-0 gap-0!"><strong className="text-sm! font-medium! text-ink">Nền tối</strong><small className="text-xs! text-ink-3!">{theme === 'dark' ? 'Đang bật' : 'Đang tắt'}</small></span><input className={switchInput} type="checkbox" checked={theme === 'dark'} onChange={(event) => onThemeChange(event.target.checked ? 'dark' : 'light')} /><SwitchTrack/></label>
        {effect && onEffectChange && <label className={toggleRow}><span className={toggleIcon}><AppIcon name="snow" size={16}/></span><span className="grid! min-w-0 gap-0!"><strong className="text-sm! font-medium! text-ink">Hiệu ứng</strong><small className="text-xs! text-ink-3!">{effect === 'winter' ? 'Mùa đông · Đang bật' : 'Đang tắt'}</small></span><input className={switchInput} type="checkbox" checked={effect === 'winter'} onChange={(event) => onEffectChange(event.target.checked ? 'winter' : 'off')} /><SwitchTrack/></label>}
      </div>
    </section>}
  </div>
}

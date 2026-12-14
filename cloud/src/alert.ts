// When a source stops answering, somebody has to see it. An ad platform counts as failing when half of its accounts
// or more could not be read in one cycle (one closed account is everyday; that shows in Cấu hình kết nối). The state
// row `alert:<platform>` holds since when; it goes away with the first cycle that reads well again. publish puts the
// open alerts in /api/live and the page lists them under "Cần xử lý". Only the kind of error is kept, never a name.

export type Alert = { since: string; failed: number; of: number; err: string }

/** Of what a source answered, only the part that names nothing: its first two words, or the known code. */
export const errorKind = (message: string) => /NOT_ENABLED/.test(message) ? 'CUSTOMER_NOT_ENABLED' : message.trim().split(/\s+/).slice(0, 2).join(' ').slice(0, 40)

/** What to do with a platform's alert after a cycle: the row to save, 'clear', or null when nothing changed. */
export function nextAlert(prev: Alert | null, failed: number, of: number, err: string, now: string): Alert | 'clear' | null {
  if (failed > 0 && failed * 2 >= of) {
    const next = { since: prev?.since ?? now, failed, of, err }
    return prev && prev.failed === failed && prev.of === of && prev.err === err ? null : next
  }
  return prev ? 'clear' : null
}

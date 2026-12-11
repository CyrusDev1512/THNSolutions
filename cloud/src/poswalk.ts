// How one run moves through the orders a POS shop updated, with no D1 and no network in it (posTick supplies both).
//
// POS answers "orders updated between start and end", sorted by creation time, in pages. One run may parse one page
// of orders (the Workers Free CPU limit), so every run has to move forward:
//   - a count of a window costs almost nothing (one order asked for), so a window is counted before it is read;
//   - an empty window is stepped over in the same run; a window holding more than a few pages is made shorter and
//     counted again (hundreds of orders updated in the same second cannot be split: that window is read as it is);
//   - a window of more than one page is read last page first, one full page a run. An order updated again leaves
//     the window and pulls the orders after it one place forward, towards pages not read yet, so none is passed over.

export type Win = { span?: number; end?: number; page?: number }
export type Page = { orders: any[]; pages: number; total: number }
/** Orders updated in [start, end] (unix seconds). `size` 1 is a count: only `total` is used. */
export type PosRead = (start: number, end: number, page: number, size: number) => Promise<Page>

const COUNTS = 6, PAGES = 4 // windows counted in one run at most; pages a window may hold before it is made shorter

export async function posWalk(start: number, w: Win, now: number, size: number, read: PosRead) {
  const fit = (span: number, total: number) => Math.max(60, Math.min(3600, Math.floor(span * size * 0.75 / Math.max(total, 1))))
  let cursor = start, next: Win = w, pages = 0, counts = 0, error = ''
  const orders: any[] = []
  // A page past the end means the window lost orders since it was counted: the last page it has now is read instead.
  const pageOf = async (end: number, page: number) => {
    let r = await read(cursor, end, page, size)
    if (!r.orders.length && page > 1 && page > r.pages) { page = Math.max(1, r.pages); r = await read(cursor, end, page, size) }
    return { r, page }
  }
  try {
    if (w.end !== undefined) {
      const { r, page } = await pageOf(w.end, w.page ?? 1)
      orders.push(...r.orders); pages = r.pages
      if (page <= 1) { next = { span: fit(w.end - cursor, r.total) }; cursor = w.end }
      else next = { end: w.end, page: page - 1 }
    } else {
      let span = w.span ?? 600
      while (counts < COUNTS) {
        const end = Math.min(now, cursor + span)
        if (end - cursor < 45) break // read up to now
        const n = (await read(cursor, end, 1, 1)).total; counts++
        if (n === 0) { span = fit(end - cursor, 0); next = { span }; cursor = end; continue }
        if (orders.length) { if (n > size - orders.length) break } // only a window that fits in what is left of this run
        else if (n > size * PAGES && end - cursor > 60 && counts < COUNTS) { span = Math.max(60, Math.floor((end - cursor) * size * PAGES * 0.75 / n)); continue }
        const { r, page } = await pageOf(end, Math.ceil(n / size))
        orders.push(...r.orders); pages = r.pages
        if (r.pages > page) { next = { end, page: r.pages }; break } // more than counted: start again from its last page
        if (page > 1) { next = { end, page: page - 1 }; break }
        span = fit(end - cursor, n); next = { span }; cursor = end
        if (orders.length > size / 2) break
      }
    }
  } catch (e) { error = String((e as Error).message) }
  return { cursor, next, orders, pages, counts, error }
}

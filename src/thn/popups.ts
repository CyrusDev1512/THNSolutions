// One menu open at a time (user 16/12/2026: "bấm nhiều menu cùng lúc thì bị đè lên nhau"). Every pop-up of the top bar
// (Chuyển sản phẩm, Tải về, Cài đặt, the Thêm launcher) says here when it opens; the others close.
const shut = new Map<string, () => void>()

/** `name` just opened: close every other pop-up. */
export function opened(name: string, close: () => void) {
  for (const [k, c] of [...shut]) if (k !== name) { shut.delete(k); c() }
  shut.set(name, close)
}

/** `name` closed by itself. */
export function closed(name: string) { shut.delete(name) }

/** Moving to another screen closes every pop-up (`keep`: one that the move itself drives). */
export function closeAll(keep = '') { for (const [k, c] of [...shut]) if (k !== keep) { shut.delete(k); c() } }

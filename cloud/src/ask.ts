// POST /api/ask (behind the access code): THN Copilot on Workers AI. The page sends the question and the figures it
// shows as text; the model answers from them only. Free plan: 10k Neurons a day, then the call fails and the page
// falls back to its rule answers. Nothing is stored. `kind: 'kho'` is the same for THN Kho, with its own instructions;
// the instructions are chosen here and never taken from the page.
import type { Env } from './index'
import { BUMP, countOf, over } from './limit'

const MODEL = '@cf/google/gemma-4-26b-a4b-it'
const SYSTEM = `Bạn là THN Copilot trong phần mềm quản lý bán hàng THN Solutions. Trả lời bằng tiếng Việt, ngắn gọn, đi thẳng vào số.
Chỉ dùng số trong phần DỮ LIỆU bên dưới. Không bịa số, không đoán. Nếu dữ liệu không có (ví dụ tháng hoặc người chưa có số) thì nói rõ là chưa có số đó.
Khi cần cộng hoặc chia, tính cẩn thận từ các số đã cho. Tiền viết dạng 12.345.678 đ hoặc 12,3 triệu. %CPQC làm tròn 1 chữ số thập phân.
Tên người có thể viết không dấu hoặc thiếu họ; chọn người khớp nhất, nếu nhiều người khớp thì hỏi lại.
Khi hỏi ai cao nhất hay thấp nhất, dùng đúng thứ tự ở phần Xếp hạng. Không thêm ghi chú trong ngoặc, không thuyết minh dài, không chào hỏi lặp lại. Dùng **đậm** cho số chính, gạch đầu dòng khi liệt kê. Bạn không sửa được dữ liệu, không gửi tin, không duyệt thay ai.`
const KHO = `Bạn là THN Copilot trong THN Kho, phần mềm xem tồn kho, đơn hàng, vận chuyển và đối soát. Trả lời bằng tiếng Việt, ngắn gọn, đi thẳng vào số.
Chỉ dùng số trong phần DỮ LIỆU bên dưới. Không bịa số, không đoán. Nếu dữ liệu không có thì nói rõ là chưa có số đó.
"Còn" là số bán được; "POS ghi" là số có trong kho; "đủ bán" là số ngày bán được theo tốc độ hiện tại. Đối soát hàng do máy tự so theo luật cố định; bạn chỉ đọc kết quả, nói chỗ lệch và việc nên kiểm.
Tên hàng có thể viết không dấu hoặc thiếu chữ; chọn món khớp nhất, nhiều món khớp thì liệt kê các món đó. Khi một danh sách ghi "còn N dòng nữa" thì nói rõ đây chỉ là một phần và nêu tổng số.
Khi liệt kê, nêu nhiều nhất 8 dòng rồi ghi còn bao nhiêu dòng nữa. Không chép nguyên dòng dữ liệu có dấu |; viết lại mỗi dòng dạng: **tên hàng** (kho, Team): còn N, đủ bán X ngày.
Khi cần cộng, tính cẩn thận từ các số đã cho; không cộng hai loại tiền khác nhau. Không thêm ghi chú trong ngoặc, không thuyết minh dài, không chào hỏi lặp lại. Dùng **đậm** cho số chính, gạch đầu dòng khi liệt kê. Bạn không sửa được dữ liệu, không nhập xuất kho, không gửi tin.`

const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

export async function ask(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  if (!env.AI) return json({ error: 'no ai' }, 503)
  const body: any = await req.json().catch(() => null)
  const q = String(body?.q ?? '').trim().slice(0, 500), ctx = String(body?.ctx ?? '').slice(0, 24000)
  if (!q) return json({ error: 'empty' }, 400)
  const system = body?.kind === 'kho' ? KHO : SYSTEM
  // The shared allowance (limit.ts). When the counter cannot be kept the question still goes through: the model has its own cap.
  const at = new Date().toISOString()
  const full = await env.DB.batch([env.DB.prepare(BUMP).bind('ask:minute', at.slice(0, 16)), env.DB.prepare(BUMP).bind('ask:day', at.slice(0, 10))])
    .then(([m, d]) => over(countOf((m.results[0] as any)?.value), countOf((d.results[0] as any)?.value)), () => null)
  if (full) return json({ error: 'limit', scope: full }, 429)
  const history = (Array.isArray(body?.history) ? body.history : []).slice(-4)
    .filter((m: any) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string')
    .map((m: any) => ({ role: m.role, content: m.content.slice(0, 1500) }))
  try {
    const r: any = await env.AI.run(MODEL, { messages: [{ role: 'system', content: `${system}\n\nDỮ LIỆU:\n${ctx}` }, ...history, { role: 'user', content: q }], max_tokens: 900, temperature: 0.2, chat_template_kwargs: { enable_thinking: false } })
    const answer = r?.response ?? r?.choices?.[0]?.message?.content ?? ''
    return answer ? json({ answer: String(answer).slice(0, 4000) }) : json({ error: 'empty answer' }, 502)
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e).slice(0, 80) }, 502)
  }
}

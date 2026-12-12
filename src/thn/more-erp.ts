// @ts-nocheck
// The five THN ERP screens drawn after the company's HR app: Nghỉ phép, Chấm công, Tài liệu, Quản lý Task, Lịch.
// Same layout, words and steps as that app; THN colours, type and sample people. Each screen is its own file and gets
// the shared kit (erp-kit.ts). more.ts lists them in the launcher and calls mountErpMore once.
import css from './more-erp.css?inline'
import { makeKit } from './erp-kit'
import { mountLeave } from './erp-leave'
import { mountAttend } from './erp-attend'
import { mountDocs } from './erp-docs'
import { mountTask } from './erp-task'
import { mountCal } from './erp-cal'

export function mountErpMore(ctx) {
  const k = makeKit(ctx)
  k.css(css)
  return { kit: k, leave: mountLeave(k), attend: mountAttend(k), docs: mountDocs(k), task: mountTask(k), cal: mountCal(k) }
}

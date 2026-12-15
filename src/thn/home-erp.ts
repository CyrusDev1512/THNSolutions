// @ts-nocheck
// Tổng quan of THN ERP: the same flow map as the CRM one (home.ts), about people, requests, calendar and tasks.
// Requests, today's calendar and the reminder counts are the shell's own (the Yêu cầu tab and Tự động show the same);
// the people and task figures are the sample ones of the Nhân sự and Quản lý Task screens in "Mở rộng".

import { COUNT } from './names'

/** Boxes ([key, label, value, question]), answers and ask chips of the ERP map. `c.erp`: { reqs, mine, flat, agenda }. */
export function erpHome(c) {
  const { fmt } = c, E = c.erp
  const runs = re => c.RULES.find(r => re.test(r.when))?.n ?? 0
  const open = () => E.reqs().filter(r => E.flat(r)[r.step]), wait = () => E.reqs().filter(E.mine)
  const reqTable = () => [['Yêu cầu', 'Đang ở bước']].concat(open().map(r => [`${r.id} · ${r.title}`, E.flat(r)[r.step]]))
  const calTable = () => [['Lịch hôm nay', 'Giờ']].concat(E.agenda.map(a => [a.title, a.t]))
  return {
    chips: ['Tóm tắt hôm nay', 'Việc cần xử lý', 'Lịch hôm nay', 'Tự động hôm nay'],
    IN: [
      ['people', 'Nhân sự', () => `${COUNT.people} người`, 'Nhân sự có gì cần xem?'],
      ['req', 'Yêu cầu', () => `${open().length} đang chạy`, 'Yêu cầu đang ở bước nào?'],
      ['cal', 'Lịch', () => `${E.agenda.length} lịch`, 'Lịch hôm nay'],
      ['task', 'Task', () => '18 đang mở', 'Task ra sao?'],
    ],
    OUT: [
      ['nudge', 'Nhắc duyệt', () => `${fmt(runs(/Yêu cầu tới lượt/))} lần`, 'Đã nhắc ai duyệt?'],
      ['meet', 'Nhắc lịch', () => `${fmt(runs(/Trước lịch/))} lần`, 'Đã nhắc lịch nào?'],
      ['brief', 'Tóm tắt sáng', () => '08:00', 'Tóm tắt sáng gửi ai?'],
    ],
    OWN: {
      people: () => ({ html: `<ul><li><b>${COUNT.people}</b> người · ${COUNT.teams} Team</li>`+'<li><b>1</b> thử việc chờ duyệt</li></ul>', acts: [['Mở Nhân sự', 'more:people']] }),
      req: () => ({ html: `<b>${wait().length}</b> chờ duyệt · <b>${open().length - wait().length}</b> chờ người khác`, table: reqTable(), acts: [['Mở Yêu cầu', 'goto:approve']] }),
      cal: () => ({ html: `Hôm nay <b>${E.agenda.length} lịch</b>`, table: calTable(), acts: [['Mở Lịch', 'more:calendar']] }),
      task: () => ({ html: '<ul><li><b>18</b> task đang mở</li><li><b>3</b> chờ duyệt</li></ul>', acts: [['Mở Task', 'more:task']] }),
      nudge: () => ({ html: `<b>${fmt(runs(/Yêu cầu tới lượt/))} lần</b> nhắc duyệt hôm nay`, table: reqTable(), acts: [['Mở Yêu cầu', 'goto:approve']] }),
      meet: () => ({ html: `<b>${fmt(runs(/Trước lịch/))} lần</b> nhắc trước lịch 15 phút`, table: calTable(), acts: [['Mở Lịch', 'more:calendar']] }),
      brief: () => ({ html: 'Gửi lúc <b>08:00</b> · CEO, 3 Leader', acts: [['Xem tóm tắt', 'ask:Tóm tắt hôm nay']] }),
      done: () => ({ html: `<b>${fmt(c.done())} lần</b> chạy hôm nay`, table: [['Luật đang bật', 'Lần chạy']].concat(c.RULES.filter(r => r.on && r.p === 'erp').map(r => [`${r.when} → ${r.then}`, fmt(r.n)])), acts: [['Mở Tự động', 'goto:auto']] }),
    },
  }
}

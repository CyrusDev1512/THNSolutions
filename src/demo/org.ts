// Fake organisation shared by every fixture. All names are invented.
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

export type DemoTeam = { uuid: string; code: string; name: string; market: string; currency: string }
export type DemoPerson = {
  uuid: string; code: string; name: string; username: string; email: string
  rank: 'ceo' | 'hr' | 'leader' | 'staff' | 'accountant'
  title: string; team_uuid: string | null; ads_code: string | null; joined_on: string; birthday: string
}

export const TEAMS: DemoTeam[] = [
  { uuid: id(101), code: 'VN1', name: 'Team Việt Nam 1', market: 'Việt Nam', currency: 'VND' },
  { uuid: id(102), code: 'VN2', name: 'Team Việt Nam 2', market: 'Việt Nam', currency: 'VND' },
  { uuid: id(103), code: 'TH', name: 'Team Thái Lan', market: 'Thái Lan', currency: 'THB' },
  { uuid: id(104), code: 'MY', name: 'Team Malaysia', market: 'Malaysia', currency: 'MYR' },
]

const [VN1, VN2, TH, MY] = TEAMS.map(t => t.uuid)
let n = 200
const p = (name: string, rank: DemoPerson['rank'], title: string, team: string | null, ads: string | null, joined: string, birthday: string): DemoPerson => {
  n += 1
  const code = `THN${String(n - 200).padStart(3, '0')}`
  const username = name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().split(' ').slice(-1)[0] + (n - 200)
  return { uuid: id(n), code, name, username, email: `${username}@thn-demo.vn`, rank, title, team_uuid: team, ads_code: ads, joined_on: joined, birthday }
}

export const PEOPLE: DemoPerson[] = [
  p('Trần Hoàng Nam', 'ceo', 'Giám đốc điều hành', null, null, '2021-03-01', '1988-06-14'),
  p('Lê Thu Hà', 'hr', 'Trưởng phòng Nhân sự', null, null, '2022-01-10', '1993-12-09'),
  p('Phạm Minh Châu', 'accountant', 'Kế toán trưởng', null, null, '2022-04-18', '1990-02-21'),
  p('Nguyễn Đức Long', 'leader', 'Leader Team Việt Nam 1', VN1, 'LONG', '2022-06-01', '1994-08-30'),
  p('Võ Thị Mai', 'staff', 'Chuyên viên Ads', VN1, 'MAI01', '2023-02-13', '1998-12-11'),
  p('Đặng Quốc Bảo', 'staff', 'Chuyên viên Ads', VN1, 'BAO02', '2023-09-04', '1999-03-05'),
  p('Hoàng Gia Huy', 'staff', 'Chuyên viên Ads', VN1, 'HUY03', '2026-11-24', '2001-07-19'),
  p('Bùi Thanh Tâm', 'leader', 'Leader Team Việt Nam 2', VN2, 'TAM', '2022-08-15', '1995-05-02'),
  p('Ngô Phương Linh', 'staff', 'Chuyên viên Ads', VN2, 'LINH04', '2024-01-08', '2000-12-10'),
  p('Đỗ Khánh Vy', 'staff', 'Chuyên viên Ads', VN2, 'VY05', '2024-05-20', '1999-10-28'),
  p('Trịnh Văn Khoa', 'leader', 'Leader Team Thái Lan', TH, 'KHOA', '2023-03-01', '1992-09-17'),
  p('Lý Bảo Ngọc', 'staff', 'Chuyên viên Ads', TH, 'NGOC06', '2024-07-01', '2000-04-25'),
  p('Mai Anh Tuấn', 'staff', 'Chuyên viên Ads', TH, 'TUAN07', '2025-02-17', '1997-01-30'),
  p('Phan Hải Yến', 'leader', 'Leader Team Malaysia', MY, 'YEN', '2023-05-22', '1996-11-03'),
  p('Cao Minh Đức', 'staff', 'Chuyên viên Ads', MY, 'DUC08', '2025-06-09', '2001-12-15'),
  p('Tạ Quỳnh Anh', 'staff', 'Chuyên viên Ads', MY, 'QANH09', '2025-10-01', '2002-08-08'),
]

/** The demo account is signed in as the CEO. */
export const ME = PEOPLE[0]
export const teamOf = (uuid: string | null) => TEAMS.find(t => t.uuid === uuid) ?? null
export const personOf = (uuid: string) => PEOPLE.find(x => x.uuid === uuid) ?? null
export const leaderOf = (team: string) => PEOPLE.find(x => x.rank === 'leader' && x.team_uuid === team) ?? null
export const membersOf = (team: string) => PEOPLE.filter(x => x.team_uuid === team)

/** "Today" in the demo, so numbers and dates look current. */
export const TODAY = new Date()
export const iso = (d: Date) => d.toISOString().slice(0, 10)
export const daysAgo = (k: number) => { const d = new Date(TODAY); d.setDate(d.getDate() - k); return d }

/** Deterministic pseudo-random numbers so figures stay the same between reloads. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
}

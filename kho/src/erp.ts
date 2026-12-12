// Who is using the tool. The page asks `Erp` who a session is and which Teams that person may see; every answer of the
// API is cut to those Teams on the server. This standalone copy has no sign-in system behind it: `local_people` gives
// the people written in config.json (by default one owner who sees and manages every Team). The tool listens on
// 127.0.0.1 only, so the machine it runs on is the boundary.
import type { Scope, Team } from './tool.js'

/** manages: the Teams whose POS this person may connect. contacts: may see customers. */
export interface Person { uuid: string; name: string; teams: Team[]; scope: Scope; manages: Set<string>; contacts: boolean }
export class Refused extends Error { constructor(readonly status: 401 | 403 | 503, message: string) { super(message) } }
export interface Erp { login(username: string, password: string): Promise<string>; person(cookies: string): Promise<Person> }

export interface LocalPerson { name: string; role: 'owner' | 'leader' | 'staff'; teams?: string[]; contacts?: boolean }

/** teams: every Team of the tool. people: who may open the page, picked by number (the first one opens it). */
export function local_people(teams: Team[], people: LocalPerson[]): Erp {
  const known = new Map(people.map((p, i) => [`local-${i}`, p]))
  return {
    async login(n) {
      const id = `local-${n}`
      if (!known.has(id)) throw new Refused(401, 'Không có người này.')
      return id
    },
    async person(id) {
      const p = known.get(id)
      if (!p) throw new Refused(401, 'Chọn lại người dùng.')
      const owner = p.role === 'owner'
      const mine = owner ? teams : teams.filter(t => (p.teams ?? []).includes(t.name) || (p.teams ?? []).includes(t.uuid))
      return {
        uuid: id, name: p.name, teams: mine, scope: owner ? null : new Set(mine.map(t => t.uuid)),
        manages: new Set(p.role === 'staff' ? [] : mine.map(t => t.uuid)), contacts: p.contacts ?? owner,
      }
    },
  }
}

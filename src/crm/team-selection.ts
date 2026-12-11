import type { CRMContext } from './crm-api'

// A default is a navigation preference, never a permission grant.
export function defaultCRMTeam(context: CRMContext): string {
  if (context.default_team_uuid !== undefined) {
    return context.teams.find(t => t.uuid === context.default_team_uuid)?.uuid ?? ''
  }
  const own = context.teams.find(t => t.uuid === context.team_uuid)
  if (context.role === 'ceo' || own?.code.toUpperCase() === 'BACKOFFICE') {
    return ''  // the owner and the office start on "all Teams"
  }
  return own?.uuid ?? ''
}

export function withDefaultCRMTeam(params: URLSearchParams, context: CRMContext) {
  // Explicit team= means the user cleared the selection. Preserve deep links,
  // including invalid ones: the server must reject them, not silently redirect.
  if (!params.has('team')) params.set('team', defaultCRMTeam(context))
  return params
}

export function crmNavigationContext(context: CRMContext): CRMContext {
  // Hide the administrative Team in CRM selectors, not its members' access.
  // Resolve their default before removing their home Team from the list.
  return {
    ...context,
    default_team_uuid: defaultCRMTeam(context) || null,
    teams: crmTeamOptions(context.teams),
  }
}

export function crmTeamOptions<T extends { code: string }>(teams: T[]): T[] {
  // The office Team is not offered in CRM navigation.
  return teams.filter(team => !['BACKOFFICE'].includes(team.code.trim().toUpperCase()))
}

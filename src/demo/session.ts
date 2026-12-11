import { get, post } from './server'
import { ME, PEOPLE } from './org'

// Every capability the UI checks, so the CEO demo account sees every screen.
export const CAPABILITIES = ['documents_domain.manage_all_documents','documents_domain.upload_documents','documents_domain.view_documents','feed_domain.add_post','feed_domain.publish_official_post','leave_domain.adjust_company_attendance','leave_domain.import_attendance','leave_domain.publish_team_attendance_board','leave_domain.review_leader_leave_request','leave_domain.review_team_leave_request','leave_domain.view_company_attendance','leave_domain.view_company_attendance_board','leave_domain.view_own_actual_attendance','leave_domain.view_team_actual_attendance','leave_domain.view_team_attendance_board','people_domain.add_employee','people_domain.change_employee','people_domain.import_export_employee','people_domain.manage_membership','people_domain.manage_organization','people_domain.promote_employee','people_domain.view_hr_detail','performance_domain.manage_team_reviews','performance_domain.view_company_reviews','performance_domain.view_own_reviews','recruitment_domain.approve_hiring_request','recruitment_domain.create_hiring_request','recruitment_domain.manage_candidates','recruitment_domain.view_scoped_recruitment','rewards_domain.grant_stars_company','rewards_domain.grant_stars_scoped','rewards_domain.manage_gift_catalog','rewards_domain.recognize_scoped','rewards_domain.view_rewards','task_domain.accept_task','task_domain.add_task','task_domain.manage_company_goals','task_domain.manage_goals','task_domain.manage_recurrences','task_domain.view_company_tasks','task_domain.view_team_tasks']

export const session = {
  auth_method: 'native' as const, csrf_cookie_name: 'csrftoken', authenticated: true,
  username: ME.username, employee_uuid: ME.uuid, employee_code: ME.code, display_name: ME.name, rank: 'ceo',
  capabilities: CAPABILITIES, product_entitlements: ['erp', 'crm'], debug_available: false, can_view_as: false, view_as: null,
}

get('/api/v1/auth/session/', () => session)
post('/api/v1/auth/login/', () => session)
post('/api/v1/auth/logout/', () => ({ authenticated: false }))
get('/api/v1/auth/view-as/options/', () => ({ results: PEOPLE.slice(1).map(p => ({ username: p.username, label: p.name })) }))

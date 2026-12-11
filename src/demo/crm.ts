// CRM fixtures: every /api/v1/crm/... route of the demo. Split by screen; shared data in crm-data.ts.
import { get } from './server'
import { crmContext } from './crm-data'
import './crm-reports'
import './crm-orders'
import './crm-connections'

get('/api/v1/crm/context/', () => crmContext())
get('/api/v1/crm/', () => crmContext())

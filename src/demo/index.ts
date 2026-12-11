import './location'
// Import order: server first, then every fixture module registers its routes.
import { install } from './server'
import './session'
import './erp'
import './crm'
install()

// STUB DE CAPTURA (home multimedia): sustituye UserContext (requiere Supabase). Usa los PLANS reales de planCapabilities.js.
import { PLANS } from '../../../client/src/config/planCapabilities.js'
const plan = (new URLSearchParams(location.search).get('plan')) || 'enterprise'
const pc = PLANS[plan]
const user = { id: 'demo-taller', name: 'Demo Taller', email: 'demo@taller.local', plan, company_name: 'Marcenaria Demo', isLoggedIn: true }
const companySettings = { name: user.company_name, phone: '', email: user.email, address: '' }
export { PLANS }
export function useUser() {
  return {
    user, plan, planConfig: pc, isFree: plan === 'free', isPro: plan !== 'free', isEnterprise: plan === 'enterprise',
    canExportPDF: pc.exportPDF, canExportCSV: pc.exportCSV, canExportCNC: pc.exportCNC, canExportBOM: pc.exportBOM,
    canExportDXF: pc.exportDXF, canExportDAE: pc.exportDAE, canUseChat: pc.aiChat, allowedThicknesses: pc.thicknesses,
    PLANS, companySettings, updateCompanySettings: () => {},
  }
}
export function UserProvider({ children }) { return children }
export default {}

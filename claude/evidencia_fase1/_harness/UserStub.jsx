// STUB DE AUDITORÍA: sustituye UserContext (requiere Supabase). Usa los PLANS reales.
import React from 'react'
const PLANS = {
  free:{exportPDF:false,exportCSV:false,exportCNC:false,exportBOM:false},
  pro:{exportPDF:true,exportCSV:true,exportCNC:false,exportBOM:false},
  enterprise:{exportPDF:true,exportCSV:true,exportCNC:true,exportBOM:true},
}
const plan = (new URLSearchParams(location.search).get('plan')) || 'enterprise'
const pc = PLANS[plan]
const user = { id:'demo-taller', name:'Demo Taller', email:'demo@taller.local', plan, company_name:'Marcenaria Demo Taller', isLoggedIn:true }
const companySettings = { name: user.company_name, phone:'', email:user.email, address:'' }
export { PLANS }
export function useUser(){
  return { user, plan, planConfig:pc, isFree:plan==='free', isPro:plan!=='free', isEnterprise:plan==='enterprise',
    canExportPDF:pc.exportPDF, canExportCSV:pc.exportCSV, canExportCNC:pc.exportCNC, canExportBOM:pc.exportBOM,
    companySettings, updateCompanySettings:()=>{} }
}
export function UserProvider({children}){return children}
export default {}

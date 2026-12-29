/**
 * Ronda 2B · T1 (A6) — LOGO de la empresa para etiquetas.
 * Persistencia: localStorage por CUENTA (clave `orbin-company-logo-v1:{userKey}`), independiente de «guardar como
 * predeterminado» del formulario de emisión: el logo queda como predeterminado de la cuenta, en toda sesión y todo
 * proyecto de ESTE navegador. (Entre dispositivos requeriría guardarlo en servidor: fuera del alcance de la ronda.)
 * Formato guardado: JSON {dataUrl, w, h} con PNG/JPEG reducido (lado mayor ≤ MAX_SIDE px).
 */
export const LOGO_KEY_PREFIX = 'orbin-company-logo-v1:'
export const LOGO_MAX_SIDE = 400
export const LOGO_MAX_FILE_BYTES = 2 * 1024 * 1024
export const LOGO_ACCEPT = ['image/png', 'image/jpeg']

export const logoKey = (userKey) => LOGO_KEY_PREFIX + String(userKey || 'anon')

export function loadLogo(userKey, storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  try {
    const raw = storage && storage.getItem(logoKey(userKey))
    if (!raw) return null
    const o = JSON.parse(raw)
    return (o && typeof o.dataUrl === 'string' && o.dataUrl.startsWith('data:image/') && o.w > 0 && o.h > 0) ? o : null
  } catch { return null }
}

export function saveLogo(userKey, logo, storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  try {
    if (!storage) return false
    if (!logo) storage.removeItem(logoKey(userKey))
    else storage.setItem(logoKey(userKey), JSON.stringify(logo))
    return true
  } catch { return false }
}

/** Tamaño reducido manteniendo proporción (puro, testeable). */
export function fitSize(w, h, maxSide = LOGO_MAX_SIDE) {
  const s = Math.min(1, maxSide / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) }
}

/** Lee un File del navegador → {dataUrl,w,h} reducido. Rechaza tipo/tamaño inválidos. */
export function fileToLogo(file) {
  return new Promise((resolve, reject) => {
    if (!file || !LOGO_ACCEPT.includes(file.type)) return reject(new Error('logo_type'))
    if (file.size > LOGO_MAX_FILE_BYTES) return reject(new Error('logo_size'))
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const { w, h } = fitSize(img.naturalWidth, img.naturalHeight)
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h
        const ctx = cv.getContext('2d')
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h)   // JPEG/PNG con alfa → fondo blanco (papel térmico)
        ctx.drawImage(img, 0, 0, w, h)
        URL.revokeObjectURL(url)
        resolve({ dataUrl: cv.toDataURL('image/png'), w, h })
      } catch (e) { reject(e) }
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('logo_read')) }
    img.src = url
  })
}

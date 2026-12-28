// Breakpoints de la app — UNICO lugar donde se declaran (los consume tailwind.config.js).
//   móvil   < 768            vista conmutada Panel / Visor 3D
//   tablet  768 – 1279       visor protagonista; panel superpuesto conmutado
//   desktop >= 1280          panel de trabajo (~400 px) y visor 3D lado a lado
export const BREAKPOINTS = Object.freeze({ tablet: 768, desktop: 1280 })

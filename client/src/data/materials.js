/**
 * Orbin AI — Material Database v1.0
 * Industrial-grade material presets for parametric furniture manufacturing.
 *
 * Each material includes:
 * - id: unique identifier
 * - name: display name (i18n key or fallback)
 * - thickness: panel thickness in mm
 * - density: kg/m³ (for weight calculation)
 * - costPerM2: estimated cost per m² in USD
 * - color: hex color for 3D preview
 * - textureLabel: display label for UI
 * - category: grouping for selector
 */

import { ALL_BOARDS } from './catalogs/index.js'

const CATALOG_MATERIALS = ALL_BOARDS.map(board => ({
  id: board.id,
  nameKey: null,
  fallback: board.displayName,
  thickness: board.thicknesses[0], // default thickness
  density: 720,
  costPerM2: board.costPerM2,
  color: board.color,
  textureLabel: board.finish,
  category: 'catalog',
  isCatalogBoard: true,
  thicknesses: board.thicknesses,
  sheetSize: board.sheetSize,
}))

export const MATERIALS_DB = [
  {
    id: 'mdf_15',
    nameKey: 'mat_mdf_15',
    fallback: 'MDF 15mm',
    thickness: 15,
    density: 720,
    costPerM2: 12.50,
    color: '#C4A882',
    textureLabel: 'MDF Crudo',
    category: 'mdf',
  },
  {
    id: 'mdf_18',
    nameKey: 'mat_mdf_18',
    fallback: 'MDF 18mm',
    thickness: 18,
    density: 720,
    costPerM2: 15.00,
    color: '#B89B72',
    textureLabel: 'MDF Crudo',
    category: 'mdf',
  },
  {
    id: 'mdf_25',
    nameKey: 'mat_mdf_25',
    fallback: 'MDF 25mm',
    thickness: 25,
    density: 720,
    costPerM2: 22.00,
    color: '#A88E65',
    textureLabel: 'MDF Crudo',
    category: 'mdf',
  },
  {
    id: 'plywood_18',
    nameKey: 'mat_plywood_18',
    fallback: 'Plywood 18mm',
    thickness: 18,
    density: 680,
    costPerM2: 28.00,
    color: '#D4B896',
    textureLabel: 'Compensado',
    category: 'plywood',
  },
  {
    id: 'melamine_white_18',
    nameKey: 'mat_melamine_white',
    fallback: 'Melamina Blanca 18mm',
    thickness: 18,
    density: 650,
    costPerM2: 18.50,
    color: '#F0EDE8',
    textureLabel: 'Melamina Branca',
    category: 'melamine',
  },
  {
    id: 'melamine_wood_18',
    nameKey: 'mat_melamine_wood',
    fallback: 'Melamina Madera 18mm',
    thickness: 18,
    density: 650,
    costPerM2: 20.00,
    color: '#C9A96E',
    textureLabel: 'Melamina Madeira',
    category: 'melamine',
  },
  {
    id: 'melamine_wood_15',
    nameKey: 'mat_melamine_wood_15',
    fallback: 'Melamina Madera 15mm',
    thickness: 15,
    density: 650,
    costPerM2: 17.00,
    color: '#C9A96E',
    textureLabel: 'Melamina Madeira',
    category: 'melamine',
  },
  {
    id: 'osb_18',
    nameKey: 'mat_osb_18',
    fallback: 'OSB 18mm',
    thickness: 18,
    density: 600,
    costPerM2: 10.00,
    color: '#D4C4A0',
    textureLabel: 'OSB',
    category: 'osb',
  },
  ...CATALOG_MATERIALS
]

/**
 * Hardware cost database for BOM cost estimation
 */
export const HARDWARE_COSTS = {
  'Corredica Telescopica': { unitCost: 8.50, unit: 'par' },
  'Pino para Prateleira':  { unitCost: 0.30, unit: 'un' },
  'Dobradica':             { unitCost: 3.50, unit: 'un' },
  'Parafuso Confirmat':    { unitCost: 0.08, unit: 'un' },
}

/**
 * Edge banding cost per linear meter
 */
export const EDGE_BANDING_COSTS = {
  thin: 0.80,   // PVC 0.45mm per linear meter
  thick: 1.50,  // PVC 2mm per linear meter
  abs: 2.00,    // ABS 2mm per linear meter
}

/**
 * Get material by ID
 */
export function getMaterialById(id) {
  return MATERIALS_DB.find(m => m.id === id) || MATERIALS_DB[1] // default MDF 18mm
}

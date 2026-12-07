/**
 * Orbin AI — Tests del ADAPTADOR de despiece con uniones (ADITIVO 2026-10-29)
 * ─────────────────────────────────────────────────────────────────────────────
 * Garantías que se verifican:
 *   1. OPT-IN: sin `joineryType` explícito, el despiece vuelve con la MISMA
 *      referencia y los MISMOS objetos (cero cambios en muebles estándar).
 *   2. ADITIVO: con `joineryType` activo, sólo se agrega `piece.joinery`;
 *      width/height/thickness/x/y/z/quantity quedan byte-idénticos.
 *   3. PUREZA: no muta `pieces` ni `cfg`.
 *   4. Tipos: mortise_tenon → paneles estructurales; dovetail → caja de gaveta.
 *   5. Funciona tanto sobre `design.pieces` como sobre `design.cutList`.
 */

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

const {
  attachJoineryToDespiece,
  resolveJoineryMode,
  normalizeJoineryType,
} = require('./joineryExtensions')

// Fixture con la forma REAL de makePiece() en closetEngine.js.
function makeFixture() {
  return [
    { id: 'LAT-L', name: 'Lateral Izquierdo', type: 'lateral', width: 580, height: 2182, thickness: 18, quantity: 1, x: 9, y: 1091, z: 290, grainDirection: 'vertical', edgeBanding: { front: true }, notes: '' },
    { id: 'LAT-R', name: 'Lateral Derecho', type: 'lateral', width: 580, height: 2182, thickness: 18, quantity: 1, x: 1991, y: 1091, z: 290, grainDirection: 'vertical', edgeBanding: { front: true }, notes: '' },
    { id: 'TAMPO', name: 'Techo', type: 'techo', width: 1964, height: 562, thickness: 18, quantity: 1, x: 1000, y: 2191, z: 290, grainDirection: 'horizontal', edgeBanding: { front: true }, notes: '' },
    { id: 'BASE', name: 'Base Inferior', type: 'piso', width: 1964, height: 562, thickness: 18, quantity: 1, x: 1000, y: 9, z: 290, grainDirection: 'horizontal', edgeBanding: { front: true }, notes: '' },
    { id: 'REP-1', name: 'Repisa', type: 'repisa', width: 1964, height: 562, thickness: 18, quantity: 2, x: 1000, y: 900, z: 290, grainDirection: 'horizontal', edgeBanding: { front: true }, notes: '' },
    { id: 'FUNDO', name: 'Fondo', type: 'fondo', width: 1998, height: 2196, thickness: 6, quantity: 1, x: 1000, y: 1091, z: 577, grainDirection: 'vertical', edgeBanding: { none: true }, notes: '' },
    { id: 'GAV-LAT', name: 'Lateral Cajon 1', type: 'drawer_box', width: 500, height: 150, thickness: 18, quantity: 2, x: 800, y: 300, z: 290, grainDirection: 'horizontal', edgeBanding: { front: true }, notes: '' },
    { id: 'GAV-EST', name: 'Frente/Trasera Cajon 1', type: 'drawer_box', width: 574, height: 150, thickness: 18, quantity: 2, x: 800, y: 300, z: 290, grainDirection: 'horizontal', edgeBanding: { front: true }, notes: '' },
    { id: 'GAV-FF', name: 'Frente Gaveta 1', type: 'drawer_front', width: 600, height: 152, thickness: 18, quantity: 1, x: 800, y: 300, z: 600, grainDirection: 'horizontal', edgeBanding: { all: true }, notes: '' },
    { id: 'RODAPIE-FRONTAL', name: 'Zócalo Frontal', type: 'baseboard', width: 1964, height: 100, thickness: 18, quantity: 1, x: 1000, y: 50, z: 480, grainDirection: 'vertical', edgeBanding: { front: true }, notes: '' },
  ]
}

// Compara geometría y metadatos ignorando la llave aditiva `joinery`.
function geometryOf(pieces) {
  return pieces.map(({ joinery, ...rest }) => rest)
}

describe('joineryExtensions — adaptador de despiece (opt-in)', () => {
  describe('normalizeJoineryType / resolveJoineryMode', () => {
    it('reconoce alias ES/PT/EN de ambos tipos', () => {
      assert.equal(normalizeJoineryType('mortise_tenon'), 'mortise_tenon')
      assert.equal(normalizeJoineryType('caja_y_espiga'), 'mortise_tenon')
      assert.equal(normalizeJoineryType('Dovetail'), 'dovetail')
      assert.equal(normalizeJoineryType('cola_de_milano'), 'dovetail')
      assert.equal(normalizeJoineryType('inventado'), null)
    })

    it('sólo activa con joineryType explícito', () => {
      assert.equal(resolveJoineryMode(undefined).active, false)
      assert.equal(resolveJoineryMode(null).active, false)
      assert.equal(resolveJoineryMode(false).active, false)
      assert.equal(resolveJoineryMode('none').active, false)
      assert.equal(resolveJoineryMode('ninguno').active, false)
      assert.equal(resolveJoineryMode('').active, false)
      assert.equal(resolveJoineryMode('dovetail').active, true)
      assert.equal(resolveJoineryMode('carpinteria_marciana').reason, 'unknown')
    })
  })

  describe('camino inactivo — cero regresión', () => {
    for (const value of [undefined, null, false, '', 'none', 'ninguno', 'off']) {
      it(`joineryType=${JSON.stringify(value)} devuelve la MISMA referencia`, () => {
        const pieces = makeFixture()
        const res = attachJoineryToDespiece(pieces, { joineryType: value })
        assert.equal(res.active, false)
        assert.equal(res.pieces, pieces)          // misma referencia de array
        assert.deepEqual(res.specs, [])
        assert.deepEqual(res.adjustments, [])
        // Los objetos son los mismos: ninguna pieza ganó `joinery`.
        pieces.forEach((p, i) => assert.equal(res.pieces[i], p))
        pieces.forEach((p) => assert.equal('joinery' in p, false))
      })
    }

    it('un tipo desconocido no altera el despiece y avisa', () => {
      const pieces = makeFixture()
      const res = attachJoineryToDespiece(pieces, { joineryType: 'carpinteria_marciana' })
      assert.equal(res.active, false)
      assert.equal(res.pieces, pieces)
      assert.equal(res.adjustments.length, 1)
      assert.equal(res.adjustments[0].code, 'JOINERY_TYPE_UNKNOWN')
    })
  })

  describe('camino activo — aditivo y sin tocar geometría', () => {
    it('mortise_tenon anota paneles estructurales y preserva medidas', () => {
      const pieces = makeFixture()
      const before = geometryOf(pieces)
      const res = attachJoineryToDespiece(pieces, { joineryType: 'mortise_tenon' })

      assert.equal(res.active, true)
      assert.equal(res.joineryType, 'mortise_tenon')
      // Geometría/posición/metadatos idénticos pieza por pieza.
      assert.deepEqual(geometryOf(res.pieces), before)
      // El fixture de entrada no fue mutado.
      pieces.forEach((p) => assert.equal('joinery' in p, false))

      const byId = Object.fromEntries(res.pieces.map((p) => [p.id, p]))
      assert.equal(byId['LAT-L'].joinery.type, 'mortise_tenon')
      assert.equal(byId['LAT-L'].joinery.tenonThickness, 5.94)  // 18 * 0.33
      assert.equal(byId['LAT-L'].joinery.mortiseDepth, 13.5)   // 18 * 0.75
      assert.equal(byId['TAMPO'].joinery.type, 'mortise_tenon')
      assert.equal(byId['BASE'].joinery.type, 'mortise_tenon')
      assert.equal(byId['REP-1'].joinery.type, 'mortise_tenon')
      // No se anotan piezas que no se unen de canto.
      assert.equal('joinery' in byId['FUNDO'], false)
      assert.equal('joinery' in byId['RODAPIE-FRONTAL'], false)
      assert.equal('joinery' in byId['GAV-FF'], false)
      assert.equal('joinery' in byId['GAV-LAT'], false)
    })

    it('respeta tenonProportion', () => {
      const res = attachJoineryToDespiece(makeFixture(), {
        joineryType: 'mortise_tenon', tenonProportion: 0.5,
      })
      const lat = res.pieces.find((p) => p.id === 'LAT-L')
      assert.equal(lat.joinery.tenonThickness, 9) // 18 * 0.5
    })

    it('dovetail anota SÓLO la caja de gaveta y usa el alto como unión', () => {
      const pieces = makeFixture()
      const res = attachJoineryToDespiece(pieces, { joineryType: 'dovetail', dovetailCount: 5 })

      assert.equal(res.joineryType, 'dovetail')
      assert.deepEqual(geometryOf(res.pieces), geometryOf(pieces))

      const byId = Object.fromEntries(res.pieces.map((p) => [p.id, p]))
      assert.equal(byId['GAV-LAT'].joinery.type, 'dovetail')
      assert.equal(byId['GAV-LAT'].joinery.count, 5)
      assert.equal(byId['GAV-LAT'].joinery.pinWidth, 15) // 150 / (2 * 5)
      assert.equal(byId['GAV-LAT'].joinery.angleDegrees, 14)
      assert.equal('joinery' in byId['LAT-L'], false)
      assert.equal('joinery' in byId['GAV-FF'], false)
    })

    it('funciona sobre cutList (nominalWidth/nominalHeight)', () => {
      const cutList = [
        { id: 'LAT-L', name: 'Lateral Izquierdo', type: 'lateral', nominalWidth: 580, nominalHeight: 2182, cutWidth: 578, cutHeight: 2180, thickness: 18, grainDirection: 'vertical', edgeBanding: { front: true } },
      ]
      const res = attachJoineryToDespiece(cutList, { joineryType: 'mortise_tenon' })
      assert.equal(res.active, true)
      assert.equal(res.pieces[0].joinery.type, 'mortise_tenon')
      // Medidas de corte intactas.
      assert.equal(res.pieces[0].cutWidth, 578)
      assert.equal(res.pieces[0].nominalHeight, 2182)
    })

    it('targetTypes permite acotar las piezas anotadas', () => {
      const res = attachJoineryToDespiece(makeFixture(), { joineryType: 'mortise_tenon' }, { targetTypes: ['lateral'] })
      const annotated = res.pieces.filter((p) => 'joinery' in p).map((p) => p.id)
      assert.deepEqual(annotated, ['LAT-L', 'LAT-R'])
    })

    it('no muta cfg', () => {
      const cfg = { joineryType: 'dovetail', dovetailCount: 4 }
      const snapshot = JSON.stringify(cfg)
      attachJoineryToDespiece(makeFixture(), cfg)
      assert.equal(JSON.stringify(cfg), snapshot)
    })
  })
})

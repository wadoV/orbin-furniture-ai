const express = require('express')
const router = express.Router()
const { analyzeSpaceImage } = require('../ai/geminiClient')
const { requireAuth } = require('../middleware/auth')
const { checkPlanLimit } = require('../middleware/planLimits')

// ★ Ronda «Verdad de planes» · T5 — la visión también cuenta: pasa por el MISMO contador y la MISMA cuota de plan que el
//   resto de la IA (checkPlanLimit, mismo store, mismo límite free). Matiz honesto: hoy la ruta responde 503 («en desarrollo
//   para la V2.0») sin llamar a ningún proveedor, y cobrarle cuota a un 503 sería vender humo (misma regla que design.js
//   /parse). Por eso el gate sólo descuenta cuando la ruta está ACTIVA. Al reactivar la V2.0 hay que encender este flag
//   (setVisionEnabled(true)) junto con el handler; el candado visionQuota.test.js ata ambos.
let visionEnabled = false
const visionConsumesAI = () => visionEnabled

// ─── POST /api/vision/analyze-space ──────────────────────────────────────────

router.post('/analyze-space', requireAuth, checkPlanLimit('vision.analyze-space', { when: visionConsumesAI }), async (req, res) => {
  // Funcionalidad deshabilitada para la V1.0
  return res.status(503).json({ message: 'Funcionalidad en desarrollo para la V2.0', status: 'disabled' });

  /* 
  try {
    const { imageBase64, mimeType, userPrompt } = req.body

    if (!imageBase64) {
      return res.status(400).json({ success: false, error: 'imageBase64 es requerido.' })
    }

    // El imageBase64 suele venir como "data:image/jpeg;base64,/9j/4AAQSk..."
    // Debemos extraer solo la data
    let base64Data = imageBase64
    let actualMimeType = mimeType || 'image/jpeg'

    if (imageBase64.includes(';base64,')) {
      const parts = imageBase64.split(';base64,')
      actualMimeType = parts[0].replace('data:', '')
      base64Data = parts[1]
    }

    let aiResult
    try {
      aiResult = await analyzeSpaceImage(base64Data, actualMimeType, userPrompt)
    } catch (err) {
      console.error('[vision/analyze-space] Gemini Vision failed, using offline fallback. Error:', err.message || err)
      // Clean fallback configuration (1200x2000x600 wardrobe with 2 default modules)
      aiResult = {
        width: 1200,
        height: 2000,
        depth: 600,
        hasCountertop: false,
        modules: [
          {
            id: require('crypto').randomUUID(),
            type: 'standard',
            configuration: { width: 600, height: 2000, depth: 600, numShelves: 3, numDrawers: 0, numDividers: 0, moduleType: 'standard' }
          },
          {
            id: require('crypto').randomUUID(),
            type: 'standard',
            configuration: { width: 600, height: 2000, depth: 600, numShelves: 0, numDrawers: 3, numDividers: 0, moduleType: 'standard' }
          }
        ],
        obstacles: ['Fallback: Gemini Vision is currently offline. Using default B2B layout.'],
        source: 'vision-fallback'
      }
    }

    res.json({
      success: true,
      analysis: aiResult
    })
  } catch (err) {
    console.error('[vision/analyze-space] Critical Route Error:', err)
    res.status(500).json({ success: false, error: 'No pudimos analizar la imagen. Intentá de nuevo.' })
  }
  */
})

router.visionConsumesAI = visionConsumesAI
router.setVisionEnabled = (v) => { visionEnabled = !!v }

module.exports = router

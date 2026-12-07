# Reglas de carpintería — puertas elevables (pistón neumático)

Tipo de apertura: hoja sobrepuesta fijada en el borde superior del aéreo que sube hacia arriba
(familia Aventos HK-S o equivalente, con pistones a gas). Implementado en `server/src/engine/liftDoorRules.js`
y aplicado por `closetEngine.js` (`doorType: 'lift'`) y `validator.js`.

## Alcance
- Solo módulos **aéreos sin gavetas** en esta versión. Base, columna y gavetas quedan fuera.
- Puerta **sobrepuesta** (overlay), igual que la abatible. La diferencia está en peso, ancho por hoja y holgura de apertura.

## Reglas (valores verificables por el validador)

| Regla | Valor | Origen |
|---|---|---|
| Ancho máximo por hoja | 900 mm (si el vano es mayor, se divide en hojas iguales) | [Suponiendo] |
| Altura de hoja | 200 – 900 mm | [Suponiendo] |
| Masa máxima por hoja | 8 kg (masa = MDF 750 kg/m³ × volumen + 0.5 kg de herrajes) | [Suponiendo] — confirmar clase de pistón con el proveedor |
| Altura de montaje (cara inferior del aéreo) | ≥ 1400 mm sobre piso | [Probable]: la hoja abierta no debe chocar con la encimera |
| Gavetas en el módulo | 0 | regla de montaje |
| Módulo | solo `aereo` | regla de montaje |
| Holgura | `DOOR_GAP_H` / `DOOR_GAP_W` del motor | regla de taller |

Si `mountHeight` no está definido el validador emite **aviso** (no bloquea), porque no puede verificar la holgura.

## Qué bloquea (RECHAZADO)
1. Hoja con masa > 8 kg, por ancho > 900 mm, alto < 200 mm o alto > 900 mm.
2. Gavetas en el mismo módulo.
3. Módulo distinto de aéreo.
4. Altura de montaje < 1400 mm.

## Qué avisa (VALIDADO con aviso)
- Masa entre 85% y 100% del límite: confirmar clase de pistón.
- Altura de montaje no definida.

## Pendiente antes de producción
- Confirmar límites de masa y clase de pistón con la ficha del proveedor (los valores de arriba son supuestos de diseño).
- Los herrajes de pistón no se listan aún en el BOM (`generateHardwareBOM` solo cuenta bisagras abatibles).
- El plano de corte no marca el eje de apertura; el taller debe perforar según la ficha del herraje.

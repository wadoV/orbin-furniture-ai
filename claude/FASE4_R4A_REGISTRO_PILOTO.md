---
name: FASE4_R4A_REGISTRO_PILOTO
description: Formato de registro del piloto de taller (Fase 4 R4A·T5) — consumo real de placas, tiempos de corte y armado por tipo de módulo, y el dato que cierra la decisión del falso regrueso. Solo documento, sin código.
---

# Registro del piloto de taller — instrumento de calibración

**Ronda:** Fase 4 · 4A · T5 · **Fecha de redacción:** 2026-12-29 · **Estado:** formato listo, sin datos cargados.

> Regla de la ronda: ningún dato de la empresa ni del taller real se carga en el repo hasta tener el OK escrito del dueño de la carpintería. Este archivo es **la plantilla vacía**; las planillas llenas viven fuera del repo (o en el repo solo con ese OK).

## 0. Cómo se usa

- Una **hoja de proyecto** (§1) por cada proyecto que el taller fabrique durante el piloto.
- Una **línea de tiempos** (§2) por cada módulo armado.
- Una **ficha de falso regrueso** (§3) por cada módulo `base_regrueso` armado (mínimo 3 módulos, para tener repetición).
- Unidades: mm, minutos, kg. Fechas `AAAA-MM-DD`. Sin estimar: si no se midió, se escribe `NO MEDIDO` (nunca un número «aproximado»).
- Quién llena: el jefe de taller o quien corta/arma. Quién revisa: Eduardo (carga) y Céu (contraste con lo que dijo Orbin).

## 1. Consumo real de placas por proyecto

**Hoja de proyecto**

| Campo | Valor |
|---|---|
| ID Orbin del proyecto / diseño (`ORB-…` o nombre) | |
| Fecha de corte | |
| Placa usada (preset del taller: br 2750×1850 / otra) | |
| Material y espesor (p. ej. MDF 18, HDF 6) | |
| Kerf real de la sierra (mm) | |
| Quién cortó | |

**Lo que Orbin predijo** (se copia del despiece/«estimateNesting» del proyecto **antes** de cortar):

| Material | Placas enteras previstas | m² de piezas previstos | % de aprovechamiento previsto |
|---|---|---|---|
| | | | |

**Lo que el taller consumió de verdad** (por material):

| Material | Placas enteras abiertas | Placas enteras **usadas completas** | Retazos aprovechables que quedan (cantidad) | Retazos descartados (cantidad) | Observaciones (defecto de placa, error de corte, pieza repetida) |
|---|---|---|---|---|---|
| | | | | | |

**Retazos aprovechables** (uno por línea; «aprovechable» = el taller lo guardaría para otro trabajo):

| # | Largo (mm) | Ancho (mm) | Material/espesor | Sentido de veta / lámina | Destino (stock / proyecto X) |
|---|---|---|---|---|---|
| R1 | | | | | |

**Cierre del proyecto** (lo calcula quien revisa):

- Placas enteras reales − previstas por Orbin = ______ (positivo = Orbin se quedó corto).
- Aprovechamiento real = m² de piezas cortadas ÷ (placas abiertas × m² por placa) = ______ %.
- ¿Hubo piezas recortadas dos veces por error? Cuáles y por qué: ______.

## 2. Tiempos de corte y de armado por tipo de módulo

Una línea por módulo. Cronometrar con reloj, no de memoria. Separar **corte** (sierra/seccionadora + canteadora) de **armado** (ensamble, herrajes, puertas, gavetas).

| Proyecto | Módulo (nombre Orbin) | Tipo (`base` / `aereo` / `standard` / `desk` / `base_regrueso` / `panel`) | Medidas A×H×P (mm) | N.º piezas del despiece | Variante (gavetas / puertas / cava45 / horno / correr / tamponado) | Corte: min | Canteado: min | Armado: min | Herrajes y puertas: min | Operarios | Retrabajo (min y motivo) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | | | |

**Resumen por tipo** (lo calcula quien revisa, con ≥ 3 módulos por tipo antes de sacar conclusiones):

| Tipo de módulo | N.º de módulos medidos | Min corte/pieza (mediana) | Min armado (mediana) | Dispersión (mín–máx) | ¿Orbin tiene mano de obra distinta? (comparar con `LABOR_PER_M2`) |
|---|---|---|---|---|---|

## 3. Decisión aparcada: falso regrueso (rebaje en la base vs base de 494 mm)

**Qué está en discusión.** En el módulo `base_regrueso` (1550×770×530) el despiece del taller suma base 524 mm + 30 mm de tira al frente = 554 mm sobre una profundidad de 530 mm. La diferencia son 3 solapes de 15×15 mm en la esquina frontal, hoy registrados como DECISIÓN de taller en el motor. Las dos salidas posibles:

- **A. Rebaje en la base:** se corta la base a 524 y se le hace un rebaje en el canto frontal para alojar la tira.
- **B. Base de 494 mm:** se corta la base a 494 (530 − 30 − 6 del fondo) y la tira llega entera.

**El dato concreto que el taller debe aportar para cerrarlo** — un solo bloque, medido sobre **módulos reales ya armados** (no sobre el dibujo):

| # | Medición | Cómo medirla | Módulo 1 | Módulo 2 | Módulo 3 |
|---|---|---|---|---|---|
| 1 | Profundidad total terminada del módulo (de la cara del fondo al canto frontal de la tira) | calibre/cinta en el centro y en las dos esquinas | | | |
| 2 | Profundidad real a la que se **corta la base** (la usa hoy el taller) | medir la pieza antes de armar | | | |
| 3 | Espesor real de cada capa de regrueso al frente y n.º de capas | calibre | | | |
| 4 | Cómo se une la tira a la base hoy: ¿rebaje, a tope, o sobrepuesta? Con qué (cola, tarugo, minifix) | foto del encuentro de esquina, desde arriba y de frente | | | |
| 5 | Altura visible del zócalo terminado (el motor asume 35 mm) | cinta | | | |
| 6 | ¿Qué opción prefiere el taller por **tiempo de armado** y **riesgo de error de corte**? Tiempo extra de hacer el rebaje (min) vs de cortar la base más corta (min) | cronómetro sobre 3 piezas | | | |
| 7 | ¿Hay alguna razón estructural (carga, cajones, puerta) para preferir una? | respuesta escrita del jefe de taller | | | |

**Cómo se lee:** si la medición 2 confirma ~524 y la 4 muestra rebaje → se elige A y el motor deja la base en 524 con una nota de rebaje de 15×15. Si la 2 muestra ~494 y no hay rebaje → se elige B y el motor pasa a base 494. Si hay una tercera práctica, se describe en la fila 4 y se decide con ese dato. Con **tres módulos concordantes** se cierra; si no concuerdan, se vuelve a medir antes de decidir.

**Qué cambia en Orbin al cerrar:** las tres entradas `10|I2|BR-004|BR-005`, `10|I2|BR-004|BR-006` y `10|I2|BR-003|BR-006` de `KNOWN_VIOLATIONS` desaparecen (el ratchet solo puede borrar), y el despiece del `base_regrueso` coincide con el corte real.

## 4. Lo que NO se registra aquí

- Precios de venta, costos de la empresa, nombres o datos de clientes.
- Cualquier dato del taller antes del OK escrito del dueño de la carpintería.

## 5. Control de calidad de los datos

- Cada hoja lleva fecha, quién midió y con qué instrumento.
- Un dato fuera de ±15 % de la mediana del mismo tipo se anota y se pregunta, no se descarta.
- Las planillas completas se archivan con el mismo nombre de proyecto de Orbin; la comparación con la predicción de Orbin la hace Céu en vivo.

# Reglas de carpintería — cajonera horizontal con puertas abatibles

Tipo: módulo `standard` con gavetas en fila horizontal (`drawerLayout: 'horizontal'`) y puertas abatibles (`doorType: 'hinged'`) por encima de ellas. No usa pistón (`doorType: 'lift'` es solo aéreo).

Leyenda de origen: [Seguro] = constante o comportamiento verificado en el código/app; [Probable] = observado en la app pero sin ficha de herraje; [Suponiendo] = criterio de taller a confirmar.

## 1. Puertas abatibles
- Altura mínima de hoja: **250 mm** [Suponiendo]. El motor hoy acepta hojas de 151 mm sin error (observado: 1000×400×500 y 1200×500×450 con rodapié, ambos VALIDADO). Una hoja bajo ~250 mm se lee como tira.
- Ancho máximo por hoja: **600 mm** [Suponiendo]. El motor acepta hojas de 998 mm y 698 mm sin error (observado), así que no lo impone hoy.
- Holgura por hoja: `DOOR_GAP_W` = 2.5 mm, `DOOR_GAP_H` = 4 mm [Seguro] (constants.js).
- Retranqueo de puerta sobre gavetas interiores: `SETBACK_HINGED_DOORS` = 20 mm [Seguro] (constants.js).

## 2. Gavetas (frentes)
- Altura mínima de frente: **150 mm** [Suponiendo]. Altura de caja mínima en validador: 80 mm [Seguro] (validator.js, `drawerHeight < 80`).
- Altura máxima de frente: **450 mm** [Suponiendo].
- Holgura perimetral por lado del frente: 2 mm [Seguro] (`DRAWER_FRONT_GAP`).
- Frentes observados a 173 mm de alto en todas las combinaciones 1–3 gavetas probadas [Probable].

## 3. Ancho: cuántas gavetas y puertas caben
- Ancho máximo de una caja de gaveta sobre corredera telescópica comercial: **1200 mm** [Seguro] (`DRAWER_BOX_WIDTH_MAX`); aviso desde 1000 mm [Seguro] (`DRAWER_BOX_WIDTH_WARN`).
- Con 1 gaveta a ancho 1400 mm el motor RECHAZA (frente de 1360 mm) [Probable: el motivo exacto no se leyó en la respuesta].
- Con 2 gavetas a 1400 mm VALIDADO (cajas de ~669 mm de frente); con 3 gavetas a 1400 mm VALIDADO (~439 mm).
- Puertas: 2 hojas es la opción sensata para vanos > 800 mm; 1 hoja a 1000 mm produce hoja de 998 mm, no fabricable en taller [Suponiendo].

## 4. Reparto gavetas / puertas
- Las gavetas van en la parte inferior, las puertas por encima, con el rodapié debajo de todo [Probable: así lo genera el motor con `drawerLayout: 'horizontal'` y `baseboard: true`].
- Altura de puerta = altura del módulo − rodapié (100 mm, `baseboardHeight`) − alto de frentes − tapas [Seguro: fórmula en closetEngine.js]. Por eso el rodapié baja la puerta de 251 a 151 mm en el mismo vano.
- Altura de módulo mínima para tener puerta ≥ 250 con rodapié y 2 gavetas: **600 mm** (600 → puerta 251; 500 → puerta 151) [Probable].

## 5. Separadores
- Divisor entre columnas de gavetas: el motor genera columnas según ancho (`numDividers`) [Seguro en código]. No se probó en esta tanda; no hay regla de posición confirmada.
- Repisa superior de cierre forzada con gavetas: "DRAWER TOP COVERING RULE", aviso en validador [Seguro].

## 6. Zócalo / rodapié
- Rodapié por defecto 100 mm (`baseboardHeight`) [Seguro]. Con rodapié se pierde 100 mm de puerta; diseñar la altura del módulo contando con él.

## 7. Diseño NO aceptable (rechazar)
1. Cualquier hoja abatible < 250 mm de alto (aunque la app diga VALIDADO).
2. Cualquier frente de gaveta < 150 mm o > 450 mm.
3. Caja de gaveta > 1200 mm de ancho (RECHAZADO por el motor).
4. Hoja de ancho > 600 mm (suposición de taller).
5. Módulo con `hasDoors: true` y `numDoors ≥ 1` que no genera pieza `standard_door`: observado 1000×400×450 con rodapié, `numDoors: 1` → VALIDADO sin puerta. Defecto del motor, no un diseño válido.

## Muestras de la tanda de verificación (VALIDADO, sin errores)
| Ancho×Alto×Fondo | Puertas | Gavetas | Rodapié | Hojas (mm) | Frentes (mm) |
|---|---|---|---|---|---|
| 1200×600×450 | 2 | 2 | sí | 598×251 | 569×173 |
| 1200×600×450 | 2 | 2 | no | 598×251 | 569×173 |
| 1200×500×450 | 2 | 2 | no | 598×251 | 569×173 |
| 1200×500×450 | 2 | 2 | sí | 598×151 (rechazable) | 569×173 |
| 1400×600×450 | 2 | 2 | no | 698×351 | 669×173 |

## Pendiente
- Confirmar altura mínima de hoja con el taller (suposición 250 mm).
- Confirmar ancho máximo de hoja con herraje (suposición 600 mm).
- El validador no bloquea hojas de 151 mm: hay que añadir la regla al motor antes de producción.

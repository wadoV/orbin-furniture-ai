# INFORME DE ANALISTA — ORBIN AI
## Diseño paramétrico de mobiliario con IA · Evaluación competitiva y criterio de lanzamiento
**Analista:** Aplicaciones de diseño paramétrico con IA
**Fecha:** 2026-10-18 · **Fuente primaria:** auditoría directa del código en HEAD y certificaciones QA recientes (no de documentos derivados)
**Alcance:** producto, motor paramétrico, capa IA, go-to-market, competencia 2026, criterio de lanzamiento

---

## 1. RESUMEN EJECUTIVO

Orbin AI es un **SaaS cloud-native de diseño paramétrico de mobiliario a medida** (clósets, cocinas, aéreos, cajoneras y más) dirigido al **marcenario y al taller pequeño-mediano de Brasil y LatAm**. Su tesis: reemplazar el software legado desktop-only (Promob, KD Max, Cabinet Vision) por un flujo **cero instalación** donde el mueble se define por lenguaje natural, se valida estructuralmente, se cota en vivo, se co-diseña con el cliente en tiempo real y se exporta a fábrica (CSV neto, DXF, CNC, plano PDF, etiquetas térmicas).

**Dictamen en una frase:** el producto está técnicamente maduro para una **beta cerrada con cobro**, pero **no para un lanzamiento comercial público**: no hay un solo cliente pagante validado (pipeline de 5 prospectos sin contactar), quedan piezas operativas pendientes (migración de cuota de IA, prerender SEO, unicidad de promo-codes, HTTP 500 en guardado) y la resiliencia de IA real es más frágil de lo que el copy afirma.

| Dimensión | Nota | Justificación |
|---|:---:|---|
| Motor paramétrico / matemática de taller | **8.5/10** | Reglas reales (corredera 13 mm/lado, tapacanto descontado, zócalos verticales, vanos ≤900 mm), fuente única de verdad (`constants.js` — el P0 de julio está **corregido**), 265→281 tests verdes |
| Capa de IA | **7/10** | NLP trilingüe + Vision funcionan; **pero la cadena cloud es 100% Google** (openrouter/DeepSeek es stub) |
| 3D (Three.js) | **8/10** | Viewer estilo SketchUp, drag+snap, cajones animados, AR, ruler; faltan vistas CAD ortográficas completas y render de acabados |
| Exportaciones de fábrica | **8.5/10** | CSV neto + DXF R12 por capa + DAE/OBJ/GLTF + Plano Ejecutivo PDF A4 + etiquetas 60×40 + G-code: entra de verdad al flujo del taller |
| Comercial (billing/auth/planes) | **8/10** | Stripe + Mercado Pago, plan en `app_metadata`, `requireAuth` en rutas mutantes, cuota free con RPC atómico |
| Nesting | **5/10** | Split lineal por ancho + botón "Otimizar Nesting"; **no hay nesting 2D de aprovechamiento real** |
| Go-to-market | **2/10** | Cero clientes pagantes; `SALES_FEEDBACK.md` documentado pero vacío |
| **LISTO PARA LANZAR** | **🟡 NO — sí para beta cerrada con cobro** | Ver §6 |

---

## 2. QUÉ ES ORBIN (VERIFICADO EN CÓDIGO)

### 2.1 El flujo de valor
1. **Entrada paramétrica o lenguaje natural:** panel de parámetros (ancho×alto×profundidad, espesor 15/18/25 mm, cajones, repisas, zócalo, tampo) **o** prompt PT/ES/EN ("balcão baixo 1200×850×550, 2 portas e 2 gavetas") → parsing → configuración.
2. **Generación:** `closetEngine.js` (Node puro, funciona sin IA) produce el despiece con reglas de manufactura: laterales al piso, tapas internas a `W−2T`, holguras de frentes y correderas, split de módulos que exceden la plancha (2750×1840 con márgenes).
3. **Validación estructural:** `validator.js` emite badge VALIDADO/RECHAZADO y ajustes auto-aplicados (ej.: fondo de aéreo elevado 6→15 mm). En la auditoría E2E de navegador (10-09/10-10): 100% de aprobación con avisos, precisión dimensional verificable, 0 errores rojos en consola.
4. **3D interactivo:** modo SketchUp wireframe, drag con imán, apertura de cajones, vista explosionada, ruler, capas, undo/redo, AR vía WebXR `<model-viewer>`.
5. **Cotización en vivo:** m² de material + herrajes inferidos por tipología + mano de obra + overhead + margen.
6. **Colaboración real-time:** Socket.IO rooms con cursores multijugador y sync bidireccional ("co-diseña con tu cliente en la llamada").
7. **Salida a fábrica:** CSV neto con tapacanto descontado · DXF R12 con una capa por módulo · G-code CNC · BOM de herrajes · Plano Ejecutivo PDF A4 · etiquetas térmicas 60×40 mm.
8. **SaaS:** Supabase auth + planes Free / Pro (R$99/mes) / Enterprise (R$249/mes) con enforcement por componente, cuota de IA (free: 5 llamadas/día UTC) con RPC atómico, Stripe + Mercado Pago con webhooks verificados por firma, promo-codes server-side.

### 2.2 Arquitectura de IA
Orquestador con fallback y deadline por proveedor: **Gemini (SDK / REST / Vertex) → Ollama local (DeepSeek) → parser regex**. Auditoría de doble pasada del diseño. Resultado: Orbin genera y valida **aunque caiga el cloud o no haya internet** (modo degradado, no apagón).

**Precisión del analista:** el orquestador es robusto (timeouts, deadline, tests herméticos), pero **no hay un segundo proveedor cloud activo** — `openrouterClient.js` es un stub fuera de la cadena. La resiliencia es "cloud Google + local + regex", no multi-vendor (ver §4.2).

### 2.3 Evidencias de calidad
| Evidencia | Resultado |
|---|---|
| Suite de tests del server | **265/265 PASS** (52 suites, 2026-08-02) · **281/281** en sesión previa a la certificación 10-09 |
| Build del cliente | **verde** (2.036 módulos, sin errores) |
| Certificación E2E en navegador con Playwright (2026-10-09) | **APROBADO PARA DEMO PRESENCIAL** — 6 hallazgos corregidos en vivo, 4 riesgos residuales no bloqueantes |
| Auditoría E2E paramétrico + chat NL (2026-10-10) | **APROBADO CON LIMITACIONES** — 3/3 tipologías, 100% parseo NL, un HTTP 500 puntual en `/projects/save` (no crítico) |
| Parseo NL multilingüe | 100% de prompts procesados en la sesión medida |
| Reglas duras | P0 de julio (doble fuente de verdad motor/validador) **corregido**: `closetEngine.js` requiere `./constants`, plancha única 2750×1840 |

---

## 3. LANDSCAPE COMPETITIVO 2026

### 3.1 Por segmentos

**A. Legacy de mobiliario (competencia directa por el mismo usuario)**
| Competidor | Propietario | Precio | Fortaleza | Debilidad frente a Orbin |
|---|---|---|---|---|
| **Promob** (Plus/Start/Spaces) | Cyncly | Suscripciones de entrada con promociones (~R$100–700/mes según listados); licencias históricas de miles de R$/año — verificar con distribuidor local | Estándar de facto en BR, bibliotecas de herrajes de proveedores reales, integración con seccionadoras/CNC, décadas de casos borde resueltos | Desktop Windows de origen, fricción de instalación/licencia, **sin IA nativa, sin colaboración real-time** |
| **KD Max** | Cyncly | Orden de R$5–10 mil/año histórico | Renders potentes, target lojas | Mono-usuario, sin IA, sin web |
| **Cabinet Vision / 2020 Design** | Hexagon / Cyncly | $5–15k USD/año | **El estándar de precisión industrial global** | Costo y capacitación irrelevantes para un taller de barrio |
| **Mozaik / PolyBoard** | Autodesk / Boeck | Suscripción USD media-alta | CNC nested-based real | Curva alta, desktop, sin NLP |
| **SketchList 3D** | Independiente | $300–600/año | Barato | Sin herrajes de proveedor, sin IA, sin colaboración |

**⚠️ Señal estratégica clave 2026:** Cyncly ya no está dormida. Lanzó **Promob Spaces Flex** (diseño online, browser) y agentes de IA para cocina sobre su plataforma **3D Cloud** (comunicado de prensa que promete "cortar el ciclo de diseño-venta a la mitad"). **El incumbente está migrándose exactamente al hueco que Orbin ocupa.** La ventana de tiempo es recurso escaso: cada mes de retraso sube el costo de capturar al marcenario antes de que llegue la alternativa con marca, bibliotecas y distribución de Cyncly.

**B. SaaS freemium de diseño de interiores (presión desde abajo)**
- **Coohom** — freemium, Pro ~$29/mes, Elite ~$69/mes; planos AI, renders potentes, catálogo enorme.
- **Homestyler / Planner 5D / Foyr Neo** — $5–50/mes; gratis y glamorosos para el cliente final.
- Estos no compiten por el corte: **ninguno genera una lista de corte industrial válida**. Pero son la referencia de UX que el usuario ya conoce (onboarding gratis, render instantáneo).

**C. Utilidades puras de corte/nesting**
- **CutList Optimizer, MaxCut, OptiCutter, CutList Plus** — gratis a decenas de USD/mes: **nesting 2D de verdad**, sin diseño 3D ni NL ni colaboración ni cotización. Donde Orbin aún debe, es aquí.

**D. Nuevos entrantes AI-native (amenaza emergente)**
- **Flatma** y similares aparecen ya en comparativas 2026 de "cabinet design software (AI)" con despiece desde el free tier. Hoy ninguno parece tan completo como Orbin, pero **compiten por el mismo pitch con menos carga histórica**.
- Los **agentes AI de Cyncly** (señal A) — los más peligrosos por distribución.

**E. Adyacente (arquitectura, no mobiliario):** Autodesk Forma (ex Spacemaker), TestFit, Maket.ai, prompt-to-CAD. Comparten principios ("IA + parámetros generativos"); sirven de brújula de features, no de rivales de cuota.

### 3.2 Matriz de posicionamiento (síntesis)

| Criterio | Orbin | Promob/Cyncly | Cabinet Vision | Coohom/Homestyler | CutList Opt. | AI-native |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| NL → mueble (multilingüe) | ✅ único | ❌ | ❌ | parcial (imagen, no manufactura) | ❌ | parcial |
| Funciona sin cloud (motor local) | ✅ | n/a | n/a | ❌ | ⚠️ | ❌ |
| Manufactura auditable (tolerancias) | ✅ (reglas + tests) | ✅✅ | ✅✅✅ | ❌ | ⚠️ solo corte | ❌ |
| Nesting 2D real | ⚠️ básico | ✅ | ✅✅ | ❌ | ✅✅ | ❌ |
| Biblioteca herrajes de proveedor | ❌ | ✅✅ | ✅✅ | ✅ | ❌ | ❌ |
| Colaboración real-time con cliente | ✅ único | ❌ | ❌ | parcial | ❌ | ❌ |
| Browser, cero instalación | ✅ | parcial (Spaces Flex) | ❌ | ✅ | ✅ | ✅ |
| Salida CNC/DXF por capas | ✅ | ✅ | ✅✅ | ❌ | ✅ | ⚠️ |
| Cotización en vivo | ✅ | ✅ | ✅ | parcial | ❌ | ⚠️ |
| Precio de entrada | **R$0–249/mes** | orden de miles R$/año | $5–15k/año | $0–69/mes | $0–decena/mes | ? |
| ES+PT+EN nativo | ✅ | PT-centrado | EN | global | EN | ⚠️ |

**Lectura del analista:** Orbin no gana en ningún eje individual contra el legado de manufactura — gana por la **acumulación de ventajas que no se pueden copiar juntas** (NL→despiece validado + colaboración + browser + precios + exportación) y por el **foso en el segmento que el legado desatiende**: el taller pequeño-medio que hoy dibuja a mano o usa Promob pirata.

---

## 4. DEUDA Y HUECOS A CERRAR ANTES DE PUBLICAR

### 4.1 Producto
1. **Nesting 2D real** — el claim "Nesting optimizer" en la matriz de planes es hoy split lineal; el propio log de QA pide optimización para piezas pequeñas. Implementar (algoritmo de guillotina) o rebajar el copy: la imprecisión en corte destruye reputación en los foros de marcenaria.
2. **Bibliotecas de herrajes por proveedor** — la primera pregunta de un comprador serio es "¿trabaja con herrajes de proveedor (Blum, telescópicas, suspensorios)?". Un catálogo editable por marca es entrada obligatoria para lojas.
3. **Vistas CAD ortográficas completas + render de acabados** — es donde Coohom/Homestyler la golpean. El visor vende el taller; el render vende al cliente del taller.
4. **HTTP 500 puntual en `/projects/save`** (auditoría 10-10) — arreglable en una tarde, pero es exactamente el tipo de error que quema una demo.

### 4.2 Infra y gestión de riesgo
1. **Migración `008_create_ai_usage.sql` sin aplicar** — sin la tabla, el gate de cuota queda fail-open (la cuota free no rige y nada falla). Ya documentado en `PROJECT_SNAPSHOT.md`: **aplicarla antes de lanzar.**
2. **Promo-codes: unicidad (user_id, code)** — riesgo de re-canje documentado (B5 del plan de bloqueadores); fugas de revenue si se hace publicidad con promo.
3. **Rooms de colaboración sin autenticación de sesión** — el link es la única llave; precio de entrada para venderle a lojas con IP de cliente.
4. **Cadena IA 100% Google** — un solo vendor cloud actívo. Activar el stub OpenRouter/DeepSeek o comunicar la resiliencia de forma honesta.

### 4.3 Go-to-market (el vacío real)
`SALES_FEEDBACK.md` está limpio y **vacío**: 5 prospectos (3 BR, AR, MX) en estado 🟡 sin demo ni feedback. **Cero señales de disposición a pagar.** No se necesitan más features; se necesitan **3–5 marcenarios reales cortando chapa con el producto esta misma quincena** (bloqueador B6 del plan de lanzamiento).

---

## 5. PUNTUACIÓN COMPETITIVA EN EL SEGMENTO

**Nota global del analista: 78/100** (producto 84 · go-to-market 35 · riesgo de mercado 70).

| Jugador | Puntaje en el segmento "marcenario pequeño/medio LatAm" | Motivo |
|---|:---:|---|
| **Orbin** | **78** | Mejor producto del segmento en 2026, pero sin un pago validado ni nesting real |
| Promob/Cyncly (desktop) | 60–65 | Manufactura madura y distribución en BR, pero fricción, precio y cero IA; Space Flex apunta a corregirlo |
| Promob Spaces Flex / 3D Cloud AI | 50 hoy, **creciente** | Nueva, sin complemento de manufactura visible aún, pero con cara y brazos de Cyncly |
| Cabinet Vision / 2020 | 25 en este segmento | Precisión industrial que este público no paga ni usa |
| Coohom/Homestyler | 45 | Preciosos visualmente, cero manufactura; el taller no puede fabricar con ellos |
| CutList Optimizer | 40 | Nesting bueno, nada de diseño/ventas |
| AI-native (Flatma-like) | 35 | Prometen, no entregan manufactura auditable aún |

**La clave no es producto:** cada semana sin un pago válido corrige el puntaje a favor de Cyncly mientras terminan su suite de agentes AI para cocina.

---

## 6. CRITERIO DE LANZAMIENTO

**¿Está Orbin para lanzar?**
- ❌ **NO para lanzamiento público de marketing** (Product Hunt, ads, PR): faltan validación de pago, nesting real, migración 008, prerender SEO.
- ✅ **SÍ para una beta cerrada con cobro:** landing simple Free, invitar por WhatsApp 5–10 marcenarios, checkout Pro activo desde el día uno, y verlos trabajar con un proyecto real.

**Ruta a la meta (6 semanas, ajustada al plan de bloqueadores ya escrito):**

| Semana | Acciones | Dueño |
|---|---|---|
| **S1** | Merge `design/presets-2026` → main (tras verificación B1) · aplicar migración 008 en Supabase · rotar JWT_SECRET/GEMINI key si fueron expuestas · unicidad de promo-codes (B5) · arreglar `/projects/save` · commit de los fixes de la sesión 10-09 | Eduardo |
| **S2** | Beta cerrada con 5–10 marcenarios reales usando el guion P1–P3 de `SALES_FEEDBACK.md`. **Única métrica:** ¿la lista de corte entró en la plancha sin reproceso? · CERO features nuevas | Eduardo + Growth |
| **S3** | Cobrar a los 2–3 que ya obtienen valor (checkout Pro ya cableado) · empaquetar lo existente como "Modo Taller/Fábrica" (Enterprise) | Eduardo |
| **S3+** (paralelo) | Prerender estático (B3) + metadata por página (B4): sin esto Google y los bots de IA ven HTML vacío, el SEO actual paga 0 | Claude |
| **S4** | Publicar 2 artículos long-tail ("software lista de corte MDF", "calculadora de móveis planejados") · sincronización semanal de precios de material | Growth |
| **S5–6** | Nesting 2D v1 (guillotina) · rutas i18n /pt /es /en una vez validado el moat en la beta | Dev |

**Foco único de la quincena: el primer cliente de pago.** Todo lo que no lo sirva está mal priorizado.

**Métricas de lanzamiento sugeridas (ni una más):**
1. **Corte en fábrica:** ≥5 sesiones con lista de corte entrando en plancha sin retrabajo.
2. **Pago validado:** ≥1 suscripción Pro que renueva.
3. **Retención del moat:** el marcenario que más proyectos reales canaliza vía Orbin (vuelta espontánea).
4. **Sesión de co-diseño a prueba de derrapes:** una demo de 20 min al cliente final sin error ni bloqueo.
5. **Uptime del flujo de generación** en producción (95% de éxito de generación ya verificado en QA; sostenerlo con alerts).

---

## 7. CONCLUSIÓN DEL ANALISTA

**En dos frases:**
- **Técnico:** listo para beta cerrada con cobro, pendiente 3 arreglos operativos (migración 008, promo-unicity, `/projects/save`) y 1 carencia competitiva (nesting 2D real) antes de abrir el grifo público.
- **Comercial:** el foso está construido y la ingeniería ya llegó — queda el único trabajo que ningún agente hace por ustedes: que la primera tarjeta de un marcenario pase por Mercado Pago. Ese es su **launch**.

En 2026 Orbin es, por diseño paramétrico + IA, el producto más completo de su segmento en LatAm. La competencia no lo alcanzará copiando features: si pierde esta ventana, será porque Cyncly llegó antes con distribución. Velocidad al primer pago, no refinamiento de producto.

---
*Informe validado sobre el código en HEAD (`closetEngine.js` unificado con `constants.js`, verificado con grep), las certificaciones QA del 09-10 y 10-10, y el panorama competitivo consultado el 2026-10-18. Precios de Cyncly a reconfirmar con distribuidor antes de cualquier pitch.*

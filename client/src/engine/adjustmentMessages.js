/**
 * Orbin AI — Diccionario i18n de OBSERVACIONES Y AJUSTES (specAdjustments)
 * (★ ADITIVO 2026-07-26)
 *
 * Arquitectura idéntica a client/src/engine/pieceNames.js:
 *  - Normalización de idioma (pt-BR → PT, en_US → EN, fallback PT).
 *  - Plantillas por adj.code con interpolación de {placeholders}.
 *  - FALLBACK RUIDOSO/SEGURO: si el código no se reconoce o falta un parámetro,
 *    se devuelve adj.message TAL CUAL para que una observación NUNCA desaparezca del plano.
 *  - La plantilla en ES replica exactamente el texto original en español.
 */
import { MATERIAL } from './constants.js'


const LANG_IDX = { ES: 0, PT: 1, EN: 2 }

export function normLang(lang) {
  const k = String(lang || '').trim().toUpperCase().split(/[-_]/)[0]
  return ['ES', 'PT', 'EN'].includes(k) ? k : 'PT'
}

const ADJUSTMENT_TEMPLATES = {
  NLP_UNIT_INFERRED: [
    '"{field}" recibido como {value} (metros). Se interpretó como {asMM}mm.',
    '"{field}" recebido como {value} (metros). Foi interpretado como {asMM}mm.',
    '"{field}" received as {value} (meters). Interpreted as {asMM}mm.'
  ],
  NLP_VALUE_UNPARSEABLE: [
    'No se pudo interpretar "{raw}" para "{field}". Se ignoró el valor.',
    'Não foi possível interpretar "{raw}" para "{field}". O valor foi ignorado.',
    'Could not interpret "{raw}" for "{field}". Value was ignored.'
  ],
  NLP_VALUE_CLAMPED: [
    '"{field}" solicitado en {requested}mm está fuera del rango fabricable ({lo}–{hi}mm). Se ajustó a {clamped}mm.',
    '"{field}" solicitado em {requested}mm está fora do alcance fabricável ({lo}–{hi}mm). Foi ajustado para {clamped}mm.',
    '"{field}" requested at {requested}mm is outside the manufacturable range ({lo}–{hi}mm). Adjusted to {clamped}mm.'
  ],
  ASSUMED_DEFAULT: [
    'No especificaste {fieldLabel}. Se aplicó el estándar comercial de marcenaria: {assumed}mm. Podés cambiarlo cuando quieras.',
    'Não especificou {fieldLabel}. Aplicou-se o padrão comercial de marcenaria: {assumed}mm. Pode alterar a qualquer momento.',
    'You didn\'t specify {fieldLabel}. Commercial woodwork default was applied: {assumed}mm. You can change it anytime.'
  ],
  // ★ 2026-12-27 (Tarea 6 · A): paridad formulario ↔ IA (server/src/engine/specCompletion.js).
  SPEC_FIELD_NOT_REQUESTED: [
    'No pediste {fieldLabel}: la IA lo había puesto en «{aiValueLabel}». Se aplicó el estándar del formulario: «{appliedLabel}».',
    'Você não pediu {fieldLabel}: a IA tinha colocado «{aiValueLabel}». Foi aplicado o padrão do formulário: «{appliedLabel}».',
    'You did not ask for {fieldLabel}: the AI had set «{aiValueLabel}». The form default was applied: «{appliedLabel}».'
  ],
  SPEC_FIELD_COMPLETED: [
    'No indicaste {fieldLabel}: se completó con el estándar del formulario («{appliedLabel}»).',
    'Você não indicou {fieldLabel}: foi completado com o padrão do formulário («{appliedLabel}»).',
    '{fieldLabel} was not specified: completed with the form default («{appliedLabel}»).'
  ],
  ASSUMED_DEFAULT_DOORS: [
    'Pediste puertas sin indicar cuántas. Con {width}mm de ancho se asignaron {numDoors} hoja(s).',
    'Solicitou portas sem indicar quantas. Com {width}mm de largura foram atribuídas {numDoors} folha(s).',
    'Requested doors without specifying how many. With {width}mm width, {numDoors} door leaf/leaves were assigned.'
  ],
  EDGE_THICKNESS_INVALID: [
    'Espesor de cinta "{value}" no válido (admitido {min}–{max}mm). Se usó {applied}mm.',
    'Espessura de fita "{value}" inválida (permitido {min}–{max}mm). Foi usado {applied}mm.',
    'Edge band thickness "{value}" is not valid (allowed {min}–{max}mm). {applied}mm was used.'
  ],
  NLP_ENUM_INVALID: [
    'Valor "{value}" no válido para "{field}". Valores admitidos: {allowed}. Se usó el default del motor.',
    'Valor "{value}" inválido para "{field}". Valores permitidos: {allowed}. Foi usado o padrão do motor.',
    'Invalid value "{value}" for "{field}". Allowed values: {allowed}. Engine default was used.'
  ],
  DRAWERS_REQUIRE_PEDESTAL: [
    'Se solicitaron {requested} gavetas pero el escritorio es SIMPLE (hasPedestal:false). Las gavetas requieren cajonera/pedestal para fijar las correderas.',
    'Foram solicitadas {requested} gavetas mas a escrivaninha é SIMPLES (hasPedestal:false). As gavetas requerem gaveteiro/pedestal para fixar as corrediças.',
    'Requested {requested} drawers but the desk is SIMPLE (hasPedestal:false). Drawers require a pedestal cabinet to mount slides.'
  ],
  DRAWER_COUNT_REDUCED: [
    'Se solicitaron {requested} gavetas pero solo caben {applied} en la altura interna útil (mínimo 80mm por gaveta + 16mm de corredera). Aumente la altura del módulo o reduzca el pedido.',
    'Foram solicitadas {requested} gavetas mas só cabem {applied} na altura interna útil (mínimo 80mm por gaveta + 16mm de corrediça). Aumente a altura do módulo ou reduza o pedido.',
    'Requested {requested} drawers but only {applied} fit in usable internal height (min 80mm per drawer + 16mm clearance). Increase module height or reduce request.'
  ],
  DRAWER_COUNT_REDUCED_DESK: [
    'Se solicitaron {requested} gavetas pero solo caben {applied} en el pedestal ({drawerZone}mm útiles bajo el travesaño).',
    'Foram solicitadas {requested} gavetas mas só cabem {applied} no gaveteiro ({drawerZone}mm úteis sob a travessa).',
    'Requested {requested} drawers but only {applied} fit in the pedestal ({drawerZone}mm usable space under top rail).'
  ],
  DRAWER_PRIVACY_PANEL: [
    'Travesaño de cierre de {railH}mm pegado al tampo (privacidad); las gavetas se ajustaron a {dh}mm de alto para llenar el pedestal.',
    'Travessa de fecho de {railH}mm junta ao tampo (privacidade); as gavetas foram ajustadas para {dh}mm de altura para preencher o gaveteiro.',
    'Top privacy rail of {railH}mm attached under top panel; drawers were adjusted to {dh}mm height to fill the pedestal.'
  ],
  DRAWER_HEIGHT_ADJUSTED: [
    'Altura de gaveta ajustada de {requested}mm a {applied}mm para que la pila entre en la altura interna útil.',
    'Altura da gaveta ajustada de {requested}mm para {applied}mm para que a pilha caiba na altura interna útil.',
    'Drawer height adjusted from {requested}mm to {applied}mm so the stack fits inside usable internal height.'
  ],
  CAVA_RAIL_RAISED: [
    'La traviesa de respaldo de la cava no puede ser menor a 50mm. Se ajustó de {requested}mm a {applied}mm.',
    'A travessa de respaldo da cava não pode ser menor que 50mm. Foi ajustada de {requested}mm para {applied}mm.',
    'The cava back-support rail cannot be smaller than 50mm. Adjusted from {requested}mm to {applied}mm.'
  ],
  OVEN_NO_ROOM: [
    'No hay altura para un nicho de horno de {niche}mm más repisa y puerta falsa. Aumentá la altura del módulo o reducí el rodapié. Se omitió la puerta falsa.',
    'Não há altura para um nicho de forno de {niche}mm mais prateleira e porta falsa. Aumente a altura do módulo ou reduza o rodapé. A porta falsa foi omitida.',
    'Not enough height for a {niche}mm oven niche plus shelf and false door. Increase the module height or reduce the baseboard. The false door was omitted.'
  ],
  OVEN_NICHE_ASSUMED: [
    'Se asumió un nicho de horno de {assumed}mm libres sobre la repisa estructural. La puerta falsa cubre la zona bajo la repisa. Podés cambiarlo con ovenNicheHeight.',
    'Assumiu-se um nicho de forno de {assumed}mm livres sobre a prateleira estrutural. A porta falsa cobre a zona abaixo da prateleira. Você pode alterar com ovenNicheHeight.',
    'An oven niche of {assumed}mm clear above the structural shelf was assumed. The false door covers the area below the shelf. You can change it with ovenNicheHeight.'
  ],
  OVEN_NICHE_WIDTH: [
    'Ancho libre del nicho: {clearWidth}mm (horno estándar 560–600mm: entra con holgura lateral).',
    'Largura livre do nicho: {clearWidth}mm (forno padrão 560–600mm: entra com folga lateral).',
    'Clear niche width: {clearWidth}mm (standard oven 560–600mm: fits with side clearance).'
  ],
  OVEN_NARROW: [
    'El ancho libre ({clearWidth}mm) es menor que el nicho comercial de 560mm: el horno no entra. Aumentá el ancho del módulo.',
    'A largura livre ({clearWidth}mm) é menor que o nicho comercial de 560mm: o forno não entra. Aumente a largura do módulo.',
    'The clear width ({clearWidth}mm) is below the 560mm commercial niche: the oven will not fit. Increase the module width.'
  ],
  TIE_RAILS_BETWEEN_FRONTS_UNSUPPORTED: [
    'Pediste {count} travesaños entre frentes de gaveta: esa disposición todavía no está soportada. Se generaron los travesaños de amarre superiores (frontal y trasero).',
    'Você pediu {count} travessas entre frentes de gaveta: essa disposição ainda não é suportada. Foram geradas as travessas de amarração superiores (frontal e traseira).',
    'You asked for {count} rails between drawer fronts: that layout is not supported yet. The upper tie rails (front and rear) were generated instead.'
  ],
  NLP_BACK_THICKNESS_ASSUMED: [
    '"{raw}" se interpretó como {value}mm de espesor de fondo (un fondo de {asDepth}mm no es un espesor de panel). Si querías {value} cm de profundidad, indicalo como "profundidad".',
    '"{raw}" foi interpretado como {value}mm de espessura do fundo (um fundo de {asDepth}mm não é espessura de painel). Se queria {value} cm de profundidade, indique como "profundidade".',
    '"{raw}" was interpreted as {value}mm back-panel thickness (a {asDepth}mm back is not a panel thickness). If you meant {value} cm of depth, say "depth".'
  ],
  AEREO_BACK_FORCED_STRUCTURAL: [
    'Fondo de aéreo elevado de {requested}mm a {applied}mm (estructural atornillado): el fondo transmite la carga al riel de pared.',
    'Fundo do aéreo elevado de {requested}mm para {applied}mm (estrutural aparafusado): o fundo transmite a carga ao trilho de parede.',
    'Wall cabinet back panel upgraded from {requested}mm to {applied}mm (screwed structural): back panel transfers weight to wall rail.'
  ],
  BACK_MOUNT_TAMPONAMIENTO_SIN_TAMPONADO: [
    'Fondo «con tamponamiento»: esta opción solo define el montaje del fondo (sobrepuesto) y no agrega paneles. Como el mueble no lleva tamponado, el fondo lleva tapacanto; para cerrar su canto elegí «Tamponado» en los laterales.',
    'Fundo «com tamponamento»: esta opção só define a montagem do fundo (sobreposto) e não adiciona painéis. Como o móvel não leva tamponamento, o fundo leva fita de borda; para fechar a borda escolha «Tamponado» nos laterais.',
    'Back panel «with tamponamento»: this option only sets how the back panel is mounted (overlay) and adds no panels. Since the cabinet has no closing panels, the back panel gets edge banding; to cover its edge choose «Tamponado» on the sides.'
  ],
  NICHE_HEIGHT_ADJUSTED: [
    'Nicho de {requested}mm no deja altura mínima de puerta (150mm): ajustado a {applied}mm.',
    'Nicho de {requested}mm não deixa altura mínima de porta (150mm): ajustado para {applied}mm.',
    'Niche height of {requested}mm leaves insufficient door clearance (min 150mm): adjusted to {applied}mm.'
  ],
  PIECE_EXCEEDS_PLATE: [
    '{count} pieza(s) de {thickness}mm no caben en la chapa {plateW}×{plateH}mm y quedaron FUERA del plan de corte: {pieceList}. Divida el módulo.',
    '{count} peça(s) de {thickness}mm não cabem na chapa {plateW}×{plateH}mm e ficaram FORA do plano de corte: {pieceList}. Divida o módulo.',
    '{count} piece(s) of {thickness}mm do not fit on {plateW}×{plateH}mm plate and were EXCLUDED from cut list: {pieceList}. Split the module.'
  ],
  BACK_PANEL_SPLIT: [
    'El fondo ({pieceList}) no cabe entero en la chapa {plateW}×{plateH}mm: se cortará en 2 partes para unir con regla de MDF. El material ya está contabilizado.',
    'O fundo ({pieceList}) não cabe inteiro na chapa {plateW}×{plateH}mm: será cortado em 2 partes para unir com régua de MDF. O material já está contabilizado.',
    'Back panel ({pieceList}) does not fit whole on {plateW}×{plateH}mm plate: it will be split in 2 parts to join with MDF batten. Material is accounted for.'
  ],
  NLP_VALUE_IMPLAUSIBLE: [
    'El valor "{rawStr}" para "{field}" no es plausible en ningún sistema de unidades (rango: {lo}-{hi}mm).',
    'O valor "{rawStr}" para "{field}" não é plausível em nenhum sistema de unidades (alcance: {lo}-{hi}mm).',
    'Value "{rawStr}" for "{field}" is not plausible in any unit system (range: {lo}-{hi}mm).'
  ],
  NLP_UNIT_AMBIGUOUS: [
    '"{rawStr}" para {field} puede ser {listStr}; se interpretó {chosen}mm (típico para {moduleType}). Confirmá si no es lo que querías.',
    '"{rawStr}" para {field} pode ser {listStr}; interpretou-se {chosen}mm (típico para {moduleType}). Confirme se não é o que pretendia.',
    '"{rawStr}" for {field} could be {listStr}; interpreted as {chosen}mm (typical for {moduleType}). Confirm if this was intended.'
  ],
  
  SEPARATOR_OMITTED: [
    'No hay espacio suficiente para el separador estructural encima de las gavetas.',
    'Não há espaço suficiente para o separador estrutural acima das gavetas.',
    'There is not enough space for the structural separator above the drawers.'
  ],
  // ★ Etapa 0.F 2026-12-06 — uniones opt-in (joineryExtensions.attachJoineryToDespiece)
  JOINERY_TYPE_UNKNOWN: [
    '"{requested}" no es un tipo de unión soportado (mortise_tenon, dovetail). Se dejó el despiece sin uniones.',
    '"{requested}" não é um tipo de união suportado (mortise_tenon, dovetail). O plano de corte ficou sem uniões.',
    '"{requested}" is not a supported joint type (mortise_tenon, dovetail). The cut list was left without joints.'
  ],
  JOINERY_NOT_FABRICABLE: [
    'La pieza {pieceId} no admite {type}: {errors}',
    'A peça {pieceId} não admite {type}: {errors}',
    'Piece {pieceId} cannot take {type}: {errors}'
  ],
  // ★ 2026-12-27 — reemplaza a SHELVES_OMITTED_DRAWERS_FILL (info). Warning visible + frase explícita.
  SHELF_DROPPED_DRAWERS_FULL: [
    'Sin repisa: los {drawers} cajones ocupan toda la altura. Se omitieron {requested} repisa(s) y el separador (no hay vano).',
    'Sem prateleira: as {drawers} gavetas ocupam toda a altura. {requested} prateleira(s) e o separador foram omitidos (não há vão).',
    'No shelf: the {drawers} drawers fill the full height. {requested} shelf(ves) and the separator were omitted (no bay available).'
  ],
  SHELF_DROPPED_DRAWERS_FULL_ONE: [
    'Sin repisa: el cajón ocupa toda la altura. Se omitieron {requested} repisa(s) y el separador (no hay vano).',
    'Sem prateleira: a gaveta ocupa toda a altura. {requested} prateleira(s) e o separador foram omitidos (não há vão).',
    'No shelf: the drawer fills the full height. {requested} shelf(ves) and the separator were omitted (no bay available).'
  ],
  DRAWER_BOX_CLAMPED_TIE_RAIL: [
    'Gaveta {drawer}: la caja se redujo de {requested} a {applied} mm para no chocar con el travesaño de {tieH} mm.',
    'Gaveta {drawer}: a caixa foi reduzida de {requested} para {applied} mm para não bater na travessa de {tieH} mm.',
    'Drawer {drawer}: box height reduced from {requested} to {applied} mm to clear the {tieH} mm tie rail.'
  ],
  // ★ 2026-12-21 — mismo recorte, pero la caja quedó bajo el mínimo útil (belowMin).
  DRAWER_BOX_CLAMPED_TIE_RAIL_LOW: [
    'Gaveta {drawer}: la caja se redujo de {requested} a {applied} mm para no chocar con el travesaño de {tieH} mm. Queda por debajo del mínimo útil de {minFront} mm: revisar la distribución.',
    'Gaveta {drawer}: a caixa foi reduzida de {requested} para {applied} mm para não bater na travessa de {tieH} mm. Fica abaixo do mínimo útil de {minFront} mm: revisar a distribuição.',
    'Drawer {drawer}: box height reduced from {requested} to {applied} mm to clear the {tieH} mm tie rail. It is below the {minFront} mm usable minimum: review the layout.'
  ],
  // ★ T1 2026-12-31 — cajas parejas por módulo: la gaveta contigua topó con el travesaño y todas las
  //   cajas de igual frente se cortan a la misma altura (misma tira de tablero).
  DRAWER_BOX_EQUALIZED: [
    'Gaveta {drawer}: la caja se igualó de {requested} a {applied} mm para que todas las cajas del módulo midan lo mismo (otra gaveta topa con el travesaño de {tieH} mm).',
    'Gaveta {drawer}: a caixa foi igualada de {requested} para {applied} mm para que todas as caixas do módulo tenham a mesma altura (outra gaveta bate na travessa de {tieH} mm).',
    'Drawer {drawer}: box height equalized from {requested} to {applied} mm so every box in the module is cut the same (another drawer meets the {tieH} mm tie rail).'
  ],
  // ★ T3 2026-12-31 — mueble de gavetas sin repisas intermedias: travessas frontales entre los frentes.
  SHELF_REPLACED_BY_DRAWER_RAIL: [
    'Mueble de gavetas: {requested} repisa(s) intermedia(s) pedida(s) se reemplazaron por {rails} travessa(s) frontal(es) de 50 mm entre los frentes de gaveta.',
    'Móvel de gavetas: {requested} prateleira(s) intermediária(s) pedida(s) foi(ram) substituída(s) por {rails} travessa(s) frontal(is) de 50 mm entre as frentes de gaveta.',
    'Drawer unit: {requested} requested middle shelf(ves) replaced by {rails} 50 mm front rail(s) between the drawer fronts.'
  ],
  // ★ 2027-01-02 (Eduardo, revisión de taller del dorado) — fondo de cajón ENCASTRADO EN RANURA por defecto.
  DRAWER_BOTTOM_SLOTTED: [
    'Fondos de cajón encastrados en ranura de {slotWidth} mm de ancho × {slotDepth} mm de profundidad, a {inset} mm del borde inferior de laterales y testeras. Medida del fondo = luz interior + {slotDepth} mm − {clearance} mm por lado, en ambos ejes (espesor {thickness} mm).',
    'Fundos de gaveta encaixados em rasgo de {slotWidth} mm de largura × {slotDepth} mm de profundidade, a {inset} mm da borda inferior de laterais e testeiras. Medida do fundo = vão interno + {slotDepth} mm − {clearance} mm por lado, nos dois eixos (espessura {thickness} mm).',
    'Drawer bottoms are set in a {slotWidth} mm wide × {slotDepth} mm deep groove, {inset} mm from the bottom edge of the sides and ends. Bottom size = inside opening + {slotDepth} mm − {clearance} mm per side, on both axes ({thickness} mm thick).'
  ],
  // El motivo viaja en params.reason → se traduce a {reasonText} en localizeAdjustment (una plantilla por CÓDIGO: contrato i18n).
  DRAWER_BOTTOM_NOT_SLOTTED: [
    'Fondos de cajón a huella completa (clavado/atornillado, sin ranura): {reasonText}.',
    'Fundos de gaveta em toda a pegada (pregado/parafusado, sem rasgo): {reasonText}.',
    'Drawer bottoms at full footprint (nailed/screwed, no groove): {reasonText}.'
  ],
  // ★ 2027-01-02 — travessa frontal de apoyo de la encimera de piedra (no cabe entera / no cabe).
  STONE_FRONT_RAIL_REDUCED: [
    'Encimera de piedra: la travessa frontal de apoyo se redujo de {requested} a {applied} mm de alto porque sobre la caja de la gaveta superior solo quedan {room} mm hasta la piedra. Se sacrificó altura de travessa; las cajas no se tocaron.',
    'Tampo de pedra: a travessa frontal de apoio foi reduzida de {requested} para {applied} mm de altura porque sobre a caixa da gaveta superior restam só {room} mm até a pedra. Sacrificou-se altura da travessa; as caixas não foram alteradas.',
    'Stone countertop: the front support rail was reduced from {requested} to {applied} mm tall because only {room} mm remain above the top drawer box up to the stone. Rail height was sacrificed; the boxes were not changed.'
  ],
  STONE_FRONT_RAIL_OMITTED: [
    'Encimera de piedra: NO se agregó la travessa frontal de apoyo porque sobre la caja de la gaveta superior solo quedan {room} mm (mínimo {min} mm). La piedra apoya sus frentes sobre los frentes de gaveta: reducir la altura de gaveta o usar apoyo de obra.',
    'Tampo de pedra: NÃO foi adicionada a travessa frontal de apoio porque sobre a caixa da gaveta superior restam só {room} mm (mínimo {min} mm). A pedra apoia a frente sobre as frentes de gaveta: reduzir a altura da gaveta ou usar apoio de obra.',
    'Stone countertop: the front support rail was NOT added because only {room} mm remain above the top drawer box (minimum {min} mm). The stone front edge rests on the drawer fronts: reduce the drawer height or provide support on site.'
  ],
  DRAWER_COLUMNS_FROM_DIVIDERS: [
    'Con {dividers} divisor(es) las gavetas se distribuyen en {cols} columnas (una por vano).',
    'Com {dividers} divisor(es) as gavetas são distribuídas em {cols} colunas (uma por vão).',
    'With {dividers} divider(s) the drawers are laid out in {cols} columns (one per bay).'
  ]
}

/**
 * Localiza un mensaje de ajuste/observación (specAdjustments) según el idioma.
 * Si el código no existe o falta algún parámetro, devuelve adj.message intacto.
 */
export function localizeAdjustment(adj, lang) {
  if (!adj || typeof adj !== 'object') return ''
  const fallback = typeof adj.message === 'string' ? adj.message : ''
  const code = adj.code
  if (!code) return fallback

  const L = normLang(lang)
  const idx = LANG_IDX[L]

  // Consolidar parámetros directos y nested
  const p = { ...adj, ...(adj.params || {}) }

  // Extraer pieceList si piezas es un array de objetos/strings
  if (!p.pieceList && Array.isArray(p.pieces)) {
    p.pieceList = p.pieces.map(pc => typeof pc === 'object' ? (pc.id || pc.name) : String(pc)).join(', ')
  }
  if (!p.count && Array.isArray(p.pieces)) {
    p.count = p.pieces.length
  }
  if (!p.plateW) p.plateW = MATERIAL.PLATE_WIDTH
  if (!p.plateH) p.plateH = MATERIAL.PLATE_HEIGHT

  let templateKey = code
  if (code === 'ASSUMED_DEFAULT' && p.field === 'numDoors') {
    templateKey = 'ASSUMED_DEFAULT_DOORS'
  } else if (code === 'DRAWER_COUNT_REDUCED' && p.drawerZone !== undefined) {
    templateKey = 'DRAWER_COUNT_REDUCED_DESK'
  } else if (code === 'SHELF_DROPPED_DRAWERS_FULL' && Number(p.drawers) === 1) {
    templateKey = 'SHELF_DROPPED_DRAWERS_FULL_ONE'
  } else if (code === 'DRAWER_BOX_CLAMPED_TIE_RAIL' && p.belowMin === true) {
    templateKey = 'DRAWER_BOX_CLAMPED_TIE_RAIL_LOW'
  }

  const templates = ADJUSTMENT_TEMPLATES[templateKey]
  if (!templates) return fallback

  const template = templates[idx]
  if (!template) return fallback

  if (code === 'ASSUMED_DEFAULT' && !p.fieldLabel && p.field) {
    const labels = {
      width:  { ES: 'el ancho',        PT: 'a largura',       EN: 'width' },
      height: { ES: 'la altura',       PT: 'a altura',        EN: 'height' },
      depth:  { ES: 'la profundidad',  PT: 'a profundidade',  EN: 'depth' }
    }
    p.fieldLabel = labels[p.field]?.[L] || p.field
  }

  // ★ 2027-01-02 — motivo por el que el fondo de cajón NO va ranurado (params.reason). Motivo desconocido → cae al message.
  if (code === 'DRAWER_BOTTOM_NOT_SLOTTED' && !p.reasonText) {
    const reasons = {
      screwed_15mm: { ES: `el fondo estructural de 15 mm (carga pesada) no entra en la ranura de ${p.slotWidth ?? 7} mm`, PT: `o fundo estrutural de 15 mm (carga pesada) não entra no rasgo de ${p.slotWidth ?? 7} mm`, EN: `the 15 mm structural bottom (heavy load) does not fit a ${p.slotWidth ?? 7} mm groove` },
      thin_side:    { ES: 'el espesor de lateral/testera no deja pared suficiente tras la ranura', PT: 'a espessura de lateral/testeira não deixa parede suficiente atrás do rasgo', EN: 'the side/end thickness leaves too little wall behind the groove' },
      short_box:    { ES: 'la caja es demasiado baja para ranurar sin dejar pared por encima', PT: 'a caixa é baixa demais para rasgar sem deixar parede por cima', EN: 'the box is too low to groove without leaving wall above' },
    }
    if (reasons[p.reason]) p.reasonText = reasons[p.reason][L]
  }

  // ★ Tarea 6 · A: etiquetas legibles para los avisos de completado de especificación.
  if (code === 'SPEC_FIELD_NOT_REQUESTED' || code === 'SPEC_FIELD_COMPLETED') {
    const labels = {
      hasCountertop:      { ES: 'la encimera (travesaños en vez de techo)', PT: 'o tampo (travessas em vez de teto)', EN: 'the countertop (tie rails instead of a top panel)' },
      topTieRails:        { ES: 'travesaños de amarre', PT: 'travessas de amarração', EN: 'top tie rails' },
      tieRailHeight:      { ES: 'el alto de los travesaños', PT: 'a altura das travessas', EN: 'the tie rail height' },
      drawerPrivacyPanel: { ES: 'el travesaño de privacidad', PT: 'a travessa de privacidade', EN: 'the privacy rail' },
      drawerRailHeight:   { ES: 'el alto del travesaño de privacidad', PT: 'a altura da travessa de privacidade', EN: 'the privacy rail height' },
    }
    const yesNo = { ES: ['sí', 'no'], PT: ['sim', 'não'], EN: ['yes', 'no'] }[L]
    const show = (v) => (v === true ? yesNo[0] : v === false ? yesNo[1] : (v === undefined || v === null ? v : String(v)))
    if (!p.fieldLabel) p.fieldLabel = labels[p.field]?.[L] || p.field
    if (p.aiValueLabel === undefined) p.aiValueLabel = show(p.aiValue)
    if (p.appliedLabel === undefined) p.appliedLabel = show(p.applied)
  }

  let missingParam = false
  const result = template.replace(/\{(\w+)\}/g, (match, keyName) => {
    if (p[keyName] !== undefined && p[keyName] !== null) {
      return String(p[keyName])
    }
    missingParam = true
    return match
  })

  if (missingParam) {
    return fallback
  }

  return result
}

export default localizeAdjustment

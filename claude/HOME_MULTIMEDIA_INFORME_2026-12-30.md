---
fecha: 2026-12-30
rama: home-multimedia-real (desde main 24c194d)
push: NO — lo hace Eduardo
modelo: Sonnet 5.5
---
# Home con multimedia real — informe

Regla de la ronda: el home muestra Orbin real funcionando; nada que el producto no haga hoy. Un commit por tarea. Los sueltos de siempre (`claude/evidencia_fase1/_harness/door798.response.json`, modificado; `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`, `_arrancar_*.bat`) quedan fuera de todo commit.

## T1 · Reclamos contra producto

Se recorrió `LandingPage.jsx` completo (hero, problema/solución, 3 huecos de funcionalidades, precios, FAQ, JSON-LD del FAQ) y el SEO que habla del home (`client/index.html`, ruta `/` de `SeoMeta.jsx`). «Evidencia» es lo verificado en el código de esta rama.

| # | Sección | Qué promete (texto / imagen) | ¿Orbin lo hace hoy? | Evidencia | Acción |
|---|---|---|---|---|---|
| 1 | Hero | «qualquer armário em 30 segundos» | Parcial: proyecta, presupuesta y saca lista de corte; los «30 s» no están medidos y «qualquer» excede los tipos del motor | `closetEngine` (tipos acotados); sin medición de tiempos en el repo | **Reescrito**: «Projete, orce e gere a lista de corte do seu armário direto no navegador» |
| 2 | Hero | «O único motor web paramétrico com IA… instantaneamente» | Parcial: motor paramétrico con IA (chat NL en Pro) sí; «único» no verificable; «instantáneo» sin medir | `planCapabilities` (`aiChat` solo Pro) | **Reescrito**: «a partir das medidas, gera a vista 3D, o custo e a lista de corte» |
| 3 | Hero | CTA «Criar meu projeto grátis» → `/register?plan=free` | Sí | ruta `/register` en `main.jsx` | Sin cambio |
| 4 | Hero | CTA «Ver demo em 90 segundos» → `https://youtube.com` | **No**: no existe video (solo el guion `GUION_VIDEO_PROMOCIONAL.md`); el enlace lleva a la portada de YouTube | grep del repo | **Reescrito**: «Ver planos e preços» → ancla `#pricing` (existe). Reversible el día que haya video |
| 5 | Hero | «Usado por marceneiros em São Paulo, Curitiba e Santiago» | Sin evidencia en el repo; lo que hay es beta (6 códigos «Beta Tester») y piloto de taller | `billing.js` (códigos), `FASE4_R4A_REGISTRO_PILOTO.md` | **Reescrito**: «Em fase beta com marcenarias parceiras». **Eduardo:** si las ciudades son ciertas, hay que respaldarlas antes de restaurarlas |
| 6 | Problema 1 | «Promob/KD Max custa R$8.000-20.000/ano e só funciona no Windows» | Cifra y plataforma de terceros sin fuente | — | **Reescrito** (3 idiomas) sin marcas ni cifras: «Muitos softwares de projeto exigem instalação e licenças caras» |
| 7 | Solución 1 | «100% web. Mac, PC ou Celular sem instalar nada» | Sí: SPA en navegador; el visor tiene manejo táctil | `Viewer3D.jsx` (`isTouch`) | Sin cambio |
| 8 | Problema 2 | «Orçamento manual leva 2-3 horas» | Estadística sin fuente | — | **Reescrito**: «Orçar à mão é lento e depende de planilhas» |
| 9 | Solución 2 | «Motor de preços em tempo real» / «precisión de 1mm» (ES/EN) | Parcial: `PricingEngine` calcula desde el despiece y se recalcula al cambiar; «1 mm» es de las medidas, no del precio | `PricingEngine.js`, `App.jsx` (`designTotals`) | **Reescrito**: «calcula o custo a partir do despiece do projeto e atualiza quando ele muda» |
| 10 | Solución 3 | «3D interativo + AR direto no celular do cliente» | Parcial: 3D sí; AR sí (botón «Ver em AR», `model-viewer`, solo celulares compatibles); **«do cliente» no**: no hay enlace público para el cliente | `Viewer3D.jsx` `handleViewInAR`; `/app` es `ProtectedRoute` | **Reescrito**: «em celulares compatíveis, em realidade aumentada» |
| 11 | Hueco 1 (texto) | «Lista de Corte CNC automática… precisão industrial impecável» | Parcial: plano de montaje, lista de corte PDF/CSV (Pro), etiquetas térmicas, BOM y G-code (Industrial) sí; **«impecável» no**: cada exportación lleva «VERSÃO DE TESTE — verificar medidas antes de cortar» | `planCapabilities.js`, `ExportPanel.jsx`, estampa beta | **Reescrito** con lo que sale y en qué plan, más «Versão beta: confira as medidas antes de cortar». Insignia «Exportação CNC» → «Exportações» |
| 12 | Hueco 1 (imagen) | `orbin_day2_cutlist_mockup.png` | Mockup generado, no es la app | — | Se cambia en T3 |
| 13 | Hueco 2 V2 | «Acesso Antecipado · V2» + CTA «Reservar acesso antecipado» | **No hay reserva**: el CTA va a `/register?ea=aidesign-v2` y ningún código lee `ea` | grep `client/src` y `server/src` | **Reescrito**: insignia «Em desenvolvimento · V2», CTA «Testar o motor atual», texto dice que aún no está disponible |
| 14 | Hueco 2 V2 (texto) | «precisão industrial absoluta» | Superlativo sobre algo que no existe | — | **Quitado** |
| 15 | Hueco 2 V2 (imagen) | `orbin_chat_3d_render.png` en gris | Render de promesa | — | Se cambia en T3 (conserva el tratamiento gris) |
| 16 | Hueco 3 (texto) | «Colaboração em tempo real… link seguro com cliente… custo e 3D instantaneamente» | Parcial: existe **sala compartida** (`?room=`, socket.io, evento `state-change` sincroniza los módulos entre conectados); **«seguro» no** (el socket no autentica ni valida token), **«cliente» no** (exige cuenta; sin aprobación) | `App.jsx` (`handleShareRoom`, `initCollaboration`), `server/src/index.js` (`join-room`, `state-change`) | **Reescrito**: «Galeria de modelos verificados e sala compartilhada», con «(com conta)» y «Recurso em beta». Insignia «Real-Time» → «Galeria» |
| 17 | Hueco 3 (imagen) | `orbin_day3_collab_mockup.png` | Mockup; la colaboración no se puede capturar sin 2 sesiones y servidor | — | Se cambia en T3 por la Galería real |
| 18 | Precios | Gratuito: 3 módulos, visor 3D, sin exportación | Sí | `planCapabilities` (`maxModules:3`, exports `false`) | Sin cambio |
| 19 | Precios | Pro R$ 99: ilimitado, PDF/CSV, Chat AI | Sí | `planCapabilities`, `billing.js` (BRL 99) | Sin cambio |
| 20 | Precios | Enterprise R$ 249: todo Pro + etiquetas, CNC, BOM | Sí | `planCapabilities`, `billing.js` (BRL 249) | Sin cambio |
| 21 | Banner | «KIRA2080 … plano Industrial GRÁTIS por 30 dias» | Parcial: el código existe y da Industrial (máx. 10 usos); **no vence a los 30 días** | `billing.js` `PROMO_CODES` | **Reescrito**: «ative o plano Industrial de graça (códigos limitados)». **Eduardo/Céu:** el código está visible en el home público con 10 usos; se agota solo |
| 22 | FAQ | «Orbin substitui o Promob? Sim» | Equivalencia sin evidencia | — | **Reescrito**: alternativa web en beta, no cubre todo |
| 23 | FAQ | «sem instalar» + lista Chrome/Safari/Edge | Sin instalar sí; compatibilidad por navegador no verificada | — | **Reescrito** sin la lista |
| 24 | FAQ | «Geração com IA: acesso antecipado… pronta para CNC» | Ver 13 | — | **Reescrito**: en desarrollo, no disponible; hoy panel de parámetros y chat (Pro) |
| 25 | FAQ | «exportar CSV e G-code para as principais máquinas CNC do mercado» | G-code sí (Industrial); compatibilidad con «las principales máquinas» sin validar | `ExportPanel.jsx` | **Reescrito**: validar en el taller + verificar medidas en beta |
| 26 | FAQ | «colaboração em tempo real… aprovar direto no celular» | **Aprobación no existe** | ver 16 | **Reescrito** como «sala compartilhada», en beta |
| 27 | SEO | `<title>`/og/twitter: «em 30 Segundos»; description: «Substitua o Promob… 30 segundos» | Ver 1 y 22 | — | **Reescrito** en `index.html` y `SeoMeta.jsx` |
| 28 | SEO (JSON-LD) | featureList «Chat com IA Vision», «Colaboracao em tempo real» | La visión está apagada (V2.0, 503); ver 16 | `/api/vision/analyze-space` 503 | **Reescrito**: «Chat com IA (plano Pro)», «Sala compartilhada (beta)» |
| 29 | OG | `og-image.png` | Placeholder (byte a byte igual a `og-image-placeholder.png`) | tamaño idéntico 24 247 B | Se cambia en T3 |

### Cambios de texto (todos en 3 idiomas salvo literales)

`hero_headline`, `hero_sub`, `hero_cta2` (+ `href` → `#pricing`, sin `target=_blank`), `social_proof`, `prob_1_pain`, `prob_2_pain`, `prob_2_sol`, `prob_3_sol`, `featAiGen_badge`, `featAiGen_desc`, `featAiGen_cta`, `feat2_title`, `feat2_desc`, `feat3_title`, `feat3_desc`, `promo_banner`, las 5 FAQ (q/a según el caso), insignias literales «Exportação CNC» → «Exportações» y «Real-Time» → «Galeria»; en `index.html`: `<title>`, description, og:title, twitter:title, JSON-LD (`description`, 2 ítems de `featureList`); en `SeoMeta.jsx` la entrada `/`. Sin cambios de layout, clases ni estructura.

### Hallazgos que NO se tocaron (fuera de alcance)

1. **Plano de montaje:** con material «MDF 18 mm» el encabezado superpone el material sobre «PEÇAS 25» (celda estrecha). Visible al renderizar el PDF del dorado.
2. **BOM PDF:** la línea de descripción desborda el ancho de la página y se corta; precios con «$» en lugar de «R$».
3. `OnboardingWizard.jsx` (post-login): «Seu primeiro projeto em 30 segundos». Misma promesa sin medición.
4. `i18n.js` `welcome_sub`: «Precisão 1mm · CNC-ready» (pantalla de bienvenida de la app).
5. `Orbin_ActionPlan/fixes/dep_components/LandingPage.jsx`: copia histórica con los textos viejos; no entra al build.

## T2 · Capturas reales

Fuente en `claude/evidencia_home/fuente/` (PNG + los 3 PDF reales); lo publicado en `claude/evidencia_home/web/`; receta y mapa de capturas en `claude/evidencia_home/README.md`. Módulo protagonista: dorado 800×720×580 (25 piezas), plan Industrial, UI en PT, sin datos de clientes ni personales.

| Pedido | Captura | Qué muestra |
|---|---|---|
| (a) | `01_diseno_visor3d_dorado.png` | `InputPanel` + `Viewer3D` reales con cotas 800/720/580 |
| (b) | `02_plano_montaje_dorado*` + `02b_lista_corte_tabla_25_piezas.png` | plano de montaje con la bancada de referencia (T7) + tabla de 25 piezas |
| (c) | `03_etiqueta_termica_60x40.png`, `03b_bom_herrajes_hoja1.png` + PDF | etiquetas térmicas y BOM con herrajes |
| (d) | `04_galeria_modelos_verificados.png` | Galería con los 9 modelos verificados que el producto siembra |

Peso web: 28–43 KB por webp (1200×900, 4/3) y 36 KB el OG (1200×630).

**Honestidad de las capturas** (lo que NO es literal):
- El harness monta los componentes reales de la app (esbuild + puppeteer/swiftshader), no la app entera con login; el `UserContext` es un stub con los `PLANS` reales.
- El plano de montaje se recortó sin el encabezado (ver defecto 1: «MDF 18 mm» se pisa con «PEÇAS 25»).
- (c) del home es una composición de la tabla BOM real + una etiqueta térmica real; `home-etiquetas-bom.webp` queda solo como evidencia (no se usa en el home, y no se copió a `client/public`).
- El fixture del dorado lleva `materialId: mdf_18` / `materialName: MDF` como los envía el formulario; los 25 ids de pieza coinciden con el motor.
- La Galería muestra las semillas demo del producto (modo demo), no plantillas de taller.

## T3 · Recambio (antes / después)

| Hueco | Antes | Después |
|---|---|---|
| Visión IA (bloque con flag, hoy no se renderiza) | `orbin_chat_3d_render.png` «Orbin AI Vision» | `home-diseno-visor3d.webp`, alt descriptivo del diseño real |
| 1 · Exportaciones | `orbin_day2_cutlist_mockup.png` | `home-plano-montaje.webp` (plano + bancada + lista de corte de 25 piezas) |
| 2 · V2 en gris | `orbin_chat_3d_render.png` con `opacity-40 grayscale` | `home-diseno-visor3d.webp`, mismo tratamiento gris; alt aclara que es el motor actual y que la IA V2 está en desarrollo |
| 3 · Galería y sala | `orbin_day3_collab_mockup.png` «Colaboracion en tiempo real» | `home-galeria.webp` |
| OG (`og-image.png`) | placeholder (24 247 B, idéntico a `og-image-placeholder.png`) | captura 3D real del dorado, 1200×630 |

Layout intacto: solo cambian `src`, `alt` y se añaden `width`/`height` (1200×900, evitan salto de layout; el contenedor sigue `aspect-[4/3]`).

**Retirados de `client/public/`** (referencias verificadas antes: solo las usaba `LandingPage.jsx`, ya cambiado; `og-image-placeholder.png` y `nanobanana.png` no tenían ninguna referencia fuera de documentos históricos): `orbin_day2_cutlist_mockup.png`, `orbin_day3_collab_mockup.png`, `orbin_chat_3d_render.png`, `og-image-placeholder.png`, `nanobanana.png`. `og-image.png` se mantiene (lo referencian `index.html`, `SeoMeta.jsx` y `scripts/prerender.mjs`).

## Candados nuevos

`client/src/components/homeVerdad.test.mjs` (7 tests): textos prohibidos en LandingPage/SeoMeta `/`/index.html (30 segundos, tiempo real, KD Max, youtube.com, link seguro, aprobación del cliente, acceso anticipado, «principales máquinas», «precisión industrial», 30 días), presencia de `#pricing` y de «Recurso em beta», cada imagen local referenciada existe en `client/public`, los 5 mockups no existen ni se referencian, y ningún alt vuelve a prometer tiempo real.

## Gates

| Gate | Resultado |
|---|---|
| Server `test:ci` | 968 tests · 0 fallan · 0 conocidos |
| Client `npm test` | 317 tests · 317 pass · 0 fail (incluye los 7 nuevos) |
| Candados `formularioTopologia` + `determinismoEdicion` | 13/13 |
| `verify-integrity` | BLINDAJE OK |
| Build client (copia local sin `node_modules` del montaje, `vite build`) | OK; `dist/` lleva los 3 webp y el nuevo `og-image.png` |
| Dorado intacto | `labelsBom.test.mjs` 6/6; no se tocó ni el motor ni el pricing |

## Commits (rama `home-multimedia-real`, sin push)

1. `7ac7c12` T1 · reclamos contra producto (LandingPage, index.html, SeoMeta, este informe)
2. `09b626a` T2 · capturas, fuentes y harness
3. `d6b4710` T3 · recambio de imágenes, OG, retiro de mockups, candados
4. (este informe con T2/T3/gates, commit de cierre)

Fuera de todo commit: `claude/evidencia_fase1/_harness/door798.response.json` (modificado), y lo ya ignorado (`backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`, `_arrancar_*.bat`). El push lo hace Eduardo.

## Para decidir (Eduardo / Céu)
- Ciudades de la prueba social (São Paulo, Curitiba, Santiago): se quitaron por falta de respaldo; restaurar solo con evidencia.
- El código KIRA2080 sigue visible en el banner público (10 usos, sin vencimiento).
- Defectos de PDF (plano/BOM) y textos fuera del home (onboarding, `welcome_sub`): ver T1, no se tocaron.

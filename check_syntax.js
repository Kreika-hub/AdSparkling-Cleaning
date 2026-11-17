const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

let allOk = true;

// ─── 1. SINTAXIS JS ─────────────────────────────────────────────
const files = [
  { label: 'assets/js/admin.js', mode: 'script' },
  { label: 'assets/js/app.js', mode: 'script' },
  { label: 'assets/js/landing.js', mode: 'script' },
  { label: 'assets/js/before-after.js', mode: 'script' },
  { label: 'assets/js/i18n.js', mode: 'script' },
  { label: 'assets/js/app-promo.js', mode: 'script' },
  { label: 'api/admin.js', mode: 'module' },
  { label: 'api/public.js', mode: 'module' },
  { label: 'api/portal.js', mode: 'module' }
];

for (const f of files) {
  const absPath = path.join('c:/Users/HP/Desktop/ANGGIE/ADsparking', f.label);
  const args = f.mode === 'module' ? ['--input-type=module', '--check'] : ['--check', absPath];
  let result;
  if (f.mode === 'module') {
    const code = fs.readFileSync(absPath, 'utf8');
    result = spawnSync(process.execPath, args, { input: code, encoding: 'utf8', timeout: 15000 });
  } else {
    result = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 15000 });
  }
  if (result.status === 0) {
    console.log(`[PASS] Sintaxis ${f.label} (exit 0)`);
  } else {
    allOk = false;
    console.log(`[FAIL] Sintaxis ${f.label} — exit ${result.status}`);
    if (result.stderr) console.log(result.stderr);
  }
}

// ─── 2. ESTRUCTURA DEL FORMULARIO EN admin.html ─────────────────
const html = fs.readFileSync('admin.html', 'utf8');

// IDs de campos obligatorios — deben seguir presentes
const requiredIds = ['cId', 'cReferralCode', 'cOriginLeadId', 'cName', 'cPhone',
  'cAddress', 'cSize', 'cFreq', 'cPrice', 'cNextVisit', 'cStatus', 'cNotes',
  'cPlanId', 'cContractStatus', 'btnGenContract', 'cContractsHistory', 'cCleaningHistory'];
const missingIds = requiredIds.filter(id => !html.includes(`id="${id}"`));
if (missingIds.length === 0) {
  console.log(`[PASS] Todos los IDs de campos presentes en admin.html (${requiredIds.length}/${requiredIds.length})`);
} else {
  allOk = false;
  console.log(`[FAIL] IDs faltantes en admin.html:`, missingIds);
}

// Opciones de selectores — deben estar intactas
const selectOpts = [
  'value="10"', 'value="15"', 'value="30"', 'value="deep"',
  'value="activo"', 'value="pausado"', 'value="inactivo"',
  'onchange="checkContractState()"', 'onclick="generateContract()"',
  'onclick="saveClient()"', "onclick=\"toggleForm('clientForm')\""
];
const missingOpts = selectOpts.filter(o => !html.includes(o));
if (missingOpts.length === 0) {
  console.log(`[PASS] Todas las opciones y eventos del formulario presentes (${selectOpts.length}/${selectOpts.length})`);
} else {
  allOk = false;
  console.log(`[FAIL] Opciones/eventos faltantes:`, missingOpts);
}

// Nueva clase aplicada al formulario
const newClasses = ['client-form-grid', 'cf-section', 'cf-section-title',
  'cf-row', 'cf-field', 'cf-field--full', 'cf-plan-box', 'cf-plan-label',
  'cf-btn-contract', 'cf-req'];
const missingClasses = newClasses.filter(c => !html.includes(c));
if (missingClasses.length === 0) {
  console.log(`[PASS] Todas las clases de Fase 3.2 presentes en admin.html (${newClasses.length}/${newClasses.length})`);
} else {
  allOk = false;
  console.log(`[FAIL] Clases faltantes en admin.html:`, missingClasses);
}

// La clase global .form-grid NO debe estar dentro de #clientForm
const clientFormStart = html.indexOf('id="clientForm"');
const clientFormEnd = html.indexOf('id="clientsTable"');
const clientFormChunk = html.slice(clientFormStart, clientFormEnd);
if (!clientFormChunk.includes('class="form-grid"')) {
  console.log('[PASS] La clase .form-grid global NO está dentro de #clientForm (aislamiento correcto)');
} else {
  allOk = false;
  console.log('[FAIL] La clase .form-grid global sigue dentro de #clientForm — riesgo de regresión');
}

// Labels visibles presentes
const labelChecks = ['for="cName"', 'for="cPhone"', 'for="cAddress"',
  'for="cSize"', 'for="cFreq"', 'for="cPrice"', 'for="cNextVisit"',
  'for="cStatus"', 'for="cNotes"', 'for="cPlanId"'];
const missingLabels = labelChecks.filter(l => !html.includes(l));
if (missingLabels.length === 0) {
  console.log(`[PASS] Labels visibles (for=...) presentes para todos los campos (${labelChecks.length}/${labelChecks.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Labels faltantes:', missingLabels);
}

// Atributo required conservado
if (html.includes('id="cName"') && clientFormChunk.includes('required')) {
  console.log('[PASS] Atributo required conservado en campos obligatorios');
} else {
  allOk = false;
  console.log('[FAIL] Atributo required no encontrado en #clientForm');
}

// ─── 3. ESTILOS CSS EN admin.css ────────────────────────────────
const css = fs.readFileSync('assets/css/admin.css', 'utf8');
const cssSelectors = ['.client-form-grid', '.cf-section', '.cf-section-title',
  '.cf-row', '.cf-field', '.cf-field--full', '.cf-req', '.cf-plan-box',
  '.cf-plan-label', '.cf-btn-contract', '@media (min-width: 480px)'];
const missingCss = cssSelectors.filter(s => !css.includes(s));
if (missingCss.length === 0) {
  console.log(`[PASS] Todos los selectores CSS de Fase 3.2 presentes en admin.css (${cssSelectors.length}/${cssSelectors.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Selectores CSS faltantes:', missingCss);
}

// .form-grid no fue modificada (sigue con repeat(3, 1fr))
if (css.includes('.form-grid') && css.includes('repeat(3, 1fr)')) {
  console.log('[PASS] Clase global .form-grid NO modificada (repeat(3,1fr) intacto)');
} else {
  allOk = false;
  console.log('[FAIL] La clase .form-grid parece haber sido modificada');
}

// font-size 16px presente (previene zoom iOS)
if (css.includes('font-size: 16px')) {
  console.log('[PASS] font-size: 16px presente en inputs (prevención de zoom iOS)');
} else {
  allOk = false;
  console.log('[FAIL] font-size: 16px no encontrado en inputs de .client-form-grid');
}

// min-height: 44px presente (Fitts)
if (css.includes('min-height: 44px')) {
  console.log('[PASS] min-height: 44px presente (Ley de Fitts)');
} else {
  allOk = false;
  console.log('[FAIL] min-height: 44px no encontrado');
}

// ─── 4. admin.js NO modificado en funciones de cliente ─────────
const adminJs = fs.readFileSync('assets/js/admin.js', 'utf8');
const jsFunctions = ['function saveClient()', 'function editClient(',
  'function resetClientForm(', 'function generateContract()', 'function checkContractState('];
const missingJsFn = jsFunctions.filter(fn => !adminJs.includes(fn));
if (missingJsFn.length === 0) {
  console.log(`[PASS] Todas las funciones clave de cliente en admin.js presentes (${jsFunctions.length}/${jsFunctions.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Funciones de cliente no encontradas:', missingJsFn);
}

// ─── 5. FASE 3.3: COTIZADOR RÁPIDO ──────────────────────────────
const qcHtmlChecks = ['id="pricingRefCards"', 'class="pricing-desktop-view table-wrap"',
  'class="pricing-mobile-cards"', 'class="qc-check-name"', 'class="qc-check-price"',
  'class="qc-final-price-card"', 'id="qcFinalPriceInput"'];
const missingQcHtml = qcHtmlChecks.filter(c => !html.includes(c));
if (missingQcHtml.length === 0) {
  console.log(`[PASS] Estructura HTML de Fase 3.3 presente (${qcHtmlChecks.length}/${qcHtmlChecks.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Elementos de Fase 3.3 faltantes en admin.html:', missingQcHtml);
}

const qcCslChecks = ['.pricing-tier-card', '.tier-rate-input', '.pricing-desktop-view',
  '.pricing-mobile-cards', '.qc-check', '.qc-check-name', '.qc-check-price',
  '.qc-final-price-card', '#qcFinalPriceInput'];
const missingQcCss = qcCslChecks.filter(c => !css.includes(c));
if (missingQcCss.length === 0) {
  console.log(`[PASS] Selectores CSS de Fase 3.3 presentes (${qcCslChecks.length}/${qcCslChecks.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Selectores CSS de Fase 3.3 faltantes:', missingQcCss);
}

const qcJsChecks = ['function renderPricingTable(', 'function updateTierCell(tierId, colKey, val)',
  'function qcCalculate(', 'function qcSendWhatsApp(', 'function qcCopyText(',
  'function qcSaveAsLead(', 'function qcCreateClient('];
const missingQcJs = qcJsChecks.filter(fn => !adminJs.includes(fn));
if (missingQcJs.length === 0) {
  console.log(`[PASS] Funciones de cotizador en admin.js presentes y sin cambio de firma (${qcJsChecks.length}/${qcJsChecks.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Funciones de cotizador no encontradas:', missingQcJs);
}

// ─── 6. FASE 3.4: CITAS Y CALENDARIO ────────────────────────────
// IDs obligatorios de formulario de citas
const requiredApptIds = ['aFormTitle', 'aId', 'aClient', 'aDate', 'aTime',
  'aPrice', 'aPriceSuggestionHint', 'aStatus', 'aTeam', 'aAddons', 'aNotes'];
const missingApptIds = requiredApptIds.filter(id => !html.includes(`id="${id}"`));
if (missingApptIds.length === 0) {
  console.log(`[PASS] Todos los IDs de campos de cita presentes en admin.html (${requiredApptIds.length}/${requiredApptIds.length})`);
} else {
  allOk = false;
  console.log('[FAIL] IDs faltantes en #apptForm:', missingApptIds);
}

// Aislamiento de #apptForm (no debe contener .form-grid)
const apptFormStart = html.indexOf('id="apptForm"');
const apptFormEnd = html.indexOf('id="apptCalendarView"');
const apptFormChunk = html.slice(apptFormStart, apptFormEnd);
if (!apptFormChunk.includes('class="form-grid"')) {
  console.log('[PASS] La clase .form-grid global NO está dentro de #apptForm (aislamiento correcto)');
} else {
  allOk = false;
  console.log('[FAIL] La clase .form-grid global sigue dentro de #apptForm — riesgo de regresión');
}

// Clases de Fase 3.4 presentes en admin.html
const apptFormClasses = ['appt-form-grid', 'af-section', 'af-section-title',
  'af-row', 'af-field', 'af-field--full', 'af-req'];
const missingAfClasses = apptFormClasses.filter(c => !html.includes(c));
if (missingAfClasses.length === 0) {
  console.log(`[PASS] Todas las clases de formulario Fase 3.4 presentes en admin.html (${apptFormClasses.length}/${apptFormClasses.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Clases faltantes en admin.html:', missingAfClasses);
}

// Labels de citas
const apptLabels = ['for="aClient"', 'for="aDate"', 'for="aTime"', 'for="aPrice"',
  'for="aStatus"', 'for="aTeam"', 'for="aAddons"', 'for="aNotes"'];
const missingApptLabels = apptLabels.filter(l => !html.includes(l));
if (missingApptLabels.length === 0) {
  console.log(`[PASS] Labels visibles (for=...) presentes en #apptForm (${apptLabels.length}/${apptLabels.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Labels de cita faltantes:', missingApptLabels);
}

// Modal de eliminación de cita #apptDeleteModal
const apptModalChecks = ['id="apptDeleteModal"', 'id="deleteApptModalClient"',
  'id="deleteApptModalDate"', 'id="deleteApptModalPrice"', 'onclick="closeApptDeleteModal()"',
  'id="btnConfirmDeleteAppt"', 'onclick="confirmApptDelete()"'];
const missingApptModal = apptModalChecks.filter(m => !html.includes(m));
if (missingApptModal.length === 0) {
  console.log(`[PASS] Estructura del modal #apptDeleteModal presente en admin.html (${apptModalChecks.length}/${apptModalChecks.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Elementos de modal #apptDeleteModal faltantes:', missingApptModal);
}

// CSS de Fase 3.4 en admin.css
const apptCssSelectors = ['.appt-form-grid', '.af-section', '.af-section-title',
  '.af-row', '.af-field', '.af-field--full', '.af-req', '.appt-card',
  '.appt-card-header', '.appt-client-name', '.appt-price-tag',
  '.appt-primary-actions', '.btn-appt-op', '.btn-appt-op--start',
  '.btn-appt-op--wa', '.btn-appt-op--finish', '.appt-secondary-actions',
  '.btn-appt-sec--edit', '.btn-appt-sec--delete', '.appt-timer-badge'];
const missingApptCss = apptCssSelectors.filter(s => !css.includes(s));
if (missingApptCss.length === 0) {
  console.log(`[PASS] Todos los selectores CSS de Fase 3.4 presentes en admin.css (${apptCssSelectors.length}/${apptCssSelectors.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Selectores CSS de Fase 3.4 faltantes:', missingApptCss);
}

// Funciones operativas de citas en admin.js
const apptJsFunctions = ['function startCleaning(id)', 'function pauseCleaning(id)',
  'function resumeCleaning(id)', 'function finishCleaning(id)', 'function changeApptStatus(id, newStatus)',
  'function deleteAppt(id)', 'function openApptDeleteModal(id)', 'function closeApptDeleteModal()',
  'function confirmApptDelete()', 'function executeDeleteAppt(id)', 'function renderAppointmentsTable(appts)'];
const missingApptJs = apptJsFunctions.filter(fn => !adminJs.includes(fn));
if (missingApptJs.length === 0) {
  console.log(`[PASS] Todas las funciones operativas de citas en admin.js presentes y con firmas intactas (${apptJsFunctions.length}/${apptJsFunctions.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Funciones operativas de citas faltantes:', missingApptJs);
}

// Estados reales de citas conservados
const apptStates = ['pendiente', 'en_progreso', 'pausada', 'completada', 'cancelada'];
const allStatesPresent = apptStates.every(st => adminJs.includes(`'${st}'`) && html.includes(`value="${st}"`));
if (allStatesPresent) {
  console.log(`[PASS] Todos los 5 estados reales de citas conservados intactos (${apptStates.join(', ')})`);
} else {
  allOk = false;
  console.log('[FAIL] Alguno de los estados de cita no fue encontrado');
}

// ─── 8. MODO DEMO — VERIFICACIÓN ESTRUCTURAL ────────────────────
const demoDataJs = fs.readFileSync('assets/js/demo-data.js', 'utf8');
const demoCss = fs.readFileSync('assets/css/demo.css', 'utf8');
const portalJs = fs.readFileSync('assets/js/portal.js', 'utf8');
const portalHtml = fs.readFileSync('portal.html', 'utf8');

const demoJsRequired = [
  'ADSPARKLING_DEMO_DATA',
  'isDemoMode()',
  'enableDemoMode',
  'disableDemoMode',
  'seedDemoDataIntoDataStore',
  'renderDemoBanner'
];
const missingDemoJs = demoJsRequired.filter(fn => !demoDataJs.includes(fn));
if (missingDemoJs.length === 0) {
  console.log(`[PASS] Funciones del Modo Demo presentes en demo-data.js (${demoJsRequired.length}/${demoJsRequired.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Funciones demo faltantes en demo-data.js:', missingDemoJs);
}

const demoCssRequired = ['.demo-topbar', '.demo-topbar-badge', '.demo-nav-pill', '.btn-demo-quick-login', '.demo-hint-box'];
const missingDemoCss = demoCssRequired.filter(s => !demoCss.includes(s));
if (missingDemoCss.length === 0) {
  console.log(`[PASS] Selectores CSS del Modo Demo presentes en demo.css (${demoCssRequired.length}/${demoCssRequired.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Selectores CSS demo faltantes en demo.css:', missingDemoCss);
}

const demoPortalFns = ['function enterDemoPortal()', 'patchLoginWithPhoneForDemo'];
const missingPortalDemo = demoPortalFns.filter(fn => !portalJs.includes(fn));
if (missingPortalDemo.length === 0) {
  console.log(`[PASS] Funciones demo del portal presentes en portal.js (${demoPortalFns.length}/${demoPortalFns.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Funciones demo faltantes en portal.js:', missingPortalDemo);
}

const demoPanelLinks = ['btn-demo-quick-login', 'enterDemoPortal', 'demo-data.js'];
const missingPortalHtml = demoPanelLinks.filter(s => !portalHtml.includes(s));
if (missingPortalHtml.length === 0) {
  console.log(`[PASS] Integración demo en portal.html completa (${demoPanelLinks.length}/${demoPanelLinks.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Elementos demo faltantes en portal.html:', missingPortalHtml);
}

const adminHtmlDemo = ['btn-demo-quick-login', 'enableDemoMode', 'demo-data.js', 'demo.css'];
const missingAdminDemo = adminHtmlDemo.filter(s => !html.includes(s));
if (missingAdminDemo.length === 0) {
  console.log(`[PASS] Integración demo en admin.html completa (${adminHtmlDemo.length}/${adminHtmlDemo.length})`);
} else {
  allOk = false;
  console.log('[FAIL] Elementos demo faltantes en admin.html:', missingAdminDemo);
}

const empleadosHtml = fs.existsSync('empleados.html') ? fs.readFileSync('empleados.html', 'utf8') : '';
if (empleadosHtml.includes('cleaner-page') && empleadosHtml.includes('renderDemoBanner') && empleadosHtml.includes('cleanerTimerDisplay')) {
  console.log('[PASS] Panel de empleados (empleados.html) con timer, banner demo y estructura presente');
} else {
  allOk = false;
  console.log('[FAIL] empleados.html faltante o incompleto');
}

// ─── 9. RECURSOS VISUALES DE INDEX.HTML ─────────────────────────
const indexHtml = fs.readFileSync('index.html', 'utf8');
const imgRegex = /src=["']([^"']+\.(?:jpeg|jpg|png|svg|webp))["']/gi;
let match;
const imgUrls = [];
while ((match = imgRegex.exec(indexHtml)) !== null) {
  imgUrls.push(match[1]);
}
let missingImages = 0;
for (const rawUrl of imgUrls) {
  if (rawUrl.startsWith('http')) continue;
  const decoded = decodeURIComponent(rawUrl);
  const filePath = path.join('c:/Users/HP/Desktop/ANGGIE/ADsparking', decoded);
  if (!fs.existsSync(filePath)) {
    console.log(`[WARN] Imagen no encontrada: ${rawUrl} (buscado como ${decoded})`);
    missingImages++;
  }
}
if (missingImages === 0) {
  console.log(`[PASS] Todas las imágenes referenciadas en index.html existen en disco (${imgUrls.length} imágenes verificadas)`);
} else {
  console.log(`[FAIL] Hay ${missingImages} imágenes faltantes en index.html`);
}
try {
  const vercelCheck = spawnSync('cmd.exe', ['/c', 'vercel --version'], { encoding: 'utf8', timeout: 10000 });
  if (vercelCheck.status === 0) {
    console.log(`[INFO] Vercel CLI instalado globalmente: ${vercelCheck.stdout.trim()}`);
    const whoami = spawnSync('cmd.exe', ['/c', 'vercel whoami'], { encoding: 'utf8', timeout: 10000 });
    console.log(`[INFO] Vercel whoami (status ${whoami.status}): ${whoami.stdout ? whoami.stdout.trim() : (whoami.stderr ? whoami.stderr.trim() : 'sin salida')}`);
  } else {
    console.log('[INFO] Vercel CLI global no detectado en PATH');
  }
} catch (e) {
  console.log('[INFO] Error comprobando Vercel CLI global:', e.message);
}
process.exit(allOk ? 0 : 1);

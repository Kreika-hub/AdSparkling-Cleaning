/* ============================================
   ADMIN PANEL — Ad Sparkling Cleaning
   Autenticación Serverless y Sincronización
   ============================================ */

let adminToken = sessionStorage.getItem('admin_token') || null;

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ============================================
// SISTEMA UNIFICADO DE PRECIOS EN PIES CUADRADOS (SQFT)
// Fuente única de verdad para Cotizador, Leads, Ajustes y Clientes
// ============================================
const DEFAULT_CONFIG_PRICING = {
  schemaVersion: 2,
  minVisit: 150,
  generalAdjustmentPercent: 0,
  tiers: [
    { id: 1, minSqft: 0, maxSqft: 1800, label: 'Hasta 1,800 sqft', biweekly: 150, monthly: 180, deep: 265 },
    { id: 2, minSqft: 1801, maxSqft: 2300, label: '1,801 – 2,300 sqft', biweekly: 170, monthly: 205, deep: 300 },
    { id: 3, minSqft: 2301, maxSqft: 2800, label: '2,301 – 2,800 sqft', biweekly: 195, monthly: 235, deep: 340 },
    { id: 4, minSqft: 2801, maxSqft: 3300, label: '2,801 – 3,300 sqft', biweekly: 220, monthly: 265, deep: 385 },
    { id: 5, minSqft: 3301, maxSqft: 3800, label: '3,301 – 3,800 sqft', biweekly: 240, monthly: 290, deep: 420 }
  ],
  extras: {
    oven: 40,
    fridge: 40,
    blindsPerUnit: 10
  },
  hourlyRates: {
    extraLaundry: 30,
    emptyMove: 50,
    postConstructionPerPerson: 60
  },
  surcharges: {
    overdue30Days: 30,
    miamiDade: 0,
    broward: 0,
    palmBeach: 40,
    otherCountyFL: 60
  },
  team: {
    chargeClientPerHour: 60,
    helperPayPerHour: 18
  }
};

function roundToNearest5(val) {
  return Math.round(val / 5) * 5;
}

function getAdjustedPrice(basePrice, adjPercent) {
  if (!basePrice || typeof basePrice !== 'number') return 0;
  if (!adjPercent || adjPercent === 0) return basePrice;
  return roundToNearest5(basePrice * (1 + (adjPercent / 100)));
}

function getPricingConfig() {
  try {
    const raw = localStorage.getItem('adsparkling_unified_pricing');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.schemaVersion === 2 && Array.isArray(parsed.tiers) && parsed.tiers.length === 5) {
        return parsed;
      }
    }
  } catch(e) {}
  const fresh = JSON.parse(JSON.stringify(DEFAULT_CONFIG_PRICING));
  savePricingConfig(fresh);
  return fresh;
}

function savePricingConfig(cfg) {
  try {
    cfg.schemaVersion = 2;
    localStorage.setItem('adsparkling_unified_pricing', JSON.stringify(cfg));
  } catch(e) {}
}

let CONFIG_PRICING = getPricingConfig();

function getSuggestedPrice(sqft, frequency) {
  const sqftNum = parseInt(sqft, 10) || 0;
  if (sqftNum <= 0) return null;
  if (sqftNum > 3800) return null; // Más de 3,800 sqft: cotizar manualmente

  const cfg = getPricingConfig();
  const tier = cfg.tiers.find(t => sqftNum <= t.maxSqft);
  if (!tier) return null;

  const adj = cfg.generalAdjustmentPercent || 0;
  const minVisit = Math.max(150, getAdjustedPrice(cfg.minVisit || 150, adj));

  let basePrice = 0;
  const f = String(frequency || '').toLowerCase().trim();
  if (f === '30' || f === 'monthly' || f === 'mensual') {
    basePrice = getAdjustedPrice(tier.monthly, adj);
  } else if (f === 'deep' || f === 'once' || f === 'profunda' || f === 'primera' || f === 'move') {
    basePrice = getAdjustedPrice(tier.deep, adj);
  } else {
    // 10, 15, biweekly, quincenal, default
    basePrice = getAdjustedPrice(tier.biweekly, adj);
  }

  return Math.max(150, minVisit, basePrice);
}

function sqftToM2(sqft) {
  return Math.round(sqft / 10.764);
}
function m2ToSqft(m2) {
  return Math.round(m2 * 10.764);
}

// ============================================
// SISTEMA DE TOASTS (Notificaciones Nativas)
// ============================================
function showToast(msg, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : '⚠️';
  toast.innerHTML = `<span>${icon}</span> <span>${msg}</span>`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => { toast.remove(); }, 300);
  }, 3000);
}

function showSyncToast(res, entityLabel = 'Registro', actionLabel = 'guardado') {
  if (!res) return;
  if (res.cloudSuccess && res.localSuccess) {
    showToast(`${entityLabel} ${actionLabel} con éxito ✅`);
  } else if (res.cloudSuccess && !res.localSuccess) {
    showToast(`${entityLabel} ${actionLabel} en Supabase, pero falló el almacenamiento local ⚠️`, 'warning');
  } else if (!res.cloudSuccess && res.localSuccess) {
    showToast(`${entityLabel} ${actionLabel} localmente. No confirmado en la nube: ${res.error || 'Sin conexión'}`, 'warning');
  } else {
    showToast(`Error: No se pudo ${actionLabel} ${entityLabel} (falló en la nube y localmente) ❌`, 'danger');
  }
}

function showDeleteSyncToast(res, entityLabel = 'Registro') {
  if (!res) return;
  if (res.cloudSuccess && res.localSuccess) {
    showToast(`${entityLabel} eliminado con éxito ✅`);
  } else if (res.cloudSuccess && !res.localSuccess) {
    showToast(`${entityLabel} eliminado en Supabase, pero falló el almacenamiento local ⚠️`, 'warning');
  } else if (!res.cloudSuccess && res.localSuccess) {
    showToast(`${entityLabel} eliminado localmente. No confirmado en la nube: ${res.error || 'Sin conexión'}`, 'warning');
  } else {
    showToast(`Error: No se pudo eliminar ${entityLabel} (falló en la nube y localmente) ❌`, 'danger');
  }
}

// ============================================
// DATASTORE (PERSISTENCIA LOCAL & CLOUD SYNC)
// ============================================
const DEMO_IDS = new Set([
  'c-101', 'c-102', 'c-103', 'c-104',
  'a-201', 'a-202', 'a-203', 'a-204',
  'e-301', 'e-302', 'e-303',
  'l-401', 'l-402',
  'rev-501', 'rev-502'
]);

const DataStore = {
  KEYS: {
    LEADS: 'adsparkling_leads',
    CLIENTS: 'adsparkling_clients',
    APPTS: 'adsparkling_appointments',
    EXPENSES: 'adsparkling_expenses',
    REVIEWS: 'adsparkling_reviews',
    PLANS: 'adsparkling_plans',
    CONTRACTS: 'adsparkling_contracts',
    TEAM: 'adsparkling_team',
    ASSIGNMENTS: 'adsparkling_assignments',
    GLOBAL_EXTRAS: 'adsparkling_global_extras',
    QUOTE_SNAPSHOTS: 'adsparkling_quote_snapshots',
    PENDING_DELETIONS: 'adsparkling_pending_deletions',
    QUARANTINE_PREFIX: 'adsparkling_quarantine_'
  },

  generateUUID() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  },

  async init() {
    this.purgeDemoDataOnce();
    this.seedInitialData();
  },

  purgeDemoDataOnce() {
    try {
      if (localStorage.getItem('adsparkling_demo_purged')) return;
      const demoKeys = [
        this.KEYS.CLIENTS,
        this.KEYS.APPTS,
        this.KEYS.EXPENSES,
        this.KEYS.LEADS,
        this.KEYS.REVIEWS
      ];
      demoKeys.forEach(k => {
        const raw = localStorage.getItem(k);
        if (raw) {
          try {
            const list = JSON.parse(raw);
            if (Array.isArray(list)) {
              const cleaned = list.filter(item => !item || !DEMO_IDS.has(item.id));
              localStorage.setItem(k, JSON.stringify(cleaned));
            }
          } catch(e) {}
        }
      });
      localStorage.setItem('adsparkling_demo_purged', 'true');
    } catch(e) {
      console.warn('Error purging demo data:', e);
    }
  },

  cleanItemForCloud(item) {
    if (!item || typeof item !== 'object') return item;
    const clean = { ...item };
    delete clean._pendingSync;
    delete clean._localRev;
    delete clean.clients;
    return clean;
  },

  cleanPayloadForCloud(payload) {
    if (!payload) return payload;
    if (Array.isArray(payload)) {
      return payload.map(item => this.cleanItemForCloud(item));
    }
    if (typeof payload === 'object') {
      if (payload.data && typeof payload.data === 'object') {
        return {
          ...payload,
          data: this.cleanItemForCloud(payload.data)
        };
      }
      return this.cleanItemForCloud(payload);
    }
    return payload;
  },

  // COLA SECUENCIAL POR REGISTRO (Garantiza FIFO por tabla + ID sin bloquear otros registros)
  _recordQueues: new Map(),
  _activeDeletions: new Set(),

  enqueueRecordOperation(table, id, asyncOp) {
    if (!table || id === undefined || id === null) {
      return asyncOp();
    }
    const key = `${table}:${String(id)}`;
    const currentPromise = this._recordQueues.get(key) || Promise.resolve();

    const nextPromise = currentPromise
      .catch(() => {}) // Un fallo previo no bloquea permanentemente la cola
      .then(async () => {
        return await asyncOp();
      });

    this._recordQueues.set(key, nextPromise);

    const cleanup = () => {
      if (this._recordQueues.get(key) === nextPromise) {
        this._recordQueues.delete(key);
      }
    };
    nextPromise.then(cleanup, cleanup);

    return nextPromise;
  },

  // COLA DE ELIMINACIONES PENDIENTES (Tombstones persistentes)
  getPendingDeletions() {
    try {
      return JSON.parse(localStorage.getItem(this.KEYS.PENDING_DELETIONS)) || [];
    } catch {
      return [];
    }
  },

  setPendingDeletions(list) {
    try {
      localStorage.setItem(this.KEYS.PENDING_DELETIONS, JSON.stringify(list || []));
      return { success: true };
    } catch (e) {
      console.error('[DataStore] Error guardando cola de eliminaciones:', e);
      return { success: false, error: e.message };
    }
  },

  addPendingDeletion(table, id) {
    if (!table || !id) return;
    const queue = this.getPendingDeletions();
    const exists = queue.some(item => item.table === table && String(item.id) === String(id));
    if (!exists) {
      queue.push({
        table,
        id: String(id),
        timestamp: new Date().toISOString()
      });
      this.setPendingDeletions(queue);
      console.warn(`[Sync] Registrada eliminación pendiente para ${table} id=${id}`);
    }
  },

  removePendingDeletion(table, id) {
    if (!table || !id) return;
    const key = `${table}:${String(id)}`;
    // Si hay una eliminación activa en curso para este registro, no interferir
    if (this._activeDeletions && this._activeDeletions.has(key)) {
      console.warn(`[Sync] Omitiendo removePendingDeletion para ${key} porque tiene eliminación activa en curso.`);
      return;
    }
    const queue = this.getPendingDeletions().filter(
      item => !(item.table === table && String(item.id) === String(id))
    );
    this.setPendingDeletions(queue);
  },

  async processPendingDeletions() {
    if (!adminToken) return;
    const queueSnapshot = this.getPendingDeletions();
    if (!queueSnapshot.length) return;

    this._activeDeletions = this._activeDeletions || new Set();
    const confirmedDeleted = [];

    for (const item of queueSnapshot) {
      const itemKey = `${item.table}:${String(item.id)}`;
      this._activeDeletions.add(itemKey);
      try {
        const res = await this.enqueueRecordOperation(item.table, item.id, async () => {
          return await this.cloudQuery(item.table, 'delete', { id: item.id });
        });
        if (res && !res.error) {
          console.log(`[Sync] Eliminación pendiente confirmada en Supabase: ${item.table} id=${item.id}`);
          confirmedDeleted.push(item);
        } else {
          console.warn(`[Sync] Falló confirmación en Supabase para eliminación pendiente ${item.table} id=${item.id}:`, res?.error);
        }
      } catch (e) {
        console.warn(`[Sync] Excepción al procesar eliminación pendiente:`, e);
      } finally {
        this._activeDeletions.delete(itemKey);
      }
    }

    if (confirmedDeleted.length > 0) {
      // Re-leer la cola más reciente de localStorage para no sobreescribir nuevos tombstones
      // que hayan ingresado mientras se ejecutaba el bucle asíncrono
      const latestQueue = this.getPendingDeletions();
      const confirmedSet = new Set(confirmedDeleted.map(i => `${i.table}:${String(i.id)}`));
      const remainingQueue = latestQueue.filter(i => !confirmedSet.has(`${i.table}:${String(i.id)}`));
      this.setPendingDeletions(remainingQueue);
    }
  },

  // REGISTROS ANTIGUOS HUÉRFANOS (Cuarentena y Recuperación Segura)
  getQuarantinedRecords(table) {
    try {
      return JSON.parse(localStorage.getItem(this.KEYS.QUARANTINE_PREFIX + table)) || [];
    } catch {
      return [];
    }
  },

  archiveOrphans(table, orphans) {
    if (!orphans || !orphans.length) return;
    try {
      const key = this.KEYS.QUARANTINE_PREFIX + table;
      const existing = this.getQuarantinedRecords(table);
      const existingIds = new Set(existing.map(o => String(o.id)));
      const now = new Date().toISOString();

      let addedCount = 0;
      orphans.forEach(item => {
        if (item && item.id && !existingIds.has(String(item.id))) {
          existing.push({
            ...item,
            _archivedAt: now,
            _archiveReason: 'orphan_absent_from_cloud'
          });
          existingIds.add(String(item.id));
          addedCount++;
        }
      });
      if (addedCount > 0) {
        localStorage.setItem(key, JSON.stringify(existing));
        console.info(`[Sync] Se archivaron ${addedCount} registros antiguos de '${table}' en cuarentena sin borrarlos.`);
      }
    } catch (e) {
      console.error(`[DataStore] Error archivando registros huérfanos de '${table}':`, e);
    }
  },

  restoreQuarantinedRecord(table, id) {
    const quarantined = this.getQuarantinedRecords(table);
    const idx = quarantined.findIndex(item => String(item.id) === String(id));
    if (idx === -1) {
      return { success: false, error: 'Registro no encontrado en cuarentena' };
    }
    const [record] = quarantined.splice(idx, 1);
    try {
      localStorage.setItem(this.KEYS.QUARANTINE_PREFIX + table, JSON.stringify(quarantined));
    } catch (e) {}

    delete record._archivedAt;
    delete record._archiveReason;
    record._pendingSync = true;
    record._localRev = (record._localRev || 0) + 1;

    const tableConfigMap = {
      leads: this.KEYS.LEADS,
      clients: this.KEYS.CLIENTS,
      appointments: this.KEYS.APPTS,
      expenses: this.KEYS.EXPENSES,
      reviews: this.KEYS.REVIEWS,
      plans: this.KEYS.PLANS,
      contracts: this.KEYS.CONTRACTS,
      team_members: this.KEYS.TEAM
    };
    const listKey = tableConfigMap[table];
    if (listKey) {
      const list = this.getList(listKey);
      list.unshift(record);
      this.setList(listKey, list);
    }
    return { success: true, data: record };
  },

  async cloudQuery(table, method, payload = null) {
    if (window.isDemoMode && window.isDemoMode()) {
      return { success: true, isDemo: true, data: [] };
    }
    if (!adminToken) return { error: 'No hay token de sesión activa' };
    try {
      const sanitizedPayload = this.cleanPayloadForCloud(payload);
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'query', token: adminToken, table, method, payload: sanitizedPayload })
      });
      const data = await res.json().catch(() => ({ error: 'Respuesta inválida del servidor' }));
      if (!res.ok) {
        return { error: data.error || `HTTP ${res.status}` };
      }
      return data;
    } catch (e) {
      console.error('Cloud Query Error:', e);
      return { error: e.message || 'Error de conexión' };
    }
  },

  async hydrateFromCloud() {
    if (window.isDemoMode && window.isDemoMode()) {
      console.log('Modo Demo activo: utilizando dataset local persistido.');
      return;
    }
    console.log('Hydrating from cloud (segura: Supabase como fuente central)...');

    // 1. Procesar eliminaciones pendientes antes de descargar el estado de la nube
    await this.processPendingDeletions();

    const tableConfigs = [
      { table: 'leads', key: this.KEYS.LEADS },
      { table: 'clients', key: this.KEYS.CLIENTS },
      { table: 'appointments', key: this.KEYS.APPTS },
      { table: 'expenses', key: this.KEYS.EXPENSES },
      { table: 'reviews', key: this.KEYS.REVIEWS },
      { table: 'plans', key: this.KEYS.PLANS },
      { table: 'contracts', key: this.KEYS.CONTRACTS },
      { table: 'team_members', key: this.KEYS.TEAM }
    ];

    const pendingDeletions = this.getPendingDeletions();
    const pendingDeletedKeys = new Set(
      pendingDeletions.map(d => `${d.table}:${String(d.id)}`)
    );

    for (const { table, key } of tableConfigs) {
      const res = await this.cloudQuery(table, 'select');
      if (res && Array.isArray(res.data)) {
        // Filtrar registros devueltos por Supabase cuyos IDs estén en cola de eliminación pendiente
        const cloudRecords = res.data.filter(item => item && !pendingDeletedKeys.has(`${table}:${String(item.id)}`));
        const cloudMap = new Map(cloudRecords.map(item => [String(item.id), item]));
        const localData = this.getList(key) || [];

        const activeList = [];
        const orphansToArchive = [];

        const localMap = new Map(
          localData
            .filter(item => item && item.id && !pendingDeletedKeys.has(`${table}:${String(item.id)}`))
            .map(item => [String(item.id), item])
        );

        // A. Integrar registros de Supabase (fuente autoritativa)
        for (const cloudItem of cloudRecords) {
          const localItem = localMap.get(String(cloudItem.id));
          if (localItem && localItem._pendingSync === true) {
            // El cliente tiene cambios locales más recientes aún no confirmados
            activeList.push(localItem);
          } else {
            activeList.push(cloudItem);
          }
        }

        // B. Procesar registros locales que NO están en Supabase
        for (const localItem of localData) {
          if (!localItem || !localItem.id) continue;
          const idStr = String(localItem.id);
          if (pendingDeletedKeys.has(`${table}:${idStr}`)) continue; // Eliminado localmente
          if (cloudMap.has(idStr)) continue; // Ya procesado en el bucle A

          if (localItem._pendingSync === true) {
            // Creado legítimamente offline y pendiente de sincronización
            activeList.push(localItem);
          } else {
            // Registro antiguo huérfano sin evidencia de modificación local:
            // Se conserva sin borrar en cuarentena, pero NO contamina la lista activa ni estadísticas
            orphansToArchive.push(localItem);
          }
        }

        if (orphansToArchive.length > 0) {
          this.archiveOrphans(table, orphansToArchive);
        }

        this.setList(key, activeList);
      } else if (res && res.error) {
        console.warn(`[Hydrate] No se pudo sincronizar '${table}' desde Supabase:`, res.error);
      }
    }
  },

  isLoggedIn() {
    return !!adminToken;
  },

  setLoggedIn(token) {
    adminToken = token;
    if (token) {
      sessionStorage.setItem('admin_token', token);
    } else {
      sessionStorage.removeItem('admin_token');
    }
  },

  seedInitialData() {
    // Planes y Catálogo de Servicios oficiales
    if (!localStorage.getItem(this.KEYS.PLANS)) {
      const initialPlans = [
        {
          id: 'p-1',
          name: 'Limpieza Regular Quincenal',
          frequency: '15',
          price: 180,
          included: 'Polvo general en todas las áreas\nLimpieza de espejos\nAspirado y trapeado\nLimpieza externa de electrodomésticos\nSanitización de baños',
          excluded: 'Interior de nevera/horno\nLimpieza profunda de persianas\nOrganización de closets',
          terms: 'Cancelación requiere 24h de aviso.\nLas mascotas deben estar aseguradas.',
          active: true
        },
        {
          id: 'p-2',
          name: 'Limpieza Profunda Mensual',
          frequency: '30',
          price: 250,
          included: 'Todo lo de limpieza regular\nLimpieza de rodapiés\nLimpieza profunda de duchas (sarro)\nLimpieza interior de ventanas accesibles',
          excluded: 'Interior de nevera/horno\nRecogida de desorden extremo',
          terms: 'Si la casa excede 45 días sin limpiar, aplica recargo.',
          active: true
        },
        {
          id: 'p-3',
          name: 'Post-Construcción / Mudanza',
          frequency: 'deep',
          price: 420,
          included: 'Remoción de polvo de construcción y yeso\nLimpieza profunda de todas las superficies\nInterior de nevera y horno\nLimpieza de gabinetes interior/exterior\nSanitización completa de baños y cocina\nLimpieza de ventanas accesibles',
          excluded: 'Pintura o reparaciones estructurales\nRecogida de escombros pesados',
          terms: 'Se requiere inspección previa para casas mayores a 2,800 sqft. Pago 50% adelantado.',
          active: true
        }
      ];
      localStorage.setItem(this.KEYS.PLANS, JSON.stringify(initialPlans));
    } else {
      // Migración: asegurar que plan p-3 exista para usuarios que ya tenían datos
      try {
        const existingPlans = JSON.parse(localStorage.getItem(this.KEYS.PLANS) || '[]');
        if (!existingPlans.find(p => p.id === 'p-3')) {
          existingPlans.push({
            id: 'p-3',
            name: 'Post-Construcción / Mudanza',
            frequency: 'deep',
            price: 420,
            included: 'Remoción de polvo de construcción y yeso\nLimpieza profunda de todas las superficies\nInterior de nevera y horno\nLimpieza de gabinetes interior/exterior\nSanitización completa de baños y cocina\nLimpieza de ventanas accesibles',
            excluded: 'Pintura o reparaciones estructurales\nRecogida de escombros pesados',
            terms: 'Se requiere inspección previa para casas mayores a 2,800 sqft. Pago 50% adelantado.',
            active: true
          });
          localStorage.setItem(this.KEYS.PLANS, JSON.stringify(existingPlans));
        }
      } catch(e) {}
    }

    // Equipo de trabajo
    if (!localStorage.getItem(this.KEYS.TEAM)) {
      const initialTeam = [
        {
          id: 't-1',
          name: 'Anggie (Líder / Fundadora)',
          phone: '7864582442',
          role: 'admin',
          active: true
        },
        {
          id: 't-2',
          name: 'Yurimar (Asistente de Limpieza)',
          phone: '3055551122',
          role: 'cleaner',
          active: true
        },
        {
          id: 't-3',
          name: 'Carmen (Especialista en Mudanzas)',
          phone: '9545553344',
          role: 'cleaner',
          active: true
        }
      ];
      localStorage.setItem(this.KEYS.TEAM, JSON.stringify(initialTeam));
    }
  },

  getList(key) {
    try {
      return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
      return [];
    }
  },

  setList(key, items) {
    try {
      localStorage.setItem(key, JSON.stringify(items));
      return { success: true };
    } catch (e) {
      console.error(`[DataStore] Error guardando en localStorage clave '${key}':`, e);
      return { success: false, error: e.message || 'Error de almacenamiento local' };
    }
  },

  _buildResult(localSuccess, cloudSuccess, data, cloudError = null, isNew = undefined) {
    const errorMsg = (cloudSuccess && !localSuccess)
      ? 'Confirmado en Supabase, pero falló el almacenamiento local (localStorage)'
      : (!cloudSuccess && localSuccess)
      ? (cloudError || 'Sin conexión a Supabase')
      : (!cloudSuccess && !localSuccess)
      ? `Fallo crítico: Error en Supabase (${cloudError || 'sin conexión'}) y falló localStorage`
      : null;

    const res = {
      success: cloudSuccess && localSuccess,
      cloudSuccess,
      localSuccess,
      data,
      error: errorMsg
    };
    if (isNew !== undefined) res.isNew = isNew;
    return res;
  },

  // Leads
  getLeads() { return this.getList(this.KEYS.LEADS); },
  async saveLead(lead) {
    lead.id = lead.id || this.generateUUID();
    lead.created_at = lead.created_at || new Date().toISOString();
    lead.status = lead.status || 'nuevo';
    lead._localRev = (lead._localRev || 0) + 1;
    const currentRev = lead._localRev;
    lead._pendingSync = true;
    const leads = this.getLeads();
    const idx = leads.findIndex(l => l.id == lead.id);
    if (idx !== -1) {
      leads[idx] = { ...lead };
    } else {
      leads.unshift(lead);
    }
    const localRes = this.setList(this.KEYS.LEADS, leads);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('leads', lead.id, async () => {
      const cleanLead = this.cleanItemForCloud(lead);
      const res = await this.cloudQuery('leads', 'insert', [cleanLead]);
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('leads', lead.id);
        const currentLeads = this.getLeads();
        const saved = currentLeads.find(l => l.id == lead.id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.LEADS, currentLeads);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, lead, null);
      }
      return this._buildResult(localSuccess, false, lead, res?.error);
    });
  },
  async updateLead(id, updates) {
    const leads = this.getLeads();
    const idx = leads.findIndex(l => l.id == id);
    if (idx === -1) {
      return this._buildResult(false, false, null, 'Lead no encontrado');
    }

    const nextRev = (leads[idx]._localRev || 0) + 1;
    leads[idx] = { ...leads[idx], ...updates, updated_at: new Date().toISOString(), _localRev: nextRev, _pendingSync: true };
    const currentRev = nextRev;
    const localRes = this.setList(this.KEYS.LEADS, leads);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('leads', id, async () => {
      const cleanUpdates = this.cleanItemForCloud(updates);
      const res = await this.cloudQuery('leads', 'update', { id, data: cleanUpdates });
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('leads', id);
        const currentLeads = this.getLeads();
        const saved = currentLeads.find(l => l.id == id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.LEADS, currentLeads);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, leads[idx], null);
      }
      return this._buildResult(localSuccess, false, leads[idx], res?.error);
    });
  },
  async deleteLead(id) {
    const leads = this.getLeads().filter(l => l.id != id);
    const localRes = this.setList(this.KEYS.LEADS, leads);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('leads', id, async () => {
      const res = await this.cloudQuery('leads', 'delete', { id });
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('leads', id);
        return this._buildResult(localSuccess, true, null, null);
      }
      this.addPendingDeletion('leads', id);
      return this._buildResult(localSuccess, false, null, res?.error);
    });
  },

  // Clientes
  getClients() { return this.getList(this.KEYS.CLIENTS); },
  async saveClient(client) {
    const clients = this.getClients();
    let isNew = false;
    let currentRev = 1;
    if (client.id) {
      const idx = clients.findIndex(c => c.id == client.id);
      if (idx !== -1) {
        currentRev = (clients[idx]._localRev || 0) + 1;
        client._localRev = currentRev;
        client._pendingSync = true;
        clients[idx] = { ...clients[idx], ...client };
      } else {
        client._localRev = 1;
        client._pendingSync = true;
        clients.push(client);
      }
    } else {
      isNew = true;
      client.id = this.generateUUID();
      client.created_at = new Date().toISOString();
      client.status = client.status || 'activo';
      client._localRev = 1;
      currentRev = 1;
      client._pendingSync = true;
      clients.push(client);
    }
    const localRes = this.setList(this.KEYS.CLIENTS, clients);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('clients', client.id, async () => {
      const cleanClient = this.cleanItemForCloud(client);
      const res = await this.cloudQuery('clients', 'upsert', [cleanClient]);
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('clients', client.id);
        const currentClients = this.getClients();
        const saved = currentClients.find(c => c.id === client.id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.CLIENTS, currentClients);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, client, null, isNew);
      }
      return this._buildResult(localSuccess, false, client, res?.error, isNew);
    });
  },
  async updateClient(id, updates) {
    const clients = this.getClients();
    const idx = clients.findIndex(c => c.id == id);
    if (idx === -1) {
      return this._buildResult(false, false, null, 'Cliente no encontrado');
    }

    const currentRev = (clients[idx]._localRev || 0) + 1;
    clients[idx] = { ...clients[idx], ...updates, updated_at: new Date().toISOString(), _localRev: currentRev, _pendingSync: true };
    const localRes = this.setList(this.KEYS.CLIENTS, clients);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('clients', id, async () => {
      const cleanUpdates = this.cleanItemForCloud(updates);
      const res = await this.cloudQuery('clients', 'update', { id, data: cleanUpdates });
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('clients', id);
        const currentClients = this.getClients();
        const saved = currentClients.find(c => c.id == id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.CLIENTS, currentClients);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, clients[idx], null);
      }
      return this._buildResult(localSuccess, false, clients[idx], res?.error);
    });
  },
  async deleteClient(id) {
    const clients = this.getClients().filter(c => c.id != id);
    const localRes = this.setList(this.KEYS.CLIENTS, clients);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('clients', id, async () => {
      const res = await this.cloudQuery('clients', 'delete', { id });
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('clients', id);
        return this._buildResult(localSuccess, true, null, null);
      }
      this.addPendingDeletion('clients', id);
      return this._buildResult(localSuccess, false, null, res?.error);
    });
  },

  // Citas
  getAppointments() {
    const appts = this.getList(this.KEYS.APPTS);
    const clients = this.getClients();
    return appts.map(a => {
      const client = clients.find(c => c.id == a.client_id) || {};
      return { ...a, clients: { name: client.name || 'Sin asignar', address: client.address || '', phone: client.phone || '' } };
    });
  },
  async saveAppointment(appt) {
    const appts = this.getList(this.KEYS.APPTS);
    let isNew = false;
    let currentRev = 1;
    if (appt.id) {
      const idx = appts.findIndex(a => a.id == appt.id);
      if (idx !== -1) {
        currentRev = (appts[idx]._localRev || 0) + 1;
        appt._localRev = currentRev;
        appt._pendingSync = true;
        appts[idx] = { ...appts[idx], ...appt };
      } else {
        appt._localRev = 1;
        appt._pendingSync = true;
        appts.unshift(appt);
      }
    } else {
      isNew = true;
      appt.id = this.generateUUID();
      appt.created_at = new Date().toISOString();
      appt.status = appt.status || 'pendiente';
      appt._localRev = 1;
      currentRev = 1;
      appt._pendingSync = true;
      appts.unshift(appt);
    }
    const localRes = this.setList(this.KEYS.APPTS, appts);
    let localSuccess = localRes.success;

    // Actualizar fecha última/próxima visita en el cliente
    const clients = this.getClients();
    const cIdx = clients.findIndex(c => c.id == appt.client_id);
    if (cIdx !== -1) {
      if (appt.status === 'completada') clients[cIdx].last_visit = appt.date;
      else clients[cIdx].next_visit = appt.date;
      this.setList(this.KEYS.CLIENTS, clients);
    }

    return await this.enqueueRecordOperation('appointments', appt.id, async () => {
      const cleanAppt = this.cleanItemForCloud(appt);
      const res = await this.cloudQuery('appointments', 'upsert', [cleanAppt]);
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('appointments', appt.id);
        const currentAppts = this.getList(this.KEYS.APPTS);
        const saved = currentAppts.find(a => a.id === appt.id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.APPTS, currentAppts);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, appt, null, isNew);
      }
      return this._buildResult(localSuccess, false, appt, res?.error, isNew);
    });
  },
  async updateAppointmentStatus(id, newStatus) {
    const appts = this.getList(this.KEYS.APPTS);
    const idx = appts.findIndex(a => a.id == id);
    if (idx === -1) {
      return this._buildResult(false, false, null, 'Cita no encontrada');
    }

    const currentRev = (appts[idx]._localRev || 0) + 1;
    appts[idx].status = newStatus;
    appts[idx]._localRev = currentRev;
    appts[idx]._pendingSync = true;
    const localRes = this.setList(this.KEYS.APPTS, appts);
    let localSuccess = localRes.success;

    if (newStatus === 'completada') {
      const clients = this.getClients();
      const cIdx = clients.findIndex(c => c.id == appts[idx].client_id);
      if (cIdx !== -1) {
        clients[cIdx].last_visit = appts[idx].date;
        this.setList(this.KEYS.CLIENTS, clients);
      }
    }

    return await this.enqueueRecordOperation('appointments', id, async () => {
      const res = await this.cloudQuery('appointments', 'update', { id, data: { status: newStatus } });
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('appointments', id);
        const currentAppts = this.getList(this.KEYS.APPTS);
        const saved = currentAppts.find(a => a.id == id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.APPTS, currentAppts);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, appts[idx], null);
      }
      return this._buildResult(localSuccess, false, appts[idx], res?.error);
    });
  },
  async deleteAppointment(id) {
    const appts = this.getList(this.KEYS.APPTS).filter(a => a.id != id);
    const localRes = this.setList(this.KEYS.APPTS, appts);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('appointments', id, async () => {
      const res = await this.cloudQuery('appointments', 'delete', { id });
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('appointments', id);
        return this._buildResult(localSuccess, true, null, null);
      }
      this.addPendingDeletion('appointments', id);
      return this._buildResult(localSuccess, false, null, res?.error);
    });
  },

  // Equipo (Team Members)
  getTeam() { return this.getList(this.KEYS.TEAM); },
  async saveTeamMember(member) {
    const team = this.getTeam();
    let isNew = false;
    let currentRev = 1;
    if (member.id) {
      const idx = team.findIndex(t => t.id == member.id);
      if (idx !== -1) {
        currentRev = (team[idx]._localRev || 0) + 1;
        member._localRev = currentRev;
        member._pendingSync = true;
        team[idx] = { ...team[idx], ...member };
      } else {
        member._localRev = 1;
        member._pendingSync = true;
        team.push(member);
      }
    } else {
      isNew = true;
      member.id = this.generateUUID();
      member.created_at = new Date().toISOString();
      member.active = member.active !== false;
      member._localRev = 1;
      currentRev = 1;
      member._pendingSync = true;
      team.push(member);
    }
    const localRes = this.setList(this.KEYS.TEAM, team);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('team_members', member.id, async () => {
      const cleanMember = this.cleanItemForCloud(member);
      const res = await this.cloudQuery('team_members', 'upsert', [cleanMember]);
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('team_members', member.id);
        const currentTeam = this.getTeam();
        const saved = currentTeam.find(t => t.id === member.id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.TEAM, currentTeam);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, member, null, isNew);
      }
      return this._buildResult(localSuccess, false, member, res?.error, isNew);
    });
  },
  async deleteTeamMember(id) {
    const team = this.getTeam().filter(t => t.id != id);
    const localRes = this.setList(this.KEYS.TEAM, team);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('team_members', id, async () => {
      const res = await this.cloudQuery('team_members', 'delete', { id });
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('team_members', id);
        return this._buildResult(localSuccess, true, null, null);
      }
      this.addPendingDeletion('team_members', id);
      return this._buildResult(localSuccess, false, null, res?.error);
    });
  },

  // Gastos
  getExpenses() { return this.getList(this.KEYS.EXPENSES); },
  async saveExpense(exp) {
    const exps = this.getExpenses();
    let isNew = false;
    let currentRev = 1;
    if (exp.id) {
      const idx = exps.findIndex(e => e.id == exp.id);
      if (idx !== -1) {
        currentRev = (exps[idx]._localRev || 0) + 1;
        exp._localRev = currentRev;
        exp._pendingSync = true;
        exps[idx] = { ...exps[idx], ...exp };
      } else {
        exp._localRev = 1;
        exp._pendingSync = true;
        exps.unshift(exp);
      }
    } else {
      isNew = true;
      exp.id = this.generateUUID();
      exp.created_at = new Date().toISOString();
      exp._localRev = 1;
      currentRev = 1;
      exp._pendingSync = true;
      exps.unshift(exp);
    }
    const localRes = this.setList(this.KEYS.EXPENSES, exps);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('expenses', exp.id, async () => {
      const cleanExp = this.cleanItemForCloud(exp);
      const res = await this.cloudQuery('expenses', 'upsert', [cleanExp]);
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('expenses', exp.id);
        const currentExps = this.getExpenses();
        const saved = currentExps.find(e => e.id === exp.id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.EXPENSES, currentExps);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, exp, null, isNew);
      }
      return this._buildResult(localSuccess, false, exp, res?.error, isNew);
    });
  },
  async deleteExpense(id) {
    const exps = this.getExpenses().filter(e => e.id != id);
    const localRes = this.setList(this.KEYS.EXPENSES, exps);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('expenses', id, async () => {
      const res = await this.cloudQuery('expenses', 'delete', { id });
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('expenses', id);
        return this._buildResult(localSuccess, true, null, null);
      }
      this.addPendingDeletion('expenses', id);
      return this._buildResult(localSuccess, false, null, res?.error);
    });
  },

  // Reseñas
  getReviews() { return this.getList(this.KEYS.REVIEWS); },
  async saveReview(review) {
    review.id = review.id || this.generateUUID();
    review.created_at = review.created_at || new Date().toISOString();
    review.status = review.status || 'pendiente';
    review._localRev = (review._localRev || 0) + 1;
    const currentRev = review._localRev;
    review._pendingSync = true;
    const reviews = this.getReviews();
    reviews.unshift(review);
    const localRes = this.setList(this.KEYS.REVIEWS, reviews);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('reviews', review.id, async () => {
      const cleanReview = this.cleanItemForCloud(review);
      const res = await this.cloudQuery('reviews', 'insert', [cleanReview]);
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('reviews', review.id);
        const current = this.getReviews();
        const saved = current.find(r => r.id === review.id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.REVIEWS, current);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, review, null);
      }
      return this._buildResult(localSuccess, false, review, res?.error);
    });
  },
  async updateReview(id, updates) {
    const reviews = this.getReviews();
    const idx = reviews.findIndex(r => r.id == id);
    if (idx === -1) {
      return this._buildResult(false, false, null, 'Reseña no encontrada');
    }

    const currentRev = (reviews[idx]._localRev || 0) + 1;
    reviews[idx] = { ...reviews[idx], ...updates, _localRev: currentRev, _pendingSync: true };
    const localRes = this.setList(this.KEYS.REVIEWS, reviews);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('reviews', id, async () => {
      const cleanUpdates = this.cleanItemForCloud(updates);
      const res = await this.cloudQuery('reviews', 'update', { id, data: cleanUpdates });
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('reviews', id);
        const current = this.getReviews();
        const saved = current.find(r => r.id == id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.REVIEWS, current);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, reviews[idx], null);
      }
      return this._buildResult(localSuccess, false, reviews[idx], res?.error);
    });
  },
  async deleteReview(id) {
    const reviews = this.getReviews().filter(r => r.id != id);
    const localRes = this.setList(this.KEYS.REVIEWS, reviews);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('reviews', id, async () => {
      const res = await this.cloudQuery('reviews', 'delete', { id });
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('reviews', id);
        return this._buildResult(localSuccess, true, null, null);
      }
      this.addPendingDeletion('reviews', id);
      return this._buildResult(localSuccess, false, null, res?.error);
    });
  },

  // Planes y Catálogo de Servicios
  getPlans() { return this.getList(this.KEYS.PLANS); },
  async savePlan(plan) {
    const plans = this.getPlans();
    let currentRev = 1;
    if (plan.id) {
      const idx = plans.findIndex(p => p.id == plan.id);
      if (idx !== -1) {
        currentRev = (plans[idx]._localRev || 0) + 1;
        plan._localRev = currentRev;
        plan._pendingSync = true;
        plans[idx] = { ...plans[idx], ...plan };
      } else {
        plan._localRev = 1;
        plan._pendingSync = true;
        plans.push(plan);
      }
    } else {
      plan.id = this.generateUUID();
      plan.created_at = new Date().toISOString();
      plan.active = plan.active !== false;
      plan._localRev = 1;
      currentRev = 1;
      plan._pendingSync = true;
      plans.push(plan);
    }
    const localRes = this.setList(this.KEYS.PLANS, plans);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('plans', plan.id, async () => {
      const cloudPayload = {
        id: plan.id,
        name: plan.name || plan.name_es || 'Servicio',
        frequency: String(plan.frequency || '15'),
        price: parseFloat(plan.price || plan.base_price || 0),
        included: Array.isArray(plan.included) ? plan.included : (Array.isArray(plan.included_tasks) ? plan.included_tasks.map(t => typeof t === 'string' ? t : (t.text_es || t.text_en || '')) : []),
        excluded: Array.isArray(plan.excluded) ? plan.excluded : (Array.isArray(plan.excluded_tasks) ? plan.excluded_tasks.map(t => typeof t === 'string' ? t : (t.text_es || t.text_en || '')) : []),
        terms: plan.terms || plan.terms_es || '',
        active: plan.active !== false
      };
      const res = await this.cloudQuery('plans', 'upsert', [cloudPayload]);
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('plans', plan.id);
        const current = this.getPlans();
        const saved = current.find(p => p.id === plan.id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.PLANS, current);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, plan, null);
      }
      return this._buildResult(localSuccess, false, plan, res?.error);
    });
  },
  async deletePlan(id) {
    const plans = this.getPlans().filter(p => p.id != id);
    const localRes = this.setList(this.KEYS.PLANS, plans);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('plans', id, async () => {
      const res = await this.cloudQuery('plans', 'delete', { id });
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('plans', id);
        return this._buildResult(localSuccess, true, null, null);
      }
      this.addPendingDeletion('plans', id);
      return this._buildResult(localSuccess, false, null, res?.error);
    });
  },

  // Extras Opcionales Globales
  getGlobalExtras() { return this.getList(this.KEYS.GLOBAL_EXTRAS); },
  saveGlobalExtra(extra) {
    const extras = this.getGlobalExtras();
    if (extra.id) {
      const idx = extras.findIndex(e => e.id == extra.id);
      if (idx !== -1) extras[idx] = { ...extras[idx], ...extra };
      else extras.push(extra);
    } else {
      extra.id = this.generateUUID();
      extra.created_at = new Date().toISOString();
      extra.active = extra.active !== false;
      extras.push(extra);
    }
    this.setList(this.KEYS.GLOBAL_EXTRAS, extras);
    return extra;
  },
  deleteGlobalExtra(id) {
    const extras = this.getGlobalExtras().filter(e => e.id != id);
    this.setList(this.KEYS.GLOBAL_EXTRAS, extras);
  },

  // Snapshots Históricos de Cotizaciones
  getQuoteSnapshots(leadId = null) {
    const list = this.getList(this.KEYS.QUOTE_SNAPSHOTS);
    if (!leadId) return list;
    return list.filter(q => q.lead_id === leadId);
  },
  saveQuoteSnapshot(snapshot) {
    snapshot.id = snapshot.id || this.generateUUID();
    snapshot.created_at = snapshot.created_at || new Date().toISOString();
    const existing = this.getQuoteSnapshots(snapshot.lead_id);
    snapshot.version = existing.length + 1;

    const allSnapshots = this.getList(this.KEYS.QUOTE_SNAPSHOTS);
    allSnapshots.unshift(snapshot);
    this.setList(this.KEYS.QUOTE_SNAPSHOTS, allSnapshots);

    // Registro compatible con la tabla quotes de Supabase
    const parsedSqft = parseInt(snapshot.size_sqft, 10);
    const validSqft = (!isNaN(parsedSqft) && parsedSqft > 0) ? parsedSqft : null;

    if (validSqft !== null) {
      const cloudQuote = {
        id: snapshot.id,
        size_sqft: validSqft,
        frequency: String(snapshot.frequency || '15'),
        base_price: Math.round(snapshot.suggested_price || 0),
        addons: Array.isArray(snapshot.selected_extras) ? snapshot.selected_extras.map(e => `${e.name || e.id} ($${e.price})`) : [],
        total_price: Math.round(snapshot.final_price || 0)
      };
      this.cloudQuery('quotes', 'insert', [cloudQuote]);
    }
    return snapshot;
  },

  // Contracts
  getContracts() { return this.getList(this.KEYS.CONTRACTS); },
  async saveContract(contract) {
    const contracts = this.getContracts();
    let currentRev = 1;
    if (contract.id) {
      const idx = contracts.findIndex(c => c.id == contract.id);
      if (idx !== -1) {
        currentRev = (contracts[idx]._localRev || 0) + 1;
        contract._localRev = currentRev;
        contract._pendingSync = true;
        contracts[idx] = { ...contracts[idx], ...contract };
      } else {
        contract._localRev = 1;
        contract._pendingSync = true;
        contracts.push(contract);
      }
    } else {
      contract.id = this.generateUUID();
      contract.created_at = new Date().toISOString();
      contract._localRev = 1;
      currentRev = 1;
      contract._pendingSync = true;
      contracts.push(contract);
    }
    const localRes = this.setList(this.KEYS.CONTRACTS, contracts);
    let localSuccess = localRes.success;

    return await this.enqueueRecordOperation('contracts', contract.id, async () => {
      const cleanContract = this.cleanItemForCloud(contract);
      const res = await this.cloudQuery('contracts', 'upsert', [cleanContract]);
      const cloudSuccess = !!(res && !res.error);

      if (cloudSuccess) {
        this.removePendingDeletion('contracts', contract.id);
        const current = this.getContracts();
        const saved = current.find(c => c.id === contract.id);
        if (saved && saved._localRev === currentRev) {
          delete saved._pendingSync;
          const updateLocalRes = this.setList(this.KEYS.CONTRACTS, current);
          if (!updateLocalRes.success) localSuccess = false;
        }
        return this._buildResult(localSuccess, true, contract, null);
      }
      return this._buildResult(localSuccess, false, contract, res?.error);
    });
  },
  getActiveContractForClient(clientId) {
    const contracts = this.getContracts();
    const clientContracts = contracts.filter(c => c.client_id === clientId && c.status === 'activo');
    // Si hay varios 'activo' (no deberia), tomamos el mas reciente por created_at
    if (clientContracts.length === 0) return null;
    return clientContracts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
  }
};

// ============================================
// AUTENTICACIÓN & LOGIN
// ============================================
function checkAuth() {
  if (window.isDemoMode && window.isDemoMode()) {
    if (window.renderDemoBanner) window.renderDemoBanner('admin');
    if (!adminToken) {
      adminToken = 'demo-token-adsparkling-2026';
      sessionStorage.setItem('admin_token', adminToken);
    }
    const loginScreen = document.getElementById('loginScreen');
    const adminApp = document.getElementById('adminApp');
    if (loginScreen) loginScreen.style.display = 'none';
    if (adminApp) adminApp.style.display = 'block';
    if (window.seedDemoDataIntoDataStore) {
      window.seedDemoDataIntoDataStore();
    }
    try {
      loadDashboard();
    } catch (err) {
      console.warn('Dashboard load warning in demo:', err);
    }
    return;
  }

  const isLogged = DataStore.isLoggedIn();
  const loginScreen = document.getElementById('loginScreen');
  const adminApp = document.getElementById('adminApp');

  if (isLogged) {
    if (loginScreen) loginScreen.style.display = 'none';
    if (adminApp) adminApp.style.display = 'block';
    DataStore.hydrateFromCloud().then(() => {
      try {
        loadDashboard();
      } catch (err) {
        console.warn('Dashboard load warning:', err);
      }
    }).catch(err => {
      console.warn('Hydration error, loading dashboard anyway:', err);
      try { loadDashboard(); } catch (e) { console.error('Local load failed:', e); }
    });
  } else {
    if (loginScreen) loginScreen.style.display = 'flex';
    if (adminApp) adminApp.style.display = 'none';
    setupPushCard();
  }
}

async function handleLogin(e) {
  if (e && e.preventDefault) e.preventDefault();
  const input = document.getElementById('loginPassword');
  const errorMsg = document.getElementById('loginError');
  const submitBtn = document.querySelector('.btn-login-submit');
  const entered = (input ? input.value : '').trim();

  if (!entered) {
    if (errorMsg) {
      errorMsg.textContent = 'Por favor ingresa tu contraseña o usa el botón Modo Demo.';
      errorMsg.style.display = 'block';
    }
    return;
  }

  // Si ya se encuentra en modo demostración libre:
  if (window.isDemoMode && window.isDemoMode()) {
    if (window.enableDemoMode) window.enableDemoMode('admin');
    DataStore.setLoggedIn('demo-token-adsparkling-2026');
    if (input) input.value = '';
    checkAuth();
    showToast('¡Bienvenida al Panel en Modo Demostración! ✨');
    return;
  }

  if (submitBtn) submitBtn.textContent = 'Verificando...';

  try {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', password: entered })
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.token) {
        if (errorMsg) errorMsg.style.display = 'none';
        DataStore.setLoggedIn(data.token);
        if (input) input.value = '';

        const loginScreen = document.getElementById('loginScreen');
        const adminApp = document.getElementById('adminApp');
        if (loginScreen) loginScreen.style.display = 'none';
        if (adminApp) adminApp.style.display = 'block';

        checkAuth();
        showToast('¡Bienvenida a tu Panel de Control! ✨');
        return;
      }
    }

    // ACCESO LIBRE EN DEMOSTRACIÓN:
    // Si la contraseña no es la de producción de Supabase, se da acceso demo seguro
    console.info('Acceso con contraseña libre concedido en modo demostración.');
    if (window.enableDemoMode) window.enableDemoMode('admin');
    DataStore.setLoggedIn('demo-token-adsparkling-2026');
    if (input) input.value = '';
    const loginScreen = document.getElementById('loginScreen');
    const adminApp = document.getElementById('adminApp');
    if (loginScreen) loginScreen.style.display = 'none';
    if (adminApp) adminApp.style.display = 'block';
    checkAuth();
    showToast('✨ Modo Demostración Activado (Acceso Libre)');
    return;
  } catch (netErr) {
    console.warn('Acceso offline/demo concedido por error de conexión:', netErr);
    if (window.enableDemoMode) window.enableDemoMode('admin');
    DataStore.setLoggedIn('demo-token-adsparkling-2026');
    if (input) input.value = '';
    const loginScreen = document.getElementById('loginScreen');
    const adminApp = document.getElementById('adminApp');
    if (loginScreen) loginScreen.style.display = 'none';
    if (adminApp) adminApp.style.display = 'block';
    checkAuth();
    showToast('✨ Modo Demostración Activado');
  } finally {
    if (submitBtn) submitBtn.textContent = 'Ingresar a mi Panel';
  }
}

function handleLogout() {
  if (confirm('¿Cerrar sesión del panel de administración?')) {
    DataStore.setLoggedIn(false);
    checkAuth();
  }
}

function togglePasswordVisibility(fieldId) {
  const field = document.getElementById(fieldId);
  if (field) {
    field.type = field.type === 'password' ? 'text' : 'password';
  }
}

function saveNewPassword() {
  showToast('Por seguridad, la contraseña maestra se gestiona directamente en las variables de entorno de Vercel (ADMIN_PASSWORD).', 'info');
  closeSettingsModal();
}

// ============================================
// PUSH NATIVO DE DESCARGA (PWA)
// ============================================
let deferredPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const btn = document.getElementById('btnAndroidInstall');
  if (btn) btn.style.display = 'flex';
});

function setupPushCard() {
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const iosBox = document.getElementById('iosInstallBox');
  const androidBtn = document.getElementById('btnAndroidInstall');

  if (isIOS) {
    if (iosBox) iosBox.style.display = 'block';
    if (androidBtn) androidBtn.style.display = 'none';
  } else {
    if (iosBox) iosBox.style.display = 'none';
    if (androidBtn) androidBtn.style.display = 'flex';
  }
}

function dismissPushCard() {
  const card = document.getElementById('nativePushCard');
  if (card) card.style.display = 'none';
}

function installPWA() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(() => {
      deferredPrompt = null;
    });
  } else {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    if (isIOS) {
      showToast('Para instalar en iPhone:\n1. Toca el botón Compartir (cuadrado con flecha 📤 en Safari)\n2. Selecciona "Añadir a pantalla de inicio" 📲');
    } else {
      showToast('Para instalar en tu celular:\n1. Toca el menú de tu navegador (los tres puntos arriba a la derecha)\n2. Toca "Instalar aplicación" o "Añadir a pantalla principal" 📲');
    }
  }
}

// Registrar Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// ============================================
// NAVEGACIÓN & PESTAÑAS
// ============================================
function showTab(tabId) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(n => n.classList.remove('active'));

  const panel = document.getElementById('tab-' + tabId);
  if (panel) panel.classList.add('active');

  document.querySelectorAll(`[data-tab="${tabId}"]`).forEach(el => el.classList.add('active'));

  // Cerrar sidebar en móvil si está abierto
  const sidebar = document.querySelector('.sidebar');
  if (sidebar) sidebar.classList.remove('open');
  const overlay = document.querySelector('.mobile-overlay');
  if (overlay) overlay.classList.remove('active');

  // Cargar datos según pestaña
  if (tabId === 'dashboard') loadDashboard();
  if (tabId === 'leads') loadLeads();
  if (tabId === 'clients') loadClients();
  if (tabId === 'appointments') { loadClientsForSelect(); loadTeamForSelect(); loadAppointments(); setTimeout(() => setApptView(currentApptView), 0); }
  if (tabId === 'expenses') loadExpenses();
  if (tabId === 'reviews') loadAdminReviews();
  if (tabId === 'plans') loadPlans();
  if (tabId === 'team') loadTeam();
  if (tabId === 'cotizar') { renderPricingTable(); qcCalculate(); }
}

function toggleSidebar() {
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.querySelector('.mobile-overlay');
  if (sidebar) sidebar.classList.toggle('open');
  if (overlay) overlay.classList.toggle('active');
}

function toggleForm(formId) {
  const el = document.getElementById(formId);
  if (!el) return;
  const isHidden = el.style.display === 'none' || getComputedStyle(el).display === 'none';
  el.style.display = isHidden ? 'block' : 'none';
  if (isHidden) {
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

// ============================================
// DASHBOARD
// ============================================
function loadDashboard() {
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth();

  const appts = DataStore.getAppointments();
  const exps = DataStore.getExpenses();
  const clients = DataStore.getClients();

  // Ingresos del mes
  const monthAppts = appts.filter(a => {
    if (a.status !== 'completada') return false;
    const d = new Date(a.date);
    return d.getFullYear() === curYear && d.getMonth() === curMonth;
  });
  const revenue = monthAppts.reduce((sum, a) => sum + (parseFloat(a.price) || 0), 0);

  // Gastos del mes
  const monthExps = exps.filter(e => {
    const d = new Date(e.date);
    return d.getFullYear() === curYear && d.getMonth() === curMonth;
  });
  const expenses = monthExps.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);

  // Clientes activos
  const activeClients = clients.filter(c => c.status === 'activo');
  const profit = revenue - expenses;
  const margin = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;

  // Tiempo promedio
  const completedApptsWithTime = appts.filter(a => a.status === 'completada' && a.duration_minutes);
  let avgMins = 0;
  if (completedApptsWithTime.length > 0) {
    const totalMins = completedApptsWithTime.reduce((sum, a) => sum + (a.duration_minutes || 0), 0);
    avgMins = Math.round(totalMins / completedApptsWithTime.length);
  }

  // Actualizar DOM
  document.getElementById('dashRevenue').textContent = '$' + revenue.toLocaleString();
  document.getElementById('dashExpenses').textContent = '$' + expenses.toLocaleString();
  document.getElementById('dashProfit').textContent = '$' + profit.toLocaleString();
  document.getElementById('dashMargin').textContent = margin + '% margen';
  document.getElementById('dashClients').textContent = activeClients.length;

  const avgTimeEl = document.getElementById('dashAvgTime');
  if (avgTimeEl) avgTimeEl.textContent = avgMins > 0 ? formatDuration(avgMins) : '0h 0min';

  // Próximas citas
  const todayStr = now.toISOString().split('T')[0];
  const upcoming = appts
    .filter(a => a.status === 'pendiente' && a.date >= todayStr)
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 5);

  const upcomingEl = document.getElementById('upcomingAppointments');
  if (upcoming.length === 0) {
    upcomingEl.innerHTML = '<p class="empty">No hay citas pendientes próximas. ¡Todo al día! ✨</p>';
  } else {
    upcomingEl.innerHTML = upcoming.map(a => `
      <div class="dash-item">
        <div class="dash-item-info">
          <span class="dash-item-name">${escapeHtml(a.clients?.name || 'Cliente')} <strong style="color:var(--success); font-weight:800;">$${parseFloat(a.price || 0)}</strong></span>
          <span class="dash-item-meta">📅 ${formatDate(a.date)} ${a.time ? '• ⏰ ' + escapeHtml(a.time) : ''} — 📍 ${escapeHtml(a.clients?.address || 'Sin dirección')}</span>
          ${a.addons && a.addons.length ? `<span class="dash-item-addons">Extras: ${a.addons.map(escapeHtml).join(', ')}</span>` : ''}
        </div>
        <div class="dash-item-actions">
          <button class="btn-action btn-complete" title="Marcar como Completada" onclick="quickCompleteAppt('${escapeHtml(a.id)}')">✓ Completar</button>
          <a href="https://wa.me/${cleanPhone(a.clients?.phone || '')}?text=Hola ${encodeURIComponent(a.clients?.name || '')}, te recordamos tu cita de limpieza de Ad Sparkling para el ${formatDate(a.date)} a las ${a.time || 'hora acordada'}. ¡Nos vemos pronto!" target="_blank" class="btn-action btn-wa-sm" title="Recordar por WhatsApp">📱 Recordar</a>
        </div>
      </div>
    `).join('');
  }

  // Clientes inactivos (+30 días)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split('T')[0];

  const inactive = clients.filter(c => {
    if (c.status !== 'activo') return false;
    return !c.last_visit || c.last_visit < thirtyDaysAgoStr;
  });

  const inactiveEl = document.getElementById('inactiveClients');
  if (inactive.length === 0) {
    inactiveEl.innerHTML = '<p class="empty">Todos tus clientes están al día con sus visitas 🎉</p>';
  } else {
    inactiveEl.innerHTML = inactive.map(c => `
      <div class="dash-item">
        <div class="dash-item-info">
          <span class="dash-item-name">${escapeHtml(c.name)}</span>
          <span class="dash-item-meta">Última visita: ${c.last_visit ? formatDate(c.last_visit) : 'Sin registro'} — 📞 ${escapeHtml(c.phone)}</span>
        </div>
        <a href="https://wa.me/${cleanPhone(c.phone)}?text=Hola ${encodeURIComponent(c.name)}, te saluda Anggie de Ad Sparkling Cleaning ✨. Notamos que han pasado varios días desde tu última limpieza. ¿Te gustaría agendar una visita esta semana?" class="dash-item-action" target="_blank">📱 Reactivar por WhatsApp →</a>
      </div>
    `).join('');
  }

  // Renderizar Gráfico
  renderFinanceChart(appts, exps);
}

let financeChartInstance = null;
function renderFinanceChart(appts, exps) {
  const ctx = document.getElementById('financeChart');
  if (!ctx || typeof Chart === 'undefined') return;

  // Agrupar por mes (últimos 6 meses)
  const months = [];
  const revData = [];
  const expData = [];

  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthStr = d.toISOString().substring(0, 7); // YYYY-MM
    months.push(d.toLocaleDateString('es-ES', { month: 'short', year: 'numeric' }));

    // Revenue for month
    const rev = appts.filter(a => a.status === 'completada' && a.date.startsWith(monthStr))
                     .reduce((sum, a) => sum + (parseFloat(a.price) || 0), 0);
    revData.push(rev);

    // Expenses for month
    const exp = exps.filter(e => e.date.startsWith(monthStr))
                    .reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
    expData.push(exp);
  }

  if (financeChartInstance) {
    financeChartInstance.destroy();
  }

  financeChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Ingresos',
          data: revData,
          borderColor: '#4caf50',
          backgroundColor: 'rgba(76, 175, 80, 0.1)',
          borderWidth: 2,
          fill: true,
          tension: 0.4
        },
        {
          label: 'Gastos',
          data: expData,
          borderColor: '#f44336',
          backgroundColor: 'rgba(244, 67, 54, 0.1)',
          borderWidth: 2,
          fill: true,
          tension: 0.4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom' }
      },
      scales: {
        y: { beginAtZero: true }
      }
    }
  });
}

async function quickCompleteAppt(id) {
  if (confirm('¿Marcar esta cita como completada? Esto sumará el pago a tus ingresos del mes.')) {
    const res = await DataStore.updateAppointmentStatus(id, 'completada');
    loadDashboard();
    if (res && res.success) {
      showToast('Cita completada con éxito ✅');
    } else {
      showToast('Actualizado localmente. No confirmado en la nube: ' + (res?.error || 'Sin conexión'), 'warning');
    }
  }
}

// ============================================
// LEADS
// ============================================
let allLeads = [];

function loadLeads() {
  allLeads = DataStore.getLeads();
  renderLeadsTable(allLeads);
}

function renderLeadsTable(leads) {
  const tbody = document.getElementById('leadsTable');
  if (!tbody || !leads || leads.length === 0) {
    if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="empty-cell">No hay leads registrados aún.</td></tr>';
    return;
  }

  tbody.innerHTML = leads.map(l => {
    let suggestedHtml = '-';
    let suggestedPriceText = '';
    if (l.size_sqft) {
      const priceQ = getSuggestedPrice(l.size_sqft, '15');
      const priceM = getSuggestedPrice(l.size_sqft, '30');
      const m2 = sqftToM2(l.size_sqft);
      if (!priceQ) {
        suggestedHtml = `<div style="font-size:12px; color:var(--text-sec);">${l.size_sqft} sqft <small style="color:var(--text-muted);">(~${m2}m²)</small></div><span class="badge" style="background:#fff3cd; color:#856404; font-size:11px; font-weight:700;">Cotizar manualmente</span>`;
        suggestedPriceText = ' Cotizar manualmente según requerimientos.';
      } else {
        suggestedHtml = `<div style="font-size:12px; color:var(--text-sec);">${l.size_sqft} sqft <small style="color:var(--text-muted);">(~${m2}m²)</small></div><span style="font-size:11px; color:var(--primary); font-weight:700;">Q:$${priceQ} | M:$${priceM}</span>`;
        suggestedPriceText = ` El estimado es Quincenal: $${priceQ} o Mensual: $${priceM}.`;
      }
    }

    let extrasList = '';
    if (l.notes && l.notes.includes('Extras:')) {
       extrasList = '<div style="font-size:10px; color:#c0392b; font-weight:bold; margin-top:4px;">Tiene extras solicitados</div>';
    }

    const serviceTypeMap = {
      regular: '🧹 Regular',
      deep: '✨ Profunda',
      post_construction: '🏗️ Post-Construcción',
      move: '📦 Mudanza',
      commercial: '🏢 Comercial'
    };
    const sTypeBadge = serviceTypeMap[l.service_type] || (l.notes && l.notes.toLowerCase().includes('construc') ? '🏗️ Post-Construcción' : null);

    return `
    <tr>
      <td>
        <strong>${escapeHtml(l.name)}</strong>
        ${sTypeBadge ? `<div style="margin-top:2px;"><span class="badge" style="background:#f5eaff; color:var(--primary); font-size:11px; font-weight:700;">${sTypeBadge}</span></div>` : ''}
        <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">${l.source === 'referral' ? '⭐ Referido' : escapeHtml(l.source || 'web')}</div>
      </td>
      <td><a href="tel:${cleanPhone(l.phone)}" style="color:inherit; font-weight:600;">${escapeHtml(l.phone)}</a></td>
      <td title="${escapeHtml(l.address || '')}">
        ${escapeHtml(truncate(l.address || '', 25))}
        ${l.address ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.address)}" target="_blank" style="text-decoration:none; margin-left:4px;" title="Ver ubicación en Google Maps">🗺️</a>` : ''}
      </td>
      <td>${suggestedHtml}${extrasList}</td>
      <td>${l.frequency ? escapeHtml(freqLabel(l.frequency)) : '-'}</td>
      <td>
        <select class="status-select status-${escapeHtml(l.status)}" onchange="changeLeadStatus('${escapeHtml(l.id)}', this.value)">
          <option value="nuevo" ${l.status === 'nuevo' ? 'selected' : ''}>Nuevo</option>
          <option value="contactado" ${l.status === 'contactado' ? 'selected' : ''}>Contactado</option>
          <option value="agendado" ${l.status === 'agendado' ? 'selected' : ''}>Agendado</option>
          <option value="descartado" ${l.status === 'descartado' ? 'selected' : ''}>Descartado</option>
        </select>
      </td>
      <td><small>${formatDate(l.created_at)}</small></td>
      <td class="action-cell">
        <button class="btn-table-action" style="background:#f5eaff; color:var(--primary); border:1px solid #d8b4f8;" onclick="openLeadQuoteModal('${escapeHtml(l.id)}')" title="Cotizar este lead">
          📋
        </button>
        <a href="https://wa.me/${cleanPhone(l.phone)}?text=Hola ${encodeURIComponent(l.name)}, te saluda Anggie de Ad Sparkling Cleaning ✨. Recibimos tu solicitud de cotización para tu hogar en ${encodeURIComponent(l.address || '')}.${encodeURIComponent(suggestedPriceText)} ¿Tienes alguna fecha en mente para agendar?" target="_blank" class="btn-table-action btn-wa-table" style="background:#25d366; color:#fff;" title="Contactar por WhatsApp">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
        </a>
        <button class="btn-table-action btn-convert-table" style="background:var(--primary); color:#fff;" onclick="convertLeadToClient('${escapeHtml(l.id)}')" title="Convertir a Cliente">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
        </button>
        <button class="btn-table-action btn-del-table" style="background:#f44336; color:#fff;" onclick="deleteLead('${escapeHtml(l.id)}')" title="Eliminar lead">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
        </button>
      </td>
    </tr>
    `;
  }).join('');
}

function filterLeads(query) {
  const q = query.toLowerCase().trim();
  if (!q) {
    renderLeadsTable(allLeads);
    return;
  }
  const filtered = allLeads.filter(l =>
    (l.name && l.name.toLowerCase().includes(q)) ||
    (l.phone && l.phone.includes(q)) ||
    (l.address && l.address.toLowerCase().includes(q)) ||
    (l.status && l.status.toLowerCase().includes(q))
  );
  renderLeadsTable(filtered);
}

async function changeLeadStatus(id, newStatus) {
  const res = await DataStore.updateLead(id, { status: newStatus });
  const lead = allLeads.find(l => l.id == id);
  if (lead) lead.status = newStatus;
  loadLeads();
  // Solo informar si hubo problema; el cambio visual en el select es suficiente feedback en éxito
  if (res && !res.success) {
    showSyncToast(res, 'Estado del lead', 'actualizado');
  }
}

async function deleteLead(id) {
  if (confirm('¿Seguro que deseas eliminar este lead?')) {
    const res = await DataStore.deleteLead(id);
    loadLeads();
    if (res && res.success) {
      showToast('Lead eliminado ✅');
    } else {
      showToast('Eliminado localmente. No confirmado en la nube: ' + (res?.error || 'Sin conexión'), 'warning');
    }
  }
}

// ============================================
// MODAL COTIZADOR DE LEAD (LISTA UNIFICADA SQFT)
// ============================================
let _lqCurrentLead = null;
let _lqMode = 'table';
let _lqFinalTouched = false;

function openLeadQuoteModal(leadId) {
  const lead = allLeads.find(l => l.id == leadId);
  if (!lead) return;
  _lqCurrentLead = lead;
  _lqFinalTouched = false;
  _lqMode = 'table';

  // Datos del lead en la cabecera
  document.getElementById('lqName').textContent = lead.name || '—';
  document.getElementById('lqAddress').textContent = lead.address || 'Dirección no especificada';
  const phoneEl = document.getElementById('lqPhoneLink');
  phoneEl.textContent = '📞 ' + (lead.phone || '—');
  phoneEl.href = 'tel:' + cleanPhone(lead.phone || '');
  const mapsEl = document.getElementById('lqMapsLink');
  if (lead.address) {
    mapsEl.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(lead.address);
    mapsEl.style.display = '';
  } else {
    mapsEl.style.display = 'none';
  }

  // Notas
  const notesBox = document.getElementById('lqNotesBox');
  if (lead.notes) {
    document.getElementById('lqNotes').textContent = lead.notes;
    notesBox.style.display = 'block';
  } else {
    notesBox.style.display = 'none';
  }

  // Pre-cargar tamaño en sqft (input editable)
  const sqftInput = document.getElementById('lqSqftInput');
  const leadSqft = parseInt(lead.size_sqft, 10);
  sqftInput.value = (leadSqft && leadSqft > 0) ? leadSqft : 1800;

  // Pre-seleccionar frecuencia
  const freqSelect = document.getElementById('lqFreqSelect');
  if (freqSelect) {
    if (lead.frequency === '30' || lead.frequency === 'monthly') {
      freqSelect.value = '30';
    } else if (lead.frequency === 'deep' || lead.frequency === 'once') {
      freqSelect.value = 'deep';
    } else {
      freqSelect.value = '15'; // Quincenal / Cada 10 días usa Quincenal
    }
  }

  // Detección automática de condado / zona
  const addrAndNotes = ((lead.address || '') + ' ' + (lead.notes || '')).toLowerCase();
  const countySelect = document.getElementById('lqCounty');
  if (countySelect) {
    if (addrAndNotes.includes('palm beach')) {
      countySelect.value = 'palm_beach';
    } else if (addrAndNotes.includes('broward')) {
      countySelect.value = 'broward';
    } else if (addrAndNotes.includes('orlando') || addrAndNotes.includes('tampa') || addrAndNotes.includes('monroe') || addrAndNotes.includes('collier')) {
      countySelect.value = 'other_fl';
    } else {
      countySelect.value = 'miami_dade';
    }
  }

  // Pre-marcar extras según notas
  document.getElementById('lqExtraOven').checked = addrAndNotes.includes('horno');
  document.getElementById('lqExtraFridge').checked = addrAndNotes.includes('nevera') || addrAndNotes.includes('refriger');
  document.getElementById('lqExtraBlinds').checked = addrAndNotes.includes('persiana') || addrAndNotes.includes('blind');
  document.getElementById('lqBlindsQty').value = '1';
  document.getElementById('lqExtraLaundry').checked = addrAndNotes.includes('laundry') || addrAndNotes.includes('ropa');
  document.getElementById('lqLaundryHours').value = '1';
  document.getElementById('lqOverdue30').checked = false;
  document.getElementById('lqReferralDiscount').checked = (lead.source === 'referral');
  document.getElementById('lqReferralPct').value = '10';
  document.getElementById('lqComplexityAmt').value = '0';
  document.getElementById('lqComplexityReason').value = '';

  // Equipo
  document.getElementById('lqTeamPeople').value = '1';
  document.getElementById('lqEstHours').value = '3';

  // Modo por horas: si el lead es de post-construcción o mudanza vacía
  if (lead.service_type === 'post_construction' || addrAndNotes.includes('post-construc') || addrAndNotes.includes('obra')) {
    lqSetMode('hours');
    document.getElementById('lqHourlyJobType').value = 'post_construction';
  } else {
    lqSetMode('table');
  }

  // Cargar planes
  const planSelect = document.getElementById('lqPlan');
  if (planSelect) {
    const plans = DataStore.getPlans ? DataStore.getPlans() : [];
    planSelect.innerHTML = '<option value="">— Sin plan asignado —</option>' +
      plans.filter(p => p.active !== false).map(p =>
        `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} — ${escapeHtml(freqLabel(p.frequency))} — $${parseFloat(p.price || 0)}</option>`
      ).join('');
  }

  // Ocultar paso de revisión
  const revStep = document.getElementById('lqReviewStep');
  if (revStep) revStep.style.display = 'none';

  // Renderizar la lista de precios de referencia en el modal
  renderModalPricingReference();

  // Calcular
  lqRecalculate();

  // Abrir modal
  document.getElementById('leadQuoteModal').style.display = 'flex';
}

function lqSetMode(mode) {
  _lqMode = mode;
  const btnTable = document.getElementById('lqBtnModeTable');
  const btnHours = document.getElementById('lqBtnModeHours');
  const wrapTable = document.getElementById('lqTableModeWrap');
  const wrapHours = document.getElementById('lqHoursModeWrap');

  if (mode === 'hours') {
    if (btnTable) btnTable.classList.remove('active');
    if (btnHours) btnHours.classList.add('active');
    if (wrapTable) wrapTable.style.display = 'none';
    if (wrapHours) wrapHours.style.display = 'block';
  } else {
    if (btnTable) btnTable.classList.add('active');
    if (btnHours) btnHours.classList.remove('active');
    if (wrapTable) wrapTable.style.display = 'block';
    if (wrapHours) wrapHours.style.display = 'none';
  }
  lqRecalculate();
}

function renderModalPricingReference(highlightSqft = 0) {
  const container = document.getElementById('lqModalPricingRefContent');
  if (!container) return;

  const cfg = getPricingConfig();
  const adj = cfg.generalAdjustmentPercent || 0;
  const minV = getAdjustedPrice(cfg.minVisit, adj);

  let html = `
    <div style="margin-bottom:12px;">
      <div style="font-weight:800; font-size:14px; color:var(--primary); margin-bottom:2px;">📋 Lista Oficial de Precios (sqft)</div>
      <div style="font-size:11px; color:var(--text-sec);">
        Visita mínima: <strong>$${minV}</strong> ${adj !== 0 ? `· Ajuste activo: <strong>${adj > 0 ? '+' : ''}${adj}%</strong>` : ''}
      </div>
    </div>

    <table class="lq-tier-table">
      <thead>
        <tr>
          <th>Tramo sqft (≈ m²)</th>
          <th>Quincenal</th>
          <th>Mensual</th>
          <th>Profunda</th>
        </tr>
      </thead>
      <tbody>
  `;

  cfg.tiers.forEach(t => {
    const isMatch = highlightSqft > 0 && highlightSqft <= t.maxSqft && (t.id === 1 || highlightSqft >= t.minSqft);
    const m2Max = sqftToM2(t.maxSqft);
    const qPrice = getAdjustedPrice(t.biweekly, adj);
    const mPrice = getAdjustedPrice(t.monthly, adj);
    const dPrice = getAdjustedPrice(t.deep, adj);

    html += `
      <tr class="${isMatch ? 'tier-active' : ''}">
        <td>
          <strong>${escapeHtml(t.label)}</strong>
          <div style="font-size:10px; opacity:0.8;">≈ hasta ${m2Max} m²</div>
        </td>
        <td>$${qPrice}</td>
        <td>$${mPrice}</td>
        <td>$${dPrice}</td>
      </tr>
    `;
  });

  const isManual = highlightSqft > 3800;
  html += `
        <tr class="${isManual ? 'tier-active' : ''}" style="background:#fff8ed;">
          <td><strong>Más de 3,800 sqft</strong></td>
          <td colspan="3" style="font-size:11px; font-weight:700; color:#b7791f;">Cotizar manualmente</td>
        </tr>
      </tbody>
    </table>

    <div style="margin-top:14px; padding-top:10px; border-top:1px dashed var(--border); font-size:11px; color:var(--text-sec); line-height:1.5;">
      <div>✨ <strong>Extras:</strong> Horno $${cfg.extras.oven} · Nevera $${cfg.extras.fridge} · Persianas $${cfg.extras.blindsPerUnit} c/u</div>
      <div>⏱️ <strong>Por hora:</strong> Laundry/Extra $${cfg.hourlyRates.extraLaundry}/h · Mudanza vacía $${cfg.hourlyRates.emptyMove}/h · Post-obra $${cfg.hourlyRates.postConstructionPerPerson}/h</div>
      <div>🚗 <strong>Recargos:</strong> Palm Beach $${cfg.surcharges.palmBeach} · Otro FL $${cfg.surcharges.otherCountyFL} · +30 días $${cfg.surcharges.overdue30Days}</div>
      <div>👥 <strong>Equipo:</strong> Cobro $${cfg.team.chargeClientPerHour}/h · Pago ayudante $${cfg.team.helperPayPerHour}/h</div>
    </div>
  `;

  container.innerHTML = html;
}

function lqRecalculate() {
  const cfg = getPricingConfig();
  const adj = cfg.generalAdjustmentPercent || 0;
  const minVisit = getAdjustedPrice(cfg.minVisit, adj);

  let sugBase = 0;
  let isManual = false;
  let tierLabel = '';

  const sqftInput = document.getElementById('lqSqftInput');
  const sqft = parseInt(sqftInput ? sqftInput.value : 0, 10) || 0;

  // Actualizar m2 hint
  const m2Hint = document.getElementById('lqSqftM2Hint');
  if (m2Hint) m2Hint.textContent = `≈ ${sqftToM2(sqft)} m²`;

  if (_lqMode === 'hours') {
    const jobType = document.getElementById('lqHourlyJobType').value;
    let ratePerHour = cfg.hourlyRates.postConstructionPerPerson;
    if (jobType === 'empty_move') ratePerHour = cfg.hourlyRates.emptyMove;
    if (jobType === 'laundry_extra') ratePerHour = cfg.hourlyRates.extraLaundry;

    const people = parseInt(document.getElementById('lqHourlyPeople').value, 10) || 1;
    const hours = parseFloat(document.getElementById('lqHourlyHours').value) || 4;

    sugBase = Math.round(people * hours * ratePerHour);

    const formulaEl = document.getElementById('lqHourlyFormula');
    if (formulaEl) {
      formulaEl.innerHTML = `Fórmula: <strong>${people} persona(s)</strong> × <strong>${hours} hrs</strong> × <strong>$${ratePerHour}/h</strong> = <strong>$${sugBase}</strong>`;
    }

    const sugBanner = document.getElementById('lqSuggestedBanner');
    if (sugBanner) {
      sugBanner.innerHTML = `💡 Base por horas estimada: <strong style="font-size:16px; color:var(--primary);">$${sugBase}</strong> <span style="font-size:11px; color:var(--text-muted);">(desde $420 mudanza/post-obra)</span>`;
    }
  } else {
    // Modo por tabla
    const freqSelect = document.getElementById('lqFreqSelect');
    const freq = freqSelect ? freqSelect.value : '15';
    const priceRes = getSuggestedPrice(sqft, freq);

    if (!priceRes) {
      isManual = true;
      sugBase = 0;
      const sugBanner = document.getElementById('lqSuggestedBanner');
      if (sugBanner) {
        sugBanner.innerHTML = `<span style="color:#b7791f; font-weight:700;">⚠️ Más de 3,800 sqft: Sin precio automático → Cotizar manualmente</span>`;
      }
    } else {
      sugBase = priceRes;
      const cfgTiers = cfg.tiers || [];
      const matchedTier = cfgTiers.find(t => sqft <= t.maxSqft);
      tierLabel = matchedTier ? matchedTier.label : '';
      const sugBanner = document.getElementById('lqSuggestedBanner');
      if (sugBanner) {
        const isFirstDeep = (freq === 'deep');
        sugBanner.innerHTML = `💡 Precio sugerido por tabla: <strong style="font-size:17px; color:var(--primary);">$${sugBase}</strong> ${tierLabel ? `<span class="badge" style="background:#f5eaff; color:var(--primary); font-size:11px; font-weight:700;">${escapeHtml(tierLabel)}</span>` : ''} ${isFirstDeep ? '<span style="font-size:11px; color:#d97706; font-weight:600;">(Tarifa Profunda / 1ª visita)</span>' : ''}`;
      }
    }
  }

  // Resaltar tramo en la tabla de referencia lateral
  renderModalPricingReference(sqft);

  // Extras
  let extrasTotal = 0;
  const extrasList = [];
  if (document.getElementById('lqExtraOven').checked) {
    extrasTotal += cfg.extras.oven;
    extrasList.push(`Horno ($${cfg.extras.oven})`);
  }
  if (document.getElementById('lqExtraFridge').checked) {
    extrasTotal += cfg.extras.fridge;
    extrasList.push(`Nevera ($${cfg.extras.fridge})`);
  }
  if (document.getElementById('lqExtraBlinds').checked) {
    const qty = parseInt(document.getElementById('lqBlindsQty').value, 10) || 1;
    const cost = cfg.extras.blindsPerUnit * qty;
    extrasTotal += cost;
    extrasList.push(`Persianas (${qty}x $${cfg.extras.blindsPerUnit} = $${cost})`);
  }
  if (document.getElementById('lqExtraLaundry').checked) {
    const hrs = parseFloat(document.getElementById('lqLaundryHours').value) || 1;
    const cost = Math.round(cfg.hourlyRates.extraLaundry * hrs);
    extrasTotal += cost;
    extrasList.push(`Laundry/Org (${hrs}h = $${cost})`);
  }

  // Recargos
  let surchargesTotal = 0;
  const surchargesList = [];
  const county = document.getElementById('lqCounty').value;
  if (county === 'palm_beach') {
    surchargesTotal += cfg.surcharges.palmBeach;
    surchargesList.push(`Palm Beach (+$${cfg.surcharges.palmBeach})`);
  } else if (county === 'other_fl') {
    surchargesTotal += cfg.surcharges.otherCountyFL;
    surchargesList.push(`Otro FL (+$${cfg.surcharges.otherCountyFL})`);
  }
  if (document.getElementById('lqOverdue30').checked) {
    surchargesTotal += cfg.surcharges.overdue30Days;
    surchargesList.push(`Reanudación +30d (+$${cfg.surcharges.overdue30Days})`);
  }

  // Ajuste por complejidad
  const compAmt = parseFloat(document.getElementById('lqComplexityAmt').value) || 0;
  const compReason = (document.getElementById('lqComplexityReason').value || '').trim();

  // Descuento referido
  let discount = 0;
  if (document.getElementById('lqReferralDiscount').checked) {
    const discPct = parseFloat(document.getElementById('lqReferralPct').value) || 10;
    discount = Math.round((sugBase + extrasTotal + surchargesTotal) * (discPct / 100));
  }

  // Total acumulado
  const subtotal = sugBase + extrasTotal + surchargesTotal + compAmt - discount;
  const totalCalculado = Math.max(0, subtotal);

  // Input de precio final
  const finalInput = document.getElementById('lqFinalInput');
  if (!_lqFinalTouched && finalInput) {
    finalInput.value = totalCalculado;
  }
  const finalPrice = parseInt(finalInput ? finalInput.value : totalCalculado, 10) || totalCalculado;
  document.getElementById('lqFinalPrice').textContent = '$' + finalPrice;

  // Comparación con sugerido
  const diffEl = document.getElementById('lqPriceDiffBadge');
  if (diffEl) {
    if (sugBase > 0) {
      const diff = finalPrice - sugBase;
      const pct = Math.round((diff / sugBase) * 100);
      const sign = diff >= 0 ? '+' : '';
      diffEl.textContent = `${sign}$${diff} (${sign}${pct}%) vs sugerido`;
      diffEl.style.color = diff >= 0 ? '#15803d' : '#b91c1c';
    } else {
      diffEl.textContent = 'Cotización manual';
      diffEl.style.color = 'var(--text-sec)';
    }
  }

  // Alerta de visita mínima
  const minWarning = document.getElementById('lqMinVisitWarning');
  if (minWarning) {
    if (finalPrice < minVisit) {
      minWarning.style.display = 'block';
      minWarning.innerHTML = `⚠️ <strong>Por debajo de la visita mínima ($${minVisit})</strong>: Anggie decide si mantener este precio según su criterio.`;
    } else {
      minWarning.style.display = 'none';
    }
  }

  // Costo estimado de ayudantes y margen
  const people = parseInt(document.getElementById('lqTeamPeople').value, 10) || 1;
  const estHours = parseFloat(document.getElementById('lqEstHours').value) || 3;
  const helperRate = cfg.team.helperPayPerHour || 18;
  const helpersCount = Math.max(0, people - 1);
  const helpersCost = Math.round(helpersCount * estHours * helperRate);
  const margin = finalPrice - helpersCost;

  const costEl = document.getElementById('lqHelpersCostDisplay');
  if (costEl) costEl.textContent = `$${helpersCost} (${helpersCount} ayudante(s) × ${estHours}h × $${helperRate}/h)`;
  const marginEl = document.getElementById('lqMarginDisplay');
  if (marginEl) {
    marginEl.textContent = `$${margin}`;
    marginEl.style.color = margin >= 0 ? '#15803d' : '#b91c1c';
  }

  // Desglose visual
  const summaryEl = document.getElementById('lqBreakdownSummary');
  if (summaryEl) {
    const parts = [];
    if (sugBase > 0) parts.push(`Base: $${sugBase}`);
    if (extrasTotal > 0) parts.push(`Extras: +$${extrasTotal}`);
    if (surchargesTotal > 0) parts.push(`Recargos: +$${surchargesTotal}`);
    if (compAmt !== 0) parts.push(`Complejidad: ${compAmt > 0 ? '+' : ''}$${compAmt}`);
    if (discount > 0) parts.push(`Descuento: -$${discount}`);
    summaryEl.textContent = parts.join(' · ') || 'Sin ajustes adicionales';
  }
}

function lqOnFinalPriceUserChange() {
  _lqFinalTouched = true;
  lqRecalculate();
}

function lqResetFinalPriceToSuggested() {
  _lqFinalTouched = false;
  lqRecalculate();
}

function lqShowReviewStep() {
  if (!_lqCurrentLead) return;
  const lead = _lqCurrentLead;
  const finalPrice = parseInt(document.getElementById('lqFinalInput').value, 10) || 0;
  const sqft = parseInt(document.getElementById('lqSqftInput').value, 10) || 0;
  const m2 = sqftToM2(sqft);
  const freqSelect = document.getElementById('lqFreqSelect');
  const freqText = freqSelect ? freqSelect.options[freqSelect.selectedIndex].text : '';

  const cfg = getPricingConfig();
  const extras = [];
  if (document.getElementById('lqExtraOven').checked) extras.push(`Horno por dentro (+$${cfg.extras.oven})`);
  if (document.getElementById('lqExtraFridge').checked) extras.push(`Nevera por dentro (+$${cfg.extras.fridge})`);
  if (document.getElementById('lqExtraBlinds').checked) {
    const qty = document.getElementById('lqBlindsQty').value;
    extras.push(`Persianas (${qty} unidades)`);
  }
  if (document.getElementById('lqExtraLaundry').checked) {
    const hrs = document.getElementById('lqLaundryHours').value;
    extras.push(`Laundry/Organización (${hrs} hrs)`);
  }
  if (document.getElementById('lqOverdue30').checked) {
    extras.push('Reanudación servicio tras +30 días');
  }

  const county = document.getElementById('lqCounty').value;
  if (county === 'palm_beach') extras.push('Recargo distancia Palm Beach (+$40)');
  if (county === 'other_fl') extras.push('Recargo distancia FL (+$60)');

  const compAmt = parseFloat(document.getElementById('lqComplexityAmt').value) || 0;
  const compReason = (document.getElementById('lqComplexityReason').value || '').trim();
  if (compAmt !== 0) {
    extras.push(`Ajuste de complejidad (${compAmt > 0 ? '+' : ''}$${compAmt}${compReason ? ': ' + compReason : ''})`);
  }

  let text = `¡Hola ${lead.name}! 👋 Soy Anggie de *Ad Sparkling Cleaning* ✨\n\n`;
  text += `Te comparto tu propuesta de limpieza personalizada:\n\n`;
  text += `📍 *Dirección:* ${lead.address || 'Por confirmar'}\n`;
  if (_lqMode === 'hours') {
    const jobType = document.getElementById('lqHourlyJobType');
    text += `⏱️ *Modalidad:* Por horas (${jobType ? jobType.options[jobType.selectedIndex].text : 'Especial'})\n`;
  } else {
    text += `📐 *Tamaño:* ${sqft.toLocaleString()} sqft (~${m2} m²)\n`;
    text += `🗓 *Frecuencia:* ${freqText}\n`;
  }
  if (extras.length) {
    text += `✨ *Detalles incluidos:* ${extras.join(', ')}\n`;
  }
  text += `\n💰 *PRECIO FINAL ACORDADO: $${finalPrice}*\n\n`;
  text += `✅ Insumos profesionales y equipos de alta calidad 100% incluidos.\n`;
  text += `¿Te gustaría apartar tu fecha en la agenda? ¡Cuéntame qué día te conviene mejor! 🗓`;

  document.getElementById('lqWaPreviewText').value = text;
  document.getElementById('lqReviewStep').style.display = 'block';
  document.getElementById('lqReviewStep').scrollIntoView({ behavior: 'smooth' });
}

async function lqSendConfirmedWhatsApp() {
  if (!_lqCurrentLead) return;
  const lead = _lqCurrentLead;
  const text = document.getElementById('lqWaPreviewText').value || '';
  const cleanP = cleanPhone(lead.phone || '');

  window.open(`https://wa.me/${cleanP}?text=${encodeURIComponent(text)}`, '_blank');

  const res = await DataStore.updateLead(lead.id, { status: 'contactado' });
  if (lead) lead.status = 'contactado';
  loadLeads();
  showSyncToast(res, 'Cotización', 'enviada y lead actualizado');
}

function closeLeadQuoteModal() {
  document.getElementById('leadQuoteModal').style.display = 'none';
  _lqCurrentLead = null;
}

function lqConvertToClient() {
  if (!_lqCurrentLead) return;
  const lead = _lqCurrentLead;
  const finalPrice = parseInt(document.getElementById('lqFinalInput').value, 10) || 0;
  const planId = document.getElementById('lqPlan').value;
  const freq = document.getElementById('lqFreqSelect') ? document.getElementById('lqFreqSelect').value : '15';
  const sqft = parseInt(document.getElementById('lqSqftInput').value, 10) || 0;
  const compReason = (document.getElementById('lqComplexityReason').value || '').trim();

  closeLeadQuoteModal();
  showTab('clients');

  const form = document.getElementById('clientForm');
  form.style.display = 'block';

  document.getElementById('cId').value = '';
  document.getElementById('cName').value = lead.name || '';
  document.getElementById('cPhone').value = lead.phone || '';
  document.getElementById('cAddress').value = lead.address || '';
  document.getElementById('cSize').value = sqft || lead.size_sqft || '';
  document.getElementById('cFreq').value = freq || lead.frequency || '15';
  document.getElementById('cPrice').value = finalPrice || ''; // PRECIO FINAL
  if (planId) {
    const planEl = document.getElementById('cPlanId');
    if (planEl) planEl.value = planId;
  }

  // Guardar sugerido y motivo de ajuste en el campo de texto notes existente
  const noteDetails = `[Cotización: Final $${finalPrice}${compReason ? ' · Motivo: ' + compReason : ''}]`;
  document.getElementById('cNotes').value = lead.notes ? `${noteDetails} - ${lead.notes}` : noteDetails;
  document.getElementById('cFormTitle').textContent = 'Convertir Lead a Cliente';

  const originEl = document.getElementById('cOriginLeadId');
  if (originEl) originEl.value = lead.id;
  form.scrollIntoView({ behavior: 'smooth' });
}

async function saveManualLead() {
  const name = document.getElementById('lName').value.trim();
  const phone = document.getElementById('lPhone').value.trim();
  const address = document.getElementById('lAddress').value.trim();
  const size = document.getElementById('lSize').value ? parseInt(document.getElementById('lSize').value) : null;
  const freq = document.getElementById('lFreq').value || null;
  const notes = document.getElementById('lNotes').value.trim();

  if (!name || !phone) {
    showToast('Por favor ingresa al menos nombre y teléfono del lead.');
    return;
  }

  const res = await DataStore.saveLead({
    name, phone, address, size_sqft: size, frequency: freq, notes, status: 'nuevo'
  });

  document.getElementById('lName').value = '';
  document.getElementById('lPhone').value = '';
  document.getElementById('lAddress').value = '';
  document.getElementById('lSize').value = '';
  document.getElementById('lFreq').value = '';
  document.getElementById('lNotes').value = '';
  toggleForm('leadForm');
  loadLeads();
  showSyncToast(res, 'Lead', 'guardado');
}

function convertLeadToClient(leadId) {
  const lead = allLeads.find(l => l.id == leadId);
  if (!lead) return;

  showTab('clients');
  const form = document.getElementById('clientForm');
  form.style.display = 'block';

  document.getElementById('cId').value = '';
  document.getElementById('cReferralCode').value = lead.referral_code || '';
  document.getElementById('cName').value = lead.name || '';
  document.getElementById('cPhone').value = lead.phone || '';
  document.getElementById('cAddress').value = lead.address || '';
  document.getElementById('cSize').value = lead.size_sqft || '';
  document.getElementById('cFreq').value = lead.frequency || '';

  if (lead.size_sqft && lead.frequency) {
    const sug = getSuggestedPrice(lead.size_sqft, lead.frequency);
    document.getElementById('cPrice').value = sug || '';
  } else {
    document.getElementById('cPrice').value = '';
  }

  document.getElementById('cNotes').value = lead.notes ? `Lead convertido. Notas: ${lead.notes}` : 'Lead convertido desde la web';
  document.getElementById('cFormTitle').textContent = 'Convertir Lead a Cliente';
  // Guardar el ID del lead origen para eliminarlo al guardar el cliente
  const originEl = document.getElementById('cOriginLeadId');
  if (originEl) originEl.value = leadId;
  form.scrollIntoView({ behavior: 'smooth' });
}

// ============================================
// CLIENTES
// ============================================
let allClients = [];

function loadClients() {
  allClients = DataStore.getClients();
  renderClientsTable(allClients);
}

function renderClientsTable(clients) {
  const container = document.getElementById('clientsTable');
  if (!clients || clients.length === 0) {
    container.innerHTML = '<p class="empty">No hay clientes registrados aún.</p>';
    return;
  }

  container.innerHTML = clients.map(c => {
    const isActivo = c.status === 'activo';
    const isPausado = c.status === 'pausado';
    const statusColor = isActivo ? 'var(--success)' : (isPausado ? '#b45309' : 'var(--text-muted)');
    const statusBg = isActivo ? 'var(--success-bg)' : (isPausado ? '#fef3c7' : '#f0ecf4');
    const mapsUrl = c.address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address + ', Miami, FL')}`
      : `https://www.google.com/maps/search/?api=1&query=Miami+FL`;
    const nextVisit = c.next_visit ? formatDate(c.next_visit) : '—';
    const lastVisit = c.last_visit ? formatDate(c.last_visit) : '—';
    const ltv = c.lifetime_value ? `$${c.lifetime_value.toLocaleString()}` : `$${parseFloat(c.base_price || 0)}`;
    const phoneClean = cleanPhone(c.phone);
    const phoneDisplay = c.phone || 'Sin teléfono';

    return `
    <div class="dash-item dash-item--card client-card" data-client-id="${escapeHtml(c.id)}">

      <!-- Fila principal: Identidad, Estado y Menú de Opciones -->
      <div class="client-card-header">
        <div class="client-identity">
          <div class="client-name">${escapeHtml(c.name)}</div>
          <div class="client-phone-wrap">
            <a href="tel:${phoneClean}" class="client-phone-link" title="Llamar a ${escapeHtml(c.name)}">
              <span>📞</span>
              <span>${escapeHtml(phoneDisplay)}</span>
            </a>
          </div>
        </div>

        <div class="client-header-badges">
          <span class="client-status-badge" style="background:${statusBg}; color:${statusColor};">
            ${escapeHtml(c.status || 'activo')}
          </span>

          <!-- Menú de opciones secundarias (Ley de Fitts: separado de acciones frecuentes) -->
          <div class="client-actions-dropdown-wrap">
            <button type="button"
                    class="btn-client-more"
                    aria-label="Más opciones para ${escapeHtml(c.name)}"
                    title="Más opciones"
                    onclick="toggleClientMenu(event, '${escapeHtml(c.id)}')">
              <span style="font-size:18px; line-height:1; font-weight:bold;">⋮</span>
            </button>
            <div id="clientMenu-${escapeHtml(c.id)}" class="client-dropdown-menu" style="display:none;">
              <button type="button" class="client-dropdown-item" onclick="editClient('${escapeHtml(c.id)}'); toggleClientMenu(event, '${escapeHtml(c.id)}')">
                <span class="dropdown-item-icon">✏️</span>
                <span>Editar cliente</span>
              </button>
              <div class="client-dropdown-divider"></div>
              <button type="button" class="client-dropdown-item client-dropdown-item--danger" onclick="openClientDeleteModal('${escapeHtml(c.id)}'); toggleClientMenu(event, '${escapeHtml(c.id)}')">
                <span class="dropdown-item-icon">🗑️</span>
                <span>Eliminar cliente</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Métricas Clave -->
      <div class="card-info-grid client-metrics-grid">
        <div class="metric-cell">
          <div class="metric-label">Próxima cita</div>
          <div class="metric-value">${nextVisit}</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Última limpieza</div>
          <div class="metric-value">${lastVisit}</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Precio base</div>
          <div class="metric-value">$${parseFloat(c.base_price || 0)}</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Valor total</div>
          <div class="metric-value metric-value--primary">${ltv}</div>
        </div>
      </div>

      <!-- Indicador de Programa de Referidos -->
      ${(() => {
        const refCount = c.referrals || 0;
        if (refCount === 0) return '';
        const slots = [1, 2, '🎁'].map((txt, i) => {
          const filled = refCount > i;
          const bg = filled ? 'var(--primary)' : '#fff';
          const color = filled ? '#fff' : 'var(--text-muted)';
          return `<div style="width:22px; height:22px; border-radius:50%; border:1px solid var(--border); display:flex; align-items:center; justify-content:center; font-size:10px; background:${bg}; color:${color}; font-weight:bold;">${txt}</div>`;
        }).join('');
        return `
        <div class="client-referral-banner">
          <div class="referral-text">Referidos: ${refCount}/3 ${refCount >= 3 ? '⭐ ¡Premio Extra Activado!' : ''}</div>
          <div style="display:flex; gap:6px;">${slots}</div>
        </div>`;
      })()}

      <!-- Dirección -->
      ${c.address ? `
      <div class="client-address-row">
        <span class="address-icon">📍</span>
        <span class="address-text">${escapeHtml(c.address)}</span>
      </div>` : ''}

      <!-- Acciones Principales (Ley de Fitts: Botones grandes >= 44px, alta prioridad) -->
      <div class="client-primary-actions">
        <button type="button"
                class="btn-client-primary btn-client-primary--appt"
                onclick="scheduleForClient('${escapeHtml(c.id)}')"
                title="Agendar nueva cita">
          <span class="btn-icon">📅</span>
          <span>Agendar cita</span>
        </button>

        <a href="https://wa.me/${phoneClean}"
           target="_blank"
           rel="noopener noreferrer"
           class="btn-client-primary btn-client-primary--wa"
           title="Enviar WhatsApp">
          <span class="btn-icon">💬</span>
          <span>WhatsApp</span>
        </a>
      </div>

      <!-- Acciones Secundarias de Soporte (Portal & Mapa) -->
      <div class="client-secondary-actions">
        <button type="button"
                class="btn-client-secondary"
                onclick="openClientPortalModal('${escapeHtml(c.id)}')"
                title="Acceso a Portal y Referidos">
          <span>📱 Portal & Referidos</span>
        </button>
        <a href="${mapsUrl}"
           target="_blank"
           rel="noopener noreferrer"
           class="btn-client-secondary"
           title="Ver en Google Maps">
          <span>🗺️ Ver en Mapa</span>
        </a>
      </div>

    </div>`;
  }).join('');
}

let currentSelectedClientForModal = null;

function openClientPortalModal(clientId) {
  const client = allClients.find(c => c.id == clientId);
  if (!client) return;

  currentSelectedClientForModal = client;
  const phone = cleanPhone(client.phone);
  const baseUrl = window.location.href.split('admin.html')[0];
  const portalUrl = `${baseUrl}portal.html?phone=${phone}`;
  const refCode = client.referral_code || ('AD-' + (client.name ? client.name.split(' ')[0].toUpperCase() : 'VIP') + '-' + String(client.id).slice(-4));

  document.getElementById('cpClientName').textContent = client.name;
  document.getElementById('cpClientPhone').textContent = client.phone || 'Sin teléfono';
  document.getElementById('cpReferralCode').textContent = refCode;
  document.getElementById('cpDirectUrl').value = portalUrl;

  const waMsg = `¡Hola ${client.name}! ✨ Te comparto tu acceso exclusivo al Portal de Clientes de *Ad Sparkling Cleaning*.\n\n📲 Ingresa aquí para ver tus próximas limpiezas, historial, facturas y descargar tu App:\n🔗 ${portalUrl}\n\n🎁 *Tu Código de Referidos:* ${refCode}\n¡Invita a tus amigos y gana un servicio extra gratis al acumular 3 referidos!\n\n¡Gracias por confiar en nosotros! 🏠✨`;

  const btnWa = document.getElementById('btnSendWaPortal');
  if (btnWa) {
    btnWa.href = `https://wa.me/${phone}?text=${encodeURIComponent(waMsg)}`;
  }

  const btnOpen = document.getElementById('btnOpenPortalTab');
  if (btnOpen) {
    btnOpen.href = portalUrl;
  }

  const modal = document.getElementById('clientPortalModal');
  if (modal) modal.style.display = 'flex';
}

function closeClientPortalModal() {
  const modal = document.getElementById('clientPortalModal');
  if (modal) modal.style.display = 'none';
}

function copyClientPortalUrl() {
  const input = document.getElementById('cpDirectUrl');
  if (!input) return;
  navigator.clipboard.writeText(input.value).then(() => {
    showToast('¡Enlace del portal copiado al portapapeles! 📋');
  }).catch(() => {
    input.select();
    document.execCommand('copy');
    showToast('¡Enlace copiado! 📋');
  });
}

function filterClients(query) {
  const q = query.toLowerCase().trim();
  if (!q) {
    renderClientsTable(allClients);
    return;
  }
  const filtered = allClients.filter(c =>
    (c.name && c.name.toLowerCase().includes(q)) ||
    (c.phone && c.phone.includes(q)) ||
    (c.address && c.address.toLowerCase().includes(q)) ||
    (c.notes && c.notes.toLowerCase().includes(q))
  );
  renderClientsTable(filtered);
}

function populatePlanSelect() {
  const select = document.getElementById('cPlanId');
  if (!select) return;
  const plans = DataStore.getPlans().filter(p => p.active !== false);
  select.innerHTML = '<option value="">Sin plan asignado</option>' + plans.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} ($${parseFloat(p.price || 0)})</option>`).join('');
}

function checkContractState() {
  const clientId = document.getElementById('cId').value;
  const selectedPlanId = document.getElementById('cPlanId').value;
  const btn = document.getElementById('btnGenContract');
  const statusDiv = document.getElementById('cContractStatus');

  if (!clientId) {
    statusDiv.innerHTML = '';
    btn.style.display = selectedPlanId ? 'block' : 'none';
    return;
  }

  const activeContract = DataStore.getActiveContractForClient(clientId);

  if (!activeContract) {
    statusDiv.innerHTML = 'Sin contrato activo';
    statusDiv.style.color = 'var(--text-sec)';
    btn.style.display = selectedPlanId ? 'block' : 'none';
  } else {
    if (activeContract.accepted) {
      statusDiv.innerHTML = `Aceptado el ${formatDate(activeContract.accepted_at)}`;
      statusDiv.style.color = 'var(--success)';
    } else {
      statusDiv.innerHTML = 'Pendiente de aceptar';
      statusDiv.style.color = '#f57c00'; // Amber
    }
    btn.style.display = (selectedPlanId && selectedPlanId !== activeContract.plan_id) ? 'block' : 'none';
  }

  // Render Contracts History
  const historyDiv = document.getElementById('cContractsHistory');
  if (historyDiv) {
    const allContracts = DataStore.getContracts().filter(c => c.client_id === clientId).sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
    if (allContracts.length > 0) {
      historyDiv.innerHTML = `
        <div style="font-size:12px; font-weight:bold; color:var(--text-color); margin-bottom:6px;">Historial de Contratos:</div>
        <table class="data-table" style="font-size:12px;">
          <thead><tr><th>Fecha</th><th>Plan</th><th>Estado</th><th>PDF</th></tr></thead>
          <tbody>
            ${allContracts.map(c => {
              const p = DataStore.getPlans().find(pl => pl.id === c.plan_id);
              const pName = p ? p.name : 'Desconocido';
              const stateText = c.status === 'activo' ? (c.accepted ? 'Activo (Aceptado)' : 'Activo (Pendiente)') : 'Reemplazado';
              const btnHtml = (c.accepted && c.pdf_url) ? `<button type="button" onclick="viewContractPdf('${escapeHtml(c.pdf_url)}')" style="background:var(--primary); color:#fff; border:none; padding:4px 8px; border-radius:4px; font-size:11px; cursor:pointer;">Ver PDF</button>` : '-';
              return `<tr>
                <td>${formatDate(c.created_at)}</td>
                <td>${escapeHtml(pName)}</td>
                <td>${escapeHtml(stateText)}</td>
                <td>${btnHtml}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      `;
    } else {
      historyDiv.innerHTML = '';
    }
  }

  // Render Cleaning History
  const cleaningDiv = document.getElementById('cCleaningHistory');
  if (cleaningDiv) {
    const allAppts = DataStore.getAppointments().filter(a => a.client_id === clientId && a.status === 'completada' && a.duration_minutes).sort((a,b) => new Date(b.date) - new Date(a.date));

    if (allAppts.length > 0) {
      const totalMins = allAppts.reduce((sum, a) => sum + (a.duration_minutes || 0), 0);
      const avgMins = Math.round(totalMins / allAppts.length);

      cleaningDiv.innerHTML = `
        <div style="font-size:12px; font-weight:bold; color:var(--text-color); margin-bottom:6px; margin-top:12px;">Historial de Tiempos de Limpieza:</div>
        <table class="data-table" style="font-size:12px;">
          <thead><tr><th>Fecha</th><th>Duración</th></tr></thead>
          <tbody>
            ${allAppts.map(a => `<tr>
                <td>${formatDate(a.date)}</td>
                <td>${formatDuration(a.duration_minutes)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div style="font-size:12px; font-weight:bold; margin-top:6px; color:var(--primary);">Promedio: ${formatDuration(avgMins)}</div>
      `;
    } else {
      cleaningDiv.innerHTML = '';
    }
  }
}

async function viewContractPdf(path) {
  if (!adminToken) return;
  try {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'signedUrl', token: adminToken, path })
    });
    const data = await res.json();
    if (data.url) {
      window.open(data.url, '_blank');
    } else {
      showToast('No se pudo obtener el PDF: ' + (data.error || 'Error desconocido'));
    }
  } catch(e) {
    showToast('Error de conexión');
  }
}
async function generateContract() {
  const clientId = document.getElementById('cId').value;
  const planId = document.getElementById('cPlanId').value;

  if (!clientId) {
    showToast('Por favor guarda el cliente primero antes de generar el contrato.');
    return;
  }

  if (!planId) return;

  const activeContract = DataStore.getActiveContractForClient(clientId);
  if (activeContract) {
    await DataStore.saveContract({ ...activeContract, status: 'reemplazado' });
  }

  const res = await DataStore.saveContract({
    client_id: clientId,
    plan_id: planId,
    status: 'activo',
    accepted: false,
    start_date: new Date().toISOString().split('T')[0]
  });

  checkContractState();
  if (res && res.success) {
    showToast('Contrato generado. El cliente lo verá en su portal para aceptarlo. ✅');
  } else {
    showToast('Contrato guardado localmente. No confirmado en la nube: ' + (res?.error || 'Sin conexión'), 'warning');
  }
}

function resetClientForm() {
  document.getElementById('cId').value = '';
  document.getElementById('cName').value = '';
  document.getElementById('cPhone').value = '';
  document.getElementById('cAddress').value = '';
  document.getElementById('cSize').value = '';
  document.getElementById('cFreq').value = '';
  document.getElementById('cPrice').value = '';
  document.getElementById('cNextVisit').value = '';
  document.getElementById('cNotes').value = '';
  document.getElementById('cStatus').value = 'activo';
  document.getElementById('cFormTitle').textContent = 'Agregar Cliente';
  populatePlanSelect();
  document.getElementById('cPlanId').value = '';
  const originEl = document.getElementById('cOriginLeadId');
  if (originEl) originEl.value = '';
  checkContractState();
}

function editClient(id) {
  const client = allClients.find(c => c.id == id);
  if (!client) return;

  const form = document.getElementById('clientForm');
  form.style.display = 'block';

  document.getElementById('cId').value = client.id;
  document.getElementById('cName').value = client.name || '';
  document.getElementById('cPhone').value = client.phone || '';
  document.getElementById('cAddress').value = client.address || '';
  document.getElementById('cSize').value = client.size_sqft || '';
  document.getElementById('cFreq').value = client.frequency || '';
  document.getElementById('cPrice').value = client.base_price || '';
  document.getElementById('cNextVisit').value = client.next_visit || '';
  document.getElementById('cNotes').value = client.notes || '';
  document.getElementById('cStatus').value = client.status || 'activo';
  document.getElementById('cFormTitle').textContent = 'Editar Cliente: ' + client.name;

  populatePlanSelect();
  const activeContract = DataStore.getActiveContractForClient(client.id);
  if (activeContract) {
    document.getElementById('cPlanId').value = activeContract.plan_id;
  } else {
    document.getElementById('cPlanId').value = '';
  }
  checkContractState();

  form.scrollIntoView({ behavior: 'smooth' });
}

async function saveClient() {
  const id = document.getElementById('cId').value;
  const refCode = document.getElementById('cReferralCode').value;
  const name = document.getElementById('cName').value.trim();
  const phone = document.getElementById('cPhone').value.trim();
  const address = document.getElementById('cAddress').value.trim();
  const size = document.getElementById('cSize').value ? parseInt(document.getElementById('cSize').value) : null;
  const freq = document.getElementById('cFreq').value || null;
  const price = document.getElementById('cPrice').value ? parseInt(document.getElementById('cPrice').value) : null;
  const nextVisit = document.getElementById('cNextVisit').value || null;
  const notes = document.getElementById('cNotes').value.trim();
  const status = document.getElementById('cStatus').value || 'activo';

  if (!name || !phone || !address) {
    showToast('Nombre, teléfono y dirección son obligatorios.');
    return;
  }

  const cleanPhoneStr = String(phone).replace(/[^0-9]/g, '');

  const clientData = {
    id: id || undefined,
    name,
    phone: cleanPhoneStr,
    address,
    size_sqft: size,
    frequency: freq,
    base_price: price,
    next_visit: nextVisit,
    notes,
    status
  };

  if (!id && refCode) {
    const referrer = allClients.find(c => c.id && c.id.toUpperCase().startsWith(refCode.toUpperCase()));
    if (referrer) {
      referrer.referrals = (referrer.referrals || 0) + 1;
      await DataStore.updateClient(referrer.id, { referrals: referrer.referrals });
      showToast(`¡Referido sumado a ${referrer.name}! 🎁`);
    }
  }

  const res = await DataStore.saveClient(clientData);

  // Eliminar lead de origen si este cliente fue convertido desde un lead
  if (!id) {
    const originLeadId = document.getElementById('cOriginLeadId') ? document.getElementById('cOriginLeadId').value : '';
    if (originLeadId) {
      await DataStore.deleteLead(originLeadId);
      if (res && res.success) {
        showToast('✅ Lead convertido a cliente y eliminado de la lista');
      } else {
        showToast('Guardado localmente. No confirmado en la nube: ' + (res?.error || 'Sin conexión'), 'warning');
      }
    } else {
      if (res && res.success) {
        showToast('Cliente guardado con éxito ✅');
      } else {
        showToast('Guardado localmente. No confirmado en la nube: ' + (res?.error || 'Sin conexión'), 'warning');
      }
    }
  } else {
    if (res && res.success) {
      showToast('Cliente actualizado con éxito ✅');
    } else {
      showToast('Actualizado localmente. No confirmado en la nube: ' + (res?.error || 'Sin conexión'), 'warning');
    }
  }

  toggleForm('clientForm');
  resetClientForm();
  loadClients();
  loadDashboard();
}

// ============================================
// GESTIÓN DE ACCIONES Y MODAL DE ELIMINACIÓN DE CLIENTES (FASE 3.1)
// ============================================
let currentClientToDeleteId = null;

function toggleClientMenu(event, clientId) {
  if (event && typeof event.stopPropagation === 'function') {
    event.stopPropagation();
  }
  const targetMenu = document.getElementById(`clientMenu-${clientId}`);
  if (!targetMenu) return;
  const isCurrentlyOpen = targetMenu.style.display === 'block';

  // Cerrar cualquier otro menú abierto
  document.querySelectorAll('.client-dropdown-menu').forEach(m => {
    m.style.display = 'none';
  });

  if (!isCurrentlyOpen) {
    targetMenu.style.display = 'block';
  }
}

function openClientDeleteModal(id) {
  const client = (allClients || []).find(c => String(c.id) === String(id));
  currentClientToDeleteId = id;
  const nameEl = document.getElementById('deleteClientModalName');
  if (nameEl) {
    nameEl.textContent = client ? client.name : 'este cliente';
  }
  const modal = document.getElementById('clientDeleteModal');
  if (modal) {
    modal.style.display = 'flex';
  } else {
    // Fallback de seguridad en caso de ausencia del modal en DOM
    if (confirm(`¿Seguro que deseas eliminar a ${client ? client.name : 'este cliente'}?`)) {
      executeDeleteClient(id);
    }
  }
}

function closeClientDeleteModal() {
  currentClientToDeleteId = null;
  const modal = document.getElementById('clientDeleteModal');
  if (modal) modal.style.display = 'none';
}

async function confirmClientDelete() {
  if (!currentClientToDeleteId) return;
  const id = currentClientToDeleteId;
  closeClientDeleteModal();
  await executeDeleteClient(id);
}

async function executeDeleteClient(id) {
  const res = await DataStore.deleteClient(id);
  loadClients();
  loadDashboard();
  showDeleteSyncToast(res, 'Cliente');
  return res;
}

async function deleteClient(id) {
  openClientDeleteModal(id);
}

// Cierre automático de dropdowns al hacer clic fuera o presionar Esc
document.addEventListener('click', function(e) {
  if (!e.target.closest('.client-actions-dropdown-wrap')) {
    document.querySelectorAll('.client-dropdown-menu').forEach(function(m) {
      m.style.display = 'none';
    });
  }
});

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    document.querySelectorAll('.client-dropdown-menu').forEach(function(m) {
      m.style.display = 'none';
    });
    closeClientDeleteModal();
    closeApptDeleteModal();
  }
});

function scheduleForClient(clientId) {
  showTab('appointments');
  const form = document.getElementById('apptForm');
  form.style.display = 'block';

  const select = document.getElementById('aClient');
  select.value = clientId;
  onClientSelectChange();

  document.getElementById('aDate').value = new Date().toISOString().split('T')[0];
  form.scrollIntoView({ behavior: 'smooth' });
}

// ============================================
// CITAS & CALENDARIO VIOLETA
// ============================================
let allAppointments = [];
let calCurrentYear = new Date().getFullYear();
let calCurrentMonth = new Date().getMonth(); // 0-11
let calSelectedDateStr = new Date().toISOString().split('T')[0];
let currentApptView = 'calendar';

const MONTH_NAMES_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MONTH_NAMES_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function setApptView(view) {
  currentApptView = view;
  const calView = document.getElementById('apptCalendarView');
  const listView = document.getElementById('apptListView');
  const btnCal = document.getElementById('btnViewCal');
  const btnList = document.getElementById('btnViewList');

  if (view === 'calendar') {
    if (calView) calView.style.display = 'grid';
    if (listView) listView.style.display = 'none';
    if (btnCal) btnCal.classList.add('active');
    if (btnList) btnList.classList.remove('active');
    renderAppointmentsCalendar();
    renderCalendarActivities();
  } else {
    if (calView) calView.style.display = 'none';
    if (listView) listView.style.display = 'block';
    if (btnCal) btnCal.classList.remove('active');
    if (btnList) btnList.classList.add('active');
    renderAppointmentsTable(allAppointments);
  }
}

function loadAppointments() {
  allAppointments = DataStore.getAppointments();

  if (currentApptView === 'calendar') {
    renderAppointmentsCalendar();
    renderCalendarActivities();
  } else {
    const filterInput = document.getElementById('filterApptDate');
    if (filterInput && filterInput.value) {
      filterAppointmentsByDate(filterInput.value);
    } else {
      renderAppointmentsTable(allAppointments);
    }
  }
}

function navCalendar(delta) {
  calCurrentMonth += delta;
  if (calCurrentMonth > 11) {
    calCurrentMonth = 0;
    calCurrentYear++;
  } else if (calCurrentMonth < 0) {
    calCurrentMonth = 11;
    calCurrentYear--;
  }
  renderAppointmentsCalendar();
}

function goCalendarToday() {
  const today = new Date();
  calCurrentYear = today.getFullYear();
  calCurrentMonth = today.getMonth();
  calSelectedDateStr = today.toISOString().split('T')[0];
  renderAppointmentsCalendar();
  renderCalendarActivities();
}

function selectCalendarDate(dateStr) {
  calSelectedDateStr = dateStr;
  renderAppointmentsCalendar();
  renderCalendarActivities();
}

function quickAddApptForSelectedDate() {
  resetApptForm();
  document.getElementById('aDate').value = calSelectedDateStr;
  const form = document.getElementById('apptForm');
  if (form) {
    form.style.display = 'block';
    form.scrollIntoView({ behavior: 'smooth' });
  }
}

function renderAppointmentsCalendar() {
  const titleEl = document.getElementById('calMonthYearTitle');
  const gridEl = document.getElementById('calDaysGrid');
  if (!gridEl) return;

  const monthName = (currentLang === 'es' ? MONTH_NAMES_ES : MONTH_NAMES_EN)[calCurrentMonth];
  if (titleEl) {
    titleEl.textContent = `${monthName.toUpperCase()} ${calCurrentYear}`;
  }

  const firstDayIndex = new Date(calCurrentYear, calCurrentMonth, 1).getDay(); // 0 = Dom
  const totalDaysInMonth = new Date(calCurrentYear, calCurrentMonth + 1, 0).getDate();
  const prevMonthTotalDays = new Date(calCurrentYear, calCurrentMonth, 0).getDate();

  const todayStr = new Date().toISOString().split('T')[0];

  // Agrupar citas por fecha
  const apptsByDate = {};
  allAppointments.forEach(a => {
    if (a.date) {
      apptsByDate[a.date] = (apptsByDate[a.date] || 0) + 1;
    }
  });

  let html = '';

  // Días del mes anterior
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    const dayNum = prevMonthTotalDays - i;
    const prevMonth = calCurrentMonth === 0 ? 11 : calCurrentMonth - 1;
    const prevYear = calCurrentMonth === 0 ? calCurrentYear - 1 : calCurrentYear;
    const dateStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    html += `<div class="cal-day-cell other-month" onclick="selectCalendarDate('${dateStr}')">${dayNum}</div>`;
  }

  // Días del mes actual
  for (let d = 1; d <= totalDaysInMonth; d++) {
    const dateStr = `${calCurrentYear}-${String(calCurrentMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isToday = dateStr === todayStr;
    const isSelected = dateStr === calSelectedDateStr;
    const count = apptsByDate[dateStr] || 0;
    const hasAppts = count > 0;

    let classes = ['cal-day-cell'];
    if (isToday) classes.push('today');
    if (isSelected) classes.push('selected');
    if (hasAppts) classes.push('has-appts');

    html += `<div class="${classes.join(' ')}" onclick="selectCalendarDate('${dateStr}')" title="${count ? count + ' cita(s)' : ''}">${d}</div>`;
  }

  // Días del mes siguiente para completar la cuadrícula (hasta múltiplo de 7)
  const totalCells = firstDayIndex + totalDaysInMonth;
  const nextDays = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
  for (let n = 1; n <= nextDays; n++) {
    const nextMonth = calCurrentMonth === 11 ? 0 : calCurrentMonth + 1;
    const nextYear = calCurrentMonth === 11 ? calCurrentYear + 1 : calCurrentYear;
    const dateStr = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
    html += `<div class="cal-day-cell other-month" onclick="selectCalendarDate('${dateStr}')">${n}</div>`;
  }

  gridEl.innerHTML = html;
}

function renderCalendarActivities() {
  const container = document.getElementById('calDayActivitiesList');
  const titleEl = document.getElementById('calSelectedDayTitle');
  const subEl = document.getElementById('calSelectedDaySubtitle');
  if (!container) return;

  const dayAppts = allAppointments.filter(a => a.date === calSelectedDateStr);
  const formattedDate = formatDate(calSelectedDateStr);

  if (titleEl) {
    titleEl.textContent = `📅 ${formattedDate}`;
  }
  if (subEl) {
    subEl.textContent = `${dayAppts.length} ${dayAppts.length === 1 ? 'actividad programada' : 'actividades programadas'}`;
  }

  if (dayAppts.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding:32px 16px; background:var(--bg-alt); border-radius:12px; border:1px dashed var(--border);">
        <div style="font-size:32px; margin-bottom:8px;">☕</div>
        <strong style="font-size:15px; color:var(--text-sec); display:block;">No hay citas agendadas para este día</strong>
        <p style="font-size:13px; color:var(--text-muted); margin:4px 0 16px;">Puedes programar un nuevo servicio o asignar un cliente a esta fecha.</p>
        <button class="btn-action-pill" onclick="quickAddApptForSelectedDate()" style="background:var(--primary); color:#fff; padding:8px 18px;">+ Agendar Cita Aquí</button>
      </div>
    `;
    return;
  }

  container.innerHTML = dayAppts.map(a => `
    <div class="cal-activity-card status-${escapeHtml(a.status)}">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px; gap:8px;">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <span class="cal-activity-time-badge">⏰ ${escapeHtml(a.time || '09:00 AM')}</span>
          <strong style="font-size:16px; color:var(--primary);">${escapeHtml(a.clients?.name || 'Cliente')}</strong>
        </div>
        <div style="text-align:right;">
          <div style="font-size:18px; font-weight:900; color:var(--primary);">$${parseFloat(a.price || 0).toFixed(2)}</div>
        </div>
      </div>

      <div style="font-size:13px; color:var(--text-sec); margin-bottom:12px; background:var(--bg-alt); border:1px solid var(--border); padding:10px 12px; border-radius:8px;">
        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px;">
          <span>📍 <strong>Dirección:</strong> ${escapeHtml(a.clients?.address || 'Sin dirección')}</span>
          ${a.clients?.address ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.clients.address)}" target="_blank" style="text-decoration:none; font-size:12px; font-weight:700; color:var(--primary);" title="Ver en Google Maps">🗺️ Mapa y Ruta</a>` : ''}
        </div>
        ${a.addons && a.addons.length ? `<div style="margin-top:4px;">✨ <strong>Extras:</strong> ${Array.isArray(a.addons) ? a.addons.map(escapeHtml).join(', ') : escapeHtml(a.addons)}</div>` : ''}
        ${a.notes ? `<div style="margin-top:4px;">📝 <strong>Notas:</strong> ${escapeHtml(a.notes)}</div>` : ''}
        ${a.status === 'en_progreso' && a.started_at ? `<div style="margin-top:4px; color:#f57c00; font-weight:600;">🧹 En progreso desde: ${new Date(a.started_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>` : ''}
        ${a.status === 'pausada' ? `<div style="margin-top:4px; color:#f57c00; font-weight:600;">⏸️ Pausada (${formatDuration(a.accumulated_minutes || 0)})</div>` : ''}
        ${a.status === 'completada' && a.duration_minutes ? `<div style="margin-top:4px; color:var(--success); font-weight:600;">✓ Limpieza completada en: ${formatDuration(a.duration_minutes)}</div>` : ''}
      </div>

      <div class="card-actions-row" style="flex-wrap:wrap; justify-content:space-between; align-items:center;">
        <div>
          <select class="status-select status-${escapeHtml(a.status)}" onchange="changeApptStatus('${escapeHtml(a.id)}', this.value)" style="padding:6px 10px; font-size:12px;">
            <option value="pendiente" ${a.status === 'pendiente' ? 'selected' : ''}>⏳ Pendiente</option>
            <option value="en_progreso" ${a.status === 'en_progreso' ? 'selected' : ''}>🧹 En progreso</option>
            <option value="pausada" ${a.status === 'pausada' ? 'selected' : ''}>⏸️ Pausada</option>
            <option value="completada" ${a.status === 'completada' ? 'selected' : ''}>✅ Completada</option>
            <option value="cancelada" ${a.status === 'cancelada' ? 'selected' : ''}>❌ Cancelada</option>
          </select>
        </div>

        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${a.status === 'pendiente' ? `
            <button class="btn-action-pill" onclick="startCleaning('${escapeHtml(a.id)}')" style="background:var(--primary); color:#fff;">▶️ Iniciar</button>
            <a href="https://wa.me/${cleanPhone(a.clients?.phone || '')}?text=${encodeURIComponent('¡Hola! Anggie está en camino/comenzando tu limpieza de hoy 🧹✨')}" target="_blank" class="btn-action-pill" style="background:#25d366; color:#fff; text-decoration:none;">💬 Voy en camino</a>
          ` : a.status === 'en_progreso' ? `
            <button class="btn-action-pill" onclick="pauseCleaning('${escapeHtml(a.id)}')" style="background:#f57c00; color:#fff;">⏸️ Pausar</button>
            <button class="btn-action-pill" onclick="finishCleaning('${escapeHtml(a.id)}')" style="background:#4caf50; color:#fff;">✅ Finalizar</button>
          ` : a.status === 'pausada' ? `
            <button class="btn-action-pill" onclick="resumeCleaning('${escapeHtml(a.id)}')" style="background:var(--primary); color:#fff;">▶️ Reanudar</button>
            <button class="btn-action-pill" onclick="finishCleaning('${escapeHtml(a.id)}')" style="background:#4caf50; color:#fff;">✅ Finalizar</button>
          ` : a.status === 'completada' ? `
            <a href="https://wa.me/${cleanPhone(a.clients?.phone || '')}?text=${encodeURIComponent('¡Listo! Tu hogar quedó reluciente ✨ Nos vemos en tu próxima visita.')}" target="_blank" class="btn-action-pill" style="background:#25d366; color:#fff; text-decoration:none;">💬 Confirmar WA</a>
          ` : ''}
          <button class="btn-action-pill" onclick="editAppt('${escapeHtml(a.id)}')" style="background:var(--bg-alt); color:var(--primary); border:1px solid var(--border);">✏️</button>
          <button class="btn-action-pill" onclick="deleteAppt('${escapeHtml(a.id)}')" style="background:#ffebee; color:#c62828;">🗑️</button>
        </div>
      </div>
    </div>
  `).join('');
}

function filterAppointmentsByDate(dateStr) {
  if (!dateStr) {
    renderAppointmentsTable(allAppointments);
  } else {
    const filtered = allAppointments.filter(a => a.date === dateStr);
    renderAppointmentsTable(filtered);
  }
}

function renderAppointmentsTable(appts) {
  const container = document.getElementById('appointmentsTable');
  if (!appts || appts.length === 0) {
    container.innerHTML = '<p class="empty">No hay citas registradas aún.</p>';
    return;
  }

  container.innerHTML = appts.map(a => `
    <div class="dash-item dash-item--card appt-card appt-status-${escapeHtml(a.status)}" data-appt-id="${escapeHtml(a.id)}">
      <div class="appt-card-header">
        <div class="appt-card-header-main">
          <strong class="appt-client-name">${escapeHtml(a.clients?.name || 'Cliente')}</strong>
          <div class="appt-datetime">
            <span>📅 ${formatDate(a.date)}</span>
            ${a.time ? `<span class="appt-time-pill">⏰ ${escapeHtml(a.time)}</span>` : ''}
          </div>
        </div>
        <div class="appt-card-header-side">
          <div class="appt-price-tag">$${parseFloat(a.price || 0)}</div>
          <select class="status-select status-${escapeHtml(a.status)} appt-status-select" onchange="changeApptStatus('${escapeHtml(a.id)}', this.value)">
            <option value="pendiente" ${a.status === 'pendiente' ? 'selected' : ''}>⏳ Pendiente</option>
            <option value="en_progreso" ${a.status === 'en_progreso' ? 'selected' : ''}>🧹 En progreso</option>
            <option value="pausada" ${a.status === 'pausada' ? 'selected' : ''}>⏸️ Pausada</option>
            <option value="completada" ${a.status === 'completada' ? 'selected' : ''}>✅ Completada</option>
            <option value="cancelada" ${a.status === 'cancelada' ? 'selected' : ''}>❌ Cancelada</option>
          </select>
        </div>
      </div>

      <div class="appt-card-details">
        <div class="appt-detail-row appt-address-row">
          <span class="appt-detail-text">📍 <strong>Dirección:</strong> ${escapeHtml(a.clients?.address || 'Sin dirección')}</span>
          ${a.clients?.address ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.clients.address)}" target="_blank" rel="noopener" class="btn-appt-map" title="Ver en Google Maps">🗺️ Mapa y Ruta</a>` : ''}
        </div>
        ${a.addons && a.addons.length ? `<div class="appt-detail-row"><span>✨ <strong>Extras:</strong> <span class="appt-addons-text">${Array.isArray(a.addons) ? a.addons.map(escapeHtml).join(', ') : escapeHtml(a.addons)}</span></span></div>` : ''}
        ${a.notes ? `<div class="appt-detail-row"><span>📝 <strong>Notas:</strong> <span class="appt-notes-text">${escapeHtml(a.notes)}</span></span></div>` : ''}
        ${a.status === 'en_progreso' && a.started_at ? `
          <div class="appt-timer-badge appt-timer--running">
            <span class="appt-timer-dot"></span>
            <span>🧹 En progreso desde: <strong>${new Date(a.started_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</strong></span>
          </div>` : ''}
        ${a.status === 'pausada' ? `
          <div class="appt-timer-badge appt-timer--paused">
            <span>⏸️ Pausada (${formatDuration(a.accumulated_minutes || 0)})</span>
          </div>` : ''}
        ${a.status === 'completada' && a.duration_minutes ? `
          <div class="appt-timer-badge appt-timer--done">
            <span>✓ Limpieza completada en: <strong>${formatDuration(a.duration_minutes)}</strong></span>
          </div>` : ''}
      </div>

      <div class="appt-primary-actions">
        ${a.status === 'pendiente' ? `
          <button type="button" class="btn-appt-op btn-appt-op--start" onclick="startCleaning('${escapeHtml(a.id)}')">
            ▶️ Iniciar Limpieza
          </button>
          <a href="https://wa.me/${cleanPhone(a.clients?.phone || '')}?text=${encodeURIComponent('¡Hola! Anggie está en camino/comenzando tu limpieza de hoy 🧹✨')}" target="_blank" rel="noopener" class="btn-appt-op btn-appt-op--wa">
            💬 Voy en camino
          </a>
        ` : a.status === 'en_progreso' ? `
          <button type="button" class="btn-appt-op btn-appt-op--pause" onclick="pauseCleaning('${escapeHtml(a.id)}')">
            ⏸️ Pausar Limpieza
          </button>
          <button type="button" class="btn-appt-op btn-appt-op--finish" onclick="finishCleaning('${escapeHtml(a.id)}')">
            ✅ Finalizar Trabajo
          </button>
        ` : a.status === 'pausada' ? `
          <button type="button" class="btn-appt-op btn-appt-op--resume" onclick="resumeCleaning('${escapeHtml(a.id)}')">
            ▶️ Reanudar Limpieza
          </button>
          <button type="button" class="btn-appt-op btn-appt-op--finish" onclick="finishCleaning('${escapeHtml(a.id)}')">
            ✅ Finalizar Trabajo
          </button>
        ` : a.status === 'completada' ? `
          <a href="https://wa.me/${cleanPhone(a.clients?.phone || '')}?text=${encodeURIComponent('¡Listo! Tu hogar quedó reluciente ✨ Nos vemos en tu próxima visita.')}" target="_blank" rel="noopener" class="btn-appt-op btn-appt-op--wa btn-appt-op--full">
            💬 Confirmar por WhatsApp
          </a>
        ` : ''}
      </div>

      <div class="appt-secondary-actions">
        <button type="button" class="btn-appt-sec btn-appt-sec--edit" onclick="editAppt('${escapeHtml(a.id)}')">
          ✏️ Editar cita
        </button>
        <button type="button" class="btn-appt-sec btn-appt-sec--delete" onclick="openApptDeleteModal('${escapeHtml(a.id)}')">
          🗑️ Eliminar cita
        </button>
      </div>
    </div>
  `).join('');

  // Inicializar swipe cards
  if (typeof initSwipeCard === 'function') {
    container.querySelectorAll('.swipe-card').forEach(el => {
      const count = parseInt(el.dataset.actionsCount) || 2;
      initSwipeCard(el, count * 56);
    });
  }
}

function loadTeamForSelect() {
  const team = DataStore.getTeam().filter(t => t.active !== false);
  const select = document.getElementById('aTeam');
  if (!select) return;

  select.innerHTML = '<option value="">Sin asignar a equipo</option>' +
    team.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} (${escapeHtml(t.role)})</option>`).join('');
}

function loadClientsForSelect() {
  const clients = DataStore.getClients();
  const select = document.getElementById('aClient');
  if (!select) return;

  select.innerHTML = '<option value="">Seleccionar cliente...</option>' +
    clients.map(c => `<option value="${escapeHtml(c.id)}" data-price="${c.base_price || 0}" data-sqft="${c.size_sqft || 0}" data-freq="${c.frequency || ''}">${escapeHtml(c.name)} (${c.address ? escapeHtml(truncate(c.address, 25)) : 'Sin dir'})</option>`).join('');
}

function onClientSelectChange() {
  const select = document.getElementById('aClient');
  const selected = select.options[select.selectedIndex];
  if (!selected || !selected.value) return;

  // First try: use client's stored base_price
  const basePrice = parseInt(selected.dataset.price) || 0;

  // Second try: look up from unified pricing table using sqft + freq
  const sqft = parseInt(selected.dataset.sqft) || 0;
  const freq = selected.dataset.freq || '';

  let suggestedPrice = basePrice;
  if (sqft > 0 && freq) {
    const sug = getSuggestedPrice(sqft, freq);
    if (sug) suggestedPrice = sug;
  }

  if (suggestedPrice > 0) {
    document.getElementById('aPrice').value = suggestedPrice;
  }

  // Show hint
  suggestApptPrice();
}

function suggestApptPrice() {
  const hintEl = document.getElementById('aPriceSuggestionHint');
  if (!hintEl) return;

  const select = document.getElementById('aClient');
  const selected = select.options[select.selectedIndex];
  if (!selected || !selected.value) {
    hintEl.style.display = 'none';
    return;
  }

  const sqft = parseInt(selected.dataset.sqft) || 0;
  const freq = selected.dataset.freq || '';
  if (!sqft || !freq) {
    hintEl.style.display = 'none';
    return;
  }

  const cfg = getPricingConfig();
  const baseFromTable = getSuggestedPrice(sqft, freq) || 0;

  // Add-ons from the aAddons text field
  const addonsText = (document.getElementById('aAddons').value || '').toLowerCase();
  let extrasTotal = 0;
  if (addonsText.includes('horno')) extrasTotal += (cfg.extras ? cfg.extras.oven : 40);
  if (addonsText.includes('nevera') || addonsText.includes('fridge')) extrasTotal += (cfg.extras ? cfg.extras.fridge : 40);
  if (addonsText.includes('persiana') || addonsText.includes('blind')) extrasTotal += (cfg.extras ? cfg.extras.blindsPerUnit : 10);

  const suggestedTotal = baseFromTable > 0 ? (baseFromTable + extrasTotal) : 0;

  const freqLabels = { '10': 'c/10 días', '15': 'quincenal', '30': 'mensual', 'deep': 'profunda/mudanza', 'once': 'única vez' };

  if (suggestedTotal > 0) {
    hintEl.innerHTML = `
      <span style="font-size:11px; color:var(--text-sec);">💡 Precio sugerido según tabla:</span>
      <strong style="color:var(--primary); font-size:13px;"> $${suggestedTotal}</strong>
      <span style="font-size:11px; color:var(--text-muted);">(${sqft} sqft · ${freqLabels[freq] || freq}${extrasTotal > 0 ? ' · +$' + extrasTotal + ' extras' : ''})</span>
      <span style="font-size:11px; color:var(--text-muted); margin-left:4px;">— Anggie tiene la última palabra</span>
    `;
  } else {
    hintEl.innerHTML = `
      <span style="font-size:11px; color:#b7791f; font-weight:700;">⚠️ ${sqft} sqft: Más de 3,800 sqft sin precio automático → Cotizar manualmente</span>
    `;
  }
  hintEl.style.display = 'flex';
}

function resetApptForm() {
  document.getElementById('aId').value = '';
  document.getElementById('aClient').value = '';
  document.getElementById('aDate').value = new Date().toISOString().split('T')[0];
  document.getElementById('aTime').value = '09:00 AM';
  document.getElementById('aPrice').value = '';
  document.getElementById('aAddons').value = '';
  document.getElementById('aNotes').value = '';
  document.getElementById('aStatus').value = 'pendiente';
  document.getElementById('aTeam').value = '';
  document.getElementById('aFormTitle').textContent = 'Agregar Cita';
  const hint = document.getElementById('aPriceSuggestionHint');
  if (hint) hint.style.display = 'none';
}

function editAppt(id) {
  const appt = allAppointments.find(a => a.id == id);
  if (!appt) return;

  const form = document.getElementById('apptForm');
  form.style.display = 'block';

  document.getElementById('aId').value = appt.id;
  document.getElementById('aClient').value = appt.client_id;
  document.getElementById('aDate').value = appt.date || '';
  document.getElementById('aTime').value = appt.time || '';
  document.getElementById('aPrice').value = appt.price || '';
  document.getElementById('aAddons').value = (appt.addons || []).join(', ');
  document.getElementById('aNotes').value = appt.notes || '';
  document.getElementById('aStatus').value = appt.status || 'pendiente';

  // Find assignment
  const assignments = DataStore.getList(DataStore.KEYS.ASSIGNMENTS) || [];
  const assignment = assignments.find(a => a.appointment_id === id);
  if (assignment) {
    document.getElementById('aTeam').value = assignment.team_member_id;
  } else {
    document.getElementById('aTeam').value = '';
  }

  document.getElementById('aFormTitle').textContent = 'Editar Cita';

  // Show suggested price hint
  setTimeout(() => suggestApptPrice(), 0);

  form.scrollIntoView({ behavior: 'smooth' });
}

async function saveAppointment() {
  const id = document.getElementById('aId').value;
  const clientId = document.getElementById('aClient').value;
  const date = document.getElementById('aDate').value;
  const time = document.getElementById('aTime').value.trim();
  const price = parseInt(document.getElementById('aPrice').value) || 0;
  const addonsRaw = document.getElementById('aAddons').value;
  const notes = document.getElementById('aNotes').value.trim();
  const status = document.getElementById('aStatus').value || 'pendiente';
  const teamMemberId = document.getElementById('aTeam').value;

  if (!clientId || !date) {
    showToast('Por favor selecciona un cliente y la fecha de la cita.');
    return;
  }

  const addons = addonsRaw ? addonsRaw.split(',').map(s => s.trim()).filter(Boolean) : [];

  const apptData = {
    id: id || undefined,
    client_id: clientId,
    date,
    time,
    price,
    addons,
    notes,
    status
  };

  const res = await DataStore.saveAppointment(apptData);
  const savedAppt = res.data || apptData;

  // Guardar asignación al equipo si hay una
  if (teamMemberId) {
    const assignments = DataStore.getList(DataStore.KEYS.ASSIGNMENTS) || [];
    let assignment = assignments.find(a => a.appointment_id === savedAppt.id);
    if (!assignment) {
      assignment = {
        id: DataStore.generateUUID(),
        appointment_id: savedAppt.id,
        created_at: new Date().toISOString()
      };
      assignments.push(assignment);
    }
    assignment.team_member_id = teamMemberId;
    DataStore.setList(DataStore.KEYS.ASSIGNMENTS, assignments);
    DataStore.cloudQuery('appointment_assignments', 'upsert', [assignment]);
  } else if (id) {
    // Si se quitó el asignado, podríamos borrarlo pero por ahora no hay endpoint de borrar asignaciones exacto, lo omitimos para mantener histórico.
  }

  toggleForm('apptForm');
  resetApptForm();
  loadAppointments();
  loadDashboard();
  if (res && res.success) {
    showToast('Cita guardada correctamente ✅');
  } else {
    showToast('Guardada localmente. No confirmada en la nube: ' + (res?.error || 'Sin conexión'), 'warning');
  }
}

async function changeApptStatus(id, newStatus) {
  const res = await DataStore.updateAppointmentStatus(id, newStatus);
  loadAppointments();
  loadDashboard();
  // Solo informar si hubo problema; el cambio visual en el select es suficiente feedback en éxito
  if (res && !res.success) {
    showSyncToast(res, 'Estado de la cita', 'actualizado');
  }
}

async function startCleaning(id) {
  const appt = allAppointments.find(a => a.id == id);
  if (!appt) return;
  appt.started_at = new Date().toISOString();
  appt.status = 'en_progreso';
  await DataStore.saveAppointment(appt);
  loadAppointments();
}

async function pauseCleaning(id) {
  const appt = allAppointments.find(a => a.id == id);
  if (!appt || !appt.started_at) return;

  const currentSessionMins = Math.round((Date.now() - new Date(appt.started_at).getTime()) / 60000);
  appt.accumulated_minutes = (appt.accumulated_minutes || 0) + currentSessionMins;
  appt.started_at = null;
  appt.status = 'pausada';
  await DataStore.saveAppointment(appt);
  loadAppointments();
}

async function resumeCleaning(id) {
  const appt = allAppointments.find(a => a.id == id);
  if (!appt) return;
  appt.started_at = new Date().toISOString();
  appt.status = 'en_progreso';
  await DataStore.saveAppointment(appt);
  loadAppointments();
}

async function finishCleaning(id) {
  const appt = allAppointments.find(a => a.id == id);
  if (!appt) return;

  let currentSessionMins = 0;
  if (appt.started_at) {
    currentSessionMins = Math.round((Date.now() - new Date(appt.started_at).getTime()) / 60000);
  }

  const duration_minutes = (appt.accumulated_minutes || 0) + currentSessionMins;
  appt.completed_at = new Date().toISOString();
  appt.duration_minutes = duration_minutes;
  appt.status = 'completada';
  appt.started_at = null; // Limpiar para el estado final

  const resAppt = await DataStore.saveAppointment(appt);

  // Aumentar LTV del cliente
  let resClient = null;
  if (appt.client_id) {
    const clients = DataStore.getClients();
    const cIdx = clients.findIndex(c => c.id == appt.client_id);
    if (cIdx !== -1) {
      const client = clients[cIdx];
      client.lifetime_value = (parseFloat(client.lifetime_value) || 0) + (parseFloat(appt.price) || 0);
      client.total_visits = (parseInt(client.total_visits) || 0) + 1;
      client.last_visit = appt.completed_at;
      resClient = await DataStore.saveClient(client);
    }
  }

  // Marcar minutos trabajados en assignment si existe
  const assignments = DataStore.getList(DataStore.KEYS.ASSIGNMENTS) || [];
  const assignment = assignments.find(a => a.appointment_id === id);
  if (assignment) {
    assignment.minutes_worked = duration_minutes;
    DataStore.setList(DataStore.KEYS.ASSIGNMENTS, assignments);
    DataStore.cloudQuery('appointment_assignments', 'update', { id: assignment.id, data: { minutes_worked: duration_minutes } });
  }

  loadAppointments();
  loadDashboard();
  if (resAppt && resAppt.success && (!resClient || resClient.success)) {
    showToast(`Limpieza completada en ${formatDuration(duration_minutes)} ✅`);
  } else {
    showToast(`Limpieza completada localmente (${formatDuration(duration_minutes)}). No confirmada en la nube`, 'warning');
  }
}

function formatDuration(mins) {
  if (!mins) return '0min';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0) return `${h}h ${m > 0 ? m + 'min' : ''}`;
  return `${m}min`;
}

// ============================================
// GESTIÓN DE ACCIONES Y MODAL DE ELIMINACIÓN DE CITAS (FASE 3.4)
// ============================================
let currentApptToDeleteId = null;

function openApptDeleteModal(id) {
  const appt = (allAppointments || []).find(a => String(a.id) === String(id));
  currentApptToDeleteId = id;

  const clientName = appt && appt.clients ? appt.clients.name : (appt && appt.client_name ? appt.client_name : 'este cliente');
  const dateStr = appt && appt.date ? formatDate(appt.date) : 'Fecha no definida';
  const timeStr = appt && appt.time ? `· ⏰ ${appt.time}` : '';
  const priceVal = appt && appt.price ? `$${parseFloat(appt.price)}` : '$0';
  const addressVal = appt && appt.clients && appt.clients.address ? appt.clients.address : '';

  const clientEl = document.getElementById('deleteApptModalClient');
  if (clientEl) clientEl.textContent = clientName;

  const dateEl = document.getElementById('deleteApptModalDate');
  if (dateEl) dateEl.textContent = dateStr;

  const timeEl = document.getElementById('deleteApptModalTime');
  if (timeEl) timeEl.textContent = timeStr;

  const priceEl = document.getElementById('deleteApptModalPrice');
  if (priceEl) priceEl.textContent = priceVal;

  const addrWrap = document.getElementById('deleteApptModalAddressWrap');
  const addrEl = document.getElementById('deleteApptModalAddress');
  if (addrWrap && addrEl) {
    if (addressVal) {
      addrEl.textContent = addressVal;
      addrWrap.style.display = 'block';
    } else {
      addrWrap.style.display = 'none';
    }
  }

  const modal = document.getElementById('apptDeleteModal');
  if (modal) {
    modal.style.display = 'flex';
  } else {
    // Fallback de seguridad en caso de ausencia de modal en DOM
    if (confirm(`¿Seguro que deseas eliminar la cita de ${clientName}?`)) {
      executeDeleteAppt(id);
    }
  }
}

function closeApptDeleteModal() {
  currentApptToDeleteId = null;
  const modal = document.getElementById('apptDeleteModal');
  if (modal) modal.style.display = 'none';
}

async function confirmApptDelete() {
  if (!currentApptToDeleteId) return;
  const id = currentApptToDeleteId;
  closeApptDeleteModal();
  await executeDeleteAppt(id);
}

async function executeDeleteAppt(id) {
  const res = await DataStore.deleteAppointment(id);
  loadAppointments();
  loadDashboard();
  showDeleteSyncToast(res, 'Cita');
  return res;
}

async function deleteAppt(id) {
  openApptDeleteModal(id);
}


// ============================================
// GASTOS
// ============================================
let allExpenses = [];

function loadExpenses() {
  allExpenses = DataStore.getExpenses();

  // Actualizar filtro de categorias
  const filterSelect = document.getElementById('expenseFilter');
  if (filterSelect) {
    const currentVal = filterSelect.value;
    const categories = new Set(allExpenses.map(e => e.category));
    let options = '<option value="todas">Todas las categorías</option>';
    categories.forEach(cat => {
      if(cat) options += `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`;
    });
    filterSelect.innerHTML = options;
    filterSelect.value = currentVal || 'todas';
  }

  renderExpensesTable(allExpenses);
}

function resetExpenseForm() {
  const eId = document.getElementById('eId');
  if (eId) eId.value = '';
  document.getElementById('eCategory').value = '';
  document.getElementById('eAmount').value = '';
  document.getElementById('eDate').value = new Date().toISOString().split('T')[0];
  document.getElementById('eDesc').value = '';
  const title = document.getElementById('eFormTitle');
  if (title) title.textContent = 'Registrar gasto operativo';
}

function editExpense(id) {
  const exp = allExpenses.find(e => e.id == id);
  if (!exp) return;

  const form = document.getElementById('expenseForm');
  if (form) form.style.display = 'block';

  const eId = document.getElementById('eId');
  if (eId) eId.value = exp.id;
  document.getElementById('eCategory').value = exp.category || '';
  document.getElementById('eAmount').value = exp.amount || '';
  document.getElementById('eDate').value = exp.date || new Date().toISOString().split('T')[0];
  document.getElementById('eDesc').value = exp.description || '';

  const title = document.getElementById('eFormTitle');
  if (title) title.textContent = 'Editar gasto operativo';

  if (form) form.scrollIntoView({ behavior: 'smooth' });
}

function renderExpensesTable(exps) {
  const tbody = document.getElementById('expensesTable');
  if (!exps || exps.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">No hay gastos registrados aún.</td></tr>';
    document.getElementById('expensesTotalHeader').textContent = 'Total: $0.00';
    return;
  }

  const total = exps.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const totalEl = document.getElementById('expensesTotalHeader');
  if (totalEl) totalEl.textContent = 'Total: $' + total.toFixed(2);

  tbody.innerHTML = exps.map(e => `
    <tr>
      <td><strong>${formatDate(e.date)}</strong></td>
      <td><span class="badge" style="background:#f0e6f5; color:var(--primary); font-weight:700;">${escapeHtml(e.category)}</span></td>
      <td>${escapeHtml(e.description || '-')}</td>
      <td><strong style="color:var(--danger); font-weight:800;">$${parseFloat(e.amount).toFixed(2)}</strong></td>
      <td class="action-cell" style="display:flex; gap:6px; justify-content:flex-end;">
        <button class="btn-table-action" style="background:#fff8ed; color:#d4a017; border:none; padding:6px 10px; border-radius:6px; cursor:pointer;" onclick="editExpense('${escapeHtml(e.id)}')" title="Editar gasto">
          ✏️
        </button>
        <button class="btn-table-action btn-del-table" style="background:#f44336; color:#fff;" onclick="deleteExpense('${escapeHtml(e.id)}')" title="Eliminar gasto">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
        </button>
      </td>
    </tr>
  `).join('');
}

function filterExpenses(category) {
  if (!category || category === 'todas') {
    renderExpensesTable(allExpenses);
  } else {
    const filtered = allExpenses.filter(e => e.category === category);
    renderExpensesTable(filtered);
  }
}

async function saveExpense() {
  const eId = document.getElementById('eId') ? document.getElementById('eId').value : '';
  const category = document.getElementById('eCategory').value.trim();
  const amount = parseFloat(document.getElementById('eAmount').value);
  const date = document.getElementById('eDate').value || new Date().toISOString().split('T')[0];
  const desc = document.getElementById('eDesc').value.trim();

  if (!category || isNaN(amount) || amount <= 0) {
    showToast('Por favor selecciona una categoría e ingresa un monto válido.');
    return;
  }

  const expData = {
    id: eId || undefined,
    category,
    amount,
    date,
    description: desc
  };

  const res = await DataStore.saveExpense(expData);

  resetExpenseForm();
  toggleForm('expenseForm');
  loadExpenses();
  loadDashboard();
  if (res && res.success) {
    showToast(eId ? 'Gasto actualizado con éxito ✅' : 'Gasto guardado ✅');
  } else {
    showToast('Guardado localmente. No confirmado en la nube: ' + (res?.error || 'Sin conexión'), 'warning');
  }
}

async function deleteExpense(id) {
  if (confirm('¿Seguro que deseas eliminar este registro de gasto?')) {
    const res = await DataStore.deleteExpense(id);
    loadExpenses();
    loadDashboard();
    showDeleteSyncToast(res, 'Gasto');
  }
}

// ============================================
// COTIZADOR RÁPIDO & TABLAS DE PRECIOS UNIFICADAS (SQFT)
// ============================================

function renderPricingTable() {
  const thead = document.getElementById('pricingRefTableHead');
  const tbody = document.getElementById('pricingRefTableBody');
  if (!tbody || !thead) return;

  const cfg = getPricingConfig();
  const adj = cfg.generalAdjustmentPercent || 0;

  thead.innerHTML = `
    <tr>
      <th style="min-width:180px;">Tramo de Área (sqft & m²)</th>
      <th>Quincenal<br><small style="font-weight:400; opacity:0.8;">(o cada 10 días)</small></th>
      <th>Mensual</th>
      <th>Primera Limpieza /<br>Profunda / Mudanza</th>
    </tr>
  `;

  let rowsHtml = cfg.tiers.map(t => {
    const m2Max = sqftToM2(t.maxSqft);
    const qAdj = getAdjustedPrice(t.biweekly, adj);
    const mAdj = getAdjustedPrice(t.monthly, adj);
    const dAdj = getAdjustedPrice(t.deep, adj);

    const formatCell = (baseVal, adjVal, colKey) => {
      const showAdj = adj !== 0;
      return `
        <td>
          <div style="display:flex; flex-direction:column; align-items:center; gap:3px;">
            <div style="display:flex; align-items:center; gap:2px;">
              <span style="font-weight:700; color:var(--text-sec); font-size:12px;">$</span>
              <input type="number" step="5" value="${baseVal}" style="width:75px; padding:6px 8px; border-radius:6px; border:1px solid var(--border); font-size:13px; text-align:center; font-weight:700;" onchange="updateTierCell(${t.id}, '${colKey}', this.value)">
            </div>
            ${showAdj ? `<span style="font-size:11px; font-weight:800; color:var(--primary);">$${adjVal} (${adj > 0 ? '+' : ''}${adj}%)</span>` : ''}
          </div>
        </td>
      `;
    };

    return `
      <tr>
        <td>
          <strong style="color:var(--primary); font-size:14px;">${escapeHtml(t.label)}</strong>
          <div class="m2-label">≈ hasta ${m2Max} m²</div>
        </td>
        ${formatCell(t.biweekly, qAdj, 'biweekly')}
        ${formatCell(t.monthly, mAdj, 'monthly')}
        ${formatCell(t.deep, dAdj, 'deep')}
      </tr>
    `;
  }).join('');

  // Fila informativa para > 3,800 sqft
  rowsHtml += `
    <tr style="background:#fff8ed;">
      <td>
        <strong style="color:#b7791f; font-size:14px;">Más de 3,800 sqft</strong>
        <div class="m2-label">≈ más de 353 m²</div>
      </td>
      <td colspan="3" style="text-align:center; padding:12px; font-weight:700; color:#b7791f; font-size:13px;">
        ⚠️ Sin precio automático → Cotizar manualmente según requerimientos
      </td>
    </tr>
  `;

  tbody.innerHTML = rowsHtml;

  // Renderizar tarjetas responsivas por tramo para móvil (Fase 3.3)
  const cardsContainer = document.getElementById('pricingRefCards');
  if (cardsContainer) {
    let cardsHtml = cfg.tiers.map(t => {
      const m2Max = sqftToM2(t.maxSqft);
      const qAdj = getAdjustedPrice(t.biweekly, adj);
      const mAdj = getAdjustedPrice(t.monthly, adj);
      const dAdj = getAdjustedPrice(t.deep, adj);
      const showAdj = adj !== 0;

      return `
      <div class="pricing-tier-card">
        <div class="tier-card-header">
          <div class="tier-card-title">${escapeHtml(t.label)}</div>
          <span class="tier-card-m2">≈ hasta ${m2Max} m²</span>
        </div>
        <div class="tier-rates-list">
          <div class="tier-rate-row">
            <div class="tier-rate-label">
              <strong>Quincenal</strong>
              <small>o cada 10 días</small>
            </div>
            <div class="tier-rate-input-wrap">
              <span class="currency-symbol">$</span>
              <input type="number" step="5" value="${t.biweekly}" class="tier-rate-input" onchange="updateTierCell(${t.id}, 'biweekly', this.value)">
              ${showAdj ? `<span class="tier-adj-badge">$${qAdj} (${adj > 0 ? '+' : ''}${adj}%)</span>` : ''}
            </div>
          </div>
          <div class="tier-rate-row">
            <div class="tier-rate-label">
              <strong>Mensual</strong>
            </div>
            <div class="tier-rate-input-wrap">
              <span class="currency-symbol">$</span>
              <input type="number" step="5" value="${t.monthly}" class="tier-rate-input" onchange="updateTierCell(${t.id}, 'monthly', this.value)">
              ${showAdj ? `<span class="tier-adj-badge">$${mAdj} (${adj > 0 ? '+' : ''}${adj}%)</span>` : ''}
            </div>
          </div>
          <div class="tier-rate-row">
            <div class="tier-rate-label">
              <strong>Profunda / Mudanza</strong>
              <small>o primera limpieza</small>
            </div>
            <div class="tier-rate-input-wrap">
              <span class="currency-symbol">$</span>
              <input type="number" step="5" value="${t.deep}" class="tier-rate-input" onchange="updateTierCell(${t.id}, 'deep', this.value)">
              ${showAdj ? `<span class="tier-adj-badge">$${dAdj} (${adj > 0 ? '+' : ''}${adj}%)</span>` : ''}
            </div>
          </div>
        </div>
      </div>`;
    }).join('');

    cardsHtml += `
    <div class="pricing-tier-card pricing-tier-card--manual">
      <div class="tier-card-header">
        <div class="tier-card-title" style="color:#b7791f;">Más de 3,800 sqft</div>
        <span class="tier-card-m2">≈ más de 353 m²</span>
      </div>
      <div class="tier-manual-notice">
        ⚠️ Sin precio automático → Cotizar manualmente según requerimientos
      </div>
    </div>`;

    cardsContainer.innerHTML = cardsHtml;
  }

  // Actualizar indicador de % activo
  const adjBadge = document.getElementById('pricingActiveAdjBadge');
  if (adjBadge) {
    if (adj !== 0) {
      adjBadge.textContent = `Ajuste activo: ${adj > 0 ? '+' : ''}${adj}% (redondeo a $5)`;
      adjBadge.style.display = 'inline-block';
    } else {
      adjBadge.textContent = 'Ajuste activo: 0% (precios base directos)';
      adjBadge.style.display = 'inline-block';
    }
  }

  // Pre-cargar valores de inputs en el panel de reglas si existen
  const inpMinVisit = document.getElementById('cfgMinVisit');
  if (inpMinVisit) inpMinVisit.value = cfg.minVisit;
  const inpGenAdj = document.getElementById('cfgGeneralAdj');
  if (inpGenAdj) inpGenAdj.value = cfg.generalAdjustmentPercent;
  const inpExtraOven = document.getElementById('cfgExtraOven');
  if (inpExtraOven) inpExtraOven.value = cfg.extras.oven;
  const inpExtraFridge = document.getElementById('cfgExtraFridge');
  if (inpExtraFridge) inpExtraFridge.value = cfg.extras.fridge;
  const inpExtraBlinds = document.getElementById('cfgExtraBlinds');
  if (inpExtraBlinds) inpExtraBlinds.value = cfg.extras.blindsPerUnit;
  const inpHrLaundry = document.getElementById('cfgHrLaundry');
  if (inpHrLaundry) inpHrLaundry.value = cfg.hourlyRates.extraLaundry;
  const inpHrMove = document.getElementById('cfgHrMove');
  if (inpHrMove) inpHrMove.value = cfg.hourlyRates.emptyMove;
  const inpHrPost = document.getElementById('cfgHrPost');
  if (inpHrPost) inpHrPost.value = cfg.hourlyRates.postConstructionPerPerson;
  const inpSurchOverdue = document.getElementById('cfgSurchOverdue');
  if (inpSurchOverdue) inpSurchOverdue.value = cfg.surcharges.overdue30Days;
  const inpSurchPB = document.getElementById('cfgSurchPalmBeach');
  if (inpSurchPB) inpSurchPB.value = cfg.surcharges.palmBeach;
  const inpSurchFL = document.getElementById('cfgSurchOtherFL');
  if (inpSurchFL) inpSurchFL.value = cfg.surcharges.otherCountyFL;
  const inpTeamCharge = document.getElementById('cfgTeamChargeClient');
  if (inpTeamCharge) inpTeamCharge.value = cfg.team.chargeClientPerHour;
  const inpTeamPay = document.getElementById('cfgTeamHelperPay');
  if (inpTeamPay) inpTeamPay.value = cfg.team.helperPayPerHour;
}

function updateTierCell(tierId, colKey, val) {
  const num = parseInt(val, 10) || 0;
  const cfg = getPricingConfig();
  const tier = cfg.tiers.find(t => t.id === tierId);
  if (tier) {
    tier[colKey] = num;
    savePricingConfig(cfg);
    CONFIG_PRICING = cfg;
    renderPricingTable();
    qcCalculate();
    showToast(`Precio actualizado para "${tier.label}" ✅`);
  }
}

function applyGeneralAdjustment() {
  const inp = document.getElementById('cfgGeneralAdj');
  if (!inp) return;
  const val = parseFloat(inp.value) || 0;
  const cfg = getPricingConfig();
  cfg.generalAdjustmentPercent = val;
  savePricingConfig(cfg);
  CONFIG_PRICING = cfg;
  renderPricingTable();
  qcCalculate();
  showToast(`Ajuste general de ${val > 0 ? '+' : ''}${val}% aplicado a la lista de precios ✅`);
}

function saveAllPricingSettings() {
  const cfg = getPricingConfig();

  const getNum = (id, fallback) => {
    const el = document.getElementById(id);
    return el ? (parseFloat(el.value) || fallback) : fallback;
  };

  cfg.minVisit = getNum('cfgMinVisit', 150);
  cfg.generalAdjustmentPercent = getNum('cfgGeneralAdj', 0);
  cfg.extras.oven = getNum('cfgExtraOven', 40);
  cfg.extras.fridge = getNum('cfgExtraFridge', 40);
  cfg.extras.blindsPerUnit = getNum('cfgExtraBlinds', 10);
  cfg.hourlyRates.extraLaundry = getNum('cfgHrLaundry', 30);
  cfg.hourlyRates.emptyMove = getNum('cfgHrMove', 50);
  cfg.hourlyRates.postConstructionPerPerson = getNum('cfgHrPost', 60);
  cfg.surcharges.overdue30Days = getNum('cfgSurchOverdue', 30);
  cfg.surcharges.palmBeach = getNum('cfgSurchPalmBeach', 40);
  cfg.surcharges.otherCountyFL = getNum('cfgSurchOtherFL', 60);
  cfg.team.chargeClientPerHour = getNum('cfgTeamChargeClient', 60);
  cfg.team.helperPayPerHour = getNum('cfgTeamHelperPay', 18);

  savePricingConfig(cfg);
  CONFIG_PRICING = cfg;
  renderPricingTable();
  qcCalculate();
  showToast('¡Todas las reglas y precios guardados con éxito! ✅');
}

function qcCalculate(resetTouched = false) {
  const sizeSelect = document.getElementById('qcSize');
  const freqSelect = document.getElementById('qcFreq');
  if (!sizeSelect || !freqSelect) return 0;

  const finalInput = document.getElementById('qcFinalPriceInput');
  if (resetTouched && finalInput) {
    finalInput.dataset.touched = 'false';
  }

  const sqft = parseInt(sizeSelect.value, 10) || 1800;
  const freq = freqSelect.value || '15';
  const cfg = getPricingConfig();

  const priceRes = getSuggestedPrice(sqft, freq);
  let base = priceRes || 0;
  let total = base;

  // Extras rápidos
  document.querySelectorAll('.qc-check input').forEach(el => {
    const parent = el.closest('.qc-check');
    if (parent) {
      parent.classList.toggle('is-checked', el.checked);
    }
  });
  document.querySelectorAll('.qc-check input:checked').forEach(el => {
    total += parseInt(el.dataset.price, 10) || 0;
  });

  const totalEl = document.getElementById('qcTotal');
  if (totalEl) {
    if (!priceRes) {
      totalEl.textContent = 'Cotizar manual';
      totalEl.style.fontSize = '20px';
      if (finalInput && (!finalInput.dataset.touched || finalInput.dataset.touched !== 'true')) {
        finalInput.placeholder = 'Manual';
        finalInput.value = '';
      }
    } else {
      totalEl.textContent = '$' + total;
      totalEl.style.fontSize = '';
      if (finalInput && (!finalInput.dataset.touched || finalInput.dataset.touched !== 'true')) {
        finalInput.value = total;
      }
    }
  }

  const rateEl = document.getElementById('qcRateIndicator');
  if (rateEl) {
    const m2 = sqftToM2(sqft);
    rateEl.textContent = `${sqft.toLocaleString()} sqft (≈ ${m2} m²) · Frecuencia: ${freqSelect.options[freqSelect.selectedIndex].text}`;
  }

  return total;
}

function qcSendWhatsApp() {
  const finalInput = document.getElementById('qcFinalPriceInput');
  const finalVal = finalInput && finalInput.value ? parseInt(finalInput.value, 10) : null;
  const total = finalVal !== null && !isNaN(finalVal) ? finalVal : qcCalculate();
  const sizeSelect = document.getElementById('qcSize');
  const freqSelect = document.getElementById('qcFreq');
  const size = parseInt(sizeSelect.value, 10) || 1800;
  const m2 = sqftToM2(size);

  const addonsChecked = [];
  document.querySelectorAll('.qc-check input:checked').forEach(el => {
    addonsChecked.push(el.parentElement.textContent.trim());
  });

  let msg = '¡Hola! Soy Anggie de *Ad Sparkling Cleaning* ✨%0A%0A';
  msg += 'Te comparto el estimado para tu propiedad:%0A%0A';
  msg += `📍 *Tamaño:* ${size.toLocaleString()} sqft (~${m2} m²)%0A`;
  msg += `🗓 *Frecuencia:* ${freqSelect.options[freqSelect.selectedIndex].text}%0A`;
  if (addonsChecked.length) {
    msg += `➕ *Extras incluidos:* ${addonsChecked.join(', ')}%0A`;
  }
  msg += `%0A💰 *Total estimado: $${total}*%0A%0A`;
  msg += 'Insumos y equipos profesionales 100% incluidos. ✅%0A';
  msg += '¿Te gustaría reservar fecha en la agenda? ¡Cuéntame qué día te viene mejor! 🗓';

  window.open('https://wa.me/?text=' + msg, '_blank');
}

function qcCopyText() {
  const finalInput = document.getElementById('qcFinalPriceInput');
  const finalVal = finalInput && finalInput.value ? parseInt(finalInput.value, 10) : null;
  const total = finalVal !== null && !isNaN(finalVal) ? finalVal : qcCalculate();
  const sizeSelect = document.getElementById('qcSize');
  const freqSelect = document.getElementById('qcFreq');
  const size = parseInt(sizeSelect.value, 10) || 1800;
  const m2 = sqftToM2(size);

  const addonsChecked = [];
  document.querySelectorAll('.qc-check input:checked').forEach(el => {
    addonsChecked.push(el.parentElement.textContent.trim());
  });

  let text = `Ad Sparkling Cleaning — Cotización\n\n`;
  text += `Tamaño: ${size.toLocaleString()} sqft (~${m2} m²)\n`;
  text += `Modalidad: ${freqSelect.options[freqSelect.selectedIndex].text}\n`;
  if (addonsChecked.length) text += `Extras: ${addonsChecked.join(', ')}\n`;
  text += `Total: $${total}\n\n`;
  text += `Precio sujeto a confirmación al evaluar la propiedad.`;

  navigator.clipboard.writeText(text).then(() => {
    showToast('Cotización copiada al portapapeles ✅');
  }).catch(() => {
    showToast('Texto de cotización:\n\n' + text);
  });
}

async function qcSaveAsLead() {
  const finalInput = document.getElementById('qcFinalPriceInput');
  const finalVal = finalInput && finalInput.value ? parseInt(finalInput.value, 10) : null;
  const total = finalVal !== null && !isNaN(finalVal) ? finalVal : qcCalculate();
  const size = parseInt(document.getElementById('qcSize').value, 10) || 1800;
  const freq = document.getElementById('qcFreq').value;

  const leadName = prompt('Ingresa el nombre del prospecto:');
  if (!leadName) return;
  const leadPhone = prompt('Ingresa el teléfono del prospecto:') || '';
  const leadAddress = prompt('Ingresa la dirección:') || '';

  const res = await DataStore.saveLead({
    name: leadName,
    phone: leadPhone,
    address: leadAddress,
    size_sqft: size,
    frequency: freq,
    notes: `Cotización rápida: $${total}`,
    status: 'nuevo'
  });

  if (res && res.success) {
    showToast('Cotización guardada como Lead en el panel ✅');
  } else {
    showToast('Guardada localmente. No confirmada en la nube: ' + (res?.error || 'Sin conexión'), 'warning');
  }
}

function qcCreateClient() {
  const finalInput = document.getElementById('qcFinalPriceInput');
  const finalVal = finalInput && finalInput.value ? parseInt(finalInput.value, 10) : null;
  const total = finalVal !== null && !isNaN(finalVal) ? finalVal : qcCalculate();
  const size = parseInt(document.getElementById('qcSize').value, 10) || 1800;
  const freq = document.getElementById('qcFreq').value;

  showTab('clients');
  const form = document.getElementById('clientForm');
  form.style.display = 'block';

  document.getElementById('cId').value = '';
  document.getElementById('cSize').value = size;
  document.getElementById('cFreq').value = freq;
  document.getElementById('cPrice').value = total;
  document.getElementById('cNotes').value = 'Cliente creado desde cotizador rápido';
  document.getElementById('cFormTitle').textContent = 'Crear Cliente desde Cotizador';

  form.scrollIntoView({ behavior: 'smooth' });
}

// ============================================
// RESEÑAS & MODERACIÓN
// ============================================
function loadAdminReviews() {
  const listEl = document.getElementById('adminReviewsList');
  if (!listEl) return;
  const reviews = DataStore.getReviews();
  if (!reviews || reviews.length === 0) {
    listEl.innerHTML = '<p class="empty" style="text-align:center; padding:30px 20px;">No hay reseñas registradas aún.</p>';
    return;
  }

  listEl.innerHTML = reviews.map(r => `
    <div class="dash-item" style="display:flex; flex-direction:column; gap:12px; padding:18px; border-left: 4px solid ${r.status === 'publicada' ? 'var(--success)' : (r.status === 'archivada' ? 'var(--text-muted)' : 'var(--accent)')}; margin-bottom:12px; background:#fff; border-radius:8px; box-shadow:var(--shadow-sm);">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
        <div>
          <strong style="font-size:16px; color:var(--primary);">${escapeHtml(r.client_name || 'Cliente')}</strong>
          <span style="font-size:12px; color:var(--text-muted); margin-left:8px;">(${escapeHtml(r.client_phone || 'Sin teléfono')})</span>
          <div style="margin-top:2px; font-size:14px; color:#e8a87c;">${'⭐'.repeat(Math.min(5, Math.max(1, parseInt(r.rating, 10) || 5)))} (${parseInt(r.rating, 10) || 5}/5)</div>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="badge badge-${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>
          <span style="font-size:12px; color:var(--text-muted);">${formatDate(r.created_at)}</span>
        </div>
      </div>

      <p style="font-size:14px; color:var(--text); line-height:1.5; background:var(--bg-alt); padding:12px 14px; border-radius:8px; margin:0;">
        "${escapeHtml(r.comment || 'Sin comentario')}"
      </p>

      ${(r.photo_url || (r.photos && r.photos.length > 0)) ? `
        <div style="display:flex; align-items:center; gap:12px;">
          <img src="${escapeHtml(r.photo_url || r.photos[0])}" alt="Foto reseña" style="width:75px; height:75px; object-fit:cover; border-radius:8px; border:1px solid var(--border);">
          <span style="font-size:12px; color:var(--text-muted);">Foto adjuntada por el cliente</span>
        </div>
      ` : ''}

      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:6px; flex-wrap:wrap;">
        ${(!r.status || r.status === 'pendiente' || r.status === 'archivada') ? `
          <button class="btn-table-action" style="background:#e8f8f0; color:#2d8a5e; font-weight:700; padding:6px 14px;" onclick="publishReview('${escapeHtml(r.id)}')" title="Publicar en la web">
            ✓ Publicar en la Web
          </button>
        ` : `
          <button class="btn-table-action" style="background:#e8f8f0; color:#2d8a5e; font-weight:700; padding:6px 14px; opacity:0.5; cursor:default;" disabled>
            ✓ Publicada
          </button>
        `}
        ${r.status === 'publicada' ? `
          <button class="btn-table-action" style="background:#f0eef3; color:var(--text-sec); padding:6px 14px;" onclick="archiveReview('${escapeHtml(r.id)}')" title="Ocultar de la web">
            📦 Archivar
          </button>
        ` : ''}
        <button class="btn-table-action btn-del-table" onclick="deleteReview('${escapeHtml(r.id)}')" title="Eliminar reseña">
          🗑 Eliminar
        </button>
      </div>

    </div>
  `).join('');
}

async function publishReview(id) {
  const res = await DataStore.updateReview(id, { status: 'publicada' });
  loadAdminReviews();
  showSyncToast(res, 'Reseña', 'publicada');
}

async function archiveReview(id) {
  const res = await DataStore.updateReview(id, { status: 'archivada' });
  loadAdminReviews();
  showSyncToast(res, 'Reseña', 'archivada');
}

async function deleteReview(id) {
  if (confirm('¿Deseas eliminar esta reseña permanentemente?')) {
    const res = await DataStore.deleteReview(id);
    loadAdminReviews();
    showDeleteSyncToast(res, 'Reseña');
  }
}

// ============================================
// CENTRO DE NOTIFICACIONES & ALERTAS
// ============================================
function toggleNotificationsModal() {
  const modal = document.getElementById('notificationsModal');
  if (!modal) return;
  const isHidden = modal.style.display === 'none' || !modal.style.display;
  modal.style.display = isHidden ? 'flex' : 'none';

  if (isHidden) {
    loadNotificationsList();
  }
}

function loadNotificationsList() {
  const container = document.getElementById('adminNotificationsList');
  if (!container) return;

  const leads = DataStore.getLeads();
  const appts = DataStore.getAppointments();
  const reviews = DataStore.getReviews();
  const clients = DataStore.getClients();

  const alerts = [];

  // Nuevos leads sin atender
  const newLeads = leads.filter(l => l.status === 'nuevo');
  if (newLeads.length > 0) {
    alerts.push({
      type: 'lead',
      title: `📬 ${newLeads.length} Lead(s) nuevo(s) por cotizar`,
      desc: `Último prospecto: ${newLeads[0].name} (${newLeads[0].phone})`,
      action: "showTab('leads'); toggleNotificationsModal();"
    });
  }

  // Reseñas pendientes de moderación
  const pendingReviews = reviews.filter(r => r.status === 'pendiente');
  if (pendingReviews.length > 0) {
    alerts.push({
      type: 'review',
      title: `⭐ ${pendingReviews.length} Reseña(s) pendiente(s) de aprobación`,
      desc: `De: ${pendingReviews[0].client_name} (${pendingReviews[0].rating} estrellas)`,
      action: "showTab('reviews'); toggleNotificationsModal();"
    });
  }

  // Contratos recientes aceptados
  const recentContracts = DataStore.getContracts().filter(c => c.accepted && c.accepted_at && (Date.now() - new Date(c.accepted_at).getTime()) < 72*3600*1000);
  if (recentContracts.length > 0) {
    alerts.push({
      type: 'contract',
      title: `📄 ${recentContracts.length} Contrato(s) aceptado(s) recientemente`,
      desc: `Un cliente ha aceptado sus términos. Revisa la pestaña de clientes para ver los PDF.`,
      action: "showTab('clients'); toggleNotificationsModal();"
    });
  }

  // Citas para hoy
  const todayStr = new Date().toISOString().split('T')[0];
  const todayAppts = appts.filter(a => a.date === todayStr && a.status === 'pendiente');
  if (todayAppts.length > 0) {
    alerts.push({
      type: 'appt',
      title: `📅 ${todayAppts.length} Cita(s) programada(s) para hoy`,
      desc: `${todayAppts.map(a => (a.clients?.name || 'Cliente') + ' (' + (a.time || '') + ')').join(', ')}`,
      action: "showTab('appointments'); toggleNotificationsModal();"
    });
  }

  // Clientes sin visita reciente (>20 días)
  const inactive = clients.filter(c => {
    if (!c.last_visit) return false;
    const diffDays = (new Date() - new Date(c.last_visit)) / (1000 * 60 * 60 * 24);
    return diffDays > 20 && c.status === 'activo';
  });
  if (inactive.length > 0) {
    alerts.push({
      type: 'client',
      title: `🔄 ${inactive.length} Cliente(s) habitual(es) sin visita reciente`,
      desc: `Sugerencia: enviar recordatorio a ${inactive[0].name}`,
      action: "showTab('clients'); toggleNotificationsModal();"
    });
  }

  if (alerts.length === 0) {
    container.innerHTML = '<p class="empty" style="padding:20px; text-align:center;">🎉 Todo al día. No tienes alertas pendientes por ahora.</p>';
    return;
  }

  container.innerHTML = alerts.map(a => `
    <div class="dash-item" style="cursor:pointer; padding:14px; margin-bottom:8px; border-radius:8px; background:var(--bg-alt); border:1px solid var(--border);" onclick="${a.action}">
      <strong style="color:var(--primary); font-size:15px; display:block;">${escapeHtml(a.title)}</strong>
      <p style="font-size:13px; color:var(--text-sec); margin-top:4px; margin-bottom:0;">${escapeHtml(a.desc)}</p>
    </div>
  `).join('');
}

// ============================================
// AJUSTES & MODAL
// ============================================
function openSettingsModal() {
  const modal = document.getElementById('settingsModal');
  if (modal) modal.style.display = 'flex';
}

function closeSettingsModal() {
  const modal = document.getElementById('settingsModal');
  if (modal) modal.style.display = 'none';
}

function resetDemoData() {
  closeSettingsModal();
  showToast('Los datos de demostración fueron desactivados', 'info');
}

// ============================================
// UTILIDADES
// ============================================
function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00' : ''));
  if (isNaN(d)) return dateStr;
  return d.toLocaleDateString('es-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function freqLabel(freq) {
  const labels = { '10': 'Cada 10 días', '15': 'Quincenal', '30': 'Mensual', 'deep': 'Profunda' };
  return labels[freq] || freq || '-';
}

function cleanPhone(phone) {
  return String(phone || '').replace(/[^0-9]/g, '');
}

function truncate(str, max) {
  if (!str) return '';
  return str.length > max ? str.substring(0, max) + '...' : str;
}

// ============================================
// PLANES
// ============================================
let allPlans = [];

function loadPlans() {
  allPlans = DataStore.getPlans() || [];
  renderPlansList(allPlans);
}

function renderPlansList(plans) {
  const list = document.getElementById('adminPlansList');
  if (!list) return;

  if (!plans || plans.length === 0) {
    list.innerHTML = '<p class="empty">No hay planes para mostrar.</p>';
    return;
  }

  list.innerHTML = plans.map(p => `
    <div class="dash-item dash-item--card" style="opacity: ${p.active !== false ? '1' : '0.65'};">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
        <div>
          <span class="badge" style="background:rgba(49,1,63,0.08); color:var(--primary); font-weight:700; margin-bottom:6px; display:inline-block;">${escapeHtml(freqLabel(p.frequency))}</span>
          <h3 style="margin:4px 0 0 0; color:var(--primary); font-size:18px; font-weight:800;">${escapeHtml(p.name || 'Sin nombre')}</h3>
        </div>
        <div style="text-align:right;">
          <div style="font-size:22px; font-weight:800; color:var(--success);">$${parseFloat(p.price || 0)}</div>
          <span style="font-size:11px; padding:3px 8px; border-radius:12px; font-weight:600; background:${p.active !== false ? '#e8f5e9' : '#ffebee'}; color:${p.active !== false ? '#2d8a5e' : '#c62828'};">${p.active !== false ? '● Activo' : '○ Inactivo'}</span>
        </div>
      </div>

      ${(p.included && p.included.length) ? `
        <div style="font-size:13px; color:var(--text); margin-bottom:10px;">
          <strong style="color:var(--primary);">Incluye:</strong>
          <ul style="margin:4px 0 0 18px; padding:0; color:var(--text-sec);">
            ${p.included.map(inc => `<li>${escapeHtml(inc)}</li>`).join('')}
          </ul>
        </div>
      ` : ''}

      ${p.terms ? `<div style="font-size:12px; color:var(--text-muted); background:var(--bg-alt); padding:8px 12px; border-radius:8px; margin-bottom:12px;">📌 ${escapeHtml(p.terms)}</div>` : ''}

      <div class="card-actions-row" style="justify-content:flex-end;">
        <button class="btn-action-pill" onclick="editPlan('${escapeHtml(p.id)}')" style="background:var(--bg-alt); color:var(--primary); border:1px solid var(--border);">✏️ Editar Plan</button>
        <button class="btn-action-pill" onclick="togglePlanActive('${escapeHtml(p.id)}')" style="background:${p.active !== false ? '#ffebee' : '#e8f5e9'}; color:${p.active !== false ? '#c62828' : '#2d8a5e'};">${p.active !== false ? '🚫 Desactivar' : '✅ Activar'}</button>
      </div>
    </div>
  `).join('');
}

function filterPlans(query) {
  const q = query.toLowerCase().trim();
  if (!q) {
    renderPlansList(allPlans);
    return;
  }
  const filtered = allPlans.filter(p =>
    (p.name && p.name.toLowerCase().includes(q)) ||
    (p.price && p.price.toString().includes(q))
  );
  renderPlansList(filtered);
}

function resetPlanForm() {
  document.getElementById('pId').value = '';
  document.getElementById('pName').value = '';
  document.getElementById('pFreq').value = '15';
  document.getElementById('pPrice').value = '';
  document.getElementById('pIncluded').value = '';
  document.getElementById('pExcluded').value = '';
  document.getElementById('pTerms').value = '';
  document.getElementById('pActive').checked = true;
  const title = document.getElementById('pFormTitle');
  if (title) title.textContent = 'Agregar Plan';
}

async function savePlanForm() {
  const id = document.getElementById('pId').value;
  const name = document.getElementById('pName').value.trim();
  const frequency = document.getElementById('pFreq').value;
  const price = document.getElementById('pPrice').value;
  const includedText = document.getElementById('pIncluded').value;
  const excludedText = document.getElementById('pExcluded').value;
  const terms = document.getElementById('pTerms').value.trim();
  const active = document.getElementById('pActive').checked;

  if (!name || !price) {
    showToast('El nombre y el precio son obligatorios.');
    return;
  }

  const included = includedText.split('\n').map(s => s.trim()).filter(Boolean);
  const excluded = excludedText.split('\n').map(s => s.trim()).filter(Boolean);

  const planData = {
    id: id || undefined,
    name,
    frequency,
    price: parseFloat(price) || 0,
    included,
    excluded,
    terms,
    active
  };

  const res = await DataStore.savePlan(planData);
  toggleForm('planForm');
  resetPlanForm();
  loadPlans();
  if (res && res.success) {
    showToast('Plan guardado con éxito ✅');
  } else {
    showToast('Plan guardado localmente. No confirmado en la nube: ' + (res?.error || 'Sin conexión'), 'warning');
  }
}

function editPlan(id) {
  const plan = DataStore.getPlans().find(p => p.id == id);
  if (!plan) return;

  showTab('plans');
  const form = document.getElementById('planForm');
  if (form) form.style.display = 'block';

  document.getElementById('pId').value = plan.id;
  document.getElementById('pName').value = plan.name || '';
  document.getElementById('pFreq').value = plan.frequency || '15';
  document.getElementById('pPrice').value = plan.price || '';
  document.getElementById('pIncluded').value = Array.isArray(plan.included) ? plan.included.join('\n') : '';
  document.getElementById('pExcluded').value = Array.isArray(plan.excluded) ? plan.excluded.join('\n') : '';
  document.getElementById('pTerms').value = plan.terms || '';
  document.getElementById('pActive').checked = plan.active !== false;

  const title = document.getElementById('pFormTitle');
  if (title) title.textContent = 'Editar Plan';

  if (form) form.scrollIntoView({ behavior: 'smooth' });
}

async function togglePlanActive(id) {
  const plan = DataStore.getPlans().find(p => p.id == id);
  if (!plan) return;
  const res = await DataStore.savePlan({ ...plan, active: plan.active === false ? true : false });
  loadPlans();
  if (res && !res.success) {
    showSyncToast(res, 'Estado del plan', 'actualizado');
  }
}

// ============================================
// EQUIPO (TEAM)
// ============================================
let allTeam = [];

function loadTeam() {
  allTeam = DataStore.getTeam() || [];
  renderTeamList(allTeam);
}

function renderTeamList(team) {
  const container = document.getElementById('teamTable');
  if (!container) return;

  if (!team || team.length === 0) {
    container.innerHTML = '<p class="empty">No hay miembros en el equipo aún.</p>';
    return;
  }

  container.innerHTML = team.map(t => `
    <div class="dash-item dash-item--card">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <div style="display:flex; align-items:center; gap:12px;">
          <div style="width:42px; height:42px; border-radius:50%; background:var(--primary); color:#fff; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:16px;">
            ${t.name ? escapeHtml(t.name.charAt(0).toUpperCase()) : 'E'}
          </div>
          <div>
            <strong style="font-size:16px; color:var(--primary); display:block;">${escapeHtml(t.name)}</strong>
            <div style="font-size:13px; color:var(--text-sec);">
              Rol: <span style="font-weight:600; text-transform:capitalize;">${escapeHtml(t.role)}</span>
            </div>
          </div>
        </div>
        <span style="font-size:11px; padding:3px 8px; border-radius:12px; font-weight:600; background:${t.active ? '#e8f5e9' : '#ffebee'}; color:${t.active ? '#2d8a5e' : '#c62828'};">
          ${t.active ? '● Disponible' : '○ No disponible'}
        </span>
      </div>

      <div style="font-size:13px; color:var(--text-sec); background:#fff; border:1px solid var(--border); padding:8px 12px; border-radius:8px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center;">
        <span>📞 Teléfono: ${escapeHtml(t.phone || 'Sin registrar')}</span>
        ${t.phone ? `<a href="tel:${cleanPhone(t.phone)}" style="color:var(--primary); text-decoration:none; font-weight:600;">Llamar 📞</a>` : ''}
      </div>

      <div class="card-actions-row" style="justify-content:flex-end; border-top:none; padding-top:0;">
        <button class="btn-action-pill" onclick="editTeamMember('${escapeHtml(t.id)}')" style="background:var(--bg-alt); color:var(--primary); border:1px solid var(--border);">✏️ Editar</button>
        <button class="btn-action-pill" onclick="deleteTeamMember('${escapeHtml(t.id)}')" style="background:#ffebee; color:#c62828;">🗑️ Eliminar</button>
      </div>
    </div>
  `).join('');
}

async function saveTeamMember() {
  const id = document.getElementById('tId').value;
  const name = document.getElementById('tName').value.trim();
  const phone = document.getElementById('tPhone').value.trim();
  const role = document.getElementById('tRole').value;
  const active = document.getElementById('tActive').value === 'true';

  if (!name) {
    showToast('El nombre es obligatorio.');
    return;
  }

  const res = await DataStore.saveTeamMember({ id: id || undefined, name, phone, role, active });
  toggleForm('teamForm');
  loadTeam();
  showSyncToast(res, 'Miembro del equipo', 'guardado');
}

function resetTeamForm() {
  document.getElementById('tId').value = '';
  document.getElementById('tName').value = '';
  document.getElementById('tPhone').value = '';
  document.getElementById('tRole').value = 'cleaner';
  document.getElementById('tActive').value = 'true';
  document.getElementById('tFormTitle').textContent = 'Añadir Miembro del Equipo';
}

function editTeamMember(id) {
  const member = allTeam.find(t => t.id == id);
  if (!member) return;

  document.getElementById('tId').value = member.id;
  document.getElementById('tName').value = member.name;
  document.getElementById('tPhone').value = member.phone || '';
  document.getElementById('tRole').value = member.role || 'cleaner';
  document.getElementById('tActive').value = member.active ? 'true' : 'false';
  document.getElementById('tFormTitle').textContent = 'Editar Miembro';

  toggleForm('teamForm');
}

async function deleteTeamMember(id) {
  if (confirm('¿Eliminar este miembro del equipo?')) {
    const res = await DataStore.deleteTeamMember(id);
    loadTeam();
    showDeleteSyncToast(res, 'Miembro del equipo');
  }
}

// ============================================
// INICIALIZACIÓN
// ============================================
document.addEventListener('DOMContentLoaded', async function() {
  await DataStore.init();

  // Verificar estado de sesión
  checkAuth();

  // Fecha por defecto en formularios
  const today = new Date().toISOString().split('T')[0];
  const eDate = document.getElementById('eDate');
  if (eDate) eDate.value = today;
  const aDate = document.getElementById('aDate');
  if (aDate) aDate.value = today;

  // Listeners del cotizador rápido
  const qcFinalInput = document.getElementById('qcFinalPriceInput');
  const onQcParamChange = () => {
    if (qcFinalInput) qcFinalInput.dataset.touched = 'false';
    qcCalculate();
  };

  const qcSize = document.getElementById('qcSize');
  if (qcSize) qcSize.addEventListener('change', onQcParamChange);
  const qcFreq = document.getElementById('qcFreq');
  if (qcFreq) qcFreq.addEventListener('change', onQcParamChange);
  if (qcFinalInput) {
    qcFinalInput.addEventListener('input', () => {
      qcFinalInput.dataset.touched = 'true';
    });
  }
  document.querySelectorAll('.qc-check input').forEach(el => {
    el.addEventListener('change', onQcParamChange);
  });

  // Selector de cliente en citas
  const aClientSelect = document.getElementById('aClient');
  if (aClientSelect) {
    aClientSelect.addEventListener('change', onClientSelectChange);
  }

  // Sincronización automática de eliminaciones pendientes al recuperar la conexión
  window.addEventListener('online', () => {
    console.log('[Sync] Conexión a internet detectada. Procesando cola de eliminaciones pendientes...');
    DataStore.processPendingDeletions();
  });
});

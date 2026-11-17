/* ============================================
   DEMO MODE DATA & UTILITIES — Ad Sparkling Cleaning
   Datos de demostración y navegación libre para Vercel Preview
   ============================================ */

const ADSPARKLING_DEMO_DATA = {
  clients: [
    {
      id: 'c-demo-1',
      name: 'Carolina Pérez',
      phone: '7865550192',
      email: 'carolina.perez@example.com',
      address: '1000 Brickell Ave #3402, Miami, FL 33131',
      sqft: 2200,
      frequency: '15', // Quincenal
      price_per_visit: 170,
      notes: 'Apartamento piso 34. Código de acceso puerta: #4492. Dos gatos persas muy tranquilos.',
      status: 'activo',
      ltv: 2450,
      created_at: '2026-01-10T10:00:00.000Z'
    },
    {
      id: 'c-demo-2',
      name: 'Carlos Mendoza',
      phone: '3055550143',
      email: 'carlos.mendoza@example.com',
      address: '1420 Ocean Dr #5B, Miami Beach, FL 33139',
      sqft: 1750,
      frequency: '30', // Mensual
      price_per_visit: 180,
      notes: 'Piso de mármol, usar producto neutro especial. Estacionamiento en puesto asignado 14.',
      status: 'activo',
      ltv: 1280,
      created_at: '2026-02-01T14:30:00.000Z'
    },
    {
      id: 'c-demo-3',
      name: 'Sofia Valenzuela',
      phone: '9545550188',
      email: 'sofia.valenzuela@example.com',
      address: '411 N New River Dr E, Fort Lauderdale, FL 33301',
      sqft: 3100,
      frequency: '15', // Quincenal
      price_per_visit: 220,
      notes: 'Casa de 2 niveles. Cuidado especial con barandas de cristal y pisos de madera dura.',
      status: 'activo',
      ltv: 3800,
      created_at: '2025-11-15T09:00:00.000Z'
    },
    {
      id: 'c-demo-4',
      name: 'David Miller',
      phone: '7865550177',
      email: 'dmiller.miami@example.com',
      address: '1204 Coral Way, Coral Gables, FL 33134',
      sqft: 2600,
      frequency: '15',
      price_per_visit: 195,
      notes: 'Casa histórica de un solo nivel. Solicita siempre el mismo equipo (Yurimar/Elena).',
      status: 'activo',
      ltv: 1950,
      created_at: '2026-01-20T11:15:00.000Z'
    },
    {
      id: 'c-demo-5',
      name: 'Elena Rostova',
      phone: '3055550165',
      email: 'elena.rostova@example.com',
      address: '17875 Collins Ave, Sunny Isles Beach, FL 33160',
      sqft: 3600,
      frequency: 'deep', // Limpieza profunda / mudanza
      price_per_visit: 420,
      notes: 'Condominio frente al mar. Limpieza profunda y sanitización completa.',
      status: 'activo',
      ltv: 420,
      created_at: '2026-03-01T16:00:00.000Z'
    }
  ],

  appointments: [
    {
      id: 'a-demo-1',
      client_id: 'c-demo-1',
      client_name: 'Carolina Pérez',
      date: new Date().toISOString().split('T')[0], // HOY
      time: '09:00',
      status: 'en_progreso',
      service_type: 'Limpieza Quincenal Regular',
      price: 170,
      assigned_to: 't-3', // Elena Gómez
      notes: 'Servicio en curso. Limpieza de cocina y baños completada.',
      started_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(), // hace 45 min
      total_cleaning_minutes: 45
    },
    {
      id: 'a-demo-2',
      client_id: 'c-demo-2',
      client_name: 'Carlos Mendoza',
      date: new Date().toISOString().split('T')[0], // HOY
      time: '14:00',
      status: 'pendiente',
      service_type: 'Limpieza Mensual Profunda',
      price: 180,
      assigned_to: 't-3', // Elena Gómez
      notes: 'Confirmado por WhatsApp. Cliente estará en casa a la 1:45 PM.'
    },
    {
      id: 'a-demo-3',
      client_id: 'c-demo-3',
      client_name: 'Sofia Valenzuela',
      date: new Date(Date.now() + 86400000).toISOString().split('T')[0], // MAÑANA
      time: '10:00',
      status: 'pendiente',
      service_type: 'Limpieza Quincenal Regular',
      price: 220,
      assigned_to: 't-2', // Yurimar
      notes: 'Incluye cambio de sábanas habitación principal.'
    },
    {
      id: 'a-demo-4',
      client_id: 'c-demo-4',
      client_name: 'David Miller',
      date: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0], // EN 2 DÍAS
      time: '08:30',
      status: 'pendiente',
      service_type: 'Limpieza Quincenal Regular',
      price: 195,
      assigned_to: 't-2',
      notes: 'Dejar llave en la caja de seguridad del porche.'
    },
    {
      id: 'a-demo-5',
      client_id: 'c-demo-1',
      client_name: 'Carolina Pérez',
      date: new Date(Date.now() - 14 * 86400000).toISOString().split('T')[0], // HACE 14 DÍAS
      time: '09:00',
      status: 'completada',
      service_type: 'Limpieza Quincenal Regular',
      price: 170,
      assigned_to: 't-3',
      notes: 'Completado con éxito. Calificación 5 estrellas recibida en el portal.',
      finished_at: new Date(Date.now() - 14 * 86400000 + 7500000).toISOString(),
      total_cleaning_minutes: 125,
      paid: true
    },
    {
      id: 'a-demo-6',
      client_id: 'c-demo-5',
      client_name: 'Elena Rostova',
      date: new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0], // HACE 3 DÍAS
      time: '08:00',
      status: 'completada',
      service_type: 'Limpieza Profunda Mudanza',
      price: 420,
      assigned_to: 't-1',
      notes: 'Servicio post-mudanza impecable. Nevera y horno limpios a fondo.',
      finished_at: new Date(Date.now() - 3 * 86400000 + 13000000).toISOString(),
      total_cleaning_minutes: 215,
      paid: true
    }
  ],

  leads: [
    {
      id: 'l-demo-1',
      name: 'Patricia Gómez',
      phone: '7865559812',
      email: 'patricia.g@example.com',
      service_type: 'Limpieza Residencial Quincenal',
      sqft: 2400,
      frequency: '15',
      estimated_price: 195,
      address: 'Doral Isles, Doral, FL 33178',
      status: 'nuevo',
      notes: 'Solicitó cotización por la web. Prefiere los viernes por la mañana.',
      created_at: new Date().toISOString()
    },
    {
      id: 'l-demo-2',
      name: 'Roberto Sánchez',
      phone: '3055554471',
      email: 'roberto.sanchez@example.com',
      service_type: 'Limpieza Profunda',
      sqft: 1800,
      frequency: 'once',
      estimated_price: 305,
      address: 'Kendall Lakes, Miami, FL 33183',
      status: 'contactado',
      notes: 'Interesado en limpieza previa a reunión familiar.',
      created_at: new Date(Date.now() - 86400000).toISOString()
    },
    {
      id: 'l-demo-3',
      name: 'Marianne Dupont',
      phone: '9545558822',
      email: 'mdupont@example.com',
      service_type: 'Limpieza Quincenal',
      sqft: 3500,
      frequency: '15',
      estimated_price: 240,
      address: 'Aventura Marina, Aventura, FL 33180',
      status: 'cotizado',
      notes: 'Presupuesto formal enviado por WhatsApp con extras de horno y nevera.',
      created_at: new Date(Date.now() - 2 * 86400000).toISOString()
    },
    {
      id: 'l-demo-4',
      name: 'Kevin Taylor',
      phone: '9545553311',
      email: 'ktaylor@example.com',
      service_type: 'Limpieza Mensual',
      sqft: 2100,
      frequency: '30',
      estimated_price: 205,
      address: 'Savanna, Weston, FL 33327',
      status: 'ganado',
      notes: 'Aceptó propuesta. Se convirtió en cliente activo.',
      created_at: new Date(Date.now() - 5 * 86400000).toISOString()
    }
  ],

  expenses: [
    {
      id: 'e-demo-1',
      concept: 'Insumos Ecológicos Biodegradables (Ecolab / Method)',
      category: 'Insumos',
      amount: 210,
      date: new Date().toISOString().split('T')[0],
      notes: 'Detergentes neutros, microfibras y desinfectantes hospitalarios.'
    },
    {
      id: 'e-demo-2',
      concept: 'Combustible mensual rutas Miami-Dade & Broward',
      category: 'Transporte',
      amount: 145,
      date: new Date(Date.now() - 4 * 86400000).toISOString().split('T')[0],
      notes: 'SunPass y gasolina de traslados a clientes.'
    },
    {
      id: 'e-demo-3',
      concept: 'Honorarios Asistente de Limpieza Yurimar (1ra Quincena)',
      category: 'Personal',
      amount: 480,
      date: new Date(Date.now() - 8 * 86400000).toISOString().split('T')[0],
      notes: 'Pago quincenal por servicios prestados.'
    },
    {
      id: 'e-demo-4',
      concept: 'Repuestos de filtros HEPA aspiradoras Shark',
      category: 'Equipos',
      amount: 85,
      date: new Date(Date.now() - 11 * 86400000).toISOString().split('T')[0],
      notes: 'Mantenimiento preventivo de equipo de aspirado.'
    },
    {
      id: 'e-demo-5',
      concept: 'Póliza Seguro Comercial General Liability ($1M)',
      category: 'Operativo',
      amount: 160,
      date: new Date(Date.now() - 15 * 86400000).toISOString().split('T')[0],
      notes: 'Prima mensual cobertura contra daños y responsabilidad civil.'
    }
  ],

  team: [
    {
      id: 't-1',
      name: 'Anggie (Líder / Fundadora)',
      phone: '7864582442',
      role: 'admin',
      active: true
    },
    {
      id: 't-2',
      name: 'Yurimar (Asistente de Limpieza Senior)',
      phone: '3055551122',
      role: 'cleaner',
      active: true
    },
    {
      id: 't-3',
      name: 'Elena Gómez (Especialista en Residencial & Mudanzas)',
      phone: '7865559900',
      role: 'cleaner',
      active: true
    }
  ],

  plans: [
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
  ],

  contracts: [
    {
      id: 'cnt-demo-1',
      client_id: 'c-demo-1',
      plan_id: 'p-1',
      client_name: 'Carolina Pérez',
      status: 'activo',
      frequency: '15',
      agreed_price: 170,
      created_at: '2026-01-10T10:00:00.000Z'
    },
    {
      id: 'cnt-demo-2',
      client_id: 'c-demo-2',
      plan_id: 'p-2',
      client_name: 'Carlos Mendoza',
      status: 'activo',
      frequency: '30',
      agreed_price: 180,
      created_at: '2026-02-01T14:30:00.000Z'
    },
    {
      id: 'cnt-demo-3',
      client_id: 'c-demo-3',
      plan_id: 'p-1',
      client_name: 'Sofia Valenzuela',
      status: 'activo',
      frequency: '15',
      agreed_price: 220,
      created_at: '2025-11-15T09:00:00.000Z'
    }
  ],

  reviews: [
    {
      id: 'rev-demo-1',
      client_name: 'Carolina Pérez',
      rating: 5,
      comment: '¡El mejor servicio de limpieza en Miami! Dejan mi apartamento en Brickell reluciente cada 15 días. 100% recomendadas.',
      created_at: '2026-02-28T18:00:00.000Z',
      status: 'aprobada'
    },
    {
      id: 'rev-demo-2',
      client_name: 'Carlos Mendoza',
      rating: 5,
      comment: 'Puntuales, detallistas y muy respetuosas con mis pisos de mármol. Excelente comunicación por WhatsApp.',
      created_at: '2026-02-15T19:30:00.000Z',
      status: 'aprobada'
    }
  ]
};

// ============================================
// FUNCIONES DE CONTROL MODO DEMO
// ============================================

function isDemoMode() {
  const urlParams = new URLSearchParams(window.location.search);
  const demoParam = urlParams.get('demo');
  if (demoParam !== null) {
    sessionStorage.setItem('adsparkling_demo_mode', 'true');
    return true;
  }
  return sessionStorage.getItem('adsparkling_demo_mode') === 'true';
}

function enableDemoMode(targetRole = 'admin') {
  sessionStorage.setItem('adsparkling_demo_mode', 'true');
  seedDemoDataIntoDataStore();

  if (targetRole === 'admin') {
    sessionStorage.setItem('admin_token', 'demo-token-adsparkling-2026');
  } else if (targetRole === 'portal') {
    localStorage.setItem('adsparkling_client_phone', '7865550192');
  }
}

function disableDemoMode() {
  sessionStorage.removeItem('adsparkling_demo_mode');
  sessionStorage.removeItem('admin_token');
  localStorage.removeItem('adsparkling_client_phone');
  window.location.href = 'index.html';
}

function seedDemoDataIntoDataStore() {
  try {
    const keys = {
      clients: 'adsparkling_clients',
      appointments: 'adsparkling_appointments',
      leads: 'adsparkling_leads',
      expenses: 'adsparkling_expenses',
      team: 'adsparkling_team',
      plans: 'adsparkling_plans',
      contracts: 'adsparkling_contracts',
      reviews: 'adsparkling_reviews'
    };

    // Sobreescribir o inicializar con datos demo enriquecidos
    localStorage.setItem(keys.clients, JSON.stringify(ADSPARKLING_DEMO_DATA.clients));
    localStorage.setItem(keys.appointments, JSON.stringify(ADSPARKLING_DEMO_DATA.appointments));
    localStorage.setItem(keys.leads, JSON.stringify(ADSPARKLING_DEMO_DATA.leads));
    localStorage.setItem(keys.expenses, JSON.stringify(ADSPARKLING_DEMO_DATA.expenses));
    localStorage.setItem(keys.team, JSON.stringify(ADSPARKLING_DEMO_DATA.team));
    localStorage.setItem(keys.plans, JSON.stringify(ADSPARKLING_DEMO_DATA.plans));
    localStorage.setItem(keys.contracts, JSON.stringify(ADSPARKLING_DEMO_DATA.contracts));
    localStorage.setItem(keys.reviews, JSON.stringify(ADSPARKLING_DEMO_DATA.reviews));
  } catch (e) {
    console.warn('Error sembrando datos demo en localStorage:', e);
  }
}

// Renderizado del banner interactivo superior
function renderDemoBanner(activePanel = '') {
  if (!isDemoMode()) return;
  if (document.getElementById('demoModeTopBar')) return;

  const bar = document.createElement('div');
  bar.id = 'demoModeTopBar';
  bar.className = 'demo-topbar';

  bar.innerHTML = `
    <div class="demo-topbar-info">
      <span class="demo-topbar-badge">⚡ MODO DEMO</span>
      <span class="demo-topbar-text">Acceso Libre • Datos de Prueba para Demostración</span>
    </div>
    <div class="demo-topbar-links">
      <a href="admin.html?demo=1" class="demo-nav-pill ${activePanel === 'admin' ? 'active' : ''}">👑 Panel Admin</a>
      <a href="portal.html?demo=1" class="demo-nav-pill ${activePanel === 'portal' ? 'active' : ''}">👤 Portal Clientes</a>
      <a href="empleados.html?demo=1" class="demo-nav-pill ${activePanel === 'empleados' ? 'active' : ''}">🧹 Panel Empleados</a>
      <a href="index.html" class="demo-nav-pill ${activePanel === 'web' ? 'active' : ''}">🌐 Web</a>
      <button onclick="disableDemoMode()" class="demo-exit-btn" title="Salir del modo demostración">✕ Salir</button>
    </div>
  `;

  document.body.insertBefore(bar, document.body.firstChild);
}

// Autoejecución al cargar el DOM
if (typeof window !== 'undefined') {
  window.ADSPARKLING_DEMO_DATA = ADSPARKLING_DEMO_DATA;
  window.isDemoMode = isDemoMode;
  window.enableDemoMode = enableDemoMode;
  window.disableDemoMode = disableDemoMode;
  window.seedDemoDataIntoDataStore = seedDemoDataIntoDataStore;
  window.renderDemoBanner = renderDemoBanner;

  // Si la URL contiene ?demo=1, activar de inmediato
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('demo') !== null) {
    sessionStorage.setItem('adsparkling_demo_mode', 'true');
    seedDemoDataIntoDataStore();
  }
}

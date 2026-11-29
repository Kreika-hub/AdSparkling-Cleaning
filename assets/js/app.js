/* ============================================
   LANDING APP — Ad Sparkling Cleaning
   Sincronización con Admin, Formulario de Cotización,
   Animaciones y PWA
   ============================================ */

function updateM2Hint(val) {
  const hintEl = document.getElementById('reqSizeM2Hint');
  if (!hintEl) return;
  const num = parseInt(val);
  if (!num || isNaN(num) || num <= 0) {
    hintEl.textContent = '1,800 sqft ≈ 167 m²';
    return;
  }
  const m2 = Math.round(num / 10.764);
  hintEl.textContent = `${num.toLocaleString()} sqft ≈ ${m2.toLocaleString()} m²`;
}

// Sincronización de Leads con la Nube y Respaldo Local
async function saveLeadFromLanding(lead) {
  let cloudSuccess = false;
  try {
    // 1. Guardar en la nube (Vercel Serverless Function)
    const res = await fetch('/api/public', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lead)
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data && data.success) {
        cloudSuccess = true;
      }
    }
  } catch (e) {
    console.error('Error enviando lead a la nube:', e);
  }

  try {
    // 2. Respaldo local visual
    const key = 'adsparkling_leads';
    const raw = localStorage.getItem(key);
    const leads = raw ? JSON.parse(raw) : [];
    leads.unshift(lead);
    localStorage.setItem(key, JSON.stringify(leads));
    localStorage.setItem('asc_leads', JSON.stringify(leads));
    localStorage.setItem('adsparkling_notify_lead', Date.now().toString());
  } catch (e) {
    console.error('Error guardando lead en localStorage:', e);
  }

  return cloudSuccess;
}

// ============================================
// CONFIGURACIÓN DINÁMICA
// ============================================
function getExtraSvg(id) {
  const icons = {
    oven: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><rect x="7" y="12" width="10" height="5" rx="1"/></svg>',
    fridge: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="5" y1="10" x2="19" y2="10"/><line x1="9" y1="6" x2="9" y2="7"/><line x1="9" y1="14" x2="9" y2="16"/></svg>',
    blinds: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="5" x2="21" y2="5"/><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="13" x2="20" y2="13"/><line x1="4" y1="17" x2="20" y2="17"/><line x1="12" y1="5" x2="12" y2="20"/></svg>',
    cabinets: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="9" y1="10" x2="9" y2="14"/><line x1="15" y1="10" x2="15" y2="14"/></svg>'
  };
  return icons[id] || '';
}

function getConfig() {
  return {
    companyName: 'Ad Sparkling Cleaning LLC',
    phone: '17864582442',
    address: 'Miami-Dade & Broward, FL',
    extras: [
      { id: 'oven', enName: 'Inside Oven', name: 'Inside Oven', i18n: 'ext_oven', price: 40, active: true },
      { id: 'fridge', enName: 'Inside Fridge', name: 'Inside Fridge', i18n: 'ext_fridge', price: 40, active: true },
      { id: 'blinds', enName: 'Blinds (per unit)', name: 'Blinds (per unit)', i18n: 'ext_blinds', price: 10, active: true, perUnit: true },
      { id: 'cabinets', enName: 'Cabinets + Interior Windows', name: 'Cabinets + Interior Windows', i18n: 'ext_cabinets', price: 50, active: true }
    ],
    notIncluded: [
      { id: 'laundry', name: 'Laundry & Closets (unless booked at $30/hr)', i18n: 'not_laundry', active: true },
      { id: 'dishes', name: 'Washing or putting away dishes', i18n: 'not_dishes', active: true },
      { id: 'patio', name: 'Patios, terraces, or exterior windows', i18n: 'not_patio', active: true },
      { id: 'pets', name: 'Picking up pet waste', i18n: 'not_pets', active: true }
    ]
  };
}

function renderExtras() {
  const cfg = getConfig();
  const container = document.getElementById('extrasBubbles');
  const requestContainer = document.getElementById('requestExtras') || document.getElementById('stepperExtras');

  if (container) {
    const active = cfg.extras.filter(e => e.active);
    container.innerHTML = active.length ? active.map(e =>
      `<span class="extra-bubble" ${e.i18n ? `data-i18n="${e.i18n}"` : ''}>${e.name}</span>`
    ).join('') : '<span class="extra-bubble">Ask about add-ons</span>';
  }

  if (requestContainer) {
    const active = cfg.extras.filter(e => e.active);
    requestContainer.innerHTML = active.length ? active.map(e => `
      <label class="request-extra-item">
        <input type="checkbox" value="${e.id}" data-name="${e.enName}">
        <span class="extra-chip-pill">
          ${getExtraSvg(e.id)}
          <span ${e.i18n ? `data-i18n="${e.i18n}"` : ''}>${e.name}</span>
        </span>
      </label>
    `).join('') : '<p class="empty-extras">No add-ons configured</p>';
  }
}

function renderNotIncluded() {
  const cfg = getConfig();
  const container = document.getElementById('notIncludedTags');
  if (!container) return;

  const active = cfg.notIncluded.filter(n => n.active);
  container.innerHTML = active.length ? active.map(n =>
    `<span class="not-tag"><span style="color:#d32f2f; font-weight:bold; margin-right:4px;">✕</span> <span ${n.i18n ? `data-i18n="${n.i18n}"` : ''}>${n.name}</span></span>`
  ).join('') : '<span class="not-tag">Ask Anggie</span>';
}

// ============================================
// CONFIGURACIÓN DE GOOGLE REVIEWS & WHATSAPP
// ============================================
// Reemplaza esta URL con tu enlace directo de Google Business Profile:
// Ej: 'https://g.page/r/TU_ID_DE_NEGOCIO/review'
const GOOGLE_REVIEW_URL = 'https://g.page/r/CTFUWlRaDRwmEBM/review';
const ANGGIE_WHATSAPP_NUMBER = '17864582442';

// ============================================
// FORMULARIO DE SOLICITUD / CONTACTO -> WHATSAPP
// ============================================
function handleRequest(e) {
  e.preventDefault();

  const btn = document.getElementById('submitBtn');
  const btnText = btn?.querySelector('.btn-text');
  const btnLoader = btn?.querySelector('.btn-loader');

  // Validaciones
  const fName = document.getElementById('reqFirstName')?.value.trim() || '';
  const lName = document.getElementById('reqLastName')?.value.trim() || '';
  const name = (fName && lName) ? `${fName} ${lName}` : ((document.getElementById('contactName'))?.value.trim() || '');
  const phone = (document.getElementById('reqPhone') || document.getElementById('contactPhone'))?.value.trim() || '';
  const address = (document.getElementById('reqAddress') || document.getElementById('contactAddress'))?.value.trim() || '';
  const countryCode = document.getElementById('reqCountryCode')?.value || '+1';
  const county = document.getElementById('reqCounty')?.value || '';

  if (countryCode !== '+1') {
    alert('Actualmente no prestamos servicio fuera de USA.');
    return;
  }

  const cleanPhone = phone.replace(/[^0-9]/g, '');
  if (cleanPhone.length < 10) {
    alert('Por favor ingresa un número de teléfono válido de 10 dígitos.');
    return;
  }

  if (county === 'Palm Beach' || county === 'Otro') {
    alert('Aviso: Puede que se aplique un cargo adicional por distancia debido a que la propiedad está fuera del área principal (Miami-Dade / Broward).');
  }

  if (name.length < 2) { alert('Por favor ingresa tu nombre completo'); return; }
  if (address.length < 5) { alert('Por favor ingresa una dirección completa'); return; }

  const sizeEl = document.getElementById('reqSize') || document.getElementById('contactSize');
  const freqEl = document.getElementById('reqFreq') || document.getElementById('contactFreq');
  const notesEl = document.getElementById('reqNotes') || document.getElementById('contactNotes');
  const serviceTypeEl = document.getElementById('reqServiceType');
  const sourceEl = document.getElementById('reqSource');

  const size = sizeEl ? sizeEl.value.trim() : '';
  const freqVal = freqEl ? freqEl.value : '';
  const freqText = freqEl && freqEl.selectedIndex > 0 ? freqEl.options[freqEl.selectedIndex].text : 'No especificada';
  const notes = notesEl ? notesEl.value.trim() : '';
  const serviceType = serviceTypeEl ? serviceTypeEl.value : 'regular';
  const serviceTypeText = serviceTypeEl && serviceTypeEl.selectedIndex >= 0
    ? serviceTypeEl.options[serviceTypeEl.selectedIndex].text
    : serviceType;
  const sourceText = sourceEl && sourceEl.selectedIndex >= 0
    ? sourceEl.options[sourceEl.selectedIndex].text
    : 'Web / Google';

  const extras = [];
  document.querySelectorAll('#requestExtras input:checked').forEach(el => {
    extras.push(el.dataset.name || el.value);
  });

  const urlParams = new URLSearchParams(window.location.search);
  const referralCode = urlParams.get('ref');

  const sizeLabel = size
    ? `${parseInt(size, 10).toLocaleString()} sqft (≈ ${Math.round(parseInt(size, 10) / 10.764).toLocaleString()} m²)`
    : 'No especificado';

  // Construir mensaje completo y estructurado para Anggie
  const lines = [
    '✨ *NUEVA SOLICITUD DE COTIZACIÓN — Ad Sparkling Cleaning* ✨',
    '',
    `👤 *Cliente:* ${name}`,
    `📞 *Teléfono:* ${countryCode} ${phone}`,
    `📍 *Condado:* ${county || 'No especificado'}`,
    `🏠 *Dirección:* ${address}`,
    `🧹 *Tipo de limpieza:* ${serviceTypeText}`,
    `📐 *Tamaño aprox.:* ${sizeLabel}`,
    `📅 *Frecuencia:* ${freqText}`,
    `➕ *Adicionales:* ${extras.length ? extras.join(', ') : 'Ninguno'}`,
    `📝 *Notas:* ${notes || 'Sin notas adicionales'}`,
    `🔎 *Nos conoció por:* ${sourceText}`
  ];

  if (referralCode) {
    lines.push(`🎁 *Código de referido:* ${referralCode}`);
  }

  const waUrl = `https://wa.me/${ANGGIE_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;

  // Evento de conversión para Google Tag Manager / Analytics
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'generate_lead', {
      method: 'whatsapp',
      service_type: serviceType,
      county: county
    });
  }

  // Abrir WhatsApp directamente con todas las especificaciones
  window.open(waUrl, '_blank', 'noopener,noreferrer');

  // Mostrar confirmación visual con botón de respaldo por si el navegador bloqueó el popup
  const form = document.getElementById('requestForm') || document.getElementById('contactForm');
  const success = document.getElementById('requestSuccess') || document.getElementById('formSuccess');
  const successWaBtn = document.getElementById('successWaBtn');

  if (successWaBtn) {
    successWaBtn.href = waUrl;
  }

  if (btn) {
    btn.disabled = false;
    if (btnText) btnText.style.display = 'inline';
    if (btnLoader) btnLoader.style.display = 'none';
  }

  if (form) form.style.display = 'none';
  if (success) {
    success.style.display = 'block';
    success.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// Cotizador de la landing si existe
function handleContact(e) {
  handleRequest(e);
}

// Menu toggle móvil
function toggleMenu() {
  const nav = document.querySelector('.nav-links');
  if (nav) nav.classList.toggle('open');
}

// Scroll animations
function initScrollAnimations() {
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('animate-in');
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.service-card, .step-card, .testimonial-card, .hero-card').forEach(el => {
    el.classList.add('animate-ready');
    observer.observe(el);
  });
}

// Renderizar testimonios aprobados dinámicamente
function renderApprovedTestimonials() {
  const container = document.getElementById('testimonialsGrid');
  if (!container) return;

  try {
    const raw = localStorage.getItem('adsparkling_reviews');
    if (!raw) return;
    const reviews = JSON.parse(raw);
    const approved = reviews.filter(r => r.status === 'publicada');
    if (!approved || approved.length === 0) return;

    const cardsHtml = approved.map(r => `
      <div class="testimonial-card animate-ready animate-in" style="border-left: 4px solid var(--primary);">
        <div class="testimonial-stars">${'⭐'.repeat(r.rating || 5)}</div>
        <p class="testimonial-text">"${r.comment}"</p>
        ${r.photo_url ? `<img src="${r.photo_url}" alt="Foto del trabajo" style="width:100%; height:140px; object-fit:cover; border-radius:8px; margin: 10px 0;">` : ''}
        <div class="testimonial-author">
          <strong>${r.client_name || 'Cliente Verificado'}</strong>
          <span>Cliente de Ad Sparkling Cleaning</span>
        </div>
      </div>
    `).join('');

    container.innerHTML = cardsHtml + container.innerHTML;
  } catch (e) {
    console.warn('Error cargando testimonios públicos:', e);
  }
}

// Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

document.addEventListener('DOMContentLoaded', () => {
  renderExtras();
  renderNotIncluded();
  renderApprovedTestimonials();
  initScrollAnimations();

  if (typeof setLanguage === 'function') {
    setLanguage(localStorage.getItem('ad_sparkling_lang') || 'en');
  }

  const googleReviewBtn = document.getElementById('googleReviewBtn');
  if (googleReviewBtn && GOOGLE_REVIEW_URL) {
    googleReviewBtn.href = GOOGLE_REVIEW_URL;
  }

  // Conectar botones de los planes al Stepper
  document.querySelectorAll('.btn-plan-quote').forEach(btn => {
    btn.addEventListener('click', () => {
      const svc = btn.getAttribute('data-plan-service');
      const freq = btn.getAttribute('data-plan-freq');
      if (svc) {
        const radio = document.querySelector(`input[name="stepService"][value="${svc}"]`);
        if (radio) radio.checked = true;
      }
      const freqSel = document.getElementById('sFreq');
      if (freqSel && freq) freqSel.value = freq;
      setStepperStep(1);
      const target = document.getElementById('proceso') || document.getElementById('solicitar');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
});

// ============================================
// STEPPER QUOTE WIZARD -> WHATSAPP
// ============================================
function isEsLang() {
  return (localStorage.getItem('ad_sparkling_lang') || 'en') === 'es';
}

function setStepperStep(step) {
  document.querySelectorAll('.stepper-pane').forEach(p => p.classList.remove('active'));
  const targetPane = step === 'success'
    ? document.getElementById('stepPaneSuccess')
    : document.getElementById(`stepPane${step}`);
  if (targetPane) targetPane.classList.add('active');

  document.querySelectorAll('#stepperRail .stepper-dot').forEach(dot => {
    const s = parseInt(dot.getAttribute('data-step'), 10);
    dot.classList.remove('active', 'done');
    if (step === 'success' || s < step) {
      dot.classList.add('done');
    } else if (s === step) {
      dot.classList.add('active');
    }
  });
}

function stepperNext(current) {
  const es = isEsLang();
  if (current === 1) {
    const service = document.querySelector('input[name="stepService"]:checked');
    const county = document.getElementById('sCounty')?.value || '';
    if (!service) {
      alert(es ? 'Por favor selecciona el tipo de limpieza que necesitas.' : 'Please select the type of cleaning you need.');
      return;
    }
    if (!county) {
      alert(es ? 'Por favor selecciona tu condado.' : 'Please select your service county.');
      return;
    }
    if (county === 'Palm Beach' || county === 'Otro') {
      alert(es
        ? 'Aviso: Puede aplicarse un cargo adicional por distancia fuera del área principal (Miami-Dade / Broward).'
        : 'Note: A distance surcharge may apply for properties outside our core area (Miami-Dade / Broward).');
    }
    setStepperStep(2);
  } else if (current === 2) {
    const address = document.getElementById('sAddress')?.value.trim() || '';
    if (address.length < 5) {
      alert(es ? 'Por favor ingresa la dirección de la propiedad.' : 'Please enter the property address.');
      return;
    }
    updateStepperSummary();
    setStepperStep(3);
  }
}

function stepperBack(current) {
  if (current > 1) setStepperStep(current - 1);
}

function useStepperGps() {
  const es = isEsLang();
  const btn = document.getElementById('btnUseGps');
  const statusEl = document.getElementById('gpsStatusMsg');
  const addrInput = document.getElementById('sAddress');

  if (!navigator.geolocation) {
    if (statusEl) statusEl.textContent = es ? 'Tu navegador no soporta GPS.' : 'Geolocation is not supported by your browser.';
    return;
  }

  if (btn) btn.disabled = true;
  if (statusEl) {
    statusEl.className = 'gps-status-msg';
    statusEl.textContent = es ? 'Buscando tu ubicación...' : 'Detecting your location...';
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const { latitude, longitude } = pos.coords;
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`,
          { headers: { 'Accept-Language': 'en' } }
        );
        const data = await res.json();
        const a = data.address || {};
        const street = [a.house_number, a.road].filter(Boolean).join(' ');
        const city = a.city || a.town || a.village || a.suburb || '';
        const state = a.state === 'Florida' ? 'FL' : (a.state || '');
        const zip = a.postcode || '';
        const formatted = [street, city, [state, zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');

        if (addrInput) {
          addrInput.value = formatted || data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        }

        // Auto-detect county if in Miami-Dade / Broward / Palm Beach
        const countyRaw = (a.county || '').toLowerCase();
        const countySel = document.getElementById('sCounty');
        if (countySel) {
          if (countyRaw.includes('miami')) countySel.value = 'Miami-Dade';
          else if (countyRaw.includes('broward')) countySel.value = 'Broward';
          else if (countyRaw.includes('palm beach')) countySel.value = 'Palm Beach';
        }

        if (statusEl) {
          statusEl.className = 'gps-status-msg ok';
          statusEl.textContent = es ? '✓ Ubicación detectada (puedes agregar número de apto.)' : '✓ Location detected (feel free to add apt/unit #)';
        }
      } catch (err) {
        if (statusEl) {
          statusEl.className = 'gps-status-msg err';
          statusEl.textContent = es ? 'No pudimos obtener la dirección exacta. Escríbela manualmente.' : 'Could not resolve street address. Please type it manually.';
        }
      } finally {
        if (btn) btn.disabled = false;
      }
    },
    () => {
      if (btn) btn.disabled = false;
      if (statusEl) {
        statusEl.className = 'gps-status-msg err';
        statusEl.textContent = es ? 'Permiso de ubicación denegado. Escribe tu dirección arriba.' : 'Location permission denied. Please enter your address above.';
      }
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}

function updateStepperSummary() {
  const summaryEl = document.getElementById('stepperSummary');
  if (!summaryEl) return;
  const es = isEsLang();
  const serviceRadio = document.querySelector('input[name="stepService"]:checked');
  const serviceLabel = serviceRadio ? serviceRadio.parentElement.textContent.trim() : '—';
  const county = document.getElementById('sCounty')?.value || '—';
  const freqEl = document.getElementById('sFreq');
  const freqLabel = freqEl && freqEl.selectedIndex > 0 ? freqEl.options[freqEl.selectedIndex].text : (es ? 'Por definir' : 'Flexible');
  const address = document.getElementById('sAddress')?.value.trim() || '—';
  const size = document.getElementById('sSize')?.value.trim();

  summaryEl.innerHTML = `
    <div class="summary-chips">
      <span>${serviceLabel}</span>
      <span>📍 ${county}</span>
      <span>📅 ${freqLabel}</span>
      ${size ? `<span>📐 ${parseInt(size, 10).toLocaleString()} sqft</span>` : ''}
      <span>🏠 ${address}</span>
    </div>
  `;
}

function stepperSend() {
  const es = isEsLang();
  const fName = document.getElementById('sFirstName')?.value.trim() || '';
  const lName = document.getElementById('sLastName')?.value.trim() || '';
  const name = `${fName} ${lName}`.trim();
  const countryCode = document.getElementById('sCountryCode')?.value || '+1';
  const phone = document.getElementById('sPhone')?.value.trim() || '';

  if (countryCode !== '+1') {
    alert(es ? 'Actualmente no prestamos servicio fuera de USA.' : 'We currently only serve areas within the USA.');
    return;
  }
  if (name.length < 2) {
    alert(es ? 'Por favor ingresa tu nombre y apellido.' : 'Please enter your first and last name.');
    return;
  }
  const cleanPhone = phone.replace(/[^0-9]/g, '');
  if (cleanPhone.length < 10) {
    alert(es ? 'Por favor ingresa un número de teléfono válido de 10 dígitos.' : 'Please enter a valid 10-digit phone number.');
    return;
  }

  // Map everything to English for Anggie's WhatsApp message
  const SERVICE_EN = {
    regular: 'Regular / Home Cleaning',
    deep: 'Deep Cleaning',
    move: 'Move-In / Move-Out Cleaning',
    post_construction: 'Post-Construction Cleaning',
    commercial: 'Commercial / Office Cleaning'
  };
  const FREQ_EN = {
    '10': 'Every 10 days',
    '15': 'Biweekly',
    '30': 'Monthly',
    deep: 'Deep / Occasional',
    once: 'Just once'
  };
  const SOURCE_EN = {
    website: 'Web / Google',
    facebook: 'Facebook / Instagram',
    referral: 'Friend referral',
    repeat_customer: 'Returning client'
  };

  const serviceRadio = document.querySelector('input[name="stepService"]:checked');
  const serviceVal = serviceRadio ? serviceRadio.value : 'regular';
  const serviceEn = SERVICE_EN[serviceVal] || 'Home Cleaning';

  const countyVal = document.getElementById('sCounty')?.value || '';
  const countyEn = countyVal === 'Otro' ? 'Other in FL' : (countyVal || 'Not specified');

  const freqVal = document.getElementById('sFreq')?.value || '';
  const freqEn = FREQ_EN[freqVal] || 'Not specified';

  const address = document.getElementById('sAddress')?.value.trim() || '';
  const size = document.getElementById('sSize')?.value.trim() || '';
  const notes = document.getElementById('sNotes')?.value.trim() || '';

  const sourceVal = document.getElementById('sSource')?.value || 'website';
  const sourceEn = SOURCE_EN[sourceVal] || 'Web / Google';

  const extras = [];
  document.querySelectorAll('#stepperExtras input:checked').forEach(el => {
    extras.push(el.dataset.name || el.value);
  });

  const urlParams = new URLSearchParams(window.location.search);
  const referralCode = urlParams.get('ref');

  const sizeLabel = size
    ? `${parseInt(size, 10).toLocaleString()} sqft (approx. ${Math.round(parseInt(size, 10) / 10.764).toLocaleString()} m²)`
    : 'Not specified';

  const lines = [
    `Hi Anggie! I'm ${name} ✨`,
    '',
    'I would like to request a cleaning quote with these details:',
    `• Phone: ${countryCode} ${phone}`,
    `• County: ${countyEn}`,
    `• Address: ${address}`,
    `• Service Type: ${serviceEn}`,
    `• Approx. Size: ${sizeLabel}`,
    `• Frequency: ${freqEn}`,
    `• Add-ons: ${extras.length ? extras.join(', ') : 'None'}`,
    `• Notes: ${notes || 'None'}`,
    `• Heard about you via: ${sourceEn}`
  ];
  if (referralCode) lines.push(`• Referral Code: ${referralCode}`);
  lines.push('', 'Could you give me a quote?');

  const waUrl = `https://wa.me/${ANGGIE_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;

  if (typeof window.gtag === 'function') {
    window.gtag('event', 'generate_lead', {
      method: 'whatsapp_stepper',
      service_type: serviceVal,
      county: countyEn
    });
  }

  window.open(waUrl, '_blank', 'noopener,noreferrer');

  const waBtn = document.getElementById('stepperWaBtn');
  if (waBtn) waBtn.href = waUrl;

  setStepperStep('success');
}

function stepperReset() {
  document.querySelectorAll('input[name="stepService"]').forEach(r => { r.checked = false; });
  document.querySelectorAll('#stepperExtras input').forEach(c => { c.checked = false; });
  ['sCounty', 'sFreq', 'sAddress', 'sSize', 'sNotes', 'sFirstName', 'sLastName', 'sPhone'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const statusEl = document.getElementById('gpsStatusMsg');
  if (statusEl) statusEl.textContent = '';
  setStepperStep(1);
}

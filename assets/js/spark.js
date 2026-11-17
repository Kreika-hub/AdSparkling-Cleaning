/**
 * SPARK — Mascota Visual de Ad Sparkling Cleaning LLC
 * Pequeña estrella morada amigable, elegante y simpática.
 * Generador SVG vectorial ligero (0 dependencias) con expresiones para:
 * - 'happy': Bienvenida, confirmaciones, estado normal
 * - 'waving': Saludo y onboarding
 * - 'tip': Consejo inteligente o ayuda en cotizador
 * - 'empty': Estado tranquilo para listas vacías
 * - 'celebrate': Logros y guardado exitoso
 */

const Spark = {
  /**
   * Genera el SVG vectorial de Spark con la expresión solicitada.
   * @param {string} expression - 'happy' | 'waving' | 'tip' | 'empty' | 'celebrate'
   * @param {number} size - Tamaño en píxeles (ancho y alto)
   * @param {string} className - Clase CSS adicional
   * @returns {string} Markup SVG
   */
  getSvg(expression = 'happy', size = 48, className = '') {
    const s = size;
    // Colores de marca
    const primary = '#31013F';
    const primaryLight = '#5c1075';
    const gold = '#ffd166';
    const blush = '#ff8fa3';
    const eyeCatch = '#ffffff';

    // Elementos según expresión
    let eyesSvg = '';
    let mouthSvg = '';
    let extraSvg = '';

    if (expression === 'waving') {
      // Ojo izquierdo guiño, derecho abierto con destello
      eyesSvg = `
        <!-- Ojo izquierdo guiñando -->
        <path d="M 36 46 Q 42 41 46 47" stroke="#ffffff" stroke-width="3" stroke-linecap="round" fill="none" />
        <!-- Ojo derecho abierto y brillante -->
        <circle cx="62" cy="47" r="5" fill="#ffffff" />
        <circle cx="64" cy="45" r="2" fill="${primary}" />
        <circle cx="61" cy="46" r="1.5" fill="#ffffff" />
      `;
      mouthSvg = `
        <path d="M 46 54 Q 52 61 58 54" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" fill="none" />
      `;
      // Manita saludando
      extraSvg = `
        <g class="spark-hand-wave">
          <ellipse cx="80" cy="40" rx="4" ry="7" fill="${gold}" transform="rotate(25 80 40)" />
          <circle cx="86" cy="36" r="2" fill="#fff" />
        </g>
      `;
    } else if (expression === 'tip') {
      // Mirada atenta e inteligente + bombillita dorada arriba
      eyesSvg = `
        <circle cx="41" cy="47" r="4.8" fill="#ffffff" />
        <circle cx="42" cy="46" r="2" fill="${primary}" />
        <circle cx="40" cy="46" r="1.5" fill="#ffffff" />
        <circle cx="59" cy="47" r="4.8" fill="#ffffff" />
        <circle cx="60" cy="46" r="2" fill="${primary}" />
        <circle cx="58" cy="46" r="1.5" fill="#ffffff" />
      `;
      mouthSvg = `
        <ellipse cx="50" cy="56" rx="3.5" ry="2.5" fill="#ffffff" />
      `;
      // Destello / bombilla de idea arriba de Spark
      extraSvg = `
        <g class="spark-bulb">
          <circle cx="50" cy="14" r="6" fill="${gold}" filter="drop-shadow(0 0 4px #ffe699)" />
          <path d="M 48 20 L 52 20 L 51 22 L 49 22 Z" fill="#bfa15f" />
          <line x1="50" y1="5" x2="50" y2="2" stroke="${gold}" stroke-width="2" stroke-linecap="round" />
          <line x1="43" y1="8" x2="40" y2="6" stroke="${gold}" stroke-width="2" stroke-linecap="round" />
          <line x1="57" y1="8" x2="60" y2="6" stroke="${gold}" stroke-width="2" stroke-linecap="round" />
        </g>
      `;
    } else if (expression === 'empty') {
      // Ojos tiernos y tranquilos (durmiendo o esperando con calma)
      eyesSvg = `
        <path d="M 37 48 Q 42 44 47 48" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" fill="none" />
        <path d="M 53 48 Q 58 44 63 48" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" fill="none" />
      `;
      mouthSvg = `
        <path d="M 48 55 Q 50 57 52 55" stroke="#ffffff" stroke-width="2" stroke-linecap="round" fill="none" />
      `;
      extraSvg = `
        <!-- Pequeño zzz o brillo sutil -->
        <circle cx="72" cy="30" r="1.5" fill="${gold}" opacity="0.8" />
        <circle cx="78" cy="24" r="2.2" fill="${gold}" opacity="0.6" />
      `;
    } else if (expression === 'celebrate') {
      // Ojos en forma de estrellas o super felices + confeti
      eyesSvg = `
        <!-- Ojos felices cerrados curvados hacia arriba -->
        <path d="M 36 49 Q 42 41 46 49" stroke="#ffffff" stroke-width="3" stroke-linecap="round" fill="none" />
        <path d="M 54 49 Q 60 41 64 49" stroke="#ffffff" stroke-width="3" stroke-linecap="round" fill="none" />
      `;
      mouthSvg = `
        <path d="M 44 53 Q 50 63 56 53 Z" fill="#ffffff" />
        <path d="M 47 57 Q 50 61 53 57" fill="#ff8fa3" />
      `;
      extraSvg = `
        <!-- Destellos de celebración dorados y morados claros -->
        <circle cx="22" cy="28" r="2.5" fill="${gold}" />
        <circle cx="78" cy="26" r="3" fill="${gold}" />
        <circle cx="82" cy="62" r="2" fill="#c084fc" />
        <circle cx="18" cy="64" r="2" fill="#c084fc" />
        <path d="M 49 4 L 51 4 L 50 2 Z" fill="${gold}" />
      `;
    } else {
      // Default: 'happy'
      eyesSvg = `
        <circle cx="41" cy="46" r="4.8" fill="#ffffff" />
        <circle cx="42" cy="45" r="2.2" fill="${primary}" />
        <circle cx="40" cy="45" r="1.4" fill="#ffffff" />
        <circle cx="59" cy="46" r="4.8" fill="#ffffff" />
        <circle cx="60" cy="45" r="2.2" fill="${primary}" />
        <circle cx="58" cy="45" r="1.4" fill="#ffffff" />
      `;
      mouthSvg = `
        <path d="M 45 53 Q 50 60 55 53" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" fill="none" />
      `;
    }

    return `
      <svg class="spark-mascot-svg ${className}" width="${s}" height="${s}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Spark, la estrella de Ad Sparkling">
        <defs>
          <linearGradient id="sparkGrad_${expression}" x1="20" y1="15" x2="80" y2="85" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${primaryLight}" />
            <stop offset="60%" stop-color="${primary}" />
            <stop offset="100%" stop-color="#1f0028" />
          </linearGradient>
          <filter id="sparkGlow_${expression}" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="rgba(49,1,63,0.3)" />
          </filter>
        </defs>

        <!-- Silueta de la Estrella Spark (4 puntas redondeadas orgánicas con volumen) -->
        <g filter="url(#sparkGlow_${expression})">
          <path d="M 50 10
                   C 52 28, 62 38, 80 40
                   C 62 42, 52 52, 50 70
                   C 48 52, 38 42, 20 40
                   C 38 38, 48 28, 50 10 Z"
                fill="url(#sparkGrad_${expression})"
                stroke="${gold}"
                stroke-width="1.8" />
          <!-- Pequeño destello estelar en esquina superior -->
          <circle cx="50" cy="18" r="2" fill="${gold}" opacity="0.8" />
        </g>

        <!-- Mejillas sonrosadas (blush) -->
        <ellipse cx="34" cy="51" rx="4" ry="2.5" fill="${blush}" opacity="0.75" />
        <ellipse cx="66" cy="51" rx="4" ry="2.5" fill="${blush}" opacity="0.75" />

        <!-- Expresión: Ojos y Boca -->
        ${eyesSvg}
        ${mouthSvg}

        <!-- Extras dinámicos (bombilla, mano, confeti) -->
        ${extraSvg}
      </svg>
    `;
  },

  /**
   * Renderiza una tarjeta de consejo inteligente para Anggie.
   * @param {string} tipText - Texto del consejo
   * @returns {string} HTML del banner de consejo
   */
  renderTipCard(tipText) {
    return `
      <div class="spark-tip-card">
        <div class="spark-tip-icon">
          ${this.getSvg('tip', 38)}
        </div>
        <div class="spark-tip-content">
          <strong class="spark-tip-author">Consejo de Spark ✨</strong>
          <p class="spark-tip-text">${tipText}</p>
        </div>
      </div>
    `;
  },

  /**
   * Renderiza un contenedor de estado vacío con Spark.
   * @param {string} title - Título del estado vacío
   * @param {string} message - Descripción o sugerencia
   * @param {string} actionHtml - Botón de acción opcional
   * @returns {string} HTML del estado vacío
   */
  renderEmptyState(title, message, actionHtml = '') {
    return `
      <div class="spark-empty-state">
        <div class="spark-empty-mascot">
          ${this.getSvg('empty', 68)}
        </div>
        <h4 class="spark-empty-title">${title}</h4>
        <p class="spark-empty-desc">${message}</p>
        ${actionHtml ? `<div class="spark-empty-action">${actionHtml}</div>` : ''}
      </div>
    `;
  }
};

// Exponer globalmente
if (typeof window !== 'undefined') {
  window.Spark = Spark;
}

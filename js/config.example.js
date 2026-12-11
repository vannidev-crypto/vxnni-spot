/**
 * vxnniSpot — Configuración
 *
 * INSTRUCCIONES:
 *   1. Copia este archivo: cp js/config.example.js js/config.js
 *   2. Rellena tus credenciales reales en js/config.js
 *   3. NUNCA subas js/config.js a Git (ya está en .gitignore)
 *
 * OBTENER LA API KEY DE YOUTUBE:
 *   → https://console.cloud.google.com/
 *   → Habilita "YouTube Data API v3"
 *   → Crea una API Key y restringe al dominio de producción
 */

const APP_CONFIG = {
  YOUTUBE_API_KEY: 'REEMPLAZA_CON_TU_API_KEY_AQUI',

  // Región por defecto para tendencias (ISO 3166-1 alpha-2)
  DEFAULT_REGION: 'MX',

  // Máximo de resultados por búsqueda (máx. permitido: 50)
  SEARCH_MAX_RESULTS: 20,
};

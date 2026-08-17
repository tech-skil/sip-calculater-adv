/**
 * config.js — App-wide configuration constants
 * Update API_BASE_URL when deploying to Render (GitHub Pages + Render setup)
 */

const CONFIG = {
  // For Vercel deployment: leave as empty string (same origin)
  // For GitHub Pages + Render: set to 'https://your-app.onrender.com'
  API_BASE_URL: '',

  // Cookie name (must match Python backend COOKIE_NAME)
  AUTH_COOKIE: 'sip_auth',

  // Calculator limits
  SIP: {
    MIN_INVESTMENT: 100,
    MAX_INVESTMENT: 1000000,
    MIN_RATE: 1,
    MAX_RATE: 30,
    MIN_MONTHS: 1,
    MAX_MONTHS: 600,
    DEFAULT_INVESTMENT: 5000,
    DEFAULT_RATE: 12,
    DEFAULT_MONTHS: 60,
  },

  LUMPSUM: {
    MIN_INVESTMENT: 500,
    MAX_INVESTMENT: 100000000,
    MIN_RATE: 1,
    MAX_RATE: 30,
    MIN_MONTHS: 1,
    MAX_MONTHS: 600,
    DEFAULT_INVESTMENT: 100000,
    DEFAULT_RATE: 12,
    DEFAULT_MONTHS: 60,
  },

  FD: {
    MIN_PRINCIPAL: 1000,
    MAX_PRINCIPAL: 100000000,
    MIN_RATE: 1,
    MAX_RATE: 15,
    MIN_MONTHS: 1,
    MAX_MONTHS: 120,
    DEFAULT_PRINCIPAL: 100000,
    DEFAULT_RATE: 6.5,
    DEFAULT_MONTHS: 12,
  },

  // Donut chart
  CHART: {
    RADIUS: 40,
    get CIRCUMFERENCE() { return 2 * Math.PI * this.RADIUS; }, // 251.327...
  },
};

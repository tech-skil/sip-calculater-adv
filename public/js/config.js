/**
 * config.js — App-wide configuration constants
 */

const CONFIG = {
  // For Vercel deployment: leave as empty string (same origin)
  // For GitHub Pages + Render: set to 'https://your-app.onrender.com'
  API_BASE_URL: '',

  // Cookie name (must match Python backend COOKIE_NAME)
  AUTH_COOKIE: 'sip_auth',

  // ── SIP Calculator ─────────────────────────────────────────────────────
  SIP: {
    MIN_INVESTMENT:  100,
    MAX_INVESTMENT:  1000000,
    MIN_RATE:        1,
    MAX_RATE:        30,
    MIN_MONTHS:      1,
    MAX_MONTHS:      600,   // 50 years
    DEFAULT_INVESTMENT: 5000,
    DEFAULT_RATE:       12,
    DEFAULT_YEARS:      5,
    DEFAULT_MONTHS:     0,
  },

  // ── Lumpsum Calculator ─────────────────────────────────────────────────
  LUMPSUM: {
    MIN_INVESTMENT:  500,
    MAX_INVESTMENT:  100000000,
    MIN_RATE:        1,
    MAX_RATE:        30,
    MIN_MONTHS:      1,
    MAX_MONTHS:      600,
    DEFAULT_INVESTMENT: 100000,
    DEFAULT_RATE:       12,
    DEFAULT_YEARS:      5,
    DEFAULT_MONTHS:     0,
  },

  // ── Fixed Deposit Calculator ───────────────────────────────────────────
  FD: {
    MIN_PRINCIPAL:   1000,
    MAX_PRINCIPAL:   100000000,
    MIN_RATE:        1,
    MAX_RATE:        15,
    MIN_MONTHS:      1,
    MAX_MONTHS:      120,   // 10 years
    DEFAULT_PRINCIPAL: 100000,
    DEFAULT_RATE:      6.5,
    DEFAULT_YEARS:     1,
    DEFAULT_MONTHS:    0,
  },

  // ── Goal Planner ───────────────────────────────────────────────────────
  GOAL: {
    MIN_TARGET:      10000,
    MAX_TARGET:      1000000000,  // 100 Cr
    MIN_RATE:        1,
    MAX_RATE:        30,
    MIN_MONTHS:      6,
    MAX_MONTHS:      600,
    DEFAULT_TARGET:  5000000,     // 50 L
    DEFAULT_RATE:    12,
    DEFAULT_YEARS:   10,
    DEFAULT_MONTHS:  0,
  },

  // ── SWP (Systematic Withdrawal Plan) ──────────────────────────────────
  SWP: {
    MIN_CORPUS:      10000,
    MAX_CORPUS:      1000000000,
    MIN_WITHDRAWAL:  500,
    MAX_WITHDRAWAL:  10000000,
    MIN_RATE:        0,
    MAX_RATE:        30,
    MIN_MONTHS:      1,
    MAX_MONTHS:      600,
    DEFAULT_CORPUS:  5000000,
    DEFAULT_WITHDRAWAL: 25000,
    DEFAULT_RATE:    10,
    DEFAULT_YEARS:   15,
    DEFAULT_MONTHS:  0,
  },

  // ── Tax Calculator ─────────────────────────────────────────────────────
  TAX: {
    MIN_INVESTMENT:  1000,
    MAX_INVESTMENT:  1000000000,
    MIN_CURRENT:     1000,
    MAX_CURRENT:     1000000000,
    LTCG_EXEMPTION:  100000,        // ₹1 Lakh exempt per year (equity)
    LTCG_RATE_EQUITY: 12.5,         // % (post July 2024 Budget)
    STCG_RATE_EQUITY: 20,           // % (post July 2024 Budget)
    // Debt MF: taxed as per income slab (no special rate)
    SURCHARGE_RATE:  0,             // simplified; user can apply manually
  },

  // ── Donut Chart ────────────────────────────────────────────────────────
  CHART: {
    RADIUS: 40,
    get CIRCUMFERENCE() { return 2 * Math.PI * this.RADIUS; }, // ≈ 251.33
  },
};

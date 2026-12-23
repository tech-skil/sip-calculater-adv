/**
 * utils.js — Shared formatting, validation, and UI utilities
 */

// ── Currency Formatting ────────────────────────────────────────────────────

function formatCurrency(num) {
  if (isNaN(num) || num === null || num === undefined) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(num);
}

function formatCurrencySmart(num) {
  if (isNaN(num) || num === null || num === undefined) return '₹0';
  if (num >= 10000000) {
    return '₹' + (num / 10000000).toFixed(2) + ' Cr';
  } else if (num >= 100000) {
    return '₹' + (num / 100000).toFixed(2) + ' L';
  }
  return formatCurrency(num);
}

function formatPercent(num) {
  if (isNaN(num) || num === null || num === undefined) return '0.00%';
  return num.toFixed(2) + '%';
}

// ── Tenure Display ────────────────────────────────────────────────────────

function monthsToYearsDisplay(months) {
  if (isNaN(months) || months <= 0) return '0 Mo';
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  let result = [];
  if (years > 0) result.push(`${years} Yr`);
  if (remainingMonths > 0) result.push(`${remainingMonths} Mo`);
  return result.join(' ');
}

// ── Slider Utilities ───────────────────────────────────────────────────────

function updateSliderFill(rangeEl) {
  if (!rangeEl) return;
  const min = parseFloat(rangeEl.min) || 0;
  const max = parseFloat(rangeEl.max) || 100;
  const val = parseFloat(rangeEl.value) || 0;
  const pct = ((val - min) / (max - min)) * 100;
  rangeEl.style.setProperty('--val', pct + '%');
  rangeEl.setAttribute('aria-valuenow', val);
}

/**
 * Sync a number input with a range slider (bidirectional).
 * Invalid typed values remain visible and do not move the slider.
 */
function syncInputSlider(inputEl, rangeEl, min, max, onUpdate) {
  if (!inputEl || !rangeEl) return;

  function syncFromInput() {
    const val = parseFloat(inputEl.value);
    if (!inputEl.value || isNaN(val)) {
      showInputError(inputEl, 'Please enter a valid number');
      return;
    }
    if (val < min || val > max) {
      showInputError(inputEl, val < min
        ? `Value must be at least ${min}`
        : `Value cannot exceed ${max}`);
      return;
    }

    clearInputError(inputEl);
    rangeEl.value = val;
    updateSliderFill(rangeEl);
    if (typeof onUpdate === 'function') onUpdate();
  }

  function syncFromSlider() {
    const val = parseFloat(rangeEl.value);
    if (isNaN(val)) return;
    inputEl.value = val;
    clearInputError(inputEl);
    updateSliderFill(rangeEl);
    if (typeof onUpdate === 'function') onUpdate();
  }

  inputEl.addEventListener('input', syncFromInput);
  rangeEl.addEventListener('input', syncFromSlider);
  updateSliderFill(rangeEl); // initialize fill
}

/**
 * Sync tenure dual-inputs (years + extra months) with a range slider.
 * All three stay in sync. The slider operates in total-months.
 *
 * @param {string} yearsId      - element id for the Years input
 * @param {string} extraMoId    - element id for the extra Months input (0–11)
 * @param {string} sliderId     - element id for the total-months range slider
 * @param {number} minMonths    - minimum total months allowed
 * @param {number} maxMonths    - maximum total months allowed
 * @param {number} defaultYears - default years value
 * @param {number} defaultMo    - default extra months value
 * @param {Function} [onUpdate] - optional callback after sync
 */
function syncTenureInputs(yearsId, extraMoId, sliderId, minMonths, maxMonths, defaultYears, defaultMo, onUpdate) {
  const yearsEl  = document.getElementById(yearsId);
  const moEl     = document.getElementById(extraMoId);
  const sliderEl = document.getElementById(sliderId);
  if (!yearsEl || !moEl || !sliderEl) return;

  function getTotalMonths() {
    const y = Number(yearsEl.value);
    const m = Number(moEl.value);
    return { years: y, months: m, total: y * 12 + m };
  }

  function setFromTotal(total) {
    total = Math.max(minMonths, Math.min(maxMonths, total));
    yearsEl.value  = Math.floor(total / 12);
    moEl.value     = total % 12;
    sliderEl.value = total;
    clearInputError(yearsEl);
    clearInputError(moEl);
    updateSliderFill(sliderEl);
    if (typeof onUpdate === 'function') onUpdate(total);
  }

  function syncFromInputs() {
    const values = getTotalMonths();
    const yearsValid = yearsEl.value !== '' && Number.isInteger(values.years) &&
      values.years >= 0 && values.years <= parseInt(yearsEl.max, 10);
    const monthsValid = moEl.value !== '' && Number.isInteger(values.months) &&
      values.months >= 0 && values.months <= parseInt(moEl.max, 10);

    clearInputError(yearsEl);
    clearInputError(moEl);
    if (!yearsValid) {
      showInputError(yearsEl, `Years must be between 0 and ${yearsEl.max}`);
    }
    if (!monthsValid) {
      showInputError(moEl, `Months must be between 0 and ${moEl.max}`);
    }
    if (!yearsValid || !monthsValid) return;

    if (values.total < minMonths || values.total > maxMonths) {
      showInputError(values.total < minMonths ? moEl : yearsEl,
        `Time period must be between ${minMonths} and ${maxMonths} months`);
      return;
    }

    clearInputError(yearsEl);
    clearInputError(moEl);
    sliderEl.value = values.total;
    updateSliderFill(sliderEl);
    if (typeof onUpdate === 'function') onUpdate(values.total);
  }

  yearsEl.addEventListener('input', syncFromInputs);
  moEl.addEventListener('input', syncFromInputs);
  sliderEl.addEventListener('input', () => setFromTotal(parseInt(sliderEl.value) || minMonths));

  // Initialise with defaults
  setFromTotal((defaultYears || 0) * 12 + (defaultMo || 0));
}

// ── Visibility Helpers ────────────────────────────────────────────────────

function show(el) {
  if (!el) return;
  el.removeAttribute('hidden');
  el.classList.remove('hidden');
}

function hide(el) {
  if (!el) return;
  el.setAttribute('hidden', '');
  el.classList.add('hidden');
}

// ── Input Validation ──────────────────────────────────────────────────────

function showInputError(inputEl, message) {
  if (!inputEl) return;
  inputEl.setAttribute('aria-invalid', 'true');
  inputEl.classList.add('text-red-700');
  const control = inputEl.parentElement;
  if (control) {
    control.classList.add('border-red-500', 'ring-2', 'ring-red-200');
    control.classList.remove('border-indigo-200');
  }
  // Look for a field-error sibling
  const parent = inputEl.closest('.input-group') || inputEl.parentElement;
  if (parent) {
    let errorEl = parent.querySelector('.field-error');
    if (errorEl) { errorEl.textContent = message; errorEl.classList.remove('hidden'); }
  }
}

function clearInputError(inputEl) {
  if (!inputEl) return;
  inputEl.removeAttribute('aria-invalid');
  inputEl.classList.remove('text-red-700');
  const control = inputEl.parentElement;
  if (control) {
    control.classList.remove('border-red-500', 'ring-2', 'ring-red-200');
    if (control.classList.contains('bg-indigo-50')) control.classList.add('border-indigo-200');
  }
  const parent = inputEl.closest('.input-group') || inputEl.parentElement;
  if (parent) {
    let errorEl = parent.querySelector('.field-error');
    if (errorEl) { errorEl.textContent = ''; errorEl.classList.add('hidden'); }
  }
}

function validateNumber(inputEl, min, max, fieldName) {
  if (!inputEl) return null;
  clearInputError(inputEl);
  const val = parseFloat(inputEl.value);
  if (isNaN(val)) {
    showInputError(inputEl, `Please enter a valid number for ${fieldName}`);
    showToast(`Invalid value for ${fieldName}`, 'error');
    return null;
  }
  if (val < min) {
    showInputError(inputEl, `${fieldName} must be at least ${min}`);
    showToast(`${fieldName} must be at least ${min}`, 'error');
    return null;
  }
  if (val > max) {
    showInputError(inputEl, `${fieldName} cannot exceed ${max}`);
    showToast(`${fieldName} cannot exceed ${max}`, 'error');
    return null;
  }
  return val;
}

// ── Toast Notifications ───────────────────────────────────────────────────

function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const colours = {
    success: 'bg-green-600',
    error:   'bg-red-600',
    warning: 'bg-yellow-500',
    info:    'bg-blue-600',
  };

  const toast = document.createElement('div');
  toast.className = `flex items-center gap-2 px-4 py-3 rounded-xl text-white text-sm font-medium shadow-xl
    transform translate-y-4 opacity-0 transition-all duration-300
    ${colours[type] || colours.info}`;
  toast.textContent = message;

  container.appendChild(toast);
  // Trigger animation
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      toast.classList.remove('translate-y-4', 'opacity-0');
    });
  });

  setTimeout(() => {
    toast.classList.add('translate-y-4', 'opacity-0');
    setTimeout(() => toast.remove(), 350);
  }, duration);
}

// ── Donut Chart ───────────────────────────────────────────────────────────

/**
 * Update the two-arc SVG donut chart.
 * investedArcId: the "base" (blue) arc — fills from 0 to investedPct of circumference
 * returnsArcId:  the "gain" (green) arc — sits on top of invested arc
 */
function updateDonutChart(investedArcId, returnsArcId,
                          investedPctId, returnsPctId, returnsPctLegId,
                          totalValue, investedAmount) {
  if (!totalValue || totalValue <= 0) return;

  const C = CONFIG.CHART.CIRCUMFERENCE;  // ≈ 251.33

  const investedFrac = Math.min(1, investedAmount / totalValue);
  const returnsFrac  = Math.max(0, 1 - investedFrac);

  const investedDash = investedFrac * C;
  const returnsDash  = returnsFrac  * C;
  const returnsOffset = -investedDash; // start green arc right after blue

  const investedArc = document.getElementById(investedArcId);
  const returnsArc  = document.getElementById(returnsArcId);

  if (investedArc) {
    investedArc.setAttribute('stroke-dasharray',  `${investedDash} ${C}`);
    investedArc.setAttribute('stroke-dashoffset', '0');
  }
  if (returnsArc) {
    returnsArc.setAttribute('stroke-dasharray',  `${returnsDash} ${C}`);
    returnsArc.setAttribute('stroke-dashoffset', returnsOffset);
  }

  const investedPct = (investedFrac * 100).toFixed(1) + '%';
  const returnsPct  = (returnsFrac  * 100).toFixed(1) + '%';

  if (document.getElementById(investedPctId))  document.getElementById(investedPctId).textContent  = investedPct;
  if (document.getElementById(returnsPctId))   document.getElementById(returnsPctId).textContent   = returnsPct;
  if (document.getElementById(returnsPctLegId)) document.getElementById(returnsPctLegId).textContent = returnsPct;
}

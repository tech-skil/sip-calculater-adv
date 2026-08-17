/**
 * utils.js — Shared formatting and validation utilities
 */

function formatCurrency(num) {
  if (isNaN(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(num);
}

function formatCurrencySmart(num) {
  if (isNaN(num)) return '₹0';
  if (num >= 10000000) {
    return '₹' + (num / 10000000).toFixed(2) + 'Cr';
  } else if (num >= 100000) {
    return '₹' + (num / 100000).toFixed(2) + 'L';
  }
  return formatCurrency(num);
}

function formatPercent(num) {
  if (isNaN(num)) return '0.00%';
  return num.toFixed(2) + '%';
}

function monthsToYearsDisplay(months) {
  if (isNaN(months) || months <= 0) return '0 Yr';
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  let result = [];
  if (years > 0) result.push(`${years} Yr`);
  if (remainingMonths > 0) result.push(`${remainingMonths} Mo`);
  return result.join(' ');
}

function updateSliderFill(rangeEl) {
  const min = parseFloat(rangeEl.min) || 0;
  const max = parseFloat(rangeEl.max) || 100;
  const val = parseFloat(rangeEl.value) || 0;
  const pct = ((val - min) / (max - min)) * 100;
  rangeEl.style.setProperty('--val', pct + '%');
  rangeEl.setAttribute('aria-valuenow', val);
}

function syncInputSlider(inputEl, rangeEl, min, max, onUpdate) {
  if (!inputEl || !rangeEl) return;

  function syncFromInput() {
    let val = parseFloat(inputEl.value);
    if (isNaN(val)) return;
    if (val > max) val = max;
    if (val < min) val = min;
    inputEl.value = val;
    rangeEl.value = val;
    updateSliderFill(rangeEl);
    if (typeof onUpdate === 'function') onUpdate();
  }

  function syncFromSlider() {
    let val = parseFloat(rangeEl.value);
    if (isNaN(val)) return;
    inputEl.value = val;
    updateSliderFill(rangeEl);
    if (typeof onUpdate === 'function') onUpdate();
  }

  inputEl.addEventListener('input', syncFromInput);
  rangeEl.addEventListener('input', syncFromSlider);

  // Initialize
  updateSliderFill(rangeEl);
}

function show(el) {
  if (el) el.removeAttribute('hidden');
}

function hide(el) {
  if (el) el.setAttribute('hidden', '');
}

function showInputError(inputEl, message) {
  if (!inputEl) return;
  inputEl.classList.add('error');
  const wrapper = inputEl.closest('.input-wrapper');
  if (wrapper) {
    let errorEl = wrapper.nextElementSibling;
    if (errorEl && errorEl.classList.contains('field-error')) {
      errorEl.textContent = message;
      show(errorEl);
    }
  }
}

function clearInputError(inputEl) {
  if (!inputEl) return;
  inputEl.classList.remove('error');
  const wrapper = inputEl.closest('.input-wrapper');
  if (wrapper) {
    let errorEl = wrapper.nextElementSibling;
    if (errorEl && errorEl.classList.contains('field-error')) {
      errorEl.textContent = '';
      hide(errorEl);
    }
  }
}

function validateNumber(inputEl, min, max, fieldName) {
  if (!inputEl) return null;
  clearInputError(inputEl);
  let val = parseFloat(inputEl.value);
  if (isNaN(val)) {
    showInputError(inputEl, `Please enter a valid number for ${fieldName}`);
    return null;
  }
  if (val < min) {
    showInputError(inputEl, `${fieldName} must be at least ${min}`);
    return null;
  }
  if (val > max) {
    showInputError(inputEl, `${fieldName} cannot exceed ${max}`);
    return null;
  }
  return val;
}

function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;

  container.appendChild(toast);

  // Trigger animation
  setTimeout(() => {
    toast.classList.add('show');
  }, 10);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, duration);
}

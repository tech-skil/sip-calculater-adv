/**
 * lumpsum.js — Lumpsum Calculator Module
 * Features: compound growth, years+months tenure, working PDF export
 */

window.LumpsumCalc = {
  lastResult: null,

  init() {
    const lsInvInput  = document.getElementById('ls-investment');
    const lsInvRange  = document.getElementById('ls-investment-range');
    const lsRateInput = document.getElementById('ls-rate');
    const lsRateRange = document.getElementById('ls-rate-range');

    syncInputSlider(lsInvInput,  lsInvRange,  CONFIG.LUMPSUM.MIN_INVESTMENT, CONFIG.LUMPSUM.MAX_INVESTMENT);
    syncInputSlider(lsRateInput, lsRateRange, CONFIG.LUMPSUM.MIN_RATE,       CONFIG.LUMPSUM.MAX_RATE);

    // ── Tenure: years + months dual input ──────────────────────────────
    syncTenureInputs('ls-years', 'ls-extra-months', 'ls-months-range',
                     CONFIG.LUMPSUM.MIN_MONTHS, CONFIG.LUMPSUM.MAX_MONTHS,
                     CONFIG.LUMPSUM.DEFAULT_YEARS, CONFIG.LUMPSUM.DEFAULT_MONTHS);

    const calcBtn = document.getElementById('ls-calc-btn');
    if (calcBtn) calcBtn.addEventListener('click', () => this.calculate());

    const saveBtn = document.getElementById('ls-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', () => this.saveToHistory());
  },

  _getTotalMonths() {
    const y = parseInt(document.getElementById('ls-years')?.value)        || 0;
    const m = parseInt(document.getElementById('ls-extra-months')?.value) || 0;
    return y * 12 + m;
  },

  calculate() {
    const invInput  = document.getElementById('ls-investment');
    const rateInput = document.getElementById('ls-rate');

    const investment = validateNumber(invInput,  CONFIG.LUMPSUM.MIN_INVESTMENT, CONFIG.LUMPSUM.MAX_INVESTMENT, 'Investment Amount');
    const rate       = validateNumber(rateInput, CONFIG.LUMPSUM.MIN_RATE,       CONFIG.LUMPSUM.MAX_RATE,       'Expected Return Rate');
    if (investment === null || rate === null) return;

    const months = this._getTotalMonths();
    if (months < CONFIG.LUMPSUM.MIN_MONTHS) {
      showToast('Time period must be at least 1 month', 'error'); return;
    }
    if (months > CONFIG.LUMPSUM.MAX_MONTHS) {
      showToast('Time period cannot exceed 600 months (50 years)', 'error'); return;
    }

    const calcBtn = document.getElementById('ls-calc-btn');
    const origText = calcBtn.textContent;
    calcBtn.textContent = 'Calculating…';
    calcBtn.disabled = true;

    setTimeout(() => {
      try {
        const result = this._runCalculation(investment, rate, months);
        this.lastResult = result;

        document.getElementById('ls-total-value').textContent    = formatCurrency(result.totalValue);
        document.getElementById('ls-total-invested').textContent = formatCurrency(result.principal);
        document.getElementById('ls-total-returns').textContent  = formatCurrency(result.returns);

        // CAGR display
        const cagrEl = document.getElementById('ls-cagr');
        if (cagrEl && result.years.length > 0) {
          cagrEl.textContent = formatPercent(result.years[result.years.length - 1].cagr) + ' CAGR';
        }

        updateDonutChart('ls-invested-arc', 'ls-returns-arc',
                         'ls-invested-pct', 'ls-returns-pct', 'ls-returns-pct-leg',
                         result.totalValue, result.principal);

        show(document.getElementById('ls-results'));
        this._buildTable(result);
        show(document.getElementById('ls-table-section'));

      } catch (err) {
        console.error('Lumpsum calculation error:', err);
        showToast('An error occurred during calculation', 'error');
      } finally {
        calcBtn.textContent = origText;
        calcBtn.disabled = false;
      }
    }, 80);
  },

  _runCalculation(principal, annualRate, months) {
    // Standard industry lumpsum projection uses annual compounding (CAGR)
    const totalValue  = principal * Math.pow(1 + annualRate / 100, months / 12);
    const returns     = totalValue - principal;
    const totalYears  = Math.ceil(months / 12);
    let opening = principal;
    let years   = [];

    for (let y = 1; y <= totalYears; y++) {
      const monthsThisYear = Math.min(12, months - (y - 1) * 12);
      // For accurate yearly row projection using annual compounding
      const closing  = opening * Math.pow(1 + annualRate / 100, monthsThisYear / 12);
      const growth   = closing - opening;
      const totalMoSoFar = (y - 1) * 12 + monthsThisYear;
      const cagr = totalMoSoFar > 0
        ? (Math.pow(closing / principal, 12 / totalMoSoFar) - 1) * 100
        : 0;

      years.push({ year: y, opening, growth, closing, cagr });
      opening = closing;
    }

    return { principal, returns, totalValue, years };
  },

  _buildTable(data) {
    const tbody = document.getElementById('ls-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    data.years.forEach(y => {
      const tr = document.createElement('tr');
      tr.className = 'border-b border-gray-100 hover:bg-gray-50 transition-colors';
      tr.innerHTML = `
        <td class="py-3 px-4 text-gray-700 font-medium">Year ${y.year}</td>
        <td class="py-3 px-4 text-right text-gray-600">${formatCurrency(y.opening)}</td>
        <td class="py-3 px-4 text-right text-green-600 font-medium">+${formatCurrency(y.growth)}</td>
        <td class="py-3 px-4 text-right text-gray-900 font-semibold">${formatCurrency(y.closing)}</td>
        <td class="py-3 px-4 text-right text-blue-600">${formatPercent(y.cagr)}</td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('ls-footer-returns').textContent = '+' + formatCurrency(data.returns);
    document.getElementById('ls-footer-total').textContent   = formatCurrency(data.totalValue);

    const overallCagr = data.years.length > 0 ? data.years[data.years.length - 1].cagr : 0;
    document.getElementById('ls-footer-cagr').textContent = formatPercent(overallCagr);
  },

  saveToHistory() {
    if (!this.lastResult) return;
    saveCalculation('lumpsum', {
      principal:    parseFloat(document.getElementById('ls-investment')?.value),
      expectedRate: parseFloat(document.getElementById('ls-rate')?.value),
      months:       this._getTotalMonths(),
    }, this.lastResult.totalValue, this.lastResult.principal, this.lastResult.returns);
  },

  downloadPDF() {
    const el = document.getElementById('ls-table-section');
    if (!el) return;
    if (typeof html2pdf === 'undefined') {
      showToast('PDF library not loaded. Please refresh.', 'error'); return;
    }
    showToast('Generating PDF…', 'info', 2000);
    html2pdf().set({
      margin:      10,
      filename:    `Lumpsum_Calculation_${new Date().toISOString().slice(0, 10)}.pdf`,
      image:       { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF:       { unit: 'mm', format: 'a4', orientation: 'landscape' },
    }).from(el).save();
  },
};

/**
 * fd.js — Fixed Deposit Calculator Module
 * Features: Cumulative & Monthly Payout modes, years+months tenure, working PDF export
 */

window.FDCalc = {
  lastResult: null,
  isPayoutMode: false,

  init() {
    const fdInvInput  = document.getElementById('fd-principal');
    const fdInvRange  = document.getElementById('fd-principal-range');
    const fdRateInput = document.getElementById('fd-rate');
    const fdRateRange = document.getElementById('fd-rate-range');

    syncInputSlider(fdInvInput,  fdInvRange,  CONFIG.FD.MIN_PRINCIPAL, CONFIG.FD.MAX_PRINCIPAL);
    syncInputSlider(fdRateInput, fdRateRange, CONFIG.FD.MIN_RATE,      CONFIG.FD.MAX_RATE);

    // ── Tenure: years + months dual input ──────────────────────────────
    syncTenureInputs('fd-years', 'fd-extra-months', 'fd-months-range',
                     CONFIG.FD.MIN_MONTHS, CONFIG.FD.MAX_MONTHS,
                     CONFIG.FD.DEFAULT_YEARS, CONFIG.FD.DEFAULT_MONTHS);

    // ── Payout mode toggle ─────────────────────────────────────────────
    const payoutToggle = document.getElementById('fd-payout-toggle');
    const compGroup    = document.getElementById('fd-compounding-group');
    const subtitle     = document.getElementById('fd-subtitle');
    const tableTitle   = document.getElementById('fd-table-title');
    const tableHead    = document.getElementById('fd-table-head');

    if (payoutToggle) {
      payoutToggle.addEventListener('change', (e) => {
        this.isPayoutMode = e.target.checked;
        if (this.isPayoutMode) {
          hide(compGroup);
          if (subtitle)   subtitle.textContent  = 'Monthly interest payout — principal returned at maturity.';
          if (tableTitle) tableTitle.textContent = 'Month-wise Payout Breakdown';
          if (tableHead)  tableHead.innerHTML = `
            <tr class="bg-gray-50">
              <th class="py-3 px-4 text-left text-gray-600 font-semibold">Month</th>
              <th class="py-3 px-4 text-right text-gray-600 font-semibold">Interest Paid (₹)</th>
              <th class="py-3 px-4 text-right text-gray-600 font-semibold">Cumulative Interest (₹)</th>
            </tr>`;
        } else {
          show(compGroup);
          if (subtitle)   subtitle.textContent  = 'Interest compounded — grows to maturity amount.';
          if (tableTitle) tableTitle.textContent = 'Period-wise Breakdown';
          if (tableHead)  tableHead.innerHTML = `
            <tr class="bg-gray-50">
              <th class="py-3 px-4 text-left text-gray-600 font-semibold">Period</th>
              <th class="py-3 px-4 text-right text-gray-600 font-semibold">Opening Balance (₹)</th>
              <th class="py-3 px-4 text-right text-gray-600 font-semibold">Interest Earned (₹)</th>
              <th class="py-3 px-4 text-right text-gray-600 font-semibold">Closing Balance (₹)</th>
            </tr>`;
        }
        hide(document.getElementById('fd-results'));
        hide(document.getElementById('fd-table-section'));
      });
    }

    const calcBtn = document.getElementById('fd-calc-btn');
    if (calcBtn) calcBtn.addEventListener('click', () => this.calculate());

    const saveBtn = document.getElementById('fd-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', () => this.saveToHistory());
  },

  _getTotalMonths() {
    const y = parseInt(document.getElementById('fd-years')?.value)        || 0;
    const m = parseInt(document.getElementById('fd-extra-months')?.value) || 0;
    return y * 12 + m;
  },

  calculate() {
    const invInput  = document.getElementById('fd-principal');
    const rateInput = document.getElementById('fd-rate');
    const compInput = document.getElementById('fd-compounding');

    const principal = validateNumber(invInput,  CONFIG.FD.MIN_PRINCIPAL, CONFIG.FD.MAX_PRINCIPAL, 'Principal Amount');
    const rate      = validateNumber(rateInput, CONFIG.FD.MIN_RATE,      CONFIG.FD.MAX_RATE,      'Interest Rate');
    if (principal === null || rate === null) return;

    const months = this._getTotalMonths();
    if (months < CONFIG.FD.MIN_MONTHS) {
      showToast('Tenure must be at least 1 month', 'error'); return;
    }
    if (months > CONFIG.FD.MAX_MONTHS) {
      showToast('Tenure cannot exceed 120 months (10 years)', 'error'); return;
    }

    const calcBtn = document.getElementById('fd-calc-btn');
    const origText = calcBtn.textContent;
    calcBtn.textContent = 'Calculating…';
    calcBtn.disabled = true;

    setTimeout(() => {
      try {
        let result;

        if (this.isPayoutMode) {
          result = this._calculatePayout(principal, rate, months);
          this.lastResult = result;

          document.getElementById('fd-payout-principal').textContent = formatCurrency(result.principal);
          document.getElementById('fd-monthly-payout').textContent   = formatCurrency(result.monthlyPayout);
          document.getElementById('fd-total-interest').textContent   = formatCurrency(result.totalInterest);

          show(document.getElementById('fd-payout-results'));
          hide(document.getElementById('fd-cumulative-results'));
          this._buildPayoutTable(result);

        } else {
          // Map select value to numeric frequency
          const freqMap = { '12': 12, '4': 4, '2': 2, '1': 1 };
          const compFreq = freqMap[compInput?.value] || 4;

          result = this._calculateCumulative(principal, rate, months, compFreq);
          this.lastResult = result;

          document.getElementById('fd-principal-display').textContent = formatCurrency(result.principal);
          document.getElementById('fd-interest').textContent          = formatCurrency(result.interest);
          document.getElementById('fd-maturity').textContent         = formatCurrency(result.maturity);
          document.getElementById('fd-yield').textContent            = formatPercent(result.effectiveYield);

          updateDonutChart('fd-invested-arc', 'fd-returns-arc',
                           'fd-invested-pct', 'fd-returns-pct', 'fd-returns-pct-leg',
                           result.maturity, result.principal);

          show(document.getElementById('fd-cumulative-results'));
          hide(document.getElementById('fd-payout-results'));
          this._buildCumulativeTable(result);
        }

        show(document.getElementById('fd-results'));
        show(document.getElementById('fd-table-section'));

      } catch (err) {
        console.error('FD calculation error:', err);
        showToast('An error occurred during calculation', 'error');
      } finally {
        calcBtn.textContent = origText;
        calcBtn.disabled = false;
      }
    }, 80);
  },

  // ── Cumulative FD ─────────────────────────────────────────────────────

  _calculateCumulative(principal, annualRate, totalMonths, compoundingFreq) {
    const years    = totalMonths / 12;
    const r        = annualRate / 100;
    const n        = compoundingFreq;
    const maturity = principal * Math.pow((1 + r / n), n * years);
    const interest = maturity - principal;

    // Annualised effective yield
    const effectiveYield = ((maturity / principal) - 1) / years * 100;

    const totalPeriods = Math.ceil(totalMonths / (12 / n));
    const periodRate   = r / n;
    let opening = principal;
    let periods = [];

    for (let p = 1; p <= totalPeriods; p++) {
      const closing       = opening * (1 + periodRate);
      const periodInterest = closing - opening;
      periods.push({ period: p, opening, interest: periodInterest, closing });
      opening = closing;
    }

    return { principal, interest, maturity, effectiveYield, periods };
  },

  // ── Monthly Payout FD ─────────────────────────────────────────────────

  _calculatePayout(principal, annualRate, totalMonths) {
    const monthlyRate  = annualRate / 12 / 100;
    const monthlyPayout = principal * monthlyRate;
    const totalInterest = monthlyPayout * totalMonths;

    let cumulativePayout = 0;
    const months = [];
    for (let m = 1; m <= totalMonths; m++) {
      cumulativePayout += monthlyPayout;
      months.push({ monthNumber: m, payout: monthlyPayout, cumulativePayout });
    }

    return { principal, monthlyPayout, totalInterest, months };
  },

  // ── Tables ────────────────────────────────────────────────────────────

  _buildCumulativeTable(data) {
    const tbody = document.getElementById('fd-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    data.periods.forEach(p => {
      const tr = document.createElement('tr');
      tr.className = 'border-b border-gray-100 hover:bg-gray-50 transition-colors';
      tr.innerHTML = `
        <td class="py-3 px-4 text-gray-700 font-medium">${p.period}</td>
        <td class="py-3 px-4 text-right text-gray-600">${formatCurrency(p.opening)}</td>
        <td class="py-3 px-4 text-right text-green-600 font-medium">+${formatCurrency(p.interest)}</td>
        <td class="py-3 px-4 text-right text-gray-900 font-semibold">${formatCurrency(p.closing)}</td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('fd-footer-interest').textContent = formatCurrency(data.interest);
    document.getElementById('fd-footer-maturity').textContent = formatCurrency(data.maturity);
  },

  _buildPayoutTable(data) {
    const tbody = document.getElementById('fd-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    data.months.forEach(m => {
      const tr = document.createElement('tr');
      tr.className = 'border-b border-gray-100 hover:bg-gray-50 transition-colors';
      tr.innerHTML = `
        <td class="py-3 px-4 text-gray-700 font-medium">${m.monthNumber}</td>
        <td class="py-3 px-4 text-right text-green-600 font-medium">${formatCurrency(m.payout)}</td>
        <td class="py-3 px-4 text-right text-gray-900">${formatCurrency(m.cumulativePayout)}</td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('fd-footer-interest').textContent = formatCurrency(data.totalInterest);
    document.getElementById('fd-footer-maturity').textContent = formatCurrency(data.principal);
  },

  // ── Save / PDF ─────────────────────────────────────────────────────────

  saveToHistory() {
    if (!this.lastResult) return;
    saveCalculation('fd', {
      principal:    parseFloat(document.getElementById('fd-principal')?.value),
      expectedRate: parseFloat(document.getElementById('fd-rate')?.value),
      months:       this._getTotalMonths(),
      isPayoutMode: this.isPayoutMode,
    },
    this.isPayoutMode ? this.lastResult.principal : this.lastResult.maturity,
    this.lastResult.principal,
    this.isPayoutMode ? this.lastResult.totalInterest : this.lastResult.interest);
  },

  downloadPDF() {
    const el = document.getElementById('fd-table-section');
    if (!el) return;
    if (typeof html2pdf === 'undefined') {
      showToast('PDF library not loaded. Please refresh.', 'error'); return;
    }
    showToast('Generating PDF…', 'info', 2000);
    html2pdf().set({
      margin:      10,
      filename:    `FD_Calculation_${new Date().toISOString().slice(0, 10)}.pdf`,
      image:       { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF:       { unit: 'mm', format: 'a4', orientation: 'landscape' },
    }).from(el).save();
  },
};

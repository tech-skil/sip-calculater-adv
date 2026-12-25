/**
 * sip.js — SIP Calculator Module
 * Features: step-up SIP, years+months tenure, working PDF export
 */

window.SIPCalc = {
  lastResult: null,
  _warnedLargeInvestment: false,

  init() {
    const sipInvInput  = document.getElementById('sip-investment');
    const sipInvRange  = document.getElementById('sip-investment-range');
    const sipRateInput = document.getElementById('sip-rate');
    const sipRateRange = document.getElementById('sip-rate-range');

    syncInputSlider(sipInvInput,  sipInvRange,  CONFIG.SIP.MIN_INVESTMENT, CONFIG.SIP.MAX_INVESTMENT);
    syncInputSlider(sipRateInput, sipRateRange, CONFIG.SIP.MIN_RATE,       CONFIG.SIP.MAX_RATE);

    // ── Tenure: years + months dual input ──────────────────────────────
    syncTenureInputs('sip-years', 'sip-extra-months', 'sip-months-range',
                     CONFIG.SIP.MIN_MONTHS, CONFIG.SIP.MAX_MONTHS,
                     CONFIG.SIP.DEFAULT_YEARS, CONFIG.SIP.DEFAULT_MONTHS);

    // ── Step-up period toggle ──────────────────────────────────────────
    const increasePeriodSelect = document.getElementById('sip-increase-period');
    const increasePctGroup     = document.getElementById('sip-increase-percent-group');

    if (increasePeriodSelect) {
      increasePeriodSelect.addEventListener('change', () => {
        if (increasePeriodSelect.value === '0') hide(increasePctGroup);
        else                                    show(increasePctGroup);
      });
      if (increasePeriodSelect.value === '0') hide(increasePctGroup);
      else                                    show(increasePctGroup);
    }

    // Step-up % slider
    const incPctInput = document.getElementById('sip-increase-pct');
    const incPctRange = document.getElementById('sip-increase-pct-range');
    if (incPctInput && incPctRange) {
      syncInputSlider(incPctInput, incPctRange, 0, 100);
    }

    const calcBtn = document.getElementById('sip-calc-btn');
    if (calcBtn) calcBtn.addEventListener('click', () => this.calculate());

    const saveBtn = document.getElementById('sip-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', () => this.saveToHistory());
  },

  // ── Helpers ────────────────────────────────────────────────────────────

  _getTotalMonths() {
    const y = parseInt(document.getElementById('sip-years')?.value)        || 0;
    const m = parseInt(document.getElementById('sip-extra-months')?.value) || 0;
    return y * 12 + m;
  },

  // ── Calculate ──────────────────────────────────────────────────────────

  calculate() {
    const invInput    = document.getElementById('sip-investment');
    const rateInput   = document.getElementById('sip-rate');
    const periodVal   = document.getElementById('sip-increase-period')?.value || '0';

    const investment = validateNumber(invInput,  CONFIG.SIP.MIN_INVESTMENT, CONFIG.SIP.MAX_INVESTMENT, 'Monthly Investment');
    const rate       = validateNumber(rateInput, CONFIG.SIP.MIN_RATE,       CONFIG.SIP.MAX_RATE,       'Expected Return Rate');
    if (investment === null || rate === null) return;

    const months = this._getTotalMonths();
    if (months < CONFIG.SIP.MIN_MONTHS) {
      showToast('Time period must be at least 1 month', 'error'); return;
    }
    if (months > CONFIG.SIP.MAX_MONTHS) {
      showToast('Time period cannot exceed 600 months (50 years)', 'error'); return;
    }

    let incPct = 0;
    if (periodVal !== '0') {
      const rawPct = parseFloat(document.getElementById('sip-increase-pct')?.value);
      if (isNaN(rawPct) || rawPct < 0 || rawPct > 100) {
        showToast('Increase percentage must be between 0 and 100', 'error'); return;
      }
      incPct = rawPct;
    }

    const calcBtn = document.getElementById('sip-calc-btn');
    const origText = calcBtn.textContent;
    calcBtn.textContent = 'Calculating…';
    calcBtn.disabled = true;

    setTimeout(() => {
      try {
        const result = this._runCalculation(investment, rate, months, periodVal, incPct);
        this.lastResult = result;

        document.getElementById('sip-total-value').textContent    = formatCurrency(result.totalValue);
        document.getElementById('sip-total-invested').textContent = formatCurrency(result.totalInvested);
        document.getElementById('sip-total-returns').textContent  = formatCurrency(result.totalReturns);

        // XIRR-style effective annual return
        const xirr = ((Math.pow(result.totalValue / result.totalInvested, 12 / months) - 1) * 100);
        const xirrEl = document.getElementById('sip-xirr');
        if (xirrEl) xirrEl.textContent = isFinite(xirr) ? xirr.toFixed(2) + '% p.a.' : '—';

        updateDonutChart('sip-invested-arc', 'sip-returns-arc',
                         'sip-invested-pct', 'sip-returns-pct', 'sip-returns-pct-leg',
                         result.totalValue, result.totalInvested);

        show(document.getElementById('sip-results'));
        this._buildTable(result.periods, result.totalInvested, result.totalReturns, result.totalValue);
        show(document.getElementById('sip-table-section'));

      } catch (err) {
        console.error('SIP calculation error:', err);
        showToast('An error occurred during calculation', 'error');
      } finally {
        calcBtn.textContent = origText;
        calcBtn.disabled = false;
      }
    }, 80);
  },

  // ── Core Calculation ───────────────────────────────────────────────────

  _runCalculation(monthlyInvestment, annualRate, totalMonths, increasePeriod, increasePercent) {
    let currentInvestment = monthlyInvestment;
    let cumulativeValue   = 0;
    let totalInvested     = 0;
    const monthlyRate     = annualRate / 12 / 100;

    let periods   = [];
    let stepMonths = totalMonths;
    const periodVal = parseInt(increasePeriod, 10);
    if (periodVal > 0) stepMonths = periodVal;

    const periodCount = Math.ceil(totalMonths / stepMonths);
    let monthCounter  = 0;

    for (let p = 1; p <= periodCount; p++) {
      const firstMonth = monthCounter + 1;
      const monthsInPeriod  = Math.min(stepMonths, totalMonths - monthCounter);
      let periodInvestment  = 0;
      const valueBeforePeriod = cumulativeValue;

      for (let i = 0; i < monthsInPeriod; i++) {
        cumulativeValue  += currentInvestment;   // invest first
        cumulativeValue  *= (1 + monthlyRate);   // then compound
        periodInvestment += currentInvestment;
        monthCounter++;
      }

      totalInvested += periodInvestment;
      const periodReturns = cumulativeValue - valueBeforePeriod - periodInvestment;

      periods.push({
        period:            p,
        monthRange:        `${firstMonth}-${monthCounter}`,
        monthlyInvestment: currentInvestment,
        increasePercent:   p === 1 ? 0 : increasePercent,
        periodInvestment,
        periodReturns,
        cumulativeValue,
      });

      if (p < periodCount && periodVal > 0) {
        currentInvestment = Math.round(currentInvestment * (1 + increasePercent / 100) * 100) / 100;
        if (currentInvestment > 1000000 && !this._warnedLargeInvestment) {
          showToast('Warning: Monthly investment exceeds ₹10L after step-ups', 'warning', 5000);
          this._warnedLargeInvestment = true;
        }
      }
    }
    this._warnedLargeInvestment = false;

    return {
      totalInvested,
      totalReturns: cumulativeValue - totalInvested,
      totalValue:   cumulativeValue,
      periods,
    };
  },

  // ── Table ──────────────────────────────────────────────────────────────

  _buildTable(periods, totalInvested, totalReturns, totalValue) {
    const tbody = document.getElementById('sip-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    periods.forEach(p => {
      const tr = document.createElement('tr');
      tr.className = 'border-b border-gray-100 hover:bg-gray-50 transition-colors';
      tr.innerHTML = `
        <td class="py-3 px-4 text-gray-700 font-medium">${p.period}</td>
        <td class="py-3 px-4 text-center text-gray-500">${p.monthRange}</td>
        <td class="py-3 px-4 text-right text-gray-700">${formatCurrency(p.monthlyInvestment)}</td>
        <td class="py-3 px-4 text-right text-blue-600">${p.increasePercent > 0 ? p.increasePercent + '%' : '—'}</td>
        <td class="py-3 px-4 text-right text-gray-600">${formatCurrency(p.periodInvestment)}</td>
        <td class="py-3 px-4 text-right text-green-600 font-medium">+${formatCurrency(p.periodReturns)}</td>
        <td class="py-3 px-4 text-right text-gray-900 font-semibold">${formatCurrency(p.cumulativeValue)}</td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('sip-footer-invested').textContent = formatCurrency(totalInvested);
    document.getElementById('sip-footer-returns').textContent  = '+' + formatCurrency(totalReturns);
    document.getElementById('sip-footer-total').textContent    = formatCurrency(totalValue);
  },

  // ── Save / PDF ─────────────────────────────────────────────────────────

  saveToHistory() {
    if (!this.lastResult) return;
    saveCalculation('sip', {
      monthlyInvestment: parseFloat(document.getElementById('sip-investment')?.value),
      expectedRate:      parseFloat(document.getElementById('sip-rate')?.value),
      months:            this._getTotalMonths(),
    }, this.lastResult.totalValue, this.lastResult.totalInvested, this.lastResult.totalReturns);
  },

  downloadPDF() {
    const el = document.getElementById('sip-table-section');
    if (!el) return;
    if (typeof html2pdf === 'undefined') {
      showToast('PDF library not loaded. Please refresh.', 'error'); return;
    }
    showToast('Generating PDF…', 'info', 2000);
    html2pdf().set({
      margin:      10,
      filename:    `SIP_Calculation_${new Date().toISOString().slice(0, 10)}.pdf`,
      image:       { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF:       { unit: 'mm', format: 'a4', orientation: 'landscape' },
    }).from(el).save();
  },
};

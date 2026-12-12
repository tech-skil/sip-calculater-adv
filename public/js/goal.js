/**
 * goal.js — Goal-based SIP Planner
 *
 * Reverse SIP: Given a target corpus, time period, and expected return rate,
 * calculate the required monthly SIP investment.
 *
 * Formula: PMT = FV × r / ((1 + r)^n − 1)
 * where:
 *   FV = target future value
 *   r  = monthly rate = annual_rate / 12 / 100
 *   n  = total months
 */

window.GoalCalc = {
  lastResult: null,

  init() {
    // Target amount slider sync
    const targetInput = document.getElementById('goal-target');
    const targetRange = document.getElementById('goal-target-range');
    const rateInput   = document.getElementById('goal-rate');
    const rateRange   = document.getElementById('goal-rate-range');

    if (targetInput && targetRange) {
      syncInputSlider(targetInput, targetRange, CONFIG.GOAL.MIN_TARGET, CONFIG.GOAL.MAX_TARGET);
    }
    if (rateInput && rateRange) {
      syncInputSlider(rateInput, rateRange, CONFIG.GOAL.MIN_RATE, CONFIG.GOAL.MAX_RATE);
    }

    // Tenure: years + months dual input
    syncTenureInputs('goal-years', 'goal-extra-months', 'goal-months-range',
                     CONFIG.GOAL.MIN_MONTHS, CONFIG.GOAL.MAX_MONTHS,
                     CONFIG.GOAL.DEFAULT_YEARS, CONFIG.GOAL.DEFAULT_MONTHS);

    const calcBtn = document.getElementById('goal-calc-btn');
    if (calcBtn) calcBtn.addEventListener('click', () => this.calculate());

    const saveBtn = document.getElementById('goal-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', () => this.saveToHistory());
  },

  calculate() {
    const targetInput = document.getElementById('goal-target');
    const rateInput   = document.getElementById('goal-rate');
    const yearsEl     = document.getElementById('goal-years');
    const moEl        = document.getElementById('goal-extra-months');

    const target = validateNumber(targetInput, CONFIG.GOAL.MIN_TARGET, CONFIG.GOAL.MAX_TARGET, 'Target Amount');
    const rate   = validateNumber(rateInput,   CONFIG.GOAL.MIN_RATE,   CONFIG.GOAL.MAX_RATE,   'Expected Return Rate');
    if (target === null || rate === null) return;

    const years  = parseInt(yearsEl?.value)  || 0;
    const extra  = parseInt(moEl?.value)     || 0;
    const months = years * 12 + extra;

    if (months < CONFIG.GOAL.MIN_MONTHS) {
      showToast(`Time period must be at least ${CONFIG.GOAL.MIN_MONTHS} months`, 'error');
      return;
    }
    if (months > CONFIG.GOAL.MAX_MONTHS) {
      showToast(`Time period cannot exceed ${CONFIG.GOAL.MAX_MONTHS} months (50 years)`, 'error');
      return;
    }

    const calcBtn = document.getElementById('goal-calc-btn');
    const origText = calcBtn.textContent;
    calcBtn.textContent = 'Calculating…';
    calcBtn.disabled = true;

    setTimeout(() => {
      try {
        const result = this._runCalculation(target, rate, months);
        this.lastResult = result;
        this._renderResults(result);
        this._buildTable(result);
      } catch (err) {
        console.error('Goal calculation error:', err);
        showToast('An error occurred during calculation', 'error');
      } finally {
        calcBtn.textContent = origText;
        calcBtn.disabled = false;
      }
    }, 80);
  },

  _runCalculation(targetAmount, annualRate, totalMonths) {
    const r = annualRate / 12 / 100;          // monthly rate
    const n = totalMonths;

    let monthlySIP;
    if (r === 0) {
      // No returns: SIP = Target / n
      monthlySIP = targetAmount / n;
    } else {
      // PMT = FV * r / (((1+r)^n - 1) * (1+r))
      monthlySIP = (targetAmount * r) / ((Math.pow(1 + r, n) - 1) * (1 + r));
    }

    const totalInvested = monthlySIP * n;
    const totalReturns  = targetAmount - totalInvested;

    // Year-wise growth projection
    let yearRows = [];
    let runningValue = 0;
    let runningInvested = 0;
    const totalYears = Math.ceil(n / 12);

    for (let y = 1; y <= totalYears; y++) {
      const monthsThisYear = Math.min(12, n - (y - 1) * 12);
      const openingValue   = runningValue;

      for (let m = 0; m < monthsThisYear; m++) {
        runningValue = (runningValue + monthlySIP) * (1 + r);
        runningInvested += monthlySIP;
      }

      yearRows.push({
        year:           y,
        openingValue,
        invested:       monthlySIP * monthsThisYear,
        closingValue:   runningValue,
        totalInvested:  runningInvested,
        gain:           runningValue - runningInvested,
      });
    }

    return {
      monthlySIP,
      totalInvested,
      totalReturns,
      targetAmount,
      totalMonths,
      annualRate,
      yearRows,
    };
  },

  _renderResults(result) {
    document.getElementById('goal-monthly-sip').textContent   = formatCurrency(result.monthlySIP);
    document.getElementById('goal-total-invested').textContent = formatCurrency(result.totalInvested);
    document.getElementById('goal-total-returns').textContent  = formatCurrency(result.totalReturns);
    document.getElementById('goal-target-display').textContent = formatCurrency(result.targetAmount);

    updateDonutChart(
      'goal-invested-arc', 'goal-returns-arc',
      'goal-invested-pct', 'goal-returns-pct', 'goal-returns-pct-leg',
      result.targetAmount, result.totalInvested
    );

    document.getElementById('goal-results').classList.remove('hidden');
  },

  _buildTable(result) {
    const tbody = document.getElementById('goal-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    result.yearRows.forEach(row => {
      const tr = document.createElement('tr');
      tr.className = 'border-b border-gray-100 hover:bg-gray-50 transition-colors';
      tr.innerHTML = `
        <td class="py-3 px-4 text-gray-700 font-medium">Year ${row.year}</td>
        <td class="py-3 px-4 text-right text-gray-600">${formatCurrency(row.openingValue)}</td>
        <td class="py-3 px-4 text-right text-blue-600">${formatCurrency(row.invested)}</td>
        <td class="py-3 px-4 text-right text-green-600 font-medium">+${formatCurrency(row.gain)}</td>
        <td class="py-3 px-4 text-right text-gray-900 font-semibold">${formatCurrency(row.closingValue)}</td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('goal-footer-invested').textContent = formatCurrency(result.totalInvested);
    document.getElementById('goal-footer-returns').textContent  = '+' + formatCurrency(result.totalReturns);
    document.getElementById('goal-footer-total').textContent    = formatCurrency(result.targetAmount);

    document.getElementById('goal-table-section').classList.remove('hidden');
  },

  saveToHistory() {
    if (!this.lastResult) return;
    saveCalculation('goal', {
      targetAmount: this.lastResult.targetAmount,
      monthlySIP:   Math.round(this.lastResult.monthlySIP),
      months:       this.lastResult.totalMonths,
      annualRate:   this.lastResult.annualRate,
    }, this.lastResult.targetAmount, this.lastResult.totalInvested, this.lastResult.totalReturns);
  },

  downloadPDF() {
    const el = document.getElementById('goal-table-section');
    if (!el) return;
    if (typeof html2pdf === 'undefined') {
      showToast('PDF library not loaded. Please refresh the page.', 'error');
      return;
    }
    showToast('Generating PDF…', 'info', 2000);
    html2pdf().set({
      margin: 10,
      filename: `Goal_Planner_${new Date().toISOString().slice(0, 10)}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
    }).from(el).save();
  },
};

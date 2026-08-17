/**
 * lumpsum.js — Lumpsum calculator module
 */

window.LumpsumCalc = {
  lastResult: null,

  init() {
    const lsInvInput = document.getElementById('ls-investment');
    const lsInvRange = document.getElementById('ls-investment-range');
    const lsRateInput = document.getElementById('ls-rate');
    const lsRateRange = document.getElementById('ls-rate-range');
    const lsMonthsInput = document.getElementById('ls-months');
    const lsMonthsRange = document.getElementById('ls-months-range');

    syncInputSlider(lsInvInput, lsInvRange, CONFIG.LUMPSUM.MIN_INVESTMENT, CONFIG.LUMPSUM.MAX_INVESTMENT, () => this.updateYearsHint());
    syncInputSlider(lsRateInput, lsRateRange, CONFIG.LUMPSUM.MIN_RATE, CONFIG.LUMPSUM.MAX_RATE, () => this.updateYearsHint());
    syncInputSlider(lsMonthsInput, lsMonthsRange, CONFIG.LUMPSUM.MIN_MONTHS, CONFIG.LUMPSUM.MAX_MONTHS, () => this.updateYearsHint());

    const calcBtn = document.getElementById('ls-calc-btn');
    if (calcBtn) {
      calcBtn.addEventListener('click', () => this.calculate());
    }

    const saveBtn = document.getElementById('ls-save-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => this.saveToHistory());
    }
  },

  updateYearsHint() {
    const monthsInput = document.getElementById('ls-months');
    const hint = document.getElementById('ls-years-hint');
    if (monthsInput && hint) {
      const val = parseInt(monthsInput.value, 10);
      if (!isNaN(val)) {
        hint.textContent = monthsToYearsDisplay(val);
      }
    }
  },

  calculate() {
    const invInput = document.getElementById('ls-investment');
    const rateInput = document.getElementById('ls-rate');
    const monthsInput = document.getElementById('ls-months');

    const investment = validateNumber(invInput, CONFIG.LUMPSUM.MIN_INVESTMENT, CONFIG.LUMPSUM.MAX_INVESTMENT, 'Total Investment');
    const rate = validateNumber(rateInput, CONFIG.LUMPSUM.MIN_RATE, CONFIG.LUMPSUM.MAX_RATE, 'Expected Return Rate');
    const months = validateNumber(monthsInput, CONFIG.LUMPSUM.MIN_MONTHS, CONFIG.LUMPSUM.MAX_MONTHS, 'Investment Period');

    if (investment === null || rate === null || months === null) return;

    const calcBtn = document.getElementById('ls-calc-btn');
    const originalText = calcBtn.textContent;
    calcBtn.textContent = 'Calculating...';
    calcBtn.disabled = true;

    setTimeout(() => {
      try {
        const result = this._runCalculation(investment, rate, months);
        this.lastResult = result;

        document.getElementById('ls-total-value').textContent = formatCurrency(result.totalValue);
        document.getElementById('ls-total-invested').textContent = formatCurrency(result.principal);
        document.getElementById('ls-total-returns').textContent = formatCurrency(result.returns);

        updateDonutChart('ls-invested-arc', 'ls-returns-arc', 'ls-invested-pct', 'ls-returns-pct', 'ls-returns-pct-leg', result.totalValue, result.principal);

        show(document.getElementById('ls-results'));
        this._buildTable(result);
        show(document.getElementById('ls-table-section'));

      } catch (err) {
        console.error('Calculation error:', err);
        showToast('An error occurred during calculation', 'error');
      } finally {
        calcBtn.textContent = originalText;
        calcBtn.disabled = false;
      }
    }, 100);
  },

  _runCalculation(principal, annualRate, months) {
    const monthlyRate = annualRate / 12 / 100;
    const totalValue = principal * Math.pow(1 + monthlyRate, months);
    const returns = totalValue - principal;

    let years = [];
    const totalYears = Math.ceil(months / 12);
    let opening = principal;

    for (let y = 1; y <= totalYears; y++) {
      let monthsThisYear = Math.min(12, months - (y - 1) * 12);
      let closing = opening * Math.pow(1 + monthlyRate, monthsThisYear);
      let growth = closing - opening;
      
      let cagr = 0;
      let totalMonthsSoFar = (y - 1) * 12 + monthsThisYear;
      if (totalMonthsSoFar > 0) {
        cagr = (Math.pow(closing / principal, 12 / totalMonthsSoFar) - 1) * 100;
      }

      years.push({
        year: y,
        opening,
        growth,
        closing,
        cagr
      });
      opening = closing;
    }

    return {
      principal,
      returns,
      totalValue,
      years
    };
  },

  _buildTable(data) {
    const tbody = document.getElementById('ls-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    data.years.forEach(y => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${y.year}</td>
        <td>${formatCurrency(y.opening)}</td>
        <td class="text-green">+${formatCurrency(y.growth)}</td>
        <td>${formatCurrency(y.closing)}</td>
        <td>${formatPercent(y.cagr)}</td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('ls-footer-returns').textContent = '+' + formatCurrency(data.returns);
    document.getElementById('ls-footer-total').textContent = formatCurrency(data.totalValue);
    
    let overallCagr = 0;
    if (data.years.length > 0) {
      overallCagr = data.years[data.years.length - 1].cagr;
    }
    document.getElementById('ls-footer-cagr').textContent = formatPercent(overallCagr);
  },

  saveToHistory() {
    if (!this.lastResult) return;
    const invInput = document.getElementById('ls-investment');
    const rateInput = document.getElementById('ls-rate');
    const monthsInput = document.getElementById('ls-months');
    
    saveCalculation('lumpsum', {
      principal: parseFloat(invInput.value),
      expectedRate: parseFloat(rateInput.value),
      months: parseInt(monthsInput.value, 10)
    }, this.lastResult.totalValue, this.lastResult.principal, this.lastResult.returns);
  },

  downloadPDF() {
    showToast('PDF download functionality requires html2pdf.js', 'info');
  }
};

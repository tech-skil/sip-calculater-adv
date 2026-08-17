/**
 * sip.js — SIP calculator module
 */

window.SIPCalc = {
  lastResult: null,

  init() {
    const sipInvInput = document.getElementById('sip-investment');
    const sipInvRange = document.getElementById('sip-investment-range');
    const sipRateInput = document.getElementById('sip-rate');
    const sipRateRange = document.getElementById('sip-rate-range');
    const sipMonthsInput = document.getElementById('sip-months');
    const sipMonthsRange = document.getElementById('sip-months-range');
    
    syncInputSlider(sipInvInput, sipInvRange, CONFIG.SIP.MIN_INVESTMENT, CONFIG.SIP.MAX_INVESTMENT, () => this.updateYearsHint());
    syncInputSlider(sipRateInput, sipRateRange, CONFIG.SIP.MIN_RATE, CONFIG.SIP.MAX_RATE, () => this.updateYearsHint());
    syncInputSlider(sipMonthsInput, sipMonthsRange, CONFIG.SIP.MIN_MONTHS, CONFIG.SIP.MAX_MONTHS, () => this.updateYearsHint());

    const increasePeriodSelect = document.getElementById('sip-increase-period');
    const increasePctGroup = document.getElementById('sip-increase-percent-group');

    increasePeriodSelect.addEventListener('change', () => {
      if (increasePeriodSelect.value === '0') {
        hide(increasePctGroup);
      } else {
        show(increasePctGroup);
      }
    });
    // Initialize correct state on load
    if (increasePeriodSelect.value === '0') hide(increasePctGroup);
    else show(increasePctGroup);

    const calcBtn = document.getElementById('sip-calc-btn');
    if (calcBtn) {
      calcBtn.addEventListener('click', () => this.calculate());
    }

    const saveBtn = document.getElementById('sip-save-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => this.saveToHistory());
    }
  },

  updateYearsHint() {
    const monthsInput = document.getElementById('sip-months');
    const hint = document.getElementById('sip-years-hint');
    if (monthsInput && hint) {
      const val = parseInt(monthsInput.value, 10);
      if (!isNaN(val)) {
        hint.textContent = monthsToYearsDisplay(val);
      }
    }
  },

  calculate() {
    const invInput = document.getElementById('sip-investment');
    const rateInput = document.getElementById('sip-rate');
    const monthsInput = document.getElementById('sip-months');
    const increasePeriod = document.getElementById('sip-increase-period').value;
    
    let increasePctInput = document.getElementById('sip-increase-pct');
    let increasePctRange = document.getElementById('sip-increase-pct-range');
    
    const investment = validateNumber(invInput, CONFIG.SIP.MIN_INVESTMENT, CONFIG.SIP.MAX_INVESTMENT, 'Monthly Investment');
    const rate = validateNumber(rateInput, CONFIG.SIP.MIN_RATE, CONFIG.SIP.MAX_RATE, 'Expected Return Rate');
    const months = validateNumber(monthsInput, CONFIG.SIP.MIN_MONTHS, CONFIG.SIP.MAX_MONTHS, 'Investment Period');
    
    let incPct = 0;
    const periodIsActive = increasePeriod !== '0';
    if (periodIsActive) {
      const rawPct = parseFloat(document.getElementById('sip-increase-pct').value);
      if (isNaN(rawPct) || rawPct < 0 || rawPct > 100) {
        showToast('Increase percentage must be between 0 and 100', 'error');
        return;
      }
      incPct = rawPct;
    }

    if (investment === null || rate === null || months === null) return;

    const calcBtn = document.getElementById('sip-calc-btn');
    const originalText = calcBtn.textContent;
    calcBtn.textContent = 'Calculating...';
    calcBtn.disabled = true;

    setTimeout(() => {
      try {
        const result = this._runCalculation(investment, rate, months, increasePeriod, incPct);
        this.lastResult = result;
        
        document.getElementById('sip-total-value').textContent = formatCurrency(result.totalValue);
        document.getElementById('sip-total-invested').textContent = formatCurrency(result.totalInvested);
        document.getElementById('sip-total-returns').textContent = formatCurrency(result.totalReturns);

        updateDonutChart('sip-invested-arc', 'sip-returns-arc', 'sip-invested-pct', 'sip-returns-pct', 'sip-returns-pct-leg', result.totalValue, result.totalInvested);

        show(document.getElementById('sip-results'));
        
        this._buildTable(result.periods, result.totalInvested, result.totalReturns, result.totalValue);
        show(document.getElementById('sip-table-section'));

      } catch (err) {
        console.error('Calculation error:', err);
        showToast('An error occurred during calculation', 'error');
      } finally {
        calcBtn.textContent = originalText;
        calcBtn.disabled = false;
      }
    }, 100);
  },

  _runCalculation(monthlyInvestment, annualRate, totalMonths, increasePeriod, increasePercent) {
    let currentInvestment = monthlyInvestment;
    let cumulativeValue = 0;
    let totalInvested = 0;
    const monthlyRate = annualRate / 12 / 100;
    
    let periods = [];
    
    let stepMonths = totalMonths;
    const periodVal = parseInt(increasePeriod, 10);
    if (periodVal > 0) stepMonths = periodVal;

    let periodCount = Math.ceil(totalMonths / stepMonths);
    let monthCounter = 0;

    for (let p = 1; p <= periodCount; p++) {
      let monthsInPeriod = Math.min(stepMonths, totalMonths - monthCounter);
      let periodInvestment = 0;
      let valueBeforePeriod = cumulativeValue;

      for (let i = 0; i < monthsInPeriod; i++) {
        cumulativeValue += currentInvestment;  // add investment FIRST
        cumulativeValue *= (1 + monthlyRate);  // THEN compound
        periodInvestment += currentInvestment;
        monthCounter++;
      }

      totalInvested += periodInvestment;
      let valueAfterPeriod = cumulativeValue;
      let periodReturns = valueAfterPeriod - valueBeforePeriod - periodInvestment;

      periods.push({
        period: p,
        monthsCount: monthsInPeriod,
        monthlyInvestment: currentInvestment,
        increasePercent: p === 1 ? 0 : increasePercent,
        periodInvestment,
        periodReturns,
        cumulativeValue
      });

      if (p < periodCount && periodVal > 0) {
        currentInvestment = currentInvestment * (1 + (increasePercent / 100));
        currentInvestment = Math.round(currentInvestment * 100) / 100;
        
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
      totalValue: cumulativeValue,
      periods
    };
  },

  _buildTable(periods, totalInvested, totalReturns, totalValue) {
    const tbody = document.getElementById('sip-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    periods.forEach(p => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${p.period}</td>
        <td>${p.monthsCount}</td>
        <td>${formatCurrency(p.monthlyInvestment)}</td>
        <td>${p.increasePercent > 0 ? p.increasePercent + '%' : '-'}</td>
        <td>${formatCurrency(p.periodInvestment)}</td>
        <td class="text-green">+${formatCurrency(p.periodReturns)}</td>
        <td>${formatCurrency(p.cumulativeValue)}</td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('sip-footer-invested').textContent = formatCurrency(totalInvested);
    document.getElementById('sip-footer-returns').textContent = '+' + formatCurrency(totalReturns);
    document.getElementById('sip-footer-total').textContent = formatCurrency(totalValue);
  },

  saveToHistory() {
    if (!this.lastResult) return;
    const invInput = document.getElementById('sip-investment');
    const rateInput = document.getElementById('sip-rate');
    const monthsInput = document.getElementById('sip-months');
    
    saveCalculation('sip', {
      monthlyInvestment: parseFloat(invInput.value),
      expectedRate: parseFloat(rateInput.value),
      months: parseInt(monthsInput.value, 10)
    }, this.lastResult.totalValue, this.lastResult.totalInvested, this.lastResult.totalReturns);
  },

  downloadPDF() {
    // Placeholder to satisfy signature if PDF lib not loaded, otherwise implementation
    showToast('PDF download functionality requires html2pdf.js', 'info');
  }
};

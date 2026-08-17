/**
 * fd.js — FD calculator module
 */

window.FDCalc = {
  lastResult: null,
  isPayoutMode: false,

  init() {
    const fdInvInput = document.getElementById('fd-principal');
    const fdInvRange = document.getElementById('fd-principal-range');
    const fdRateInput = document.getElementById('fd-rate');
    const fdRateRange = document.getElementById('fd-rate-range');
    const fdMonthsInput = document.getElementById('fd-months');
    const fdMonthsRange = document.getElementById('fd-months-range');

    syncInputSlider(fdInvInput, fdInvRange, CONFIG.FD.MIN_PRINCIPAL, CONFIG.FD.MAX_PRINCIPAL, () => this.updateYearsHint());
    syncInputSlider(fdRateInput, fdRateRange, CONFIG.FD.MIN_RATE, CONFIG.FD.MAX_RATE, () => this.updateYearsHint());
    syncInputSlider(fdMonthsInput, fdMonthsRange, CONFIG.FD.MIN_MONTHS, CONFIG.FD.MAX_MONTHS, () => this.updateYearsHint());

    const payoutToggle = document.getElementById('fd-payout-toggle');
    const compGroup = document.getElementById('fd-compounding-group');
    const subtitle = document.getElementById('fd-subtitle');
    const tableTitle = document.getElementById('fd-table-title');
    const tableHead = document.getElementById('fd-table-head');

    if (payoutToggle) {
      payoutToggle.addEventListener('change', (e) => {
        this.isPayoutMode = e.target.checked;
        if (this.isPayoutMode) {
          hide(compGroup);
          if (subtitle) subtitle.textContent = 'Calculate monthly interest payout for your Fixed Deposit.';
          if (tableTitle) tableTitle.textContent = 'Monthly Payout Breakdown';
          if (tableHead) {
            tableHead.innerHTML = `
              <tr>
                <th>Month</th>
                <th>Interest Paid</th>
                <th>Cumulative Interest</th>
              </tr>
            `;
          }
        } else {
          show(compGroup);
          if (subtitle) subtitle.textContent = 'Calculate maturity value and interest earned on your Fixed Deposit.';
          if (tableTitle) tableTitle.textContent = 'Growth Breakdown';
          if (tableHead) {
            tableHead.innerHTML = `
              <tr>
                <th>Period</th>
                <th>Opening Balance</th>
                <th>Interest Earned</th>
                <th>Closing Balance</th>
              </tr>
            `;
          }
        }
        hide(document.getElementById('fd-results'));
        hide(document.getElementById('fd-table-section'));
      });
    }

    const calcBtn = document.getElementById('fd-calc-btn');
    if (calcBtn) {
      calcBtn.addEventListener('click', () => this.calculate());
    }

    const saveBtn = document.getElementById('fd-save-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => this.saveToHistory());
    }
  },

  updateYearsHint() {
    const monthsInput = document.getElementById('fd-months');
    const hint = document.getElementById('fd-years-hint');
    if (monthsInput && hint) {
      const val = parseInt(monthsInput.value, 10);
      if (!isNaN(val)) {
        hint.textContent = monthsToYearsDisplay(val);
      }
    }
  },

  calculate() {
    const invInput = document.getElementById('fd-principal');
    const rateInput = document.getElementById('fd-rate');
    const monthsInput = document.getElementById('fd-months');
    const compInput = document.getElementById('fd-compounding');

    const principal = validateNumber(invInput, CONFIG.FD.MIN_PRINCIPAL, CONFIG.FD.MAX_PRINCIPAL, 'Principal Amount');
    const rate = validateNumber(rateInput, CONFIG.FD.MIN_RATE, CONFIG.FD.MAX_RATE, 'Interest Rate');
    const months = validateNumber(monthsInput, CONFIG.FD.MIN_MONTHS, CONFIG.FD.MAX_MONTHS, 'Duration');

    if (principal === null || rate === null || months === null) return;

    const calcBtn = document.getElementById('fd-calc-btn');
    const originalText = calcBtn.textContent;
    calcBtn.textContent = 'Calculating...';
    calcBtn.disabled = true;

    setTimeout(() => {
      try {
        let result;
        if (this.isPayoutMode) {
          result = this._calculatePayout(principal, rate, months);
          this.lastResult = result;
          
          document.getElementById('fd-payout-principal').textContent = formatCurrency(result.principal);
          document.getElementById('fd-monthly-payout').textContent = formatCurrency(result.monthlyPayout);
          document.getElementById('fd-total-interest').textContent = formatCurrency(result.totalInterest);
          
          show(document.getElementById('fd-payout-results'));
          hide(document.getElementById('fd-cumulative-results'));
          
          this._buildPayoutTable(result);
        } else {
          const compFreqStr = compInput ? compInput.value : 'quarterly';
          let compFreq = 4;
          if (compFreqStr === 'yearly') compFreq = 1;
          else if (compFreqStr === 'half-yearly') compFreq = 2;
          else if (compFreqStr === 'monthly') compFreq = 12;

          result = this._calculateCumulative(principal, rate, months, compFreq);
          this.lastResult = result;

          document.getElementById('fd-principal-display').textContent = formatCurrency(result.principal);
          document.getElementById('fd-interest').textContent = formatCurrency(result.interest);
          document.getElementById('fd-maturity').textContent = formatCurrency(result.maturity);
          document.getElementById('fd-yield').textContent = formatPercent(result.effectiveYield);

          updateDonutChart('fd-invested-arc', 'fd-returns-arc', 'fd-invested-pct', 'fd-returns-pct', 'fd-returns-pct-leg', result.maturity, result.principal);

          show(document.getElementById('fd-cumulative-results'));
          hide(document.getElementById('fd-payout-results'));
          
          this._buildCumulativeTable(result);
        }

        show(document.getElementById('fd-results'));
        show(document.getElementById('fd-table-section'));

      } catch (err) {
        console.error('Calculation error:', err);
        showToast('An error occurred during calculation', 'error');
      } finally {
        calcBtn.textContent = originalText;
        calcBtn.disabled = false;
      }
    }, 100);
  },

  _calculateCumulative(principal, annualRate, totalMonths, compoundingFreq) {
    const years = totalMonths / 12;
    const r = annualRate / 100;
    const n = compoundingFreq;
    const maturity = principal * Math.pow((1 + r / n), n * years);
    const interest = maturity - principal;
    const effectiveYield = ((maturity / principal) - 1) * 100 * (12 / totalMonths); // annualized yield
    
    let periods = [];
    const totalPeriods = Math.ceil(totalMonths / (12 / n));
    let opening = principal;
    let periodRate = r / n;

    for (let p = 1; p <= totalPeriods; p++) {
      let closing = opening * (1 + periodRate);
      let periodInterest = closing - opening;
      periods.push({
        period: p,
        opening,
        interest: periodInterest,
        closing
      });
      opening = closing;
    }

    return {
      principal,
      interest,
      maturity,
      effectiveYield,
      periods
    };
  },

  _calculatePayout(principal, annualRate, totalMonths) {
    const monthlyRate = annualRate / 12 / 100;
    const monthlyPayout = principal * monthlyRate;
    const totalInterest = monthlyPayout * totalMonths;

    let monthsList = [];
    let cumulativePayout = 0;
    for (let m = 1; m <= totalMonths; m++) {
      cumulativePayout += monthlyPayout;
      monthsList.push({
        monthNumber: m,
        payout: monthlyPayout,
        cumulativePayout
      });
    }

    return {
      principal,
      monthlyPayout,
      totalInterest,
      months: monthsList
    };
  },

  _buildCumulativeTable(data) {
    const tbody = document.getElementById('fd-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    data.periods.forEach(p => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${p.period}</td>
        <td>${formatCurrency(p.opening)}</td>
        <td class="text-green">+${formatCurrency(p.interest)}</td>
        <td>${formatCurrency(p.closing)}</td>
      `;
      tbody.appendChild(tr);
    });
  },

  _buildPayoutTable(data) {
    const tbody = document.getElementById('fd-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    data.months.forEach(m => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${m.monthNumber}</td>
        <td class="text-green">${formatCurrency(m.payout)}</td>
        <td>${formatCurrency(m.cumulativePayout)}</td>
      `;
      tbody.appendChild(tr);
    });
  },

  saveToHistory() {
    if (!this.lastResult) return;
    const invInput = document.getElementById('fd-principal');
    const rateInput = document.getElementById('fd-rate');
    const monthsInput = document.getElementById('fd-months');
    
    saveCalculation('fd', {
      principal: parseFloat(invInput.value),
      expectedRate: parseFloat(rateInput.value),
      months: parseInt(monthsInput.value, 10),
      isPayoutMode: this.isPayoutMode
    }, this.isPayoutMode ? this.lastResult.principal : this.lastResult.maturity, 
       this.lastResult.principal, 
       this.isPayoutMode ? this.lastResult.totalInterest : this.lastResult.interest);
  },

  downloadPDF() {
    showToast('PDF download functionality requires html2pdf.js', 'info');
  }
};

/**
 * tax.js — Mutual Fund Capital Gains Tax Calculator
 *
 * Applies current Indian tax law (post July 2024 Union Budget):
 *
 * EQUITY MUTUAL FUNDS:
 *   STCG (held < 12 months): 20% flat on entire gain
 *   LTCG (held ≥ 12 months): 12.5% on gains exceeding ₹1,00,000 (no indexation)
 *
 * DEBT MUTUAL FUNDS (post April 2023):
 *   All gains taxed as per income tax slab (no LTCG/STCG distinction)
 *   We show the gross gain and a note to apply the user's slab rate.
 *
 * HYBRID FUNDS (equity-oriented, ≥65% equity):
 *   Treated same as equity funds.
 */

window.TaxCalc = {
  lastResult: null,

  init() {
    const investedInput = document.getElementById('tax-invested');
    const currentInput  = document.getElementById('tax-current');
    const holdingYears  = document.getElementById('tax-holding-years');
    const holdingMonths = document.getElementById('tax-holding-months');
    const fundType      = document.getElementById('tax-fund-type');

    // Live recalculate on any change
    [investedInput, currentInput, holdingYears, holdingMonths, fundType].forEach(el => {
      if (el) el.addEventListener('input', () => this._updateTaxInfo());
    });

    this._updateTaxInfo(); // initial render

    const calcBtn = document.getElementById('tax-calc-btn');
    if (calcBtn) calcBtn.addEventListener('click', () => this.calculate());

    const saveBtn = document.getElementById('tax-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', () => this.saveToHistory());
  },

  // Show applicable tax type dynamically as user fills inputs
  _updateTaxInfo() {
    const years  = parseInt(document.getElementById('tax-holding-years')?.value)  || 0;
    const months = parseInt(document.getElementById('tax-holding-months')?.value) || 0;
    const totalMonths = years * 12 + months;
    const fundType = document.getElementById('tax-fund-type')?.value || 'equity';
    const infoEl   = document.getElementById('tax-type-info');
    if (!infoEl) return;

    if (fundType === 'debt') {
      infoEl.textContent = '📌 Debt MF: All gains taxed as per your income slab (no LTCG/STCG)';
      infoEl.className   = 'text-xs px-3 py-2 rounded-lg bg-yellow-50 text-yellow-700 border border-yellow-200';
    } else if (totalMonths < 12) {
      infoEl.textContent = `📌 STCG applies — held ${totalMonths} months (< 12 months) → 20% tax`;
      infoEl.className   = 'text-xs px-3 py-2 rounded-lg bg-orange-50 text-orange-700 border border-orange-200';
    } else {
      infoEl.textContent = `📌 LTCG applies — held ${monthsToYearsDisplay(totalMonths)} (≥ 12 months) → 12.5% on gains above ₹1L`;
      infoEl.className   = 'text-xs px-3 py-2 rounded-lg bg-green-50 text-green-700 border border-green-200';
    }
  },

  calculate() {
    const investedInput = document.getElementById('tax-invested');
    const currentInput  = document.getElementById('tax-current');
    const yearsEl       = document.getElementById('tax-holding-years');
    const monthsEl      = document.getElementById('tax-holding-months');
    const fundType      = document.getElementById('tax-fund-type')?.value || 'equity';

    const invested = validateNumber(investedInput, CONFIG.TAX.MIN_INVESTMENT, CONFIG.TAX.MAX_INVESTMENT, 'Investment Amount');
    const current  = validateNumber(currentInput,  CONFIG.TAX.MIN_CURRENT,    CONFIG.TAX.MAX_CURRENT,    'Current Value');
    if (invested === null || current === null) return;

    const hYears  = parseInt(yearsEl?.value)  || 0;
    const hMonths = parseInt(monthsEl?.value) || 0;
    const holdingMonths = hYears * 12 + hMonths;

    if (holdingMonths < 1) {
      showToast('Please enter a valid holding period (at least 1 month)', 'error');
      return;
    }

    if (current < invested) {
      showToast('Note: Current value is less than investment — this is a loss position.', 'warning', 5000);
    }

    const calcBtn = document.getElementById('tax-calc-btn');
    const origText = calcBtn.textContent;
    calcBtn.textContent = 'Calculating…';
    calcBtn.disabled = true;

    setTimeout(() => {
      try {
        const result = this._runCalculation(invested, current, holdingMonths, fundType);
        this.lastResult = result;
        this._renderResults(result);
      } catch (err) {
        console.error('Tax calculation error:', err);
        showToast('An error occurred during calculation', 'error');
      } finally {
        calcBtn.textContent = origText;
        calcBtn.disabled = false;
      }
    }, 80);
  },

  _runCalculation(invested, currentValue, holdingMonths, fundType) {
    const totalGain    = currentValue - invested;
    const absoluteGain = Math.max(0, totalGain); // can't have negative tax

    // Loss position — no tax
    if (totalGain <= 0) {
      return {
        invested,
        currentValue,
        totalGain,
        holdingMonths,
        fundType,
        taxType:        'Loss',
        taxableGain:    0,
        taxRate:        0,
        taxAmount:      0,
        netGain:        totalGain,
        exemption:      0,
        effectiveRate:  0,
        isLoss:         true,
      };
    }

    let taxType, taxRate, taxableGain, exemption;

    if (fundType === 'debt') {
      // Debt MF: taxed as per slab — we cannot compute without knowing the slab
      return {
        invested, currentValue, totalGain, holdingMonths, fundType,
        taxType:        holdingMonths < 36 ? 'Debt STCG (Slab)' : 'Debt LTCG (Slab)',
        taxableGain:    absoluteGain,
        taxRate:        null,     // user's slab rate
        taxAmount:      null,
        netGain:        totalGain,
        exemption:      0,
        effectiveRate:  null,
        isDebt:         true,
        isLoss:         false,
      };
    }

    // Equity / Equity-oriented Hybrid
    if (holdingMonths < 12) {
      // STCG — 20% on entire gain (post July 2024)
      taxType     = 'STCG (Equity)';
      taxRate     = CONFIG.TAX.STCG_RATE_EQUITY;
      taxableGain = absoluteGain;
      exemption   = 0;
    } else {
      // LTCG — 12.5% on gains above ₹1L (post July 2024)
      taxType    = 'LTCG (Equity)';
      taxRate    = CONFIG.TAX.LTCG_RATE_EQUITY;
      exemption  = CONFIG.TAX.LTCG_EXEMPTION;
      taxableGain = Math.max(0, absoluteGain - exemption);
    }

    const taxAmount     = (taxableGain * taxRate) / 100;
    const netGain       = totalGain - taxAmount;
    const effectiveRate = (taxAmount / absoluteGain) * 100;

    return {
      invested, currentValue, totalGain, holdingMonths, fundType,
      taxType, taxRate, taxableGain, exemption, taxAmount,
      netGain, effectiveRate, isLoss: false, isDebt: false,
    };
  },

  _renderResults(r) {
    const fmt = v => (v === null || v === undefined) ? '—' : formatCurrency(v);
    const pct = v => (v === null || v === undefined) ? '—' : v.toFixed(2) + '%';

    document.getElementById('tax-total-gain').textContent     = formatCurrency(r.totalGain);
    document.getElementById('tax-tax-type').textContent       = r.taxType;
    document.getElementById('tax-tax-rate-display').textContent = r.taxRate !== null ? r.taxRate + '%' : 'Your slab rate';
    document.getElementById('tax-exemption').textContent      = r.exemption > 0 ? formatCurrency(r.exemption) : '—';
    document.getElementById('tax-taxable-gain').textContent   = r.taxableGain !== undefined ? fmt(r.taxableGain) : '—';
    document.getElementById('tax-tax-amount').textContent     = fmt(r.taxAmount);
    document.getElementById('tax-net-gain').textContent       = fmt(r.netGain);
    document.getElementById('tax-effective-rate').textContent = r.effectiveRate !== null ? pct(r.effectiveRate) : '—';

    // Colour the gain/loss
    const gainEl = document.getElementById('tax-total-gain');
    if (r.isLoss) {
      gainEl.className = 'text-2xl font-bold text-red-600';
    } else {
      gainEl.className = 'text-2xl font-bold text-green-600';
    }

    // Debt notice
    const debtNote = document.getElementById('tax-debt-note');
    if (debtNote) {
      if (r.isDebt) {
        debtNote.textContent = '⚠ Debt MF gains are taxed at your applicable income tax slab rate. The gain amount above is taxable; consult your CA for exact liability.';
        debtNote.classList.remove('hidden');
      } else {
        debtNote.classList.add('hidden');
      }
    }

    document.getElementById('tax-results').classList.remove('hidden');
  },

  saveToHistory() {
    if (!this.lastResult || !this.lastResult.netGain) return;
    saveCalculation('tax', {
      invested:       this.lastResult.invested,
      currentValue:   this.lastResult.currentValue,
      holdingMonths:  this.lastResult.holdingMonths,
      fundType:       this.lastResult.fundType,
    }, this.lastResult.currentValue, this.lastResult.invested,
       this.lastResult.taxAmount || 0);
  },

  downloadPDF() {
    const el = document.getElementById('tax-results');
    if (!el) return;
    if (typeof html2pdf === 'undefined') {
      showToast('PDF library not loaded. Please refresh the page.', 'error');
      return;
    }
    showToast('Generating PDF…', 'info', 2000);
    html2pdf().set({
      margin: 10,
      filename: `Tax_Summary_${new Date().toISOString().slice(0, 10)}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    }).from(el).save();
  },
};

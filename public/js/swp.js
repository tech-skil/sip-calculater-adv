/**
 * swp.js — Systematic Withdrawal Plan Calculator
 *
 * Models a portfolio from which a fixed amount is withdrawn each month.
 * Remaining corpus continues to earn returns.
 *
 * Each month:
 *   corpus = corpus × (1 + monthlyRate) − withdrawal
 *
 * Calculates:
 *   • How long the corpus lasts (in months)
 *   • Total amount withdrawn
 *   • Monthly balance breakdown
 */

window.SWPCalc = {
  lastResult: null,

  init() {
    const corpusInput     = document.getElementById('swp-corpus');
    const corpusRange     = document.getElementById('swp-corpus-range');
    const withdrawalInput = document.getElementById('swp-withdrawal');
    const withdrawalRange = document.getElementById('swp-withdrawal-range');
    const rateInput       = document.getElementById('swp-rate');
    const rateRange       = document.getElementById('swp-rate-range');

    if (corpusInput && corpusRange) {
      syncInputSlider(corpusInput, corpusRange, CONFIG.SWP.MIN_CORPUS, CONFIG.SWP.MAX_CORPUS);
    }
    if (withdrawalInput && withdrawalRange) {
      syncInputSlider(withdrawalInput, withdrawalRange, CONFIG.SWP.MIN_WITHDRAWAL, CONFIG.SWP.MAX_WITHDRAWAL);
    }
    if (rateInput && rateRange) {
      syncInputSlider(rateInput, rateRange, CONFIG.SWP.MIN_RATE, CONFIG.SWP.MAX_RATE);
    }

    // Tenure: maximum duration to project (years + months)
    syncTenureInputs('swp-years', 'swp-extra-months', 'swp-months-range',
                     CONFIG.SWP.MIN_MONTHS, CONFIG.SWP.MAX_MONTHS,
                     CONFIG.SWP.DEFAULT_YEARS, CONFIG.SWP.DEFAULT_MONTHS);

    const calcBtn = document.getElementById('swp-calc-btn');
    if (calcBtn) calcBtn.addEventListener('click', () => this.calculate());

    const saveBtn = document.getElementById('swp-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', () => this.saveToHistory());
  },

  calculate() {
    const corpusInput     = document.getElementById('swp-corpus');
    const withdrawalInput = document.getElementById('swp-withdrawal');
    const rateInput       = document.getElementById('swp-rate');
    const yearsEl         = document.getElementById('swp-years');
    const moEl            = document.getElementById('swp-extra-months');

    const corpus     = validateNumber(corpusInput,     CONFIG.SWP.MIN_CORPUS,     CONFIG.SWP.MAX_CORPUS,     'Initial Corpus');
    const withdrawal = validateNumber(withdrawalInput, CONFIG.SWP.MIN_WITHDRAWAL, CONFIG.SWP.MAX_WITHDRAWAL, 'Monthly Withdrawal');
    const rate       = validateNumber(rateInput,       CONFIG.SWP.MIN_RATE,       CONFIG.SWP.MAX_RATE,       'Expected Return Rate');
    if (corpus === null || withdrawal === null || rate === null) return;

    const years  = parseInt(yearsEl?.value) || 0;
    const extra  = parseInt(moEl?.value)    || 0;
    const maxMonths = years * 12 + extra;

    if (maxMonths < CONFIG.SWP.MIN_MONTHS) {
      showToast('Duration must be at least 1 month', 'error');
      return;
    }

    // Validate: monthly withdrawal must not exceed corpus in 1st month (basic check)
    if (withdrawal > corpus) {
      showToast('Monthly withdrawal cannot exceed the corpus', 'error');
      return;
    }

    const calcBtn = document.getElementById('swp-calc-btn');
    const origText = calcBtn.textContent;
    calcBtn.textContent = 'Calculating…';
    calcBtn.disabled = true;

    setTimeout(() => {
      try {
        const result = this._runCalculation(corpus, withdrawal, rate, maxMonths);
        this.lastResult = result;
        this._renderResults(result);
        this._buildTable(result);
      } catch (err) {
        console.error('SWP calculation error:', err);
        showToast('An error occurred during calculation', 'error');
      } finally {
        calcBtn.textContent = origText;
        calcBtn.disabled = false;
      }
    }, 80);
  },

  _runCalculation(initialCorpus, monthlyWithdrawal, annualRate, maxMonths) {
    const r = annualRate / 12 / 100;
    let corpus          = initialCorpus;
    let totalWithdrawn  = 0;
    let corpusExhausted = false;
    let monthsLasting   = 0;
    let rows            = [];

    for (let m = 1; m <= maxMonths; m++) {
      const opening = corpus;
      const growth  = corpus * r;
      corpus        = corpus * (1 + r);  // grow first

      let actualWithdrawal = monthlyWithdrawal;
      if (corpus <= monthlyWithdrawal) {
        // corpus will run out this month
        actualWithdrawal = corpus;
        totalWithdrawn  += actualWithdrawal;
        corpus          = 0;
        monthsLasting   = m;
        corpusExhausted = true;

        rows.push({ month: m, opening, growth, withdrawal: actualWithdrawal, closing: 0, totalWithdrawn });
        break;
      }

      corpus        -= actualWithdrawal;
      totalWithdrawn += actualWithdrawal;
      monthsLasting  = m;

      // Store yearly rows for the table (every 12 months or last month)
      if (m % 12 === 0 || m === maxMonths) {
        rows.push({
          month:          m,
          year:           Math.ceil(m / 12),
          opening,
          growth:         growth,
          withdrawal:     actualWithdrawal,
          closing:        corpus,
          totalWithdrawn,
        });
      }
    }

    const remainingCorpus = corpusExhausted ? 0 : corpus;
    const returnsEarned   = totalWithdrawn + remainingCorpus - initialCorpus;

    return {
      initialCorpus,
      monthlyWithdrawal,
      annualRate,
      monthsLasting,
      corpusExhausted,
      totalWithdrawn,
      remainingCorpus,
      returnsEarned,
      rows,
    };
  },

  _renderResults(result) {
    const duration = result.corpusExhausted
      ? monthsToYearsDisplay(result.monthsLasting) + ' (Exhausted)'
      : monthsToYearsDisplay(result.monthsLasting) + ' (Projected)';

    document.getElementById('swp-duration').textContent       = duration;
    document.getElementById('swp-total-withdrawn').textContent = formatCurrency(result.totalWithdrawn);
    document.getElementById('swp-remaining').textContent       = formatCurrency(result.remainingCorpus);
    document.getElementById('swp-returns-earned').textContent  = formatCurrency(Math.max(0, result.returnsEarned));

    // Donut: initial corpus vs total withdrawn
    updateDonutChart(
      'swp-corpus-arc', 'swp-withdrawal-arc',
      'swp-corpus-pct', 'swp-withdrawal-pct', 'swp-withdrawal-pct-leg',
      result.initialCorpus + Math.max(0, result.returnsEarned), result.initialCorpus
    );

    // Status badge
    const badge = document.getElementById('swp-status-badge');
    if (badge) {
      if (result.corpusExhausted) {
        badge.textContent = '⚠ Corpus exhausted — consider increasing return rate or reducing withdrawal';
        badge.className   = 'text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2';
      } else {
        badge.textContent = `✓ Corpus sustains ${monthsToYearsDisplay(result.monthsLasting)} with ₹${Math.round(result.remainingCorpus).toLocaleString('en-IN')} remaining`;
        badge.className   = 'text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2';
      }
    }

    document.getElementById('swp-results').classList.remove('hidden');
  },

  _buildTable(result) {
    const tbody = document.getElementById('swp-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    result.rows.forEach(row => {
      const tr = document.createElement('tr');
      tr.className = 'border-b border-gray-100 hover:bg-gray-50 transition-colors';
      tr.innerHTML = `
        <td class="py-3 px-4 text-gray-700 font-medium">Year ${row.year || Math.ceil(row.month / 12)}</td>
        <td class="py-3 px-4 text-right text-gray-600">${formatCurrency(row.opening)}</td>
        <td class="py-3 px-4 text-right text-green-600">+${formatCurrency(row.growth)}</td>
        <td class="py-3 px-4 text-right text-red-500">−${formatCurrency(row.withdrawal)}</td>
        <td class="py-3 px-4 text-right text-gray-900 font-semibold">${formatCurrency(row.closing)}</td>
        <td class="py-3 px-4 text-right text-blue-600">${formatCurrency(row.totalWithdrawn)}</td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById('swp-footer-withdrawn').textContent = formatCurrency(result.totalWithdrawn);
    document.getElementById('swp-footer-remaining').textContent = formatCurrency(result.remainingCorpus);

    document.getElementById('swp-table-section').classList.remove('hidden');
  },

  saveToHistory() {
    if (!this.lastResult) return;
    saveCalculation('swp', {
      initialCorpus:    this.lastResult.initialCorpus,
      monthlyWithdrawal: this.lastResult.monthlyWithdrawal,
      annualRate:       this.lastResult.annualRate,
    }, this.lastResult.initialCorpus, this.lastResult.initialCorpus, this.lastResult.returnsEarned);
  },

  downloadPDF() {
    const el = document.getElementById('swp-table-section');
    if (!el) return;
    if (typeof html2pdf === 'undefined') {
      showToast('PDF library not loaded. Please refresh the page.', 'error');
      return;
    }
    showToast('Generating PDF…', 'info', 2000);
    html2pdf().set({
      margin: 10,
      filename: `SWP_Plan_${new Date().toISOString().slice(0, 10)}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
    }).from(el).save();
  },
};

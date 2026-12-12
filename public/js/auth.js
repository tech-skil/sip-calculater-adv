/**
 * auth.js — Authentication API calls and session management
 */

let currentUser = null;

async function checkAuthStatus() {
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/api/user/me`, {
      credentials: 'include'
    });
    if (response.ok) {
      currentUser = await response.json();
    } else {
      currentUser = null;
    }
  } catch (error) {
    console.error('Error checking auth status:', error);
    currentUser = null;
  }
  updateNavUI(currentUser);
}

async function handleLogin(email, password) {
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      credentials: 'include'
    });
    if (response.ok) {
      window.location.href = '/calculator';
    } else {
      const data = await response.json();
      return data.detail || data.message || 'Login failed';
    }
  } catch (error) {
    console.error('Login error:', error);
    return 'An error occurred during login. Please try again.';
  }
}

async function handleRegister(name, email, password) {
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
      credentials: 'include'
    });
    if (response.ok) {
      showToast('🎉 Account created! Redirecting…', 'success', 2000);
      setTimeout(() => { window.location.href = '/calculator'; }, 800);
    } else {
      const data = await response.json();
      return data.detail || data.message || 'Registration failed';
    }
  } catch (error) {
    console.error('Registration error:', error);
    return 'An error occurred during registration. Please try again.';
  }
}

async function handleLogout() {
  try {
    await fetch(`${CONFIG.API_BASE_URL}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include'
    });
  } catch (error) {
    console.error('Logout error:', error);
  } finally {
    currentUser = null;
    window.location.href = '/';
  }
}

function getCurrentUser() {
  return currentUser;
}

function updateNavUI(user) {
  const badge = document.getElementById('nav-user-badge');
  const authBtn = document.getElementById('nav-auth-btn');
  const guestBanner = document.getElementById('guest-banner');
  const saveButtons = document.querySelectorAll('.save-btn');
  const historySection = document.getElementById('history-section');

  if (user) {
    if (badge) badge.textContent = user.name || 'User';
    if (authBtn) {
      authBtn.textContent = 'Logout';
      authBtn.onclick = handleLogout;
    }
    if (guestBanner) guestBanner.classList.add('hidden');
    saveButtons.forEach(btn => btn.classList.remove('hidden'));
    if (historySection) historySection.classList.remove('hidden');
  } else {
    if (badge) badge.textContent = 'Guest';
    if (authBtn) {
      authBtn.textContent = 'Login';
      authBtn.onclick = () => window.location.href = '/';
    }
    if (guestBanner) guestBanner.classList.remove('hidden');
    saveButtons.forEach(btn => btn.classList.add('hidden'));
    if (historySection) historySection.classList.add('hidden');
  }
}

async function saveCalculation(type, inputs, totalValue, totalInvested, returns) {
  if (!currentUser) {
    showToast('Please login to save calculations', 'error');
    return;
  }
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/api/calculations/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, inputs, total_value: totalValue, total_invested: totalInvested, returns }),
      credentials: 'include'
    });
    if (response.ok) {
      showToast(`${type.toUpperCase()} calculation saved!`, 'success');
      loadHistory();
    } else {
      const data = await response.json();
      showToast(data.detail || data.message || 'Failed to save calculation', 'error');
    }
  } catch (error) {
    console.error('Save error:', error);
    showToast('Network error while saving', 'error');
  }
}

async function deleteCalculation(id) {
  if (!confirm('Are you sure you want to delete this saved calculation?')) return;
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/api/calculations/${id}`, {
      method: 'DELETE',
      credentials: 'include'
    });
    if (response.ok) {
      showToast('Calculation deleted', 'success');
      loadHistory();
    } else {
      showToast('Failed to delete calculation', 'error');
    }
  } catch (error) {
    console.error('Delete error:', error);
    showToast('Network error while deleting', 'error');
  }
}

function loadSavedCalculation(item) {
  // Switch to the correct tab
  const tabBtn = document.querySelector(`.nav-tab[aria-controls="panel-${item.type}"]`);
  if (tabBtn) tabBtn.click();

  const inputs = item.inputs;
  if (!inputs) return;

  try {
    if (item.type === 'sip') {
      if (inputs.monthlyInvestment) document.getElementById('sip-investment').value = inputs.monthlyInvestment;
      if (inputs.expectedRate) document.getElementById('sip-rate').value = inputs.expectedRate;
      if (inputs.months) {
        document.getElementById('sip-years').value = Math.floor(inputs.months / 12);
        document.getElementById('sip-extra-months').value = inputs.months % 12;
      }
      document.getElementById('sip-investment').dispatchEvent(new Event('input'));
      document.getElementById('sip-calc-btn').click();
    }
    else if (item.type === 'lumpsum') {
      if (inputs.principal) document.getElementById('ls-investment').value = inputs.principal;
      if (inputs.expectedRate) document.getElementById('ls-rate').value = inputs.expectedRate;
      if (inputs.months) {
        document.getElementById('ls-years').value = Math.floor(inputs.months / 12);
        document.getElementById('ls-extra-months').value = inputs.months % 12;
      }
      document.getElementById('ls-investment').dispatchEvent(new Event('input'));
      document.getElementById('ls-calc-btn').click();
    }
    else if (item.type === 'fd') {
      if (inputs.principal) document.getElementById('fd-principal').value = inputs.principal;
      if (inputs.expectedRate) document.getElementById('fd-rate').value = inputs.expectedRate;
      if (inputs.months) {
        document.getElementById('fd-years').value = Math.floor(inputs.months / 12);
        document.getElementById('fd-extra-months').value = inputs.months % 12;
      }
      const payoutToggle = document.getElementById('fd-payout-toggle');
      if (payoutToggle && inputs.isPayoutMode !== undefined) {
        if (inputs.isPayoutMode !== payoutToggle.checked) {
            payoutToggle.click();
        }
      }
      document.getElementById('fd-principal').dispatchEvent(new Event('input'));
      document.getElementById('fd-calc-btn').click();
    }
    else if (item.type === 'goal') {
      if (inputs.targetAmount) document.getElementById('goal-target').value = inputs.targetAmount;
      if (inputs.annualRate) document.getElementById('goal-rate').value = inputs.annualRate;
      if (inputs.months) {
        document.getElementById('goal-years').value = Math.floor(inputs.months / 12);
        document.getElementById('goal-extra-months').value = inputs.months % 12;
      }
      document.getElementById('goal-target').dispatchEvent(new Event('input'));
      document.getElementById('goal-calc-btn').click();
    }
    else if (item.type === 'swp') {
      if (inputs.initialCorpus) document.getElementById('swp-corpus').value = inputs.initialCorpus;
      if (inputs.monthlyWithdrawal) document.getElementById('swp-withdrawal').value = inputs.monthlyWithdrawal;
      if (inputs.annualRate) document.getElementById('swp-rate').value = inputs.annualRate;
      if (inputs.months) {
        document.getElementById('swp-years').value = Math.floor(inputs.months / 12);
        document.getElementById('swp-extra-months').value = inputs.months % 12;
      }
      document.getElementById('swp-corpus').dispatchEvent(new Event('input'));
      document.getElementById('swp-calc-btn').click();
    }
    else if (item.type === 'tax') {
      if (inputs.invested) document.getElementById('tax-invested').value = inputs.invested;
      if (inputs.currentValue) document.getElementById('tax-current').value = inputs.currentValue;
      if (inputs.fundType) document.getElementById('tax-fund-type').value = inputs.fundType;
      if (inputs.holdingMonths) {
        document.getElementById('tax-holding-years').value = Math.floor(inputs.holdingMonths / 12);
        document.getElementById('tax-holding-months').value = inputs.holdingMonths % 12;
      }
      document.getElementById('tax-invested').dispatchEvent(new Event('input'));
      document.getElementById('tax-calc-btn').click();
    }
    showToast('Loaded calculation from history', 'info', 2000);
    // Scroll to top to see it
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    console.error('Error loading history item:', err);
    showToast('Failed to populate values', 'error');
  }
}

async function loadHistory() {
  if (!currentUser) return;
  const historyList = document.getElementById('history-list');
  if (!historyList) return;

  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/api/user/history`, {
      credentials: 'include'
    });
    if (response.ok) {
      const history = await response.json();
      historyList.innerHTML = '';
      if (history.length === 0) {
        historyList.innerHTML = '<p class="text-gray-400 text-sm py-4 text-center">No saved calculations yet.</p>';
        return;
      }
      history.forEach(item => {
        const div = document.createElement('div');
        div.className = 'flex items-center justify-between bg-white/5 rounded-lg p-3 border border-white/10 hover:bg-white/10 transition-colors cursor-pointer group';
        const date = new Date(item.created_at).toLocaleDateString('en-IN');
        
        const clickArea = document.createElement('div');
        clickArea.className = 'flex-1 flex items-center justify-between';
        clickArea.innerHTML = `
            <div class="flex items-center gap-3">
              <span class="px-2 py-0.5 rounded text-xs font-bold bg-blue-500/20 text-blue-300 uppercase">${item.type}</span>
              <span class="text-white/60 text-xs">${date}</span>
            </div>
            <div class="text-right pr-4">
              <p class="text-white font-semibold text-sm">${formatCurrencySmart(item.total_value)}</p>
              <p class="text-green-400 text-xs">+${formatCurrencySmart(item.returns)}</p>
            </div>
        `;
        clickArea.addEventListener('click', () => loadSavedCalculation(item));

        const delBtn = document.createElement('button');
        delBtn.className = 'text-gray-400 hover:text-red-500 p-2 rounded-full hover:bg-white/20 transition-colors';
        delBtn.title = 'Delete calculation';
        delBtn.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
        `;
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteCalculation(item.id);
        });

        div.appendChild(clickArea);
        div.appendChild(delBtn);

        historyList.appendChild(div);
      });
    }
  } catch (error) {
    console.error('Error loading history:', error);
    historyList.innerHTML = '<p class="text-red-400 text-sm py-4 text-center">Failed to load history.</p>';
  }
}

// ─── Login form attachment ─────────────────────────────────────────────────
function attachLoginForm() {
  const form = document.getElementById('login-form');
  if (!form) return;

  // FIXED: correct IDs matching register.html and index.html
  const emailInput    = document.getElementById('login-email');
  const passwordInput = document.getElementById('login-password');
  const errorEl       = document.getElementById('login-error');
  const btn           = document.getElementById('login-btn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email    = emailInput ? emailInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value : '';

    if (!email || !password) {
      if (errorEl) { errorEl.textContent = 'Please fill in all fields.'; errorEl.classList.remove('hidden'); }
      return;
    }

    const originalText = btn.textContent;
    btn.textContent = 'Logging in…';
    btn.disabled = true;
    if (errorEl) errorEl.classList.add('hidden');

    const errorMsg = await handleLogin(email, password);
    if (errorMsg) {
      if (errorEl) { errorEl.textContent = errorMsg; errorEl.classList.remove('hidden'); }
      btn.textContent = originalText;
      btn.disabled = false;
    }
  });
}

// ─── Register form attachment ──────────────────────────────────────────────
function attachRegisterForm() {
  const form = document.getElementById('register-form');
  if (!form) return;

  // FIXED: correct IDs matching register.html
  const nameInput            = document.getElementById('reg-name');
  const emailInput           = document.getElementById('reg-email');
  const passwordInput        = document.getElementById('reg-password');
  const confirmPasswordInput = document.getElementById('reg-confirm');
  const errorEl              = document.getElementById('reg-error');
  const btn                  = document.getElementById('reg-btn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name            = nameInput            ? nameInput.value.trim()            : '';
    const email           = emailInput           ? emailInput.value.trim()           : '';
    const password        = passwordInput        ? passwordInput.value               : '';
    const confirmPassword = confirmPasswordInput ? confirmPasswordInput.value        : '';

    if (errorEl) errorEl.classList.add('hidden');

    if (!name || !email || !password || !confirmPassword) {
      if (errorEl) { errorEl.textContent = 'Please fill in all fields.'; errorEl.classList.remove('hidden'); }
      return;
    }
    if (password.length < 8) {
      if (errorEl) { errorEl.textContent = 'Password must be at least 8 characters.'; errorEl.classList.remove('hidden'); }
      return;
    }
    if (password !== confirmPassword) {
      if (errorEl) { errorEl.textContent = 'Passwords do not match.'; errorEl.classList.remove('hidden'); }
      return;
    }

    const originalText = btn.textContent;
    btn.textContent = 'Creating account…';
    btn.disabled = true;

    const errorMsg = await handleRegister(name, email, password);
    if (errorMsg) {
      if (errorEl) { errorEl.textContent = errorMsg; errorEl.classList.remove('hidden'); }
      btn.textContent = originalText;
      btn.disabled = false;
    }
  });
}

// ─── Boot: scripts at bottom of <body> run after DOM is ready ─────────────
// DOMContentLoaded has already fired when bottom-of-body scripts run.
// So we call directly — NOT inside a DOMContentLoaded listener.
(function boot() {
  attachLoginForm();
  attachRegisterForm();
})();

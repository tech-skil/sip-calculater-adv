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
      return data.message || 'Login failed';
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
      window.location.href = '/calculator';
    } else {
      const data = await response.json();
      return data.message || 'Registration failed';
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
    if (guestBanner) hide(guestBanner);
    saveButtons.forEach(btn => show(btn));
    if (historySection) show(historySection);
  } else {
    if (badge) badge.textContent = 'Guest';
    if (authBtn) {
      authBtn.textContent = 'Login';
      authBtn.onclick = () => window.location.href = '/';
    }
    if (guestBanner) show(guestBanner);
    saveButtons.forEach(btn => hide(btn));
    if (historySection) hide(historySection);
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
      body: JSON.stringify({ type, inputs, totalValue, totalInvested, returns }),
      credentials: 'include'
    });
    if (response.ok) {
      showToast(`${type.toUpperCase()} calculation saved successfully`, 'success');
      loadHistory();
    } else {
      const data = await response.json();
      showToast(data.message || 'Failed to save calculation', 'error');
    }
  } catch (error) {
    console.error('Save error:', error);
    showToast('Network error while saving', 'error');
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
        historyList.innerHTML = '<li class="empty-state">No saved calculations yet.</li>';
        return;
      }
      history.forEach(item => {
        const li = document.createElement('li');
        li.className = 'history-item';
        const date = new Date(item.createdAt).toLocaleDateString('en-IN');
        li.innerHTML = `
          <div class="history-item-header">
            <span class="history-type">${item.type.toUpperCase()}</span>
            <span class="history-date">${date}</span>
          </div>
          <div class="history-item-details">
            <div class="history-detail"><span class="label">Total Value:</span> <span class="value">${formatCurrency(item.totalValue)}</span></div>
            <div class="history-detail"><span class="label">Invested:</span> <span class="value">${formatCurrency(item.totalInvested)}</span></div>
          </div>
        `;
        historyList.appendChild(li);
      });
    }
  } catch (error) {
    console.error('Error loading history:', error);
    historyList.innerHTML = '<li class="error-state">Failed to load history.</li>';
  }
}

function attachLoginForm() {
  const btn = document.getElementById('login-btn');
  if (!btn) return;

  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const errorEl = document.getElementById('login-error');

  btn.addEventListener('click', async (e) => {
    e.preventDefault();
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      if (errorEl) { errorEl.textContent = 'Please fill in all fields.'; show(errorEl); }
      return;
    }

    const originalText = btn.textContent;
    btn.textContent = 'Logging in...';
    btn.disabled = true;

    const errorMsg = await handleLogin(email, password);

    if (errorMsg) {
      if (errorEl) { errorEl.textContent = errorMsg; show(errorEl); }
      btn.textContent = originalText;
      btn.disabled = false;
    }
  });
}

function attachRegisterForm() {
  const btn = document.getElementById('reg-btn');
  if (!btn) return;

  const nameInput = document.getElementById('name');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const confirmPasswordInput = document.getElementById('confirm-password');
  const errorEl = document.getElementById('reg-error');

  btn.addEventListener('click', async (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (!name || !email || !password || !confirmPassword) {
      if (errorEl) { errorEl.textContent = 'Please fill in all fields.'; show(errorEl); }
      return;
    }

    if (password.length < 8) {
      if (errorEl) { errorEl.textContent = 'Password must be at least 8 characters long.'; show(errorEl); }
      return;
    }

    if (password !== confirmPassword) {
      if (errorEl) { errorEl.textContent = 'Passwords do not match.'; show(errorEl); }
      return;
    }

    const originalText = btn.textContent;
    btn.textContent = 'Registering...';
    btn.disabled = true;

    const errorMsg = await handleRegister(name, email, password);

    if (errorMsg) {
      if (errorEl) { errorEl.textContent = errorMsg; show(errorEl); }
      btn.textContent = originalText;
      btn.disabled = false;
    }
  });
}

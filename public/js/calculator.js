/**
 * calculator.js — Master controller for calculator page
 * Handles: tab switching, auth state init, history loading
 */

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Check auth status
  await checkAuthStatus();
  
  // 2. Init all calculators
  if (window.SIPCalc) window.SIPCalc.init();
  if (window.LumpsumCalc) window.LumpsumCalc.init();
  if (window.FDCalc) window.FDCalc.init();
  
  // 3. Set up tab switching
  setupTabs();
  
  // 4. Set up nav auth button (Login or Logout)
  setupNavAuth();
  
  // 5. Load history if logged in
  const user = getCurrentUser();
  if (user) await loadHistory();
});

function setupTabs() {
  const tabs = document.querySelectorAll('.nav-tab');
  const panels = document.querySelectorAll('[role="tabpanel"]');
  
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      // Deactivate all tabs and panels
      tabs.forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      panels.forEach(p => p.setAttribute('hidden', ''));
      
      // Activate clicked tab and its panel
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      const panelId = tab.getAttribute('aria-controls');
      const targetPanel = document.getElementById(panelId);
      if (targetPanel) {
        targetPanel.removeAttribute('hidden');
      }
    });
  });
}

function setupNavAuth() {
  const btn = document.getElementById('nav-auth-btn');
  if (!btn) return;
  
  const user = getCurrentUser();
  if (user) {
    btn.textContent = 'Logout';
    btn.onclick = handleLogout;
  } else {
    btn.textContent = 'Login';
    btn.onclick = () => window.location.href = '/';
  }
}

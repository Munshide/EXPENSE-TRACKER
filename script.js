/* =============================================
   FlowLedger — script.js
   All app logic: state, CRUD, charts, insights
============================================= */

// ── State ────────────────────────────────────
let transactions = [];
let currentType = 'expense';
let pieChart, barChart, lineChart;
let currentUser = null;
let appReady = false;

const AUTH_USERS_KEY = 'fl_users';
const AUTH_SESSION_KEY = 'fl_session';

// ── Category Config ──────────────────────────
const CATS = {
  food:          { label: 'Food & Dining',   icon: '🍔', cls: 'cat-food' },
  travel:        { label: 'Travel',          icon: '✈️', cls: 'cat-travel' },
  shopping:      { label: 'Shopping',        icon: '🛍️', cls: 'cat-shopping' },
  bills:         { label: 'Bills',           icon: '💡', cls: 'cat-bills' },
  entertainment: { label: 'Entertainment',   icon: '🎬', cls: 'cat-entertainment' },
  health:        { label: 'Health',          icon: '💊', cls: 'cat-health' },
  education:     { label: 'Education',       icon: '📚', cls: 'cat-education' },
  salary:        { label: 'Salary',          icon: '💼', cls: 'cat-salary' },
  freelance:     { label: 'Freelance',       icon: '💻', cls: 'cat-freelance' },
  investment:    { label: 'Investment',      icon: '📈', cls: 'cat-investment' },
  bonus:         { label: 'Bonus',           icon: '🎁', cls: 'cat-bonus' },
  other:         { label: 'Other',           icon: '📦', cls: 'cat-other' },
};

// ── DOM refs ──────────────────────────────────
const dom = {
  loadingScreen:    () => document.getElementById('loadingScreen'),
  authScreen:       () => document.getElementById('authScreen'),
  loginForm:        () => document.getElementById('loginForm'),
  signupForm:       () => document.getElementById('signupForm'),
  loginEmail:       () => document.getElementById('loginEmail'),
  loginPassword:    () => document.getElementById('loginPassword'),
  signupName:       () => document.getElementById('signupName'),
  signupEmail:      () => document.getElementById('signupEmail'),
  signupPassword:   () => document.getElementById('signupPassword'),
  loginError:       () => document.getElementById('loginError'),
  signupError:      () => document.getElementById('signupError'),
  showSignup:       () => document.getElementById('showSignup'),
  showLogin:        () => document.getElementById('showLogin'),
  logoutBtn:        () => document.getElementById('logoutBtn'),
  sidebarLogoutBtn: () => document.getElementById('sidebarLogoutBtn'),
  userAvatar:       () => document.getElementById('userAvatar'),
  themeToggle:      () => document.getElementById('themeToggle'),
  themeIcon:        () => document.getElementById('themeIcon'),
  hamburger:        () => document.getElementById('hamburger'),
  sidebar:          () => document.getElementById('sidebar'),
  sidebarOverlay:   () => document.getElementById('sidebarOverlay'),
  sidebarClose:     () => document.getElementById('sidebarClose'),
  fab:              () => document.getElementById('fab'),
  exportBtn:        () => document.getElementById('exportBtn'),

  totalBalance:     () => document.getElementById('totalBalance'),
  totalIncome:      () => document.getElementById('totalIncome'),
  totalExpense:     () => document.getElementById('totalExpense'),
  monthlySavings:   () => document.getElementById('monthlySavings'),
  savingsRate:      () => document.getElementById('savingsRate'),
  incomeTrend:      () => document.getElementById('incomeTrend'),
  expenseTrend:     () => document.getElementById('expenseTrend'),
  budgetWarning:    () => document.getElementById('budgetWarning'),
  budgetWarningTxt: () => document.getElementById('budgetWarningText'),
  currentMonth:     () => document.getElementById('currentMonth'),

  expenseBtn:       () => document.getElementById('expenseBtn'),
  incomeBtn:        () => document.getElementById('incomeBtn'),
  amount:           () => document.getElementById('amount'),
  category:         () => document.getElementById('category'),
  date:             () => document.getElementById('date'),
  description:      () => document.getElementById('description'),
  addBtn:           () => document.getElementById('addTransactionBtn'),
  amountError:      () => document.getElementById('amountError'),
  categoryError:    () => document.getElementById('categoryError'),
  dateError:        () => document.getElementById('dateError'),
  descriptionError: () => document.getElementById('descriptionError'),

  searchInput:      () => document.getElementById('searchInput'),
  filterCategory:   () => document.getElementById('filterCategory'),
  filterType:       () => document.getElementById('filterType'),
  filterMonth:      () => document.getElementById('filterMonth'),
  transactionList:  () => document.getElementById('transactionList'),
  emptyState:       () => document.getElementById('emptyState'),

  highestExpense:   () => document.getElementById('highestExpense'),
  avgDailySpend:    () => document.getElementById('avgDailySpend'),
  topCategory:      () => document.getElementById('topCategory'),
  totalTransactions: () => document.getElementById('totalTransactions'),
  insightCards:     () => document.getElementById('insightCards'),
  monthlySummaryList: () => document.getElementById('monthlySummaryList'),
};

// ── Utils ────────────────────────────────────
const fmt = n => '₹' + Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const now = new Date();

function getMonthName(y, m) {
  return new Date(y, m - 1).toLocaleString('default', { month: 'short', year: '2-digit' });
}

// ── Local Storage ────────────────────────────
function getUsers() {
  return JSON.parse(localStorage.getItem(AUTH_USERS_KEY) || '[]');
}

function setUsers(users) {
  localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users));
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function getUserDataKey(email) {
  return `fl_transactions_${email}`;
}

function getInitials(nameOrEmail) {
  const clean = nameOrEmail.trim();
  const parts = clean.includes('@') ? [clean[0]] : clean.split(/\s+/).slice(0, 2);
  return parts.map(p => p[0]).join('').toUpperCase();
}

function loadUserTransactions() {
  if (!currentUser) {
    transactions = [];
    return;
  }
  transactions = JSON.parse(localStorage.getItem(getUserDataKey(currentUser.email)) || '[]');
}

function saveData() {
  if (!currentUser) return;
  localStorage.setItem(getUserDataKey(currentUser.email), JSON.stringify(transactions));
}

function setAuthError(kind, message) {
  const target = kind === 'signup' ? dom.signupError() : dom.loginError();
  target.textContent = message;
}

function clearAuthErrors() {
  dom.loginError().textContent = '';
  dom.signupError().textContent = '';
}

function showSignupForm() {
  clearAuthErrors();
  dom.loginForm().classList.add('hidden');
  dom.signupForm().classList.remove('hidden');
  dom.signupName().focus();
}

function showLoginForm() {
  clearAuthErrors();
  dom.signupForm().classList.add('hidden');
  dom.loginForm().classList.remove('hidden');
  dom.loginEmail().focus();
}

function unlockApp(user) {
  currentUser = user;
  localStorage.setItem(AUTH_SESSION_KEY, user.email);
  loadUserTransactions();
  document.body.classList.remove('auth-locked');
  dom.authScreen().classList.add('hidden');
  dom.userAvatar().querySelector('span').textContent = getInitials(user.name || user.email);
  if (!appReady) startApp();
  if (transactions.length === 0) addSampleData();
  refresh();
}

function lockApp() {
  currentUser = null;
  transactions = [];
  localStorage.removeItem(AUTH_SESSION_KEY);
  document.body.classList.add('auth-locked');
  dom.authScreen().classList.remove('hidden');
  showLoginForm();
}

function handleSignup(e) {
  e.preventDefault();
  clearAuthErrors();

  const name = dom.signupName().value.trim();
  const email = normalizeEmail(dom.signupEmail().value);
  const password = dom.signupPassword().value;
  const users = getUsers();

  if (!name) return setAuthError('signup', 'Please enter your name.');
  if (!email || !email.includes('@')) return setAuthError('signup', 'Please enter a valid email.');
  if (password.length < 6) return setAuthError('signup', 'Password must be at least 6 characters.');
  if (users.some(u => u.email === email)) return setAuthError('signup', 'An account already exists for this email.');

  const user = { name, email, password };
  users.push(user);
  setUsers(users);
  dom.signupForm().reset();
  unlockApp(user);
  showToast('Account created. You are signed in.', 'success', 'fa-user-check');
}

function handleLogin(e) {
  e.preventDefault();
  clearAuthErrors();

  const email = normalizeEmail(dom.loginEmail().value);
  const password = dom.loginPassword().value;
  const user = getUsers().find(u => u.email === email && u.password === password);

  if (!user) return setAuthError('login', 'Email or password is incorrect.');

  dom.loginForm().reset();
  unlockApp(user);
  showToast('Logged in successfully.', 'success', 'fa-circle-check');
}

function logout() {
  closeSidebar();
  lockApp();
  showToast('Logged out.', 'info', 'fa-right-from-bracket');
}

function initAuth() {
  dom.loginForm().addEventListener('submit', handleLogin);
  dom.signupForm().addEventListener('submit', handleSignup);
  dom.showSignup().addEventListener('click', showSignupForm);
  dom.showLogin().addEventListener('click', showLoginForm);
  dom.logoutBtn().addEventListener('click', logout);
  dom.sidebarLogoutBtn().addEventListener('click', logout);

  const sessionEmail = localStorage.getItem(AUTH_SESSION_KEY);
  const user = getUsers().find(u => u.email === sessionEmail);
  if (user) {
    unlockApp(user);
  } else {
    lockApp();
  }
}

// ── Theme ────────────────────────────────────
function initTheme() {
  const saved = localStorage.getItem('fl_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeIcon(saved);
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('fl_theme', next);
  updateThemeIcon(next);
  updateChartsTheme();
  showToast('Switched to ' + next + ' mode', 'info', 'fa-circle-half-stroke');
}

function updateThemeIcon(theme) {
  const icon = dom.themeIcon();
  icon.className = theme === 'dark' ? 'fa fa-sun' : 'fa fa-moon';
}

// ── Toast Notifications ──────────────────────
function showToast(message, type = 'info', iconClass = 'fa-circle-info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa ${iconClass}"></i> <span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('toast-out');
    toast.addEventListener('animationend', () => toast.remove());
  }, 3200);
}

// ── Sidebar ──────────────────────────────────
function openSidebar() {
  dom.sidebar().classList.add('open');
  dom.sidebarOverlay().classList.add('active');
  document.body.style.overflow = 'hidden';
}
function closeSidebar() {
  dom.sidebar().classList.remove('open');
  dom.sidebarOverlay().classList.remove('active');
  document.body.style.overflow = '';
}

// ── Active Nav ───────────────────────────────
function initNavHighlight() {
  const sections = document.querySelectorAll('.section');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        const id = e.target.id;
        document.querySelectorAll('.nav-link, .sidebar-link').forEach(l => {
          l.classList.toggle('active', l.dataset.section === id);
        });
      }
    });
  }, { threshold: 0.3 });
  sections.forEach(s => observer.observe(s));
}

// ── Scroll Reveal ────────────────────────────
function initScrollReveal() {
  const items = document.querySelectorAll('.scroll-reveal');
  const observer = new IntersectionObserver(entries => {
    entries.forEach((e, i) => {
      if (e.isIntersecting) {
        setTimeout(() => e.target.classList.add('revealed'), i * 60);
        observer.unobserve(e.target);
      }
    });
  }, { threshold: 0.08 });
  items.forEach(el => observer.observe(el));
}

// ── Form Validation & Submit ─────────────────
function validateForm() {
  let valid = true;
  const clr = id => { document.getElementById(id).textContent = ''; };
  const err = (id, msg) => { document.getElementById(id).textContent = msg; valid = false; };

  clr('amountError'); clr('categoryError'); clr('dateError'); clr('descriptionError');

  const amount = parseFloat(dom.amount().value);
  if (!dom.amount().value || isNaN(amount) || amount <= 0) err('amountError', 'Enter a valid positive amount.');
  if (!dom.category().value) err('categoryError', 'Please select a category.');
  if (!dom.date().value) err('dateError', 'Please pick a date.');
  if (!dom.description().value.trim()) err('descriptionError', 'Description is required.');

  return valid;
}

function addTransaction() {
  if (!validateForm()) return;

  const tx = {
    id: uid(),
    type: currentType,
    amount: parseFloat(dom.amount().value),
    category: dom.category().value,
    date: dom.date().value,
    description: dom.description().value.trim(),
    createdAt: Date.now()
  };

  transactions.unshift(tx);
  saveData();
  resetForm();
  refresh();
  showToast(
    `${tx.type === 'income' ? '+' : '-'}${fmt(tx.amount)} transaction added!`,
    tx.type === 'income' ? 'success' : 'error',
    tx.type === 'income' ? 'fa-circle-check' : 'fa-circle-minus'
  );
}

function resetForm() {
  dom.amount().value = '';
  dom.category().value = '';
  dom.description().value = '';
  ['amountError','categoryError','dateError','descriptionError'].forEach(id => {
    document.getElementById(id).textContent = '';
  });
}

function deleteTransaction(id) {
  const el = document.querySelector(`[data-id="${id}"]`);
  if (el) {
    el.classList.add('removing');
    el.addEventListener('transitionend', () => {
      transactions = transactions.filter(t => t.id !== id);
      saveData();
      refresh();
      showToast('Transaction deleted.', 'warning', 'fa-trash');
    }, { once: true });
  }
}

// ── Transaction List Render ──────────────────
function getFilteredTransactions() {
  const search = dom.searchInput().value.toLowerCase();
  const cat = dom.filterCategory().value;
  const type = dom.filterType().value;
  const month = dom.filterMonth().value;

  return transactions.filter(t => {
    if (search && !t.description.toLowerCase().includes(search) &&
        !CATS[t.category]?.label.toLowerCase().includes(search)) return false;
    if (cat && t.category !== cat) return false;
    if (type && t.type !== type) return false;
    if (month && !t.date.startsWith(month)) return false;
    return true;
  });
}

function renderTransactions() {
  const list = dom.transactionList();
  const empty = dom.emptyState();
  const filtered = getFilteredTransactions();

  list.innerHTML = '';
  if (filtered.length === 0) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  filtered.forEach(t => {
    const cat = CATS[t.category] || CATS.other;
    const dateStr = new Date(t.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const item = document.createElement('div');
    item.className = 'transaction-item';
    item.dataset.id = t.id;
    item.innerHTML = `
      <div class="tx-icon ${cat.cls}">${cat.icon}</div>
      <div class="tx-info">
        <div class="tx-desc">${escHtml(t.description)}</div>
        <div class="tx-meta">
          <span class="tx-cat-badge">${cat.label}</span>
          ${dateStr}
        </div>
      </div>
      <div class="tx-amount ${t.type}">
        ${t.type === 'income' ? '+' : '-'}${fmt(t.amount)}
      </div>
      <button class="tx-delete" onclick="deleteTransaction('${t.id}')" title="Delete">
        <i class="fa fa-trash-can"></i>
      </button>
    `;
    list.appendChild(item);
  });
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ── Summary Cards ────────────────────────────
function updateCards() {
  const totalInc = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExp = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance  = totalInc - totalExp;

  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthInc = transactions.filter(t => t.type === 'income' && t.date.startsWith(thisMonth)).reduce((s, t) => s + t.amount, 0);
  const monthExp = transactions.filter(t => t.type === 'expense' && t.date.startsWith(thisMonth)).reduce((s, t) => s + t.amount, 0);
  const savings  = monthInc - monthExp;
  const savRate  = monthInc > 0 ? ((savings / monthInc) * 100).toFixed(1) : 0;

  dom.totalBalance().textContent = fmt(balance);
  dom.totalIncome().textContent  = fmt(totalInc);
  dom.totalExpense().textContent = fmt(totalExp);
  dom.monthlySavings().textContent = fmt(savings);
  dom.savingsRate().innerHTML = `<i class="fa fa-percent"></i> ${savRate}% savings rate`;

  dom.incomeTrend().innerHTML  = `<i class="fa fa-arrow-up"></i> ${fmt(monthInc)} this month`;
  dom.expenseTrend().innerHTML = `<i class="fa fa-arrow-down"></i> ${fmt(monthExp)} this month`;

  // Budget warning: if expenses > 80% of income this month
  if (monthInc > 0 && monthExp / monthInc >= 0.8) {
    const pct = ((monthExp / monthInc) * 100).toFixed(0);
    dom.budgetWarning().classList.remove('hidden');
    dom.budgetWarningTxt().textContent = `⚠️ You've spent ${pct}% of your monthly income. Consider cutting back!`;
  }
}

// ── Current Month Label ──────────────────────
function setMonthLabel() {
  dom.currentMonth().textContent = now.toLocaleString('default', { month: 'long', year: 'numeric' });
}

// ── Charts ────────────────────────────────────
function getChartColors() {
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  return {
    text: isDark ? '#8b90b8' : '#4a5080',
    grid: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(100,120,200,0.1)',
  };
}

function buildPieChart() {
  const expenses = transactions.filter(t => t.type === 'expense');
  const catTotals = {};
  expenses.forEach(t => { catTotals[t.category] = (catTotals[t.category] || 0) + t.amount; });

  const labels = Object.keys(catTotals).map(k => CATS[k]?.label || k);
  const data   = Object.values(catTotals);
  const colors = [
    '#00d4ff','#7c4dff','#ff4d6d','#ffb300','#00e676',
    '#ff9632','#64b4ff','#00ffa3','#e040fb','#40c4ff','#ff6d00','#b2ff59'
  ];

  const { text } = getChartColors();
  const ctx = document.getElementById('pieChart').getContext('2d');
  if (pieChart) pieChart.destroy();
  pieChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors.slice(0, data.length), borderWidth: 2, borderColor: 'transparent', hoverOffset: 8 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { color: text, font: { family: 'DM Sans', size: 12 }, padding: 14, boxWidth: 12, usePointStyle: true } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${fmt(ctx.parsed)}` } }
      },
      cutout: '60%'
    }
  });
}

function buildBarChart() {
  const { text, grid } = getChartColors();
  const months = getLast6Months();
  const expData = months.map(m => transactions.filter(t => t.type === 'expense' && t.date.startsWith(m.key)).reduce((s, t) => s + t.amount, 0));

  const ctx = document.getElementById('barChart').getContext('2d');
  if (barChart) barChart.destroy();
  barChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months.map(m => m.label),
      datasets: [{
        label: 'Expenses',
        data: expData,
        backgroundColor: 'rgba(255,77,109,0.7)',
        borderColor: '#ff4d6d',
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: text }, grid: { display: false } },
        y: { ticks: { color: text, callback: v => '₹' + v.toLocaleString('en-IN') }, grid: { color: grid } }
      }
    }
  });
}

function buildLineChart() {
  const { text, grid } = getChartColors();
  const months = getLast6Months();
  const incData = months.map(m => transactions.filter(t => t.type === 'income' && t.date.startsWith(m.key)).reduce((s, t) => s + t.amount, 0));
  const expData = months.map(m => transactions.filter(t => t.type === 'expense' && t.date.startsWith(m.key)).reduce((s, t) => s + t.amount, 0));

  const ctx = document.getElementById('lineChart').getContext('2d');
  if (lineChart) lineChart.destroy();
  lineChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: months.map(m => m.label),
      datasets: [
        {
          label: 'Income', data: incData,
          borderColor: '#00e676', backgroundColor: 'rgba(0,230,118,0.1)',
          tension: 0.4, fill: true, pointRadius: 5, pointHoverRadius: 7,
          pointBackgroundColor: '#00e676',
        },
        {
          label: 'Expenses', data: expData,
          borderColor: '#ff4d6d', backgroundColor: 'rgba(255,77,109,0.08)',
          tension: 0.4, fill: true, pointRadius: 5, pointHoverRadius: 7,
          pointBackgroundColor: '#ff4d6d',
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: text, font: { family: 'DM Sans', size: 12 }, usePointStyle: true, padding: 16 } }
      },
      scales: {
        x: { ticks: { color: text }, grid: { color: grid } },
        y: { ticks: { color: text, callback: v => '₹' + v.toLocaleString('en-IN') }, grid: { color: grid } }
      }
    }
  });
}

function updateChartsTheme() {
  if (pieChart) buildPieChart();
  if (barChart) buildBarChart();
  if (lineChart) buildLineChart();
}

function getLast6Months() {
  const result = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('default', { month: 'short', year: '2-digit' });
    result.push({ key, label });
  }
  return result;
}

// ── Insights ─────────────────────────────────
function updateInsights() {
  // Stats
  const expenses = transactions.filter(t => t.type === 'expense');
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const lastMonthD = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonth = `${lastMonthD.getFullYear()}-${String(lastMonthD.getMonth() + 1).padStart(2, '0')}`;

  // Highest expense
  if (expenses.length > 0) {
    const max = expenses.reduce((a, b) => a.amount > b.amount ? a : b);
    dom.highestExpense().textContent = `${fmt(max.amount)} (${CATS[max.category]?.label || max.category})`;
  }

  // Avg daily spend this month
  const monthExpenses = expenses.filter(t => t.date.startsWith(thisMonth));
  const totalMonthExp = monthExpenses.reduce((s, t) => s + t.amount, 0);
  const daysIntoMonth = now.getDate();
  dom.avgDailySpend().textContent = daysIntoMonth > 0 ? fmt(totalMonthExp / daysIntoMonth) + '/day' : '—';

  // Top category
  const catTotals = {};
  expenses.forEach(t => { catTotals[t.category] = (catTotals[t.category] || 0) + t.amount; });
  const topCat = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0];
  dom.topCategory().textContent = topCat ? CATS[topCat[0]]?.label || topCat[0] : '—';

  dom.totalTransactions().textContent = transactions.length;

  // Smart insight cards
  const cards = [];

  // Food spending
  const foodThis  = monthExpenses.filter(t => t.category === 'food').reduce((s, t) => s + t.amount, 0);
  const foodLast  = expenses.filter(t => t.date.startsWith(lastMonth) && t.category === 'food').reduce((s, t) => s + t.amount, 0);
  if (foodThis > 0) {
    if (foodLast > 0 && foodThis > foodLast * 1.1) {
      const pct = (((foodThis - foodLast) / foodLast) * 100).toFixed(0);
      cards.push({ type: 'warn', icon: '🍔', title: 'Food Spending Up', text: `You spent ${pct}% more on food this month (${fmt(foodThis)}) compared to last month (${fmt(foodLast)}).` });
    } else {
      cards.push({ type: 'good', icon: '🍔', title: 'Food Budget OK', text: `Your food spending this month is ${fmt(foodThis)}.${foodLast > 0 ? ' That\'s in line with last month.' : ''}` });
    }
  }

  // Travel
  const travThis = monthExpenses.filter(t => t.category === 'travel').reduce((s, t) => s + t.amount, 0);
  const travLast = expenses.filter(t => t.date.startsWith(lastMonth) && t.category === 'travel').reduce((s, t) => s + t.amount, 0);
  if (travThis > 0 && travLast > 0 && travThis > travLast * 1.2) {
    const pct = (((travThis - travLast) / travLast) * 100).toFixed(0);
    cards.push({ type: 'info', icon: '✈️', title: 'Travel Up', text: `Travel expenses increased by ${pct}% this month. (${fmt(travThis)} vs ${fmt(travLast)} last month)` });
  }

  // Savings encouragement
  const totalInc = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExp = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  if (totalInc > 0) {
    const rate = ((totalInc - totalExp) / totalInc * 100).toFixed(1);
    if (parseFloat(rate) >= 20) {
      cards.push({ type: 'good', icon: '🏆', title: 'Great Savings Rate!', text: `You're saving ${rate}% of your income overall. That's excellent financial discipline!` });
    } else if (parseFloat(rate) > 0) {
      cards.push({ type: 'info', icon: '💡', title: 'Savings Opportunity', text: `Your overall savings rate is ${rate}%. Aim for 20%+ for financial security. Try reducing discretionary spending.` });
    } else {
      cards.push({ type: 'bad', icon: '⚠️', title: 'Expenses Exceed Income', text: `Your total expenses exceed your income by ${fmt(totalExp - totalInc)}. Review recurring costs urgently.` });
    }
  }

  // Entertainment
  const entThis = monthExpenses.filter(t => t.category === 'entertainment').reduce((s, t) => s + t.amount, 0);
  if (entThis > 0 && totalMonthExp > 0 && entThis / totalMonthExp > 0.3) {
    cards.push({ type: 'warn', icon: '🎬', title: 'High Entertainment Spend', text: `Entertainment is ${(entThis / totalMonthExp * 100).toFixed(0)}% of your monthly expenses. Consider allocating more to savings.` });
  }

  // Default
  if (cards.length === 0) {
    cards.push({ type: 'info', icon: '📊', title: 'Track More to Get Insights', text: 'Add more transactions to get personalized smart spending insights and tips.' });
  }

  const grid = dom.insightCards();
  grid.innerHTML = '';
  cards.forEach(c => {
    const el = document.createElement('div');
    el.className = 'insight-card';
    el.innerHTML = `
      <div class="insight-icon ${c.type}">${c.icon}</div>
      <div class="insight-body">
        <div class="insight-title">${c.title}</div>
        <div class="insight-text">${c.text}</div>
      </div>
    `;
    grid.appendChild(el);
  });

  // Monthly summary
  updateMonthlySummary();
}

function updateMonthlySummary() {
  const months = getLast6Months();
  const list = dom.monthlySummaryList();
  list.innerHTML = '';

  const allExp = months.map(m => transactions.filter(t => t.type === 'expense' && t.date.startsWith(m.key)).reduce((s, t) => s + t.amount, 0));
  const maxVal = Math.max(...allExp, 1);

  months.forEach((m, i) => {
    const v = allExp[i];
    const row = document.createElement('div');
    row.className = 'month-row';
    row.innerHTML = `
      <div class="month-name">${m.label}</div>
      <div class="month-bar-wrap"><div class="month-bar" style="width:0%" data-width="${(v / maxVal * 100).toFixed(1)}%"></div></div>
      <div class="month-amount">${v > 0 ? fmt(v) : '—'}</div>
    `;
    list.appendChild(row);
  });

  // Trigger bar animations after paint
  requestAnimationFrame(() => {
    list.querySelectorAll('.month-bar').forEach(bar => {
      bar.style.width = bar.dataset.width;
    });
  });
}

// ── CSV Export ────────────────────────────────
function exportCSV() {
  if (transactions.length === 0) { showToast('No transactions to export.', 'warning', 'fa-exclamation'); return; }
  const headers = ['ID', 'Type', 'Amount', 'Category', 'Date', 'Description'];
  const rows = transactions.map(t => [t.id, t.type, t.amount, CATS[t.category]?.label || t.category, t.date, `"${t.description.replace(/"/g, '""')}"`]);
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'flowledger_transactions.csv';
  a.click(); URL.revokeObjectURL(url);
  showToast('Transactions exported as CSV!', 'success', 'fa-file-csv');
}

// ── Refresh All ──────────────────────────────
function refresh() {
  updateCards();
  renderTransactions();
  buildPieChart();
  buildBarChart();
  buildLineChart();
  updateInsights();
  initScrollReveal();
}

// ── Init ─────────────────────────────────────
function startApp() {
  appReady = true;
  // Set today's date as default
  const today = new Date().toISOString().split('T')[0];
  dom.date().value = today;

  setMonthLabel();
  initNavHighlight();
  initScrollReveal();

  // Type toggle
  dom.expenseBtn().addEventListener('click', () => {
    currentType = 'expense';
    dom.expenseBtn().classList.add('active');
    dom.incomeBtn().classList.remove('active');
  });
  dom.incomeBtn().addEventListener('click', () => {
    currentType = 'income';
    dom.incomeBtn().classList.add('active');
    dom.expenseBtn().classList.remove('active');
  });

  // Form submit
  dom.addBtn().addEventListener('click', addTransaction);

  // Theme toggle
  dom.themeToggle().addEventListener('click', toggleTheme);

  // Export
  dom.exportBtn().addEventListener('click', exportCSV);

  // FAB scroll to form
  dom.fab().addEventListener('click', () => {
    document.getElementById('dashboard').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => dom.amount().focus(), 600);
  });

  // Sidebar
  dom.hamburger().addEventListener('click', openSidebar);
  dom.sidebarClose().addEventListener('click', closeSidebar);
  dom.sidebarOverlay().addEventListener('click', closeSidebar);

  // Sidebar links close sidebar on click
  document.querySelectorAll('.sidebar-link').forEach(link => {
    link.addEventListener('click', () => {
      closeSidebar();
    });
  });

  // Filters
  dom.searchInput().addEventListener('input', renderTransactions);
  dom.filterCategory().addEventListener('change', renderTransactions);
  dom.filterType().addEventListener('change', renderTransactions);
  dom.filterMonth().addEventListener('change', renderTransactions);

  // Nav link clicks scroll smoothly
  document.querySelectorAll('.nav-link, .sidebar-link').forEach(link => {
    link.addEventListener('click', e => {
      const section = link.dataset.section;
      if (section) {
        e.preventDefault();
        document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // Enter to submit form
  [dom.amount(), dom.description()].forEach(el => {
    el.addEventListener('keydown', e => { if (e.key === 'Enter') addTransaction(); });
  });
}

function init() {
  initTheme();
  initAuth();
  setTimeout(() => dom.loadingScreen().classList.add('done'), 700);
}

// ── Sample Data ──────────────────────────────
function addSampleData() {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const pm = String(now.getMonth()).padStart(2, '0') || '12';
  const py = now.getMonth() === 0 ? y - 1 : y;

  const samples = [
    { type: 'income',  amount: 75000, category: 'salary',        date: `${y}-${m}-01`, description: 'Monthly salary' },
    { type: 'expense', amount: 4200,  category: 'food',          date: `${y}-${m}-03`, description: 'Grocery shopping' },
    { type: 'expense', amount: 1800,  category: 'food',          date: `${y}-${m}-06`, description: 'Restaurant dinner' },
    { type: 'expense', amount: 2500,  category: 'travel',        date: `${y}-${m}-08`, description: 'Uber rides this week' },
    { type: 'expense', amount: 8000,  category: 'shopping',      date: `${y}-${m}-10`, description: 'Clothing & accessories' },
    { type: 'expense', amount: 3200,  category: 'bills',         date: `${y}-${m}-05`, description: 'Electricity & internet' },
    { type: 'expense', amount: 1500,  category: 'entertainment', date: `${y}-${m}-12`, description: 'Netflix + Spotify' },
    { type: 'expense', amount: 2200,  category: 'health',        date: `${y}-${m}-09`, description: 'Pharmacy & checkup' },
    { type: 'income',  amount: 12000, category: 'freelance',     date: `${y}-${m}-15`, description: 'Web design project' },
    { type: 'expense', amount: 5000,  category: 'education',     date: `${y}-${m}-14`, description: 'Online course subscription' },
    // Last month
    { type: 'income',  amount: 75000, category: 'salary',        date: `${py}-${pm}-01`, description: 'Monthly salary' },
    { type: 'expense', amount: 3500,  category: 'food',          date: `${py}-${pm}-05`, description: 'Grocery run' },
    { type: 'expense', amount: 4500,  category: 'travel',        date: `${py}-${pm}-12`, description: 'Weekend trip expenses' },
    { type: 'expense', amount: 6200,  category: 'shopping',      date: `${py}-${pm}-18`, description: 'Electronics purchase' },
    { type: 'expense', amount: 3000,  category: 'bills',         date: `${py}-${pm}-04`, description: 'Monthly bills' },
    { type: 'income',  amount: 8000,  category: 'freelance',     date: `${py}-${pm}-20`, description: 'Consulting fees' },
  ];

  transactions = samples.map(s => ({ ...s, id: uid(), createdAt: Date.now() }));
  saveData();
}

document.addEventListener('DOMContentLoaded', init);

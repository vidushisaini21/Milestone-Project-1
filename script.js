/**
 * PulseBudget — Income & Expense Tracker
 * Vanilla ES6+ JavaScript implementation with localStorage persistence,
 * form validation, filtering, editing, CSV export, dark mode, and live FX conversion.
 */

(() => {
  'use strict';

  // Storage keys
  const STORAGE_KEYS = {
    TRANSACTIONS: 'pulsebudget_transactions_v1',
    THEME: 'pulsebudget_theme_v1',
    CURRENCY: 'pulsebudget_currency_v1',
  };

  // Category lists grouped by transaction type
  const CATEGORIES = {
    expense: [
      'Food & Dining',
      'Rent & Housing',
      'Transport',
      'Utilities',
      'Entertainment',
      'Shopping',
      'Education',
      'Health',
      'Other',
    ],
    income: [
      'Salary',
      'Freelance',
      'Allowance',
      'Scholarship',
      'Gift',
      'Investments',
      'Other',
    ],
  };

  // Application State
  let transactions = [];
  let exchangeRates = null;
  let selectedCurrency = 'USD';

  // DOM Element References
  const el = {
    html: document.documentElement,
    themeToggle: document.getElementById('theme-toggle'),
    secondaryCurrency: document.getElementById('secondary-currency'),

    totalBalance: document.getElementById('total-balance'),
    convertedBalance: document.getElementById('converted-balance'),
    totalIncome: document.getElementById('total-income'),
    incomeCount: document.getElementById('income-count'),
    totalExpenses: document.getElementById('total-expenses'),
    expenseCount: document.getElementById('expense-count'),

    form: document.getElementById('transaction-form'),
    formHeading: document.getElementById('form-heading'),
    editId: document.getElementById('edit-id'),
    cancelEditBtn: document.getElementById('cancel-edit-btn'),
    submitBtn: document.getElementById('submit-btn'),
    formFeedback: document.getElementById('form-feedback'),

    descInput: document.getElementById('tx-description'),
    amountInput: document.getElementById('tx-amount'),
    typeSelect: document.getElementById('tx-type'),
    categorySelect: document.getElementById('tx-category'),
    dateInput: document.getElementById('tx-date'),

    errors: {
      description: document.getElementById('error-description'),
      amount: document.getElementById('error-amount'),
      type: document.getElementById('error-type'),
      category: document.getElementById('error-category'),
      date: document.getElementById('error-date'),
    },

    breakdownList: document.getElementById('category-breakdown'),
    breakdownTotal: document.getElementById('breakdown-total'),

    filterSearch: document.getElementById('filter-search'),
    filterType: document.getElementById('filter-type'),
    filterCategory: document.getElementById('filter-category'),

    transactionList: document.getElementById('transaction-list'),
    txShowingCount: document.getElementById('tx-showing-count'),
    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptyMessage: document.getElementById('empty-message'),

    exportCsvBtn: document.getElementById('export-csv-btn'),
    clearAllBtn: document.getElementById('clear-all-btn'),
  };

  /* --------------------------------------------------------------------------
     Formatting & Utility Helpers
     -------------------------------------------------------------------------- */

  const formatINR = (amount) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);

  const formatForeignCurrency = (amount, currency) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);

  const formatDisplayDate = (isoDate) => {
    const parsed = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return parsed.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const getTodayISO = () => new Date().toISOString().split('T')[0];

  const generateId = () =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  /* --------------------------------------------------------------------------
     Persistence (localStorage)
     -------------------------------------------------------------------------- */

  const loadTransactions = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const saveTransactions = () => {
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
  };

  /* --------------------------------------------------------------------------
     Theme Management (Dark / Light)
     -------------------------------------------------------------------------- */

  const applyTheme = (theme) => {
    const isDark = theme === 'dark';
    el.html.setAttribute('data-theme', theme);
    el.themeToggle.setAttribute('aria-pressed', String(isDark));
    el.themeToggle.querySelector('.theme-icon').textContent = isDark ? '☀️' : '🌙';
    el.themeToggle.querySelector('.theme-label').textContent = isDark
      ? 'Light Mode'
      : 'Dark Mode';
  };

  const toggleTheme = () => {
    const current = el.html.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    localStorage.setItem(STORAGE_KEYS.THEME, next);
  };

  /* --------------------------------------------------------------------------
     Currency Exchange Rate API (async/await + fetch)
     -------------------------------------------------------------------------- */

  const fetchExchangeRates = async () => {
    try {
      const response = await fetch('https://open.er-api.com/v6/latest/INR');
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (data && data.result === 'success' && data.rates) {
        exchangeRates = data.rates;
      } else {
        throw new Error('Unexpected API payload');
      }
    } catch (error) {
      console.warn('Could not fetch live exchange rates:', error.message);
      exchangeRates = null;
    }
    updateConvertedBalance();
  };

  const getBalanceValue = () =>
    transactions.reduce(
      (acc, { type, amount }) => (type === 'income' ? acc + amount : acc - amount),
      0
    );

  const updateConvertedBalance = () => {
    const balanceINR = getBalanceValue();
    if (selectedCurrency === 'INR') {
      el.convertedBalance.textContent = `${formatINR(balanceINR)} (Base currency: INR)`;
      return;
    }
    if (!exchangeRates || !exchangeRates[selectedCurrency]) {
      el.convertedBalance.textContent = `Live ${selectedCurrency} rate unavailable offline`;
      return;
    }
    const rate = exchangeRates[selectedCurrency];
    const converted = balanceINR * rate;
    el.convertedBalance.textContent = `≈ ${formatForeignCurrency(
      converted,
      selectedCurrency
    )} (1 INR = ${rate.toFixed(4)} ${selectedCurrency})`;
  };

  /* --------------------------------------------------------------------------
     Category Dropdown Population
     -------------------------------------------------------------------------- */

  const populateFormCategories = (type, selectedValue = '') => {
    const list = CATEGORIES[type] || CATEGORIES.expense;
    const optionsHtml = [
      '<option value="">Select category</option>',
      ...list.map((cat) => `<option value="${cat}">${cat}</option>`),
    ].join('');
    el.categorySelect.innerHTML = optionsHtml;

    if (selectedValue && list.includes(selectedValue)) {
      el.categorySelect.value = selectedValue;
    }
  };

  const populateFilterCategories = () => {
    const allCategories = [...new Set([...CATEGORIES.expense, ...CATEGORIES.income])];
    const currentVal = el.filterCategory.value;
    el.filterCategory.innerHTML = [
      '<option value="all">All Categories</option>',
      ...allCategories.map((cat) => `<option value="${cat}">${cat}</option>`),
    ].join('');
    if (allCategories.includes(currentVal)) {
      el.filterCategory.value = currentVal;
    }
  };

  /* --------------------------------------------------------------------------
     Validation
     -------------------------------------------------------------------------- */

  const clearValidationErrors = () => {
    Object.values(el.errors).forEach((errEl) => {
      errEl.textContent = '';
    });
    [
      el.descInput,
      el.amountInput,
      el.typeSelect,
      el.categorySelect,
      el.dateInput,
    ].forEach((input) => input.classList.remove('input-invalid'));
  };

  const setFieldError = (inputEl, errorEl, message) => {
    inputEl.classList.add('input-invalid');
    errorEl.textContent = message;
  };

  const validateForm = ({ description, amount, type, category, date }) => {
    clearValidationErrors();
    let isValid = true;

    if (!description.trim()) {
      setFieldError(el.descInput, el.errors.description, 'Please enter a description.');
      isValid = false;
    }

    const numericAmount = Number(amount);
    if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      setFieldError(
        el.amountInput,
        el.errors.amount,
        'Amount must be a positive number greater than 0.'
      );
      isValid = false;
    }

    if (type !== 'income' && type !== 'expense') {
      setFieldError(el.typeSelect, el.errors.type, 'Please select a valid type.');
      isValid = false;
    }

    if (!category) {
      setFieldError(el.categorySelect, el.errors.category, 'Please choose a category.');
      isValid = false;
    }

    if (!date) {
      setFieldError(el.dateInput, el.errors.date, 'Please select a date.');
      isValid = false;
    }

    return isValid;
  };

  /* --------------------------------------------------------------------------
     Rendering: Summary, Breakdown, & Transaction List
     -------------------------------------------------------------------------- */

  const renderSummary = () => {
    const incomeTxs = transactions.filter(({ type }) => type === 'income');
    const expenseTxs = transactions.filter(({ type }) => type === 'expense');

    const totalIncome = incomeTxs.reduce((sum, { amount }) => sum + amount, 0);
    const totalExpenses = expenseTxs.reduce((sum, { amount }) => sum + amount, 0);
    const balance = totalIncome - totalExpenses;

    el.totalIncome.textContent = formatINR(totalIncome);
    el.totalExpenses.textContent = formatINR(totalExpenses);
    el.totalBalance.textContent = formatINR(balance);

    el.totalBalance.classList.toggle('text-income', balance > 0);
    el.totalBalance.classList.toggle('text-expense', balance < 0);

    el.incomeCount.textContent = `${incomeTxs.length} ${
      incomeTxs.length === 1 ? 'entry' : 'entries'
    }`;
    el.expenseCount.textContent = `${expenseTxs.length} ${
      expenseTxs.length === 1 ? 'entry' : 'entries'
    }`;

    updateConvertedBalance();
  };

  const renderCategoryBreakdown = () => {
    const expenseTxs = transactions.filter(({ type }) => type === 'expense');
    const totalExpenses = expenseTxs.reduce((sum, { amount }) => sum + amount, 0);
    el.breakdownTotal.textContent = formatINR(totalExpenses);

    if (expenseTxs.length === 0 || totalExpenses === 0) {
      el.breakdownList.innerHTML =
        '<p class="empty-hint">Add expense entries to see category proportions.</p>';
      return;
    }

    // Group expenses by category
    const totalsByCategory = expenseTxs.reduce((acc, { category, amount }) => {
      acc[category] = (acc[category] || 0) + amount;
      return acc;
    }, {});

    const sortedCategories = Object.entries(totalsByCategory).sort(
      ([, a], [, b]) => b - a
    );

    el.breakdownList.innerHTML = sortedCategories
      .map(([category, amount]) => {
        const percentage = ((amount / totalExpenses) * 100).toFixed(1);
        return `
          <div class="breakdown-item">
            <div class="breakdown-meta">
              <span class="breakdown-name">${escapeHtml(category)}</span>
              <span class="breakdown-amount">${formatINR(amount)} (${percentage}%)</span>
            </div>
            <div class="progress-track" role="progressbar" aria-valuenow="${percentage}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(category)} expense share">
              <div class="progress-fill" style="width: ${percentage}%"></div>
            </div>
          </div>
        `;
      })
      .join('');
  };

  const getFilteredTransactions = () => {
    const query = el.filterSearch.value.trim().toLowerCase();
    const typeFilter = el.filterType.value;
    const categoryFilter = el.filterCategory.value;

    return transactions
      .filter(({ description, type, category }) => {
        const matchesQuery = !query || description.toLowerCase().includes(query);
        const matchesType = typeFilter === 'all' || type === typeFilter;
        const matchesCategory = categoryFilter === 'all' || category === categoryFilter;
        return matchesQuery && matchesType && matchesCategory;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  };

  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const renderTransactions = () => {
    const filtered = getFilteredTransactions();
    const totalCount = transactions.length;

    el.txShowingCount.textContent =
      filtered.length === totalCount
        ? `${totalCount} ${totalCount === 1 ? 'transaction' : 'transactions'}`
        : `Showing ${filtered.length} of ${totalCount} transactions`;

    if (filtered.length === 0) {
      el.transactionList.innerHTML = '';
      el.emptyState.classList.remove('hidden');

      if (totalCount === 0) {
        el.emptyTitle.textContent = 'No transactions yet';
        el.emptyMessage.textContent =
          'Start by adding your first income or expense on the left to see your balance and spending breakdown.';
      } else {
        el.emptyTitle.textContent = 'No matching transactions';
        el.emptyMessage.textContent =
          'Try clearing or adjusting your search and filter criteria.';
      }
      return;
    }

    el.emptyState.classList.add('hidden');
    el.transactionList.innerHTML = filtered
      .map(({ id, description, amount, type, category, date }) => {
        const isIncome = type === 'income';
        const sign = isIncome ? '+' : '−';
        const amountClass = isIncome ? 'text-income' : 'text-expense';
        const itemClass = isIncome ? 'is-income' : 'is-expense';

        return `
          <li class="transaction-item ${itemClass}" data-id="${escapeHtml(id)}">
            <div class="tx-main">
              <span class="tx-title">${escapeHtml(description)}</span>
              <div class="tx-meta">
                <span class="tx-category-pill">${escapeHtml(category)}</span>
                <span>${formatDisplayDate(date)}</span>
              </div>
            </div>
            <div class="tx-right">
              <span class="tx-amount ${amountClass}">${sign}${formatINR(amount)}</span>
              <div class="tx-actions">
                <button type="button" class="icon-btn edit-btn" data-action="edit" data-id="${escapeHtml(id)}" aria-label="Edit ${escapeHtml(description)}">
                  Edit
                </button>
                <button type="button" class="icon-btn delete-btn" data-action="delete" data-id="${escapeHtml(id)}" aria-label="Delete ${escapeHtml(description)}">
                  Delete
                </button>
              </div>
            </div>
          </li>
        `;
      })
      .join('');
  };

  const renderApp = () => {
    renderSummary();
    renderCategoryBreakdown();
    renderTransactions();
  };

  /* --------------------------------------------------------------------------
     CRUD Actions
     -------------------------------------------------------------------------- */

  const resetFormMode = () => {
    el.form.reset();
    el.editId.value = '';
    el.typeSelect.value = 'expense';
    populateFormCategories('expense');
    el.dateInput.value = getTodayISO();
    el.formHeading.textContent = 'Add Transaction';
    el.submitBtn.textContent = 'Add Transaction';
    el.cancelEditBtn.classList.add('hidden');
    clearValidationErrors();
  };

  const showFeedback = (message) => {
    el.formFeedback.textContent = message;
    setTimeout(() => {
      if (el.formFeedback.textContent === message) {
        el.formFeedback.textContent = '';
      }
    }, 3000);
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();

    const formData = {
      description: el.descInput.value,
      amount: el.amountInput.value,
      type: el.typeSelect.value,
      category: el.categorySelect.value,
      date: el.dateInput.value,
    };

    if (!validateForm(formData)) {
      return;
    }

    const editingId = el.editId.value;
    const cleanEntry = {
      id: editingId || generateId(),
      description: formData.description.trim(),
      amount: Number(Number(formData.amount).toFixed(2)),
      type: formData.type,
      category: formData.category,
      date: formData.date,
    };

    if (editingId) {
      transactions = transactions.map((tx) => (tx.id === editingId ? cleanEntry : tx));
      showFeedback('Transaction updated.');
    } else {
      transactions = [cleanEntry, ...transactions];
      showFeedback('Transaction added.');
    }

    saveTransactions();
    resetFormMode();
    renderApp();
  };

  const startEditingTransaction = (id) => {
    const target = transactions.find((tx) => tx.id === id);
    if (!target) return;

    el.editId.value = target.id;
    el.descInput.value = target.description;
    el.amountInput.value = target.amount;
    el.typeSelect.value = target.type;
    populateFormCategories(target.type, target.category);
    el.dateInput.value = target.date;

    el.formHeading.textContent = 'Edit Transaction';
    el.submitBtn.textContent = 'Save Changes';
    el.cancelEditBtn.classList.remove('hidden');
    clearValidationErrors();
    el.descInput.focus();
  };

  const deleteTransaction = (id) => {
    transactions = transactions.filter((tx) => tx.id !== id);
    if (el.editId.value === id) {
      resetFormMode();
    }
    saveTransactions();
    renderApp();
  };

  const clearAllTransactions = () => {
    if (transactions.length === 0) return;
    const confirmed = window.confirm(
      'Are you sure you want to delete all transactions? This cannot be undone.'
    );
    if (!confirmed) return;

    transactions = [];
    saveTransactions();
    resetFormMode();
    renderApp();
  };

  /* --------------------------------------------------------------------------
     CSV Export
     -------------------------------------------------------------------------- */

  const exportToCsv = () => {
    if (transactions.length === 0) {
      window.alert('There are no transactions to export yet.');
      return;
    }

    const escapeCsvField = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const headers = ['Date', 'Description', 'Type', 'Category', 'Amount (INR)'];
    const rows = transactions.map(({ date, description, type, category, amount }) =>
      [date, description, type, category, amount.toFixed(2)]
        .map(escapeCsvField)
        .join(',')
    );

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `pulsebudget-transactions-${getTodayISO()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  /* --------------------------------------------------------------------------
     Event Listeners & Initialization
     -------------------------------------------------------------------------- */

  const bindEvents = () => {
    el.themeToggle.addEventListener('click', toggleTheme);

    el.secondaryCurrency.addEventListener('change', (e) => {
      selectedCurrency = e.target.value;
      localStorage.setItem(STORAGE_KEYS.CURRENCY, selectedCurrency);
      updateConvertedBalance();
    });

    el.typeSelect.addEventListener('change', (e) => {
      populateFormCategories(e.target.value);
    });

    el.form.addEventListener('submit', handleFormSubmit);
    el.cancelEditBtn.addEventListener('click', resetFormMode);

    // Event delegation for Edit and Delete buttons
    el.transactionList.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const { action, id } = btn.dataset;
      if (action === 'delete') deleteTransaction(id);
      if (action === 'edit') startEditingTransaction(id);
    });

    el.filterSearch.addEventListener('input', renderTransactions);
    el.filterType.addEventListener('change', renderTransactions);
    el.filterCategory.addEventListener('change', renderTransactions);

    el.exportCsvBtn.addEventListener('click', exportToCsv);
    el.clearAllBtn.addEventListener('click', clearAllTransactions);
  };

  const init = () => {
    // Restore theme
    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
    applyTheme(savedTheme);

    // Restore currency
    const savedCurrency = localStorage.getItem(STORAGE_KEYS.CURRENCY) || 'USD';
    selectedCurrency = savedCurrency;
    el.secondaryCurrency.value = savedCurrency;

    // Load data & prepare UI
    transactions = loadTransactions();
    populateFormCategories('expense');
    populateFilterCategories();
    el.dateInput.value = getTodayISO();

    bindEvents();
    renderApp();
    fetchExchangeRates();
  };

  document.addEventListener('DOMContentLoaded', init);
})();

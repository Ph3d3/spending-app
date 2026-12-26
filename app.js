import {
  MONTHS_IT,
  INCOME_CATEGORIES,
  INVESTMENT_CATEGORIES,
  DEFAULT_EXPENSE_CATEGORIES,
  createDemoTransactions,
  loadState,
  saveState,
  formatEUR,
  formatEURCompact,
  formatDateIT
} from './data.js';
import { suggestCategory, runReceiptOCR } from './ocr.js';
import {
  SUPABASE_SETUP_SQL,
  loadSyncConfig,
  saveSyncConfig,
  loadAuthSession,
  signInWithEmail,
  signOut,
  isSyncConfigured,
  pullFromSupabase,
  pushToSupabase
} from './sync.js';

let state = loadState();
let selectedYear = 2026;
let selectedMonth = 11; // 0-indexed (11 = DICEMBRE)
let activeView = 'dashboard';
let activeTxType = 'expense';
let txSortCol = 'date';
let txSortDir = 'desc';
let modalType = 'expense';
let suggestedCatName = null;
let chartInstance = null;
let categoryPieInstance = null;
let budgetBarInstance = null;

// DOM Helpers
const $ = (id) => document.getElementById(id);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 2800);
}

function getYearTransactions(type = null) {
  return state.transactions.filter((t) => {
    const y = parseInt((t.date || '').slice(0, 4), 10);
    if (y !== selectedYear) return false;
    if (type && t.type !== type) return false;
    return true;
  });
}

function getMonthIndex(isoDate) {
  if (!isoDate || isoDate.length < 7) return -1;
  return parseInt(isoDate.slice(5, 7), 10) - 1;
}

// Navigation & View Switching
function switchView(viewName) {
  activeView = viewName;
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${viewName}`));
  $$('.nav-btn, .mob-nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  renderAll();
}

function initNavigation() {
  $$('.nav-btn, .mob-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  // Mobile dashboard subtabs
  $$('.subtab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.dashTab;
      $$('.subtab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      $$('.dash-col').forEach((col) => {
        col.classList.toggle('active-panel', col.dataset.dashPanel === target);
      });
    });
  });

  $('yearSelect').addEventListener('change', (e) => {
    selectedYear = parseInt(e.target.value, 10);
    $('headerYearBadge').textContent = selectedYear;
    $$('.js-year-label').forEach((el) => (el.textContent = selectedYear));
    renderAll();
  });

  // Populate month selects
  const dashMonthSelect = $('dashMonthSelect');
  const txMonthFilter = $('txMonthFilter');
  MONTHS_IT.forEach((m, idx) => {
    const opt1 = new Option(m, idx);
    dashMonthSelect.add(opt1);
    const opt2 = new Option(m, idx);
    txMonthFilter.add(opt2);
  });
  dashMonthSelect.value = selectedMonth;
  dashMonthSelect.addEventListener('change', (e) => {
    selectedMonth = parseInt(e.target.value, 10);
    renderDashboardLeft();
    renderBilancioTable();
  });

  $('btnEditBudgetsFromDash').addEventListener('click', () => switchView('categories'));
}

// Render Dashboard Left Column (Monthly Expenses, Income, Investments)
function renderMonthlyCard(type, tbodyId, totalId, emptyId, rgbaRgb) {
  const items = getYearTransactions(type)
    .filter((t) => getMonthIndex(t.date) === selectedMonth)
    .sort((a, b) => a.date.localeCompare(b.date));

  const total = items.reduce((s, t) => s + Number(t.amount || 0), 0);
  $(totalId).textContent = formatEUR(total);

  const tbody = $(tbodyId);
  const emptyEl = $(emptyId);
  tbody.innerHTML = '';

  if (items.length === 0) {
    emptyEl.classList.remove('hidden');
    return total;
  }
  emptyEl.classList.add('hidden');

  const maxAmt = Math.max(...items.map((e) => Number(e.amount || 0)), 1);
  items.forEach((tx) => {
    const tr = document.createElement('tr');
    const ratio = Math.min(1, Number(tx.amount || 0) / maxAmt);
    const alpha = (0.04 + ratio * 0.24).toFixed(2);
    tr.innerHTML = `
      <td class="desc-cell" title="${escapeHtml(tx.description)}">${escapeHtml(tx.description)}</td>
      <td class="num" style="background: rgba(${rgbaRgb}, ${alpha}); font-weight: 600;">${formatEUR(tx.amount)}</td>
      <td class="num">${formatDateIT(tx.date)}</td>
    `;
    tr.addEventListener('click', () => openTxModal(type, tx));
    tbody.appendChild(tr);
  });
  return total;
}

function renderDashboardLeft() {
  const expTotal = renderMonthlyCard('expense', 'dashMonthTbody', 'dashMonthTotal', 'dashMonthEmpty', '220, 38, 38');
  $('mobMonthName').textContent = MONTHS_IT[selectedMonth].slice(0, 3);
  $('mobMonthTotal').textContent = formatEURCompact(expTotal);

  renderMonthlyCard('income', 'dashMonthIncomeTbody', 'dashMonthIncomeTotal', 'dashMonthIncomeEmpty', '34, 197, 94');
  renderMonthlyCard('investment', 'dashMonthInvestTbody', 'dashMonthInvestTotal', 'dashMonthInvestEmpty', '167, 139, 250');
}

// Render Dashboard Center (Bilancio Table + Chart)
function computeMonthlySummary() {
  const yearTx = getYearTransactions();
  const months = MONTHS_IT.map((name, idx) => ({
    idx,
    name,
    expense: 0,
    income: 0,
    investment: 0
  }));

  yearTx.forEach((tx) => {
    const mIdx = getMonthIndex(tx.date);
    if (mIdx < 0 || mIdx > 11) return;
    const amt = Number(tx.amount || 0);
    if (tx.type === 'expense') months[mIdx].expense += amt;
    else if (tx.type === 'income') months[mIdx].income += amt;
    else if (tx.type === 'investment') months[mIdx].investment += amt;
  });

  const sumExpense = months.reduce((s, m) => s + m.expense, 0);
  const sumIncome = months.reduce((s, m) => s + m.income, 0);
  const sumInvest = months.reduce((s, m) => s + m.investment, 0);
  const activeMonthsExp = months.filter((m) => m.expense > 0).length || 1;
  const activeMonthsInc = months.filter((m) => m.income > 0).length || 1;
  const activeMonthsInv = months.filter((m) => m.investment > 0).length || 1;

  return {
    months,
    sumExpense,
    sumIncome,
    sumInvest,
    sumDelta: sumIncome - sumExpense,
    avgExpense: sumExpense / activeMonthsExp,
    avgIncome: sumIncome / activeMonthsInc,
    avgInvest: sumInvest / activeMonthsInv
  };
}

function renderBilancioTable() {
  const summary = computeMonthlySummary();
  const tbody = $('bilancioTbody');
  tbody.innerHTML = '';

  const totalPct = summary.sumIncome > 0 ? Math.round((summary.sumExpense / summary.sumIncome) * 100) : 0;
  $('dashPercentBadge').textContent = `Spese/Entrate: ${totalPct}%`;
  $('mobYearIncome').textContent = formatEURCompact(summary.sumIncome);
  $('mobYearDelta').textContent = formatEURCompact(summary.sumDelta);

  // Somma Row
  const sumTr = document.createElement('tr');
  sumTr.className = 'summary-row';
  sumTr.innerHTML = `
    <td>Somma</td>
    <td class="num">${formatEURCompact(summary.sumExpense)}</td>
    <td class="num">${formatEURCompact(summary.sumIncome)}</td>
    <td class="num">${formatEURCompact(summary.sumInvest)}</td>
    <td class="num ${summary.sumDelta >= 0 ? 'delta-pos' : 'delta-neg'}">${formatEURCompact(summary.sumDelta)}</td>
    <td class="num">${totalPct}%</td>
  `;
  tbody.appendChild(sumTr);

  // Media Row
  const avgDelta = summary.avgIncome - summary.avgExpense;
  const avgPct = summary.avgIncome > 0 ? ((summary.avgExpense / summary.avgIncome) * 100).toFixed(1) : '0.0';
  const avgTr = document.createElement('tr');
  avgTr.className = 'summary-row';
  avgTr.innerHTML = `
    <td>Media</td>
    <td class="num">${formatEURCompact(summary.avgExpense)}</td>
    <td class="num">${formatEURCompact(summary.avgIncome)}</td>
    <td class="num">${formatEURCompact(summary.avgInvest)}</td>
    <td class="num ${avgDelta >= 0 ? 'delta-pos' : 'delta-neg'}">${formatEURCompact(avgDelta)}</td>
    <td class="num">${avgPct}%</td>
  `;
  tbody.appendChild(avgTr);

  // 12 Month Rows
  const maxExp = Math.max(...summary.months.map((m) => m.expense), 1);
  const maxInc = Math.max(...summary.months.map((m) => m.income), 1);

  summary.months.forEach((m) => {
    const delta = m.income - m.expense;
    const pct = m.income > 0 ? Math.round((m.expense / m.income) * 100) : 0;
    const expAlpha = m.expense > 0 ? (0.06 + (m.expense / maxExp) * 0.25).toFixed(2) : 0;
    const incAlpha = m.income > 0 ? (0.06 + (m.income / maxInc) * 0.22).toFixed(2) : 0;

    const tr = document.createElement('tr');
    tr.className = `month-row ${m.idx === selectedMonth ? 'selected-month' : ''}`;
    tr.innerHTML = `
      <td>${m.name}</td>
      <td class="num" style="background: rgba(220,38,38,${expAlpha})">${formatEURCompact(m.expense)}</td>
      <td class="num" style="background: rgba(22,163,74,${incAlpha})">${formatEURCompact(m.income)}</td>
      <td class="num">${formatEURCompact(m.investment)}</td>
      <td class="num ${delta >= 0 ? 'delta-pos' : 'delta-neg'}">${formatEURCompact(delta)}</td>
      <td class="num">${pct}%</td>
    `;
    tr.addEventListener('click', () => {
      selectedMonth = m.idx;
      $('dashMonthSelect').value = selectedMonth;
      renderDashboardLeft();
      renderBilancioTable();
    });
    tbody.appendChild(tr);
  });

  renderChart(summary);
  renderCategoryPieChart();
}

const PIE_COLORS = [
  '#3b82f6', '#f87171', '#4ade80', '#fbbf24', '#a78bfa',
  '#2dd4bf', '#fb923c', '#f472b6', '#38bdf8', '#a3e635',
  '#e879f9', '#facc15', '#60a5fa', '#34d399', '#c084fc',
  '#fb7185', '#22d3ee', '#94a3b8', '#f59e0b'
];

function renderCategoryPieChart() {
  const ctx = $('categoryPieChart');
  if (!ctx || typeof window.Chart === 'undefined') return;

  const expenses = getYearTransactions('expense');
  const totalsByCat = {};
  let grandTotal = 0;
  expenses.forEach((tx) => {
    const cat = tx.category || 'altro';
    const amt = Number(tx.amount || 0);
    totalsByCat[cat] = (totalsByCat[cat] || 0) + amt;
    grandTotal += amt;
  });

  $('catPieTotalNote').textContent = `Totale: ${formatEUR(grandTotal)}`;

  const entries = Object.entries(totalsByCat)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);

  if (categoryPieInstance) {
    categoryPieInstance.destroy();
  }

  categoryPieInstance = new window.Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: entries.map(([cat]) => cat),
      datasets: [
        {
          data: entries.map(([, val]) => Math.round(val * 100) / 100),
          backgroundColor: entries.map((_, i) => PIE_COLORS[i % PIE_COLORS.length]),
          borderColor: '#111827',
          borderWidth: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '52%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: '#cbd5e1',
            boxWidth: 11,
            padding: 10,
            font: { size: 11 }
          }
        },
        tooltip: {
          callbacks: {
            label: (c) => {
              const val = Number(c.parsed || 0);
              const pct = grandTotal > 0 ? ((val / grandTotal) * 100).toFixed(1) : '0.0';
              return ` ${c.label}: ${formatEUR(val)} (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

function renderChart(summary) {
  const ctx = $('speseEntrateChart');
  if (!ctx || typeof window.Chart === 'undefined') return;

  const labels = MONTHS_IT.map((m) => m.slice(0, 3));
  const expData = summary.months.map((m) => Math.round(m.expense * 100) / 100);
  const incData = summary.months.map((m) => Math.round(m.income * 100) / 100);
  const avgExpLine = new Array(12).fill(Math.round(summary.avgExpense * 100) / 100);
  const avgIncLine = new Array(12).fill(Math.round(summary.avgIncome * 100) / 100);

  if (chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = new window.Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Spese',
          data: expData,
          borderColor: '#f87171',
          backgroundColor: '#f87171',
          pointStyle: 'triangle',
          pointRadius: 5,
          borderWidth: 2.2,
          tension: 0.15
        },
        {
          label: 'Entrate',
          data: incData,
          borderColor: '#4ade80',
          backgroundColor: '#4ade80',
          pointStyle: 'circle',
          pointRadius: 4.5,
          borderWidth: 2.2,
          tension: 0.15
        },
        {
          label: 'Media Spese',
          data: avgExpLine,
          borderColor: 'rgba(248, 113, 113, 0.45)',
          borderDash: [6, 5],
          borderWidth: 1.5,
          pointRadius: 0
        },
        {
          label: 'Media Entrate',
          data: avgIncLine,
          borderColor: 'rgba(74, 222, 128, 0.45)',
          borderDash: [6, 5],
          borderWidth: 1.5,
          pointRadius: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          labels: { usePointStyle: true, boxWidth: 8, color: '#cbd5e1', font: { size: 11 } }
        },
        tooltip: {
          callbacks: {
            label: (c) => `${c.dataset.label}: ${formatEUR(c.parsed.y)}`
          }
        }
      },
      scales: {
        x: {
          ticks: { color: '#94a3b8' },
          grid: { color: 'rgba(148, 163, 184, 0.1)' }
        },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(148, 163, 184, 0.1)' },
          ticks: {
            color: '#94a3b8',
            callback: (v) => '€ ' + v.toLocaleString('it-IT')
          }
        }
      }
    }
  });
}

// Render Dashboard Right Column (Budget & Monitoraggio)
function renderBudgetAndMonitoring() {
  const expenses = getYearTransactions('expense');
  const spentByCategory = {};
  expenses.forEach((tx) => {
    spentByCategory[tx.category] = (spentByCategory[tx.category] || 0) + Number(tx.amount || 0);
  });

  // BUDGET
  const budgetCats = state.categories.filter((c) => c.tracking === 'budget');
  const budgetTbody = $('budgetTbody');
  const budgetTfoot = $('budgetTfoot');
  budgetTbody.innerHTML = '';

  let totalPlanned = 0;
  let totalActual = 0;

  budgetCats.forEach((cat) => {
    const planned = Number(cat.budget || 0);
    const actual = spentByCategory[cat.name] || 0;
    const remaining = planned - actual;
    const pctRem = planned > 0 ? Math.round((remaining / planned) * 100) : 0;

    totalPlanned += planned;
    totalActual += actual;

    const isOver = remaining < 0;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <span class="budget-cat-name">${escapeHtml(cat.name)}</span>
        ${cat.note ? `<span class="budget-note">${escapeHtml(cat.note)}</span>` : ''}
      </td>
      <td class="num">${formatEURCompact(planned)}</td>
      <td class="num">${formatEURCompact(actual)}</td>
      <td class="num ${isOver ? 'over-budget' : 'under-budget'}">
        ${formatEURCompact(remaining)}
        <span class="budget-note" style="color: inherit">${pctRem}%</span>
      </td>
    `;
    tr.title = 'Clicca per filtrare i movimenti di questa categoria';
    tr.addEventListener('click', () => {
      activeTxType = 'expense';
      $('txCategoryFilter').value = cat.name;
      switchView('transactions');
    });
    budgetTbody.appendChild(tr);
  });

  const totalRem = totalPlanned - totalActual;
  const totalUsedPct = totalPlanned > 0 ? Math.round((totalActual / totalPlanned) * 100) : 0;
  budgetTfoot.innerHTML = `
    <tr>
      <td>TOTALE</td>
      <td class="num">${formatEURCompact(totalPlanned)}</td>
      <td class="num">${formatEURCompact(totalActual)}</td>
      <td class="num ${totalRem < 0 ? 'delta-neg' : 'delta-pos'}">
        ${formatEURCompact(totalRem)}
        <span class="budget-note">${totalUsedPct}% speso</span>
      </td>
    </tr>
  `;

  // MONITORAGGIO
  const monCats = state.categories.filter((c) => c.tracking === 'monitoring');
  const monTbody = $('monitoringTbody');
  monTbody.innerHTML = '';
  monCats.forEach((cat) => {
    const actual = spentByCategory[cat.name] || 0;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="budget-cat-name">${escapeHtml(cat.name)}</span></td>
      <td class="num" style="font-weight: 600;">${formatEURCompact(actual)}</td>
    `;
    tr.addEventListener('click', () => {
      activeTxType = 'expense';
      $('txCategoryFilter').value = cat.name;
      switchView('transactions');
    });
    monTbody.appendChild(tr);
  });

  renderBudgetBarChart(budgetCats, spentByCategory);
}

function renderBudgetBarChart(budgetCats, spentByCategory) {
  const ctx = $('budgetBarChart');
  if (!ctx || typeof window.Chart === 'undefined') return;

  const labels = budgetCats.map((c) => c.name.toUpperCase());
  const pctValues = budgetCats.map((c) => {
    const planned = Number(c.budget || 0);
    const actual = spentByCategory[c.name] || 0;
    return planned > 0 ? Math.round((actual / planned) * 100) : 0;
  });

  const barColors = pctValues.map((pct) => {
    if (pct > 100) return '#f87171';
    if (pct >= 80) return '#fbbf24';
    return '#4ade80';
  });

  if (budgetBarInstance) {
    budgetBarInstance.destroy();
  }

  budgetBarInstance = new window.Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: '% Budget Utilizzato',
          data: pctValues,
          backgroundColor: barColors,
          borderRadius: 6,
          barThickness: 16
        }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (c) => {
              const cat = budgetCats[c.dataIndex];
              const actual = spentByCategory[cat.name] || 0;
              const planned = Number(cat.budget || 0);
              return ` ${c.parsed.x}% (${formatEURCompact(actual)} / ${formatEURCompact(planned)})`;
            }
          }
        }
      },
      scales: {
        x: {
          beginAtZero: true,
          suggestedMax: 120,
          grid: { color: 'rgba(148, 163, 184, 0.12)' },
          ticks: {
            color: '#94a3b8',
            callback: (v) => `${v}%`
          }
        },
        y: {
          grid: { display: false },
          ticks: {
            color: '#cbd5e1',
            font: { size: 10, weight: '600' }
          }
        }
      }
    }
  });
}

// Render Transactions View (Spese / Entrate / Investimenti)
function populateTransactionCategoryFilter() {
  const sel = $('txCategoryFilter');
  const prev = sel.value;
  sel.innerHTML = '<option value="all">Tutte le categorie</option>';

  const list =
    activeTxType === 'expense'
      ? state.categories.map((c) => c.name)
      : activeTxType === 'income'
      ? INCOME_CATEGORIES
      : INVESTMENT_CATEGORIES;

  list.forEach((name) => sel.add(new Option(name, name)));
  if (list.includes(prev)) sel.value = prev;
  else sel.value = 'all';
}

function renderTransactionsView() {
  $$('.tx-tab').forEach((t) => t.classList.toggle('active', t.dataset.txType === activeTxType));
  populateTransactionCategoryFilter();

  const search = ($('txSearch').value || '').toLowerCase().trim();
  const monthFilter = $('txMonthFilter').value;
  const catFilter = $('txCategoryFilter').value;
  const splitFilter = $('txSplitFilter').value;
  const reimbFilter = $('txReimbFilter').value;

  const filtered = getYearTransactions(activeTxType)
    .filter((tx) => {
      if (search && !(tx.description || '').toLowerCase().includes(search)) return false;
      if (monthFilter !== 'all' && getMonthIndex(tx.date) !== parseInt(monthFilter, 10)) return false;
      if (catFilter !== 'all' && tx.category !== catFilter) return false;
      if (splitFilter !== 'all' && (tx.split || 'NO') !== splitFilter) return false;
      if (reimbFilter !== 'all') {
        const normReimb = tx.split === 'SI' ? (tx.reimbursed === 'SI' ? 'SI' : 'NO') : '—';
        if (normReimb !== reimbFilter) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dir = txSortDir === 'asc' ? 1 : -1;
      if (txSortCol === 'amount') return (Number(a.amount) - Number(b.amount)) * dir;
      if (txSortCol === 'id') return ((a.id || 0) - (b.id || 0)) * dir;
      if (txSortCol === 'month') return (getMonthIndex(a.date) - getMonthIndex(b.date)) * dir;
      if (txSortCol === 'description') return (a.description || '').localeCompare(b.description || '') * dir;
      if (txSortCol === 'category') return (a.category || '').localeCompare(b.category || '') * dir;
      if (txSortCol === 'split') return (a.split || 'NO').localeCompare(b.split || 'NO') * dir;
      if (txSortCol === 'reimbursed') {
        const ra = a.split === 'SI' ? (a.reimbursed === 'SI' ? 'SI' : 'NO') : '—';
        const rb = b.split === 'SI' ? (b.reimbursed === 'SI' ? 'SI' : 'NO') : '—';
        return ra.localeCompare(rb) * dir;
      }
      return ((a.date || '').localeCompare(b.date || '') || (a.id - b.id)) * dir;
    });

  // Update header sort indicators
  $$('.tx-table th.sortable').forEach((th) => {
    const ind = th.querySelector('.sort-ind');
    if (ind) ind.textContent = th.dataset.sort === txSortCol ? (txSortDir === 'asc' ? '▲' : '▼') : '';
  });

  $('txCount').textContent = filtered.length;
  const sum = filtered.reduce((s, t) => s + Number(t.amount || 0), 0);
  $('txFilteredTotal').textContent = formatEUR(sum);

  const table = document.querySelector('.tx-table');
  table.className = `tx-table type-${activeTxType}`;

  const tbody = $('txTbody');
  const mobList = $('txMobileList');
  const emptyEl = $('txEmpty');
  tbody.innerHTML = '';
  mobList.innerHTML = '';

  if (filtered.length === 0) {
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  filtered.forEach((tx, idx) => {
    const mNum = getMonthIndex(tx.date) + 1;
    const isSplit = tx.split === 'SI';
    const isReimb = isSplit && tx.reimbursed === 'SI';

    const splitBtnHtml = `<button type="button" class="inline-pill-btn js-toggle-split ${isSplit ? 'pill-si' : 'pill-no'}" title="Clicca per cambiare Da dividere">${isSplit ? 'SI' : 'NO'}</button>`;
    const reimbHtml = isSplit
      ? `<button type="button" class="inline-pill-btn js-toggle-reimb ${isReimb ? 'pill-reimb-si' : 'pill-reimb-no'}" title="Clicca per cambiare Rimborsato">${isReimb ? 'SI' : 'NO'}</button>`
      : `<span class="pill-dash" title="Non da dividere">—</span>`;

    // Desktop row
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td>${escapeHtml(tx.description)}</td>
      <td class="num" style="font-weight:700">${formatEUR(tx.amount)}</td>
      <td>${formatDateIT(tx.date)}</td>
      <td><span class="cat-badge">${escapeHtml(tx.category || '-')}</span></td>
      <td>${tx.type === 'expense' ? splitBtnHtml : '<span class="pill-dash">—</span>'}</td>
      <td>${tx.type === 'expense' ? reimbHtml : '<span class="pill-dash">—</span>'}</td>
      <td class="num">${mNum}</td>
      <td class="num">
        <button class="btn-link js-edit">Modifica</button>
        <button class="btn-link js-del" style="color:var(--expense); margin-left:8px;">Elimina</button>
      </td>
    `;
    const splitBtn = tr.querySelector('.js-toggle-split');
    if (splitBtn) splitBtn.addEventListener('click', () => toggleTransactionSplit(tx.id));
    const reimbBtn = tr.querySelector('.js-toggle-reimb');
    if (reimbBtn) reimbBtn.addEventListener('click', () => toggleTransactionReimbursed(tx.id));
    tr.querySelector('.js-edit').addEventListener('click', () => openTxModal(tx.type, tx));
    tr.querySelector('.js-del').addEventListener('click', () => deleteTransaction(tx.id));
    tbody.appendChild(tr);

    // Mobile card
    const card = document.createElement('div');
    card.className = 'tx-card-mob';
    card.innerHTML = `
      <div class="tx-card-mob-left">
        <div class="tx-card-mob-title">${escapeHtml(tx.description)}</div>
        <div class="tx-card-mob-meta">
          <span>${formatDateIT(tx.date)}</span>
          <span class="cat-badge">${escapeHtml(tx.category || '-')}</span>
          ${tx.type === 'expense' ? splitBtnHtml : ''}
          ${tx.type === 'expense' && isSplit ? reimbHtml : ''}
        </div>
      </div>
      <div class="tx-card-mob-right">
        <div class="tx-card-mob-amount">${formatEUR(tx.amount)}</div>
        <div>
          <button class="btn-link js-edit">Modifica</button>
          <button class="btn-link js-del" style="color:var(--expense); margin-left:6px;">✕</button>
        </div>
      </div>
    `;
    const mobSplitBtn = card.querySelector('.js-toggle-split');
    if (mobSplitBtn) mobSplitBtn.addEventListener('click', () => toggleTransactionSplit(tx.id));
    const mobReimbBtn = card.querySelector('.js-toggle-reimb');
    if (mobReimbBtn) mobReimbBtn.addEventListener('click', () => toggleTransactionReimbursed(tx.id));
    card.querySelector('.js-edit').addEventListener('click', () => openTxModal(tx.type, tx));
    card.querySelector('.js-del').addEventListener('click', () => deleteTransaction(tx.id));
    mobList.appendChild(card);
  });
}

let lastInlineToggleAt = 0;

function toggleTransactionSplit(id) {
  const now = Date.now();
  if (now - lastInlineToggleAt < 250) return;
  lastInlineToggleAt = now;

  const tx = state.transactions.find((t) => t.id === id);
  if (!tx) return;
  if (tx.split === 'SI') {
    tx.split = 'NO';
    tx.reimbursed = '—';
  } else {
    tx.split = 'SI';
    if (tx.reimbursed !== 'SI') tx.reimbursed = 'NO';
  }
  saveState(state);
  syncPushBackground();
  renderTransactionsView();
}

function toggleTransactionReimbursed(id) {
  const now = Date.now();
  if (now - lastInlineToggleAt < 250) return;
  lastInlineToggleAt = now;

  const tx = state.transactions.find((t) => t.id === id);
  if (!tx || tx.split !== 'SI') return;
  tx.reimbursed = tx.reimbursed === 'SI' ? 'NO' : 'SI';
  saveState(state);
  syncPushBackground();
  renderTransactionsView();
}

function deleteTransaction(id) {
  if (!confirm('Eliminare questo movimento?')) return;
  state.transactions = state.transactions.filter((t) => t.id !== id);
  saveState(state);
  syncPushBackground();
  renderAll();
  showToast('Movimento eliminato');
}

// Render Categories & Budget View
function renderCategoriesView() {
  $('catCount').textContent = state.categories.length;
  const container = $('categoriesList');
  container.innerHTML = '';

  state.categories.forEach((cat, idx) => {
    const card = document.createElement('div');
    card.className = 'cat-card';
    card.innerHTML = `
      <div class="cat-card-top">
        <input type="text" class="input js-cat-name" value="${escapeHtml(cat.name)}" aria-label="Nome categoria" />
        <button class="btn btn-danger btn-sm js-cat-del" title="Elimina categoria">✕</button>
      </div>
      <div class="cat-card-controls">
        <select class="input js-cat-track" aria-label="Sezione dashboard">
          <option value="none" ${cat.tracking === 'none' ? 'selected' : ''}>Solo elenco</option>
          <option value="budget" ${cat.tracking === 'budget' ? 'selected' : ''}>Budget</option>
          <option value="monitoring" ${cat.tracking === 'monitoring' ? 'selected' : ''}>Monitoraggio</option>
        </select>
        <input type="number" step="0.01" min="0" class="input js-cat-budget"
          placeholder="Budget €"
          value="${cat.budget != null ? cat.budget : ''}"
          ${cat.tracking !== 'budget' ? 'disabled' : ''} />
      </div>
      <input type="text" class="input js-cat-note" placeholder="Nota budget (opzionale)"
        value="${escapeHtml(cat.note || '')}"
        ${cat.tracking !== 'budget' ? 'style="display:none"' : ''} />
    `;

    const nameInput = card.querySelector('.js-cat-name');
    const trackSelect = card.querySelector('.js-cat-track');
    const budgetInput = card.querySelector('.js-cat-budget');
    const noteInput = card.querySelector('.js-cat-note');

    nameInput.addEventListener('change', () => {
      const oldName = cat.name;
      const newName = nameInput.value.trim().toLowerCase();
      if (!newName) return (nameInput.value = oldName);
      cat.name = newName;
      cat.id = newName;
      state.transactions.forEach((t) => {
        if (t.type === 'expense' && t.category === oldName) t.category = newName;
      });
      saveState(state);
      renderAll();
      showToast('Categoria aggiornata');
    });

    trackSelect.addEventListener('change', () => {
      cat.tracking = trackSelect.value;
      if (cat.tracking === 'budget' && (cat.budget == null || cat.budget === 0)) {
        cat.budget = 100;
      }
      saveState(state);
      renderAll();
    });

    budgetInput.addEventListener('change', () => {
      cat.budget = budgetInput.value === '' ? 0 : parseFloat(budgetInput.value);
      saveState(state);
      renderBudgetAndMonitoring();
      showToast('Budget aggiornato');
    });

    noteInput.addEventListener('change', () => {
      cat.note = noteInput.value.trim();
      saveState(state);
      renderBudgetAndMonitoring();
    });

    card.querySelector('.js-cat-del').addEventListener('click', () => {
      if (!confirm(`Eliminare la categoria "${cat.name}"?`)) return;
      state.categories.splice(idx, 1);
      saveState(state);
      renderAll();
      showToast('Categoria eliminata');
    });

    container.appendChild(card);
  });
}

// Modal: Add / Edit Transaction + OCR
function openTxModal(type = 'expense', txToEdit = null, triggerScan = false) {
  modalType = type;
  suggestedCatName = null;
  $('txEditId').value = txToEdit ? txToEdit.id : '';
  $('txModalTitle').textContent = txToEdit ? 'Modifica Movimento' : 'Nuovo Movimento';

  // Reset OCR preview
  $('ocrPreviewArea').classList.add('hidden');
  $('ocrSuggestionBanner').classList.add('hidden');
  $('ocrProgressFill').style.width = '0%';
  $('receiptFileInput').value = '';
  $('catSuggestionPill').classList.add('hidden');

  if (txToEdit) {
    $('txAmount').value = txToEdit.amount;
    $('txDate').value = txToEdit.date;
    $('txDescription').value = txToEdit.description;
    const sp = txToEdit.split === 'SI' ? 'SI' : 'NO';
    setToggleValue('txSplitToggle', sp);
    setToggleValue('txReimbursedToggle', sp === 'SI' && txToEdit.reimbursed === 'SI' ? 'SI' : 'NO');
  } else {
    $('txAmount').value = '';
    const today = new Date();
    const mStr = String(selectedMonth + 1).padStart(2, '0');
    const dStr = String(today.getDate()).padStart(2, '0');
    $('txDate').value = `${selectedYear}-${mStr}-${dStr}`;
    $('txDescription').value = '';
    setToggleValue('txSplitToggle', 'NO');
    setToggleValue('txReimbursedToggle', 'NO');
  }
  syncSplitReimbursedUI();

  updateModalTypeUI(txToEdit ? txToEdit.category : null);
  $('txModal').classList.remove('hidden');

  if (triggerScan) {
    setTimeout(() => $('receiptFileInput').click(), 100);
  }
}

function closeTxModal() {
  $('txModal').classList.add('hidden');
}

function updateModalTypeUI(selectedCat = null) {
  $$('#modalTypeSwitch .seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.type === modalType);
  });

  const isExpense = modalType === 'expense';
  $('ocrBox').classList.toggle('hidden', !isExpense);
  $('txSplitGroup').classList.toggle('hidden', !isExpense);

  const cats = isExpense
    ? state.categories.map((c) => c.name)
    : modalType === 'income'
    ? INCOME_CATEGORIES
    : INVESTMENT_CATEGORIES;

  const sel = $('txCategorySelect');
  sel.innerHTML = '';
  cats.forEach((c) => sel.add(new Option(c, c)));

  const currentVal = selectedCat && cats.includes(selectedCat) ? selectedCat : cats[0];
  sel.value = currentVal;
  renderCategoryChips(cats, currentVal);
}

function renderCategoryChips(cats, activeCat) {
  const wrap = $('txCategoryChips');
  wrap.innerHTML = '';

  // Put suggested category first if present
  const ordered = [...cats];
  if (suggestedCatName && ordered.includes(suggestedCatName)) {
    ordered.splice(ordered.indexOf(suggestedCatName), 1);
    ordered.unshift(suggestedCatName);
  }

  ordered.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-chip';
    if (cat === activeCat) btn.classList.add('active');
    if (cat === suggestedCatName) btn.classList.add('suggested');
    btn.textContent = cat === suggestedCatName ? `✨ ${cat}` : cat;
    btn.addEventListener('click', () => {
      $('txCategorySelect').value = cat;
      renderCategoryChips(cats, cat);
    });
    wrap.appendChild(btn);
  });
}

function setToggleValue(groupId, val) {
  const group = $(groupId);
  group.dataset.value = val;
  group.querySelectorAll('.toggle-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.val === val);
  });
}

function syncSplitReimbursedUI() {
  const isSplit = $('txSplitToggle').dataset.value === 'SI';
  $('txReimbursedToggle').classList.toggle('hidden', !isSplit);
  $('txReimbursedAuto').classList.toggle('hidden', isSplit);
}

function initModalEvents() {
  $('btnOpenAddModal').addEventListener('click', () => openTxModal('expense'));
  $('btnQuickScan').addEventListener('click', () => openTxModal('expense', null, true));
  $('btnMobAdd').addEventListener('click', () => openTxModal('expense'));
  $('btnAddForMonth').addEventListener('click', () => openTxModal('expense'));
  $('btnAddIncomeForMonth').addEventListener('click', () => openTxModal('income'));
  $('btnAddInvestForMonth').addEventListener('click', () => openTxModal('investment'));
  $('btnTxAdd').addEventListener('click', () => openTxModal(activeTxType));
  $('btnTxScan').addEventListener('click', () => openTxModal('expense', null, true));

  $('btnCloseTxModal').addEventListener('click', closeTxModal);
  $('btnCancelTx').addEventListener('click', closeTxModal);
  $('txModal').addEventListener('click', (e) => {
    if (e.target === $('txModal')) closeTxModal();
  });

  $$('#modalTypeSwitch .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      modalType = btn.dataset.type;
      suggestedCatName = null;
      updateModalTypeUI();
    });
  });

  $('txCategorySelect').addEventListener('change', (e) => {
    const cats = Array.from(e.target.options).map((o) => o.value);
    renderCategoryChips(cats, e.target.value);
  });

  $('txSplitToggle').querySelectorAll('.toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setToggleValue('txSplitToggle', btn.dataset.val);
      syncSplitReimbursedUI();
    });
  });
  $('txReimbursedToggle').querySelectorAll('.toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => setToggleValue('txReimbursedToggle', btn.dataset.val));
  });

  // Live category suggestion as user types description
  $('txDescription').addEventListener('input', (e) => {
    if (modalType !== 'expense') return;
    const suggestion = suggestCategory(e.target.value, state.categories, state.transactions);
    const pill = $('catSuggestionPill');
    if (suggestion) {
      suggestedCatName = suggestion;
      pill.textContent = `Suggerita: ${suggestion}`;
      pill.classList.remove('hidden');
      $('txCategorySelect').value = suggestion;
      renderCategoryChips(state.categories.map((c) => c.name), suggestion);
    } else {
      suggestedCatName = null;
      pill.classList.add('hidden');
    }
  });

  // Receipt / Screenshot OCR Upload
  $('receiptFileInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewArea = $('ocrPreviewArea');
    const previewImg = $('ocrPreviewImg');
    const statusText = $('ocrStatusText');
    const progressFill = $('ocrProgressFill');
    const banner = $('ocrSuggestionBanner');

    previewImg.src = URL.createObjectURL(file);
    previewArea.classList.remove('hidden');
    banner.classList.add('hidden');
    statusText.textContent = 'Lettura scontrino / screenshot in corso...';
    progressFill.style.width = '10%';

    try {
      const parsed = await runReceiptOCR(file, (pct) => {
        progressFill.style.width = `${Math.max(10, pct)}%`;
        statusText.textContent = `Analisi testo: ${pct}%`;
      });

      progressFill.style.width = '100%';
      statusText.textContent = 'Analisi completata!';

      if (parsed.amount != null) $('txAmount').value = parsed.amount.toFixed(2);
      if (parsed.date) $('txDate').value = parsed.date;
      if (parsed.description) {
        $('txDescription').value = parsed.description;
      }

      const fullText = `${parsed.description || ''} ${parsed.rawText || ''}`;
      const suggestion = suggestCategory(fullText, state.categories, state.transactions);
      if (suggestion) {
        suggestedCatName = suggestion;
        $('txCategorySelect').value = suggestion;
        renderCategoryChips(state.categories.map((c) => c.name), suggestion);
        $('catSuggestionPill').textContent = `Suggerita: ${suggestion}`;
        $('catSuggestionPill').classList.remove('hidden');
        banner.textContent = `✨ Categoria suggerita: ${suggestion}`;
        banner.classList.remove('hidden');
      } else {
        banner.textContent = 'Testo letto! Controlla i campi qui sotto.';
        banner.classList.remove('hidden');
      }
    } catch (err) {
      statusText.textContent = 'Impossibile leggere automaticamente l\'immagine. Inserisci i campi manualmente.';
      console.warn(err);
    }
  });

  // Save Transaction
  $('txForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = $('txEditId').value ? parseInt($('txEditId').value, 10) : null;
    const amount = parseFloat($('txAmount').value);
    const date = $('txDate').value;
    const description = $('txDescription').value.trim();
    const category = $('txCategorySelect').value;
    const split = $('txSplitToggle').dataset.value === 'SI' ? 'SI' : 'NO';
    const reimbursed = split === 'SI' ? ($('txReimbursedToggle').dataset.value === 'SI' ? 'SI' : 'NO') : '—';

    if (!description || Number.isNaN(amount) || amount <= 0 || !date) return;

    if (editId) {
      const idx = state.transactions.findIndex((t) => t.id === editId);
      if (idx !== -1) {
        state.transactions[idx] = {
          ...state.transactions[idx],
          type: modalType,
          description,
          amount,
          date,
          category,
          split: modalType === 'expense' ? split : 'NO',
          reimbursed: modalType === 'expense' ? reimbursed : '/'
        };
      }
      showToast('Movimento aggiornato');
    } else {
      const nextId = state.transactions.reduce((max, t) => Math.max(max, t.id || 0), 0) + 1;
      state.transactions.push({
        id: nextId,
        type: modalType,
        description,
        amount,
        date,
        category,
        split: modalType === 'expense' ? split : 'NO',
        reimbursed: modalType === 'expense' ? reimbursed : '/'
      });
      showToast('Movimento salvato');
    }

    // Sync selected month/year to newly added item if in same year
    const y = parseInt(date.slice(0, 4), 10);
    if (y === selectedYear) {
      selectedMonth = getMonthIndex(date);
      $('dashMonthSelect').value = selectedMonth;
    }

    saveState(state);
    syncPushBackground();
    closeTxModal();
    renderAll();
  });
}

// Filters, Categories Form & Backup Settings
function initOtherEvents() {
  $$('.tx-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeTxType = tab.dataset.txType;
      renderTransactionsView();
    });
  });

  ['txSearch', 'txMonthFilter', 'txCategoryFilter', 'txSplitFilter', 'txReimbFilter'].forEach((id) => {
    $(id).addEventListener('input', renderTransactionsView);
    $(id).addEventListener('change', renderTransactionsView);
  });

  $$('.tx-table th.sortable').forEach((th) => {
    th.addEventListener('click', () => {
      const col = th.dataset.sort;
      if (txSortCol === col) {
        txSortDir = txSortDir === 'asc' ? 'desc' : 'asc';
      } else {
        txSortCol = col;
        txSortDir = col === 'date' || col === 'amount' ? 'desc' : 'asc';
      }
      renderTransactionsView();
    });
  });

  // New Category Form
  $('catTrackingSelect').addEventListener('change', (e) => {
    $('newCatBudgetRow').style.display = e.target.value === 'budget' ? 'flex' : 'none';
  });

  $('newCategoryForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('catNameInput').value.trim().toLowerCase();
    const tracking = $('catTrackingSelect').value;
    const budgetVal = $('catBudgetInput').value;
    const note = $('catNoteInput').value.trim();

    if (!name) return;
    if (state.categories.some((c) => c.name === name)) {
      showToast('Questa categoria esiste già');
      return;
    }

    state.categories.push({
      id: name,
      name,
      tracking,
      budget: tracking === 'budget' ? (parseFloat(budgetVal) || 0) : null,
      note
    });
    saveState(state);
    $('newCategoryForm').reset();
    $('newCatBudgetRow').style.display = 'none';
    renderAll();
    showToast(`Categoria "${name}" aggiunta`);
  });

  // Backup & Export
  $('btnExportJson').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `bilancio_backup_${new Date().toISOString().slice(0, 10)}.json`);
  });

  $('inputImportJson').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories)) {
        throw new Error('Formato non valido');
      }
      state = parsed;
      saveState(state);
      syncPushBackground();
      renderAll();
      showToast('Backup importato con successo');
    } catch {
      showToast('Errore: file JSON non valido');
    }
    e.target.value = '';
  });

  $('inputImportCsv').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const chosenType = $('csvImportType').value;
      const typeLabel = chosenType === 'expense' ? 'SPESE' : chosenType === 'income' ? 'ENTRATE' : 'INVESTIMENTI';
      const text = await file.text();
      const imported = parseExcelCsv(text, chosenType);
      if (imported.length === 0) {
        showToast('Nessuna riga valida trovata nel CSV');
        e.target.value = '';
        return;
      }

      const replace = confirm(
        `Trovati ${imported.length} movimenti (${typeLabel}) nel CSV.\n\nOK = SOSTITUISCI solo le ${typeLabel} attuali\nAnnulla = AGGIUNGI in coda alle ${typeLabel} esistenti`
      );

      const baseTransactions = replace
        ? state.transactions.filter((t) => t.type !== chosenType)
        : state.transactions;

      let nextId = baseTransactions.reduce((max, t) => Math.max(max, t.id || 0), 0) + 1;
      const normalized = imported.map((item) => ({ ...item, type: chosenType, id: nextId++ }));

      // Add any missing expense categories found in CSV
      if (chosenType === 'expense') {
        normalized.forEach((tx) => {
          if (tx.category) {
            const exists = state.categories.some((c) => c.name.toLowerCase() === tx.category.toLowerCase());
            if (!exists) {
              state.categories.push({ id: tx.category, name: tx.category, tracking: 'none', budget: null, note: '' });
            }
          }
        });
      }

      state.transactions = [...baseTransactions, ...normalized];
      saveState(state);
      syncPushBackground();
      renderAll();
      showToast(`Importati ${normalized.length} movimenti in ${typeLabel}!`);
    } catch (err) {
      console.error(err);
      showToast('Errore durante la lettura del CSV');
    }
    e.target.value = '';
  });

  $('btnExportCsv').addEventListener('click', () => {
    const header = ['ID', 'TIPO', 'DESCRIZIONE', 'AMMONTARE', 'DATA', 'CATEGORIA', 'DA DIVIDERE', 'RIMBORSATO', 'MESE'];
    const rows = state.transactions.map((t) => [
      t.id,
      t.type,
      `"${(t.description || '').replace(/"/g, '""')}"`,
      String(t.amount).replace('.', ','),
      formatDateIT(t.date),
      `"${t.category || ''}"`,
      t.split || 'NO',
      t.reimbursed || '/',
      getMonthIndex(t.date) + 1
    ]);
    const csv = '\uFEFF' + [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `bilancio_${selectedYear}.csv`);
  });

  $('btnLoadDemo').addEventListener('click', () => {
    if (!confirm('Ripristinare i dati demo 2026? I dati attuali verranno sostituiti.')) return;
    state = {
      categories: structuredClone(DEFAULT_EXPENSE_CATEGORIES),
      transactions: createDemoTransactions()
    };
    saveState(state);
    syncPushBackground();
    renderAll();
    showToast('Dati demo 2026 ripristinati');
  });

  $('btnClearAll').addEventListener('click', () => {
    if (!confirm('Svuotare tutti i movimenti? Le categorie personalizzate verranno mantenute.')) return;
    state.transactions = [];
    saveState(state);
    syncPushBackground();
    renderAll();
    showToast('Tutti i movimenti eliminati');
  });
}

function splitCsvLine(line, delimiter) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function parseAmountIT(raw) {
  if (!raw) return NaN;
  let cleaned = String(raw).replace(/[€\s]/g, '');
  // Handle Italian 1.234,56 format vs 1234.56
  if (cleaned.includes(',') && cleaned.includes('.')) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    cleaned = cleaned.replace(',', '.');
  }
  return parseFloat(cleaned);
}

function parseDateFlexible(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (!m) return null;
  const d = m[1].padStart(2, '0');
  const mo = m[2].padStart(2, '0');
  const y = m[3].length === 2 ? '20' + m[3] : m[3];
  return `${y}-${mo}-${d}`;
}

function parseExcelCsv(text, forcedType = 'expense') {
  const cleanText = text.replace(/^\uFEFF/, '');
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const firstLine = lines[0];
  const delimiter = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ';' : ',';
  const headers = splitCsvLine(firstLine, delimiter).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const findCol = (candidates) => headers.findIndex((h) => candidates.some((c) => h.includes(c)));
  const idxDesc = findCol(['descrizione', 'spesa', 'entrata', 'investimento', 'nome', 'description']);
  const idxAmt = findCol(['ammontare', 'importo', 'totale', 'amount']);
  const idxDate = findCol(['data', 'date']);
  const idxCat = findCol(['categoria', 'category']);
  const idxSplit = findCol(['dividere', 'split']);
  const idxReimb = findCol(['rimborsato', 'reimbursed']);

  const defaultCat =
    forcedType === 'income' ? 'stipendio' : forcedType === 'investment' ? 'ETF / Azioni' : 'altro';

  const items = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    const description = idxDesc >= 0 ? cols[idxDesc] : cols[1] || cols[0];
    const amount = parseAmountIT(idxAmt >= 0 ? cols[idxAmt] : cols[2]);
    const date = parseDateFlexible(idxDate >= 0 ? cols[idxDate] : cols[3]);
    if (!description || Number.isNaN(amount) || amount <= 0 || !date) continue;

    const category = (idxCat >= 0 ? cols[idxCat] : '').trim().toLowerCase() || defaultCat;
    const rawSplit = (idxSplit >= 0 ? cols[idxSplit] : 'NO').trim().toUpperCase();
    const split = forcedType === 'expense' && (rawSplit === 'SI' || rawSplit === 'SÌ') ? 'SI' : 'NO';
    const rawReimb = (idxReimb >= 0 ? cols[idxReimb] : '').trim().toUpperCase();
    const reimbursed = split === 'SI' ? (rawReimb === 'SI' || rawReimb === 'SÌ' ? 'SI' : 'NO') : '—';

    items.push({ type: forcedType, description, amount, date, category, split, reimbursed });
  }
  return items;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function updateSyncBadge(status, label) {
  const pill = $('syncStatusPill');
  if (!pill) return;
  pill.textContent = label;
  if (status === 'ok') {
    pill.style.background = 'rgba(22, 163, 74, 0.25)';
    pill.style.color = '#86efac';
  } else if (status === 'err') {
    pill.style.background = 'rgba(220, 38, 38, 0.25)';
    pill.style.color = '#fca5a5';
  } else {
    pill.style.background = 'rgba(255, 255, 255, 0.1)';
    pill.style.color = '#cbd5e1';
  }
}

async function syncPushBackground() {
  if (!isSyncConfigured() || !loadAuthSession()) return;
  try {
    updateSyncBadge('syncing', '☁️ Sync...');
    await pushToSupabase(state);
    updateSyncBadge('ok', '☁️ Sincronizzato');
  } catch (err) {
    console.warn(err);
    updateSyncBadge('err', '⚠️ Errore Sync');
  }
}

async function initCloudSync() {
  const cfg = loadSyncConfig();
  const session = loadAuthSession();
  $('syncUrl').value = cfg.url || '';
  $('syncAnonKey').value = cfg.anonKey || '';
  if (session?.user?.email) {
    $('syncEmail').value = session.user.email;
    $('btnSignOut').classList.remove('hidden');
    $('syncFeedback').textContent = `Autenticato come ${session.user.email}`;
  }

  $('btnCopySql').addEventListener('click', async () => {
    await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
    showToast('SQL privato copiato negli appunti!');
  });

  $('btnSignOut').addEventListener('click', () => {
    signOut();
    $('btnSignOut').classList.add('hidden');
    $('syncPassword').value = '';
    updateSyncBadge('local', '🔒 Disconnesso');
    $('syncFeedback').textContent = 'Disconnesso. Inserisci email e password per sincronizzare.';
    showToast('Disconnesso');
  });

  $('syncForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const newCfg = {
      url: $('syncUrl').value.trim(),
      anonKey: $('syncAnonKey').value.trim()
    };
    const email = $('syncEmail').value.trim();
    const password = $('syncPassword').value;
    saveSyncConfig(newCfg);

    if (!isSyncConfigured(newCfg)) {
      updateSyncBadge('local', '💾 Locale');
      $('syncFeedback').textContent = 'Inserisci Project URL e Anon Key.';
      return;
    }

    $('syncFeedback').textContent = 'Accesso e sincronizzazione in corso...';
    try {
      if (email && password) {
        const s = await signInWithEmail(email, password, newCfg);
        $('btnSignOut').classList.remove('hidden');
        $('syncPassword').value = '';
        $('syncFeedback').textContent = `Autenticato come ${s.user?.email || email}. Sincronizzazione...`;
      }

      const remote = await pullFromSupabase(newCfg);
      if (remote && remote.data && Array.isArray(remote.data.transactions)) {
        state = remote.data;
        saveState(state);
        renderAll();
        $('syncFeedback').textContent = 'Dati privati scaricati e sincronizzati!';
      } else {
        await pushToSupabase(state, newCfg);
        $('syncFeedback').textContent = 'Dati locali salvati nel tuo spazio privato!';
      }
      updateSyncBadge('ok', '🔒 Sincronizzato');
      showToast('Accesso effettuato e sincronizzato!');
    } catch (err) {
      updateSyncBadge('err', '⚠️ Errore Sync');
      $('syncFeedback').textContent = `Errore: ${err.message}`;
    }
  });

  if (isSyncConfigured(cfg) && loadAuthSession()) {
    try {
      updateSyncBadge('syncing', '☁️ Sync...');
      const remote = await pullFromSupabase(cfg);
      if (remote && remote.data && Array.isArray(remote.data.transactions)) {
        state = remote.data;
        saveState(state);
        renderAll();
      }
      updateSyncBadge('ok', '🔒 Sincronizzato');
    } catch (err) {
      console.warn(err);
      updateSyncBadge('err', '🔒 Accedi');
    }
  }
}

function renderAll() {
  renderDashboardLeft();
  renderBilancioTable();
  renderBudgetAndMonitoring();
  if (activeView === 'transactions') renderTransactionsView();
  if (activeView === 'categories') renderCategoriesView();
}

// Init
initNavigation();
initModalEvents();
initOtherEvents();
initCloudSync();
renderAll();

'use strict';

let dashboardPeriod = 'mes';

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dashboardRange() {
  const [year, month] = state.mes.split('-').map(Number);
  if (dashboardPeriod === 'semana') {
    const [y, m, d] = ($('weekDate').value || fechaHoy).split('-').map(Number);
    const start = new Date(y, m - 1, d);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return [start, end];
  }
  if (dashboardPeriod === 'ano') return [new Date(year, 0, 1), new Date(year, 11, 31)];
  return [new Date(year, month - 1, 1), new Date(year, month, 0)];
}

function renderDashboard() {
  const [start, end] = dashboardRange();
  const startKey = localDateKey(start);
  const endKey = localDateKey(end);
  const movements = state.movimientos.filter(m => m.fecha >= startKey && m.fecha <= endKey);
  const income = movements.filter(m => m.tipo === 'ingreso').reduce((sum, m) => sum + Number(m.monto), 0);
  const expenses = movements.filter(m => m.tipo === 'gasto').reduce((sum, m) => sum + Number(m.monto), 0);
  $('kpiIngresos').textContent = fmtUSD(income);
  $('kpiGastos').textContent = fmtUSD(expenses);
  $('kpiBalance').textContent = fmtUSD(income - expenses);
  $('kpiBalance').style.color = income - expenses < 0 ? 'var(--bad)' : 'var(--text)';
  $('savingsTotal').textContent = fmtUSD(state.metas.reduce((sum, goal) => sum + (Number(goal.actual) || 0), 0));
  $('movementCount').textContent = String(movements.length);
  const lastDay = endKey < fechaHoy ? endKey : fechaHoy;
  const utcDay = key => Date.UTC(...key.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0))) / 86400000;
  const elapsed = lastDay < startKey ? 0 : utcDay(lastDay) - utcDay(startKey) + 1;
  const expensesToDate = movements.filter(m => m.tipo === 'gasto' && m.fecha <= fechaHoy).reduce((sum, m) => sum + Number(m.monto), 0);
  $('dailyAverage').textContent = elapsed ? fmtUSD(expensesToDate / elapsed) : 'Sin días transcurridos';
  $('periodLabel').textContent = `Periodo: ${startKey} al ${endKey}. El promedio usa los días transcurridos.`;

  const [year, month] = state.mes.split('-').map(Number);
  const buckets = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(year, month - 1 - (5 - index), 1);
    const key = localDateKey(date).slice(0, 7);
    const entries = state.movimientos.filter(m => (m.fecha || '').startsWith(key));
    return {
      label: new Intl.DateTimeFormat('es', { month: 'short', year: '2-digit' }).format(date),
      income: entries.filter(m => m.tipo === 'ingreso').reduce((sum, m) => sum + Number(m.monto), 0),
      expenses: entries.filter(m => m.tipo === 'gasto').reduce((sum, m) => sum + Number(m.monto), 0)
    };
  });
  const max = Math.max(1, ...buckets.flatMap(b => [b.income, b.expenses]));
  $('flowChart').innerHTML = buckets.map(b => `<button type="button" class="chart-month" aria-label="${escapeHTML(b.label)}: ingresos ${fmtUSD(b.income)}, gastos ${fmtUSD(b.expenses)}" data-chart-label="${escapeHTML(b.label)}" data-chart-income="${b.income}" data-chart-expenses="${b.expenses}">
    <span class="chart-bars"><span class="chart-bar chart-income" style="height:${b.income / max * 100}%"></span><span class="chart-bar chart-expense" style="height:${b.expenses / max * 100}%"></span></span><span>${escapeHTML(b.label)}</span></button>`).join('');
}

function updateIncomeDetails() {
  const isIncome = $('txTipo').value === 'ingreso';
  $('incomeDetails').classList.toggle('hidden', !isIncome);
  const amount = Number($('txMonto').value);
  const annualFactor = { semanal: 52, quincenal: 24, mensual: 12, anual: 1 }[$('txFrecuencia').value];
  $('incomeEstimate').textContent = isIncome && amount > 0 && annualFactor
    ? `Si este importe se repite: aprox. ${fmtUSD(amount * annualFactor / 12)} al mes y ${fmtUSD(amount * annualFactor)} al año. No crea ingresos automáticos.`
    : 'La frecuencia es informativa; los ingresos variables se registran individualmente.';
}

function initDashboard() {
  $('weekDate').value = fechaHoy;
  updateIncomeDetails();
  document.querySelectorAll('[data-period]').forEach(button => button.addEventListener('click', () => {
    dashboardPeriod = button.dataset.period;
    document.querySelectorAll('[data-period]').forEach(item => {
      const active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    $('weekPicker').classList.toggle('hidden', dashboardPeriod !== 'semana');
    renderDashboard();
  }));
  $('weekDate').addEventListener('change', renderDashboard);
  $('flowChart').addEventListener('click', event => {
    const button = event.target.closest('[data-chart-label]');
    if (button) $('chartDetail').textContent = `${button.dataset.chartLabel}: ingresos ${fmtUSD(button.dataset.chartIncome)} · gastos ${fmtUSD(button.dataset.chartExpenses)}.`;
  });
  document.querySelectorAll('[data-shortcut]').forEach(button => button.addEventListener('click', () => {
    const target = button.dataset.shortcut;
    const tab = target === 'metas' ? 'metas' : target === 'analisis' || target === 'presupuesto' ? 'analisis' : 'inicio';
    document.querySelector(`.tab[data-tab="${tab}"]`).click();
    const destination = target === 'nuevo' ? $('txForm') : target === 'movimientos' ? $('txList') : target === 'presupuesto' ? $('limitsList') : $('tab-' + tab);
    destination.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (target === 'nuevo') $('txMonto').focus({ preventScroll: true });
  }));
  const applyTheme = dark => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    $('themeToggle').textContent = dark ? 'Activar modo claro' : 'Activar modo oscuro';
    $('themeToggle').setAttribute('aria-pressed', String(dark));
  };
  try { applyTheme(localStorage.getItem('valeisac_tema') === 'dark'); } catch (_) { applyTheme(false); }
  $('themeToggle').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    applyTheme(dark);
    try { localStorage.setItem('valeisac_tema', dark ? 'dark' : 'light'); }
    catch (_) { toast('No se pudo guardar la preferencia de apariencia'); }
  });
}

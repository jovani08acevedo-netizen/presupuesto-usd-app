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
  $('kpiBalance').style.color = income - expenses < 0 ? 'var(--bad)' : '';
  $('homeBalance').textContent = fmtUSD(income - expenses);
  $('homeBalance').classList.toggle('negative', income - expenses < 0);
  $('homePeriod').textContent = { semana: 'Semana', mes: 'Mes', ano: 'Año' }[dashboardPeriod];
  const spendingRate = income > 0 ? expenses / income * 100 : null;
  $('homeSpendingRate').textContent = spendingRate === null ? '—' : `${Math.round(spendingRate)} %`;
  $('homeSpendingTrack').hidden = spendingRate === null;
  $('homeSpendingFill').style.width = `${Math.min(100, spendingRate || 0)}%`;
  $('homeSpendingCaption').textContent = spendingRate === null
    ? 'Registra ingresos para comparar.'
    : 'De los ingresos del periodo';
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
  renderSafeSpend();
  renderScheduledPayments();
  renderFinancialInsights();
}

function renderFinancialInsights() {
  const [year, month] = state.mes.split('-').map(Number);
  const today = new Date();
  const selectedIsCurrent = year === today.getFullYear() && month === today.getMonth() + 1;
  const currentDay = selectedIsCurrent ? today.getDate() : new Date(year, month, 0).getDate();
  const previousMonth = new Date(year, month - 2, 1);
  const previousPrefix = localDateKey(previousMonth).slice(0, 7);
  const selectedPrefix = state.mes;
  const inPeriod = movement => movement.fecha >= `${selectedPrefix}-01` &&
    movement.fecha <= `${selectedPrefix}-${String(currentDay).padStart(2, '0')}`;
  const currentRows = state.movimientos.filter(inPeriod);
  const previousRows = state.movimientos.filter(m => (m.fecha || '').startsWith(previousPrefix) &&
    Number(m.fecha.slice(8, 10)) <= currentDay);
  const total = (rows, type) => rows.filter(m => m.tipo === type).reduce((sum, m) => sum + Number(m.monto), 0);
  const expenses = total(currentRows, 'gasto');
  const previousExpenses = total(previousRows, 'gasto');
  const income = total(currentRows, 'ingreso');
  const previousIncome = total(previousRows, 'ingreso');
  const savingsRate = income > 0 ? (income - expenses) / income * 100 : null;
  const daysInMonth = new Date(year, month, 0).getDate();
  const insights = [];

  if (!currentRows.length && !previousRows.length) {
    $('financialInsights').innerHTML = '<div class="insight-message">Aún no hay movimientos para comparar en este periodo. Los análisis aparecerán cuando registres datos.</div>';
    return;
  }
  if (state.mes > mesActual) {
    $('financialInsights').innerHTML = '<div class="insight-message">Este mes todavía no comienza; las proyecciones y comparaciones aparecerán cuando haya movimientos registrados.</div>';
    return;
  }
  const categoryTotals = new Map();
  currentRows.filter(m => m.tipo === 'gasto').forEach(m => categoryTotals.set(m.catId, (categoryTotals.get(m.catId) || 0) + Number(m.monto)));
  const highest = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1])[0];
  if (highest) {
    const categoryName = getCat(highest[0]).nombre;
    insights.push(`${escapeHTML(categoryName)} es tu categoría con más gasto: ${fmtUSD(highest[1])} en este periodo.`);
    if (previousRows.length) {
      const before = previousRows.filter(m => m.tipo === 'gasto' && m.catId === highest[0]).reduce((sum, m) => sum + Number(m.monto), 0);
      const difference = highest[1] - before;
      insights.push(`Gastaste ${fmtUSD(Math.abs(difference))} ${difference >= 0 ? 'más' : 'menos'} en ${escapeHTML(categoryName)} que en los mismos días del mes anterior.`);
    }
  }
  if (previousRows.length) {
    if (previousExpenses > 0 || expenses > 0) {
      const difference = expenses - previousExpenses;
      insights.push(`Gastos totales: ${fmtUSD(expenses)} frente a ${fmtUSD(previousExpenses)} en el mismo periodo anterior (${difference >= 0 ? '+' : '−'}${fmtUSD(Math.abs(difference))}).`);
    }
    if (previousIncome > 0 || income > 0) {
      const difference = income - previousIncome;
      insights.push(`Ingresos registrados: ${fmtUSD(income)} frente a ${fmtUSD(previousIncome)} en el mismo periodo anterior (${difference >= 0 ? '+' : '−'}${fmtUSD(Math.abs(difference))}).`);
    }
  } else if (expenses > 0) {
    insights.push(`Gastos registrados en el periodo: ${fmtUSD(expenses)}. Aún no hay datos previos comparables.`);
  }
  if (income > 0) {
    insights.push(`Balance ahorrado de los movimientos registrados: ${savingsRate.toFixed(1)} % de los ingresos (${fmtUSD(income - expenses)}).`);
  } else {
    insights.push('No se puede calcular el porcentaje de ahorro: no hay ingresos registrados en este periodo.');
  }
  if (selectedIsCurrent && currentDay > 0 && expenses > 0) {
    const projected = expenses / currentDay * daysInMonth;
    insights.push(`Si el ritmo de gasto registrado continúa, el gasto mensual sería aproximadamente ${fmtUSD(projected)}. Es una estimación, no un saldo disponible.`);
  } else if (selectedIsCurrent && !expenses) {
    insights.push('Aún no hay gastos registrados este mes para proyectar el cierre.');
  }
  $('financialInsights').innerHTML = insights.map(text => `<div class="insight-message">${text}</div>`).join('');
}

function validDateKey(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key || '')) return false;
  const [year, month, day] = key.split('-').map(Number);
  return localDateKey(new Date(year, month - 1, day)) === key;
}

function friendlyDate(key) {
  if (!validDateKey(key)) return key;
  const [year, month, day] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('es', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(year, month - 1, day));
}

function renderSafeSpend() {
  const plan = state.paymentPlan || {};
  const configured = Number.isFinite(Number(plan.balance)) && plan.balance !== null &&
    validDateKey(plan.payday) && plan.payday > fechaHoy &&
    Number.isFinite(Number(plan.reserve)) && Number(plan.reserve) >= 0;
  const paidThroughPayday = configured
    ? state.calendarPayments.filter(payment => !payment.paid && payment.date <= plan.payday)
    : [];
  const obligations = paidThroughPayday.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const reserve = Number(plan.reserve) || 0;
  const balance = Number(plan.balance);
  const available = balance - obligations - reserve;
  const days = configured
    ? Math.max(1, Math.round((dateKeyUTC(plan.payday) - dateKeyUTC(fechaHoy)) / 86400000))
    : 0;

  $('planBalance').value = plan.balance ?? '';
  $('planPayday').value = plan.payday || '';
  $('planIncome').value = plan.income ?? '';
  $('planReserve').value = plan.reserve ?? 0;
  $('safeSpendAmount').textContent = configured ? fmtUSD(Math.max(0, available)) : '—';
  $('homeSafeSpend').textContent = configured ? fmtUSD(Math.max(0, available)) : '—';
  $('safeSpendCaption').textContent = configured
    ? available < 0
      ? `Hay ${fmtUSD(Math.abs(available))} de pagos y reserva por encima del saldo indicado.`
      : `Límite orientativo para los próximos ${days} día${days === 1 ? '' : 's'} · ${fmtUSD(Math.max(0, available) / days)} al día.`
    : 'Añade tu saldo actual y próxima fecha de pago en Ajustes.';
  $('safeStatus').textContent = configured ? available < 0 ? 'Faltan fondos' : 'Plan calculado' : 'Configura tu plan';
  $('safeStatus').classList.toggle('alert', configured && available < 0);
  $('safeBreakdown').innerHTML = configured ? `
    <div><span>Saldo ingresado hoy</span><strong>${fmtUSD(balance)}</strong></div>
    <div><span>Pagos pendientes hasta ${friendlyDate(plan.payday)}</span><strong>−${fmtUSD(obligations)}</strong></div>
    <div><span>Reserva protegida</span><strong>−${fmtUSD(reserve)}</strong></div>` : '';

  const hasIncomeEstimate = configured && plan.income !== null && plan.income !== '' && Number.isFinite(Number(plan.income));
  $('paydayProjection').classList.toggle('hidden', !hasIncomeEstimate);
  if (hasIncomeEstimate) {
    const projectedAfterBills = balance + Number(plan.income) - obligations - reserve;
    $('paydayProjection').textContent = `Proyección justo después del ingreso esperado y los pagos programados: ${fmtUSD(projectedAfterBills)}, antes de otros gastos. No es un saldo confirmado.`;
  }
}

function renderScheduledPayments() {
  const [year, month] = state.mes.split('-').map(Number);
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const payments = (state.calendarPayments || [])
    .filter(payment => payment.date.startsWith(monthPrefix))
    .sort((a, b) => a.date.localeCompare(b.date));
  const nextPayday = state.paymentPlan?.payday?.startsWith(monthPrefix)
    ? `<div class="item scheduled-row payday-event"><div><div class="item-title">Próximo ingreso${state.paymentPlan.income !== null && state.paymentPlan.income !== '' ? ` · ${fmtUSD(state.paymentPlan.income)}` : ''}</div><div class="item-sub">${friendlyDate(state.paymentPlan.payday)} · Fecha indicada por ti</div></div><span class="schedule-tag">Ingreso</span></div>`
    : '';
  const soonThrough = new Date();
  soonThrough.setDate(soonThrough.getDate() + 7);
  const soonThroughKey = localDateKey(soonThrough);
  const paymentRows = payments.map(payment => {
    const urgency = payment.paid ? 'is-paid' : payment.date < fechaHoy ? 'is-overdue' : payment.date <= soonThroughKey ? 'is-due-soon' : '';
    return `<div class="item scheduled-row ${urgency}">
    <div><div class="item-title">${escapeHTML(payment.name)}</div><div class="item-sub">${friendlyDate(payment.date)} · ${fmtUSD(payment.amount)} · ${payment.paid ? 'Marcado pagado' : payment.date < fechaHoy ? 'Vencido' : 'Pendiente'}</div></div>
    <div class="schedule-actions"><button type="button" class="icon-btn" data-toggle-payment="${escapeHTML(payment.id)}">${payment.paid ? 'Pendiente' : 'Pagado'}</button><button type="button" class="icon-btn delete" data-delete-payment="${escapeHTML(payment.id)}" aria-label="Eliminar ${escapeHTML(payment.name)}">×</button></div>
  </div>`;
  }).join('');
  $('scheduledPaymentsList').innerHTML = `${nextPayday}${paymentRows}` || '<div class="empty-state">No hay pagos programados para este mes. Agrégalos para considerarlos en el cálculo.</div>';
}

function dateKeyUTC(key) {
  const [year, month, day] = key.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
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
  document.querySelectorAll('[data-quick-type]').forEach(button => button.addEventListener('click', () => {
    if ($('txEditId').value) {
      toast('Termina o cancela la edición antes de añadir otro movimiento');
    } else {
      $('txTipo').value = button.dataset.quickType;
      render();
      updateIncomeDetails();
    }
    $('txForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('txMonto').focus({ preventScroll: true });
  }));
  document.querySelectorAll('[data-shortcut]').forEach(button => button.addEventListener('click', () => {
    const target = button.dataset.shortcut;
    const tab = target === 'metas' ? 'metas' : target === 'analisis' || target === 'presupuesto' ? 'analisis' : 'inicio';
    document.querySelector(`.tab[data-tab="${tab}"]`).click();
    const destination = target === 'nuevo' ? $('txForm') : target === 'movimientos' ? $('txList') : target === 'presupuesto' ? $('limitsList') : target === 'plan' ? $('safeSpendCard') : $('tab-' + tab);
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

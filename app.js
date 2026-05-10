'use strict';

// ── Storage ──────────────────────────────────────────────────────────────────
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } },
  set(key, val) { localStorage.setItem(key, JSON.stringify(val)); },
};

// ── Helpers ───────────────────────────────────────────────────────────────────
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const fmt = n => (n >= 0 ? '+' : '') + Number(n).toFixed(2);
const fmtMoney = n => '$' + Math.abs(n).toFixed(2);
const today = () => new Date().toISOString().slice(0, 10);

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }

function formData(form) {
  const data = {};
  new FormData(form).forEach((v, k) => { data[k] = v.trim(); });
  return data;
}

// ── Tabs ──────────────────────────────────────────────────────────────────────
$$('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.tab-btn').forEach(b => b.classList.remove('active'));
    $$('.tab-content').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    $(`#${btn.dataset.tab}`).classList.add('active');
  });
});

// ── Date header ───────────────────────────────────────────────────────────────
$('#todayDate').textContent = new Date().toLocaleDateString('en-US', {
  weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
});

// Set default dates
$$('input[type="date"]').forEach(el => { if (!el.value) el.value = today(); });

// ── TRADING ───────────────────────────────────────────────────────────────────
function calcPnl(entry) {
  const e = parseFloat(entry.entry) || 0;
  const x = parseFloat(entry.exit) || 0;
  const q = parseFloat(entry.qty) || 0;
  return entry.side === 'short' ? (e - x) * q : (x - e) * q;
}

function renderTrading() {
  const trades = store.get('trades');
  const list = $('#tradingEntries');

  if (!trades.length) { list.innerHTML = '<p class="empty">No trades yet. Add your first trade above.</p>'; renderTradingSummary([]); return; }

  const totalPnl = trades.reduce((s, t) => s + calcPnl(t), 0);
  const wins = trades.filter(t => calcPnl(t) > 0).length;

  renderTradingSummary({ totalPnl, wins, total: trades.length });

  list.innerHTML = trades.slice().reverse().map(t => {
    const pnl = calcPnl(t);
    const cls = pnl >= 0 ? 'win' : 'loss';
    const pnlCls = pnl >= 0 ? 'green' : 'red';
    return `
      <div class="entry-card ${cls}">
        <div class="entry-main">
          <div class="entry-title">${t.asset} <span style="color:var(--muted);font-weight:400;font-size:.85rem">${t.side.toUpperCase()}</span></div>
          <div class="entry-meta">
            <span>${t.date}</span>
            <span>Entry: <b>$${parseFloat(t.entry).toFixed(4)}</b></span>
            <span>Exit: <b>$${parseFloat(t.exit).toFixed(4)}</b></span>
            <span>Qty: <b>${t.qty}</b></span>
          </div>
          ${t.notes ? `<div class="entry-notes">${t.notes}</div>` : ''}
        </div>
        <div class="entry-actions">
          <span class="pnl ${pnlCls}">${fmt(pnl)}</span>
          <button class="btn-delete" data-id="${t.id}" data-store="trades">✕</button>
        </div>
      </div>`;
  }).join('');
}

function renderTradingSummary({ totalPnl, wins, total } = {}) {
  const el = $('#tradingSummary');
  if (!total) { el.innerHTML = ''; return; }
  const winRate = ((wins / total) * 100).toFixed(0);
  const pnlCls = totalPnl >= 0 ? 'green' : 'red';
  el.innerHTML = `
    <div class="stat"><span class="label">P&L</span><span class="val ${pnlCls}">${fmt(totalPnl)}</span></div>
    <div class="stat"><span class="label">Trades</span><span class="val blue">${total}</span></div>
    <div class="stat"><span class="label">Win Rate</span><span class="val ${parseFloat(winRate) >= 50 ? 'green' : 'red'}">${winRate}%</span></div>`;
}

$('#tradingForm').addEventListener('submit', e => {
  e.preventDefault();
  const data = formData(e.target);
  data.id = uid();
  const trades = store.get('trades');
  trades.push(data);
  store.set('trades', trades);
  e.target.reset();
  $('input[type="date"]', e.target).value = today();
  renderTrading();
});

// ── GYM ──────────────────────────────────────────────────────────────────────
function renderGym() {
  const sessions = store.get('gym');
  const list = $('#gymEntries');

  if (!sessions.length) { list.innerHTML = '<p class="empty">No workouts logged yet. Track your first session above.</p>'; renderGymSummary([]); return; }

  const thisWeek = sessions.filter(s => {
    const d = new Date(s.date);
    const now = new Date();
    const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay());
    return d >= weekStart;
  }).length;

  renderGymSummary({ total: sessions.length, thisWeek });

  list.innerHTML = sessions.slice().reverse().map(s => `
    <div class="entry-card">
      <div class="entry-main">
        <div class="entry-title">${s.type} ${s.duration ? `<span style="color:var(--muted);font-weight:400;font-size:.85rem">· ${s.duration} min</span>` : ''}</div>
        <div class="entry-meta">
          <span>${s.date}</span>
          ${s.bodyweight ? `<span>BW: <b>${s.bodyweight}kg</b></span>` : ''}
          ${s.feel ? `<span>Feel: <b>${s.feel}/10</b></span>` : ''}
        </div>
        ${s.exercises ? `<div class="entry-notes">${s.exercises}</div>` : ''}
        ${s.notes ? `<div class="entry-notes">${s.notes}</div>` : ''}
      </div>
      <div class="entry-actions">
        <button class="btn-delete" data-id="${s.id}" data-store="gym">✕</button>
      </div>
    </div>`).join('');
}

function renderGymSummary({ total, thisWeek } = {}) {
  const el = $('#gymSummary');
  if (!total) { el.innerHTML = ''; return; }
  el.innerHTML = `
    <div class="stat"><span class="label">Total</span><span class="val blue">${total}</span></div>
    <div class="stat"><span class="label">This Week</span><span class="val green">${thisWeek}</span></div>`;
}

$('#gymForm').addEventListener('submit', e => {
  e.preventDefault();
  const data = formData(e.target);
  data.id = uid();
  const sessions = store.get('gym');
  sessions.push(data);
  store.set('gym', sessions);
  e.target.reset();
  $('input[type="date"]', e.target).value = today();
  renderGym();
});

// ── EATING ────────────────────────────────────────────────────────────────────
function renderEating() {
  const meals = store.get('eating');
  const list = $('#eatingEntries');

  if (!meals.length) { list.innerHTML = '<p class="empty">No meals logged yet. Track your nutrition above.</p>'; renderEatingSummary([]); return; }

  const todayMeals = meals.filter(m => m.date === today());
  const totalCals = todayMeals.reduce((s, m) => s + (parseFloat(m.calories) || 0), 0);
  const totalProtein = todayMeals.reduce((s, m) => s + (parseFloat(m.protein) || 0), 0);

  renderEatingSummary({ totalCals, totalProtein, todayCount: todayMeals.length });

  list.innerHTML = meals.slice().reverse().map(m => `
    <div class="entry-card">
      <div class="entry-main">
        <div class="entry-title">${m.meal}: ${m.food}</div>
        <div class="entry-meta">
          <span>${m.date}</span>
          ${m.calories ? `<span>🔥 <b>${m.calories} kcal</b></span>` : ''}
          ${m.protein ? `<span>P: <b>${m.protein}g</b></span>` : ''}
          ${m.carbs ? `<span>C: <b>${m.carbs}g</b></span>` : ''}
          ${m.fat ? `<span>F: <b>${m.fat}g</b></span>` : ''}
        </div>
      </div>
      <div class="entry-actions">
        <button class="btn-delete" data-id="${m.id}" data-store="eating">✕</button>
      </div>
    </div>`).join('');
}

function renderEatingSummary({ totalCals, totalProtein, todayCount } = {}) {
  const el = $('#eatingSummary');
  if (!todayCount) { el.innerHTML = ''; return; }
  el.innerHTML = `
    <div class="stat"><span class="label">Today Meals</span><span class="val blue">${todayCount}</span></div>
    <div class="stat"><span class="label">Calories</span><span class="val orange">${totalCals} kcal</span></div>
    <div class="stat"><span class="label">Protein</span><span class="val green">${totalProtein}g</span></div>`;
}

$('#eatingForm').addEventListener('submit', e => {
  e.preventDefault();
  const data = formData(e.target);
  data.id = uid();
  const meals = store.get('eating');
  meals.push(data);
  store.set('eating', meals);
  e.target.reset();
  $('input[type="date"]', e.target).value = today();
  renderEating();
});

// ── MONEY ─────────────────────────────────────────────────────────────────────
function renderMoney() {
  const entries = store.get('money');
  const list = $('#moneyEntries');

  if (!entries.length) { list.innerHTML = '<p class="empty">No entries yet. Start tracking your money above.</p>'; renderMoneySummary([]); return; }

  const income = entries.filter(e => e.type === 'income').reduce((s, e) => s + parseFloat(e.amount), 0);
  const expenses = entries.filter(e => e.type === 'expense').reduce((s, e) => s + parseFloat(e.amount), 0);
  const savings = entries.filter(e => e.type === 'saving').reduce((s, e) => s + parseFloat(e.amount), 0);

  renderMoneySummary({ income, expenses, savings, net: income - expenses - savings });

  list.innerHTML = entries.slice().reverse().map(e => {
    const typeCls = { income: 'income', expense: 'expense', saving: 'saving' }[e.type] || '';
    const amtCls = e.type === 'income' ? 'green' : e.type === 'expense' ? 'red' : 'blue';
    const sign = e.type === 'income' ? '+' : '-';
    return `
      <div class="entry-card ${typeCls}">
        <div class="entry-main">
          <div class="entry-title">${e.category} ${e.note ? `<span style="color:var(--muted);font-weight:400;font-size:.85rem">— ${e.note}</span>` : ''}</div>
          <div class="entry-meta">
            <span>${e.date}</span>
            <span style="text-transform:capitalize">${e.type}</span>
          </div>
        </div>
        <div class="entry-actions">
          <span class="pnl ${amtCls}">${sign}${fmtMoney(e.amount)}</span>
          <button class="btn-delete" data-id="${e.id}" data-store="money">✕</button>
        </div>
      </div>`;
  }).join('');
}

function renderMoneySummary({ income, expenses, savings, net } = {}) {
  const el = $('#moneySummary');
  if (!arguments[0]) { el.innerHTML = ''; return; }
  const netCls = net >= 0 ? 'green' : 'red';
  el.innerHTML = `
    <div class="stat"><span class="label">Income</span><span class="val green">+${fmtMoney(income)}</span></div>
    <div class="stat"><span class="label">Expenses</span><span class="val red">-${fmtMoney(expenses)}</span></div>
    <div class="stat"><span class="label">Savings</span><span class="val blue">${fmtMoney(savings)}</span></div>
    <div class="stat"><span class="label">Net</span><span class="val ${netCls}">${net >= 0 ? '+' : '-'}${fmtMoney(net)}</span></div>`;
}

$('#moneyForm').addEventListener('submit', e => {
  e.preventDefault();
  const data = formData(e.target);
  data.id = uid();
  const entries = store.get('money');
  entries.push(data);
  store.set('money', entries);
  e.target.reset();
  $('input[type="date"]', e.target).value = today();
  renderMoney();
});

// ── GOALS ─────────────────────────────────────────────────────────────────────
function renderGoals() {
  const goals = store.get('goals');
  const list = $('#goalsEntries');

  if (!goals.length) { list.innerHTML = '<p class="empty">No goals set yet. Add your first goal above.</p>'; renderGoalsSummary([]); return; }

  const done = goals.filter(g => parseInt(g.progress) >= 100).length;
  renderGoalsSummary({ total: goals.length, done });

  list.innerHTML = goals.slice().reverse().map(g => {
    const pct = Math.min(100, parseInt(g.progress) || 0);
    const isDone = pct >= 100;
    const daysLeft = g.deadline
      ? Math.ceil((new Date(g.deadline) - new Date()) / 86400000)
      : null;
    const deadlineStr = daysLeft !== null
      ? daysLeft < 0
        ? `<span style="color:var(--red)">Overdue by ${Math.abs(daysLeft)}d</span>`
        : daysLeft === 0
        ? `<span style="color:var(--yellow)">Due today</span>`
        : `${daysLeft}d left`
      : '';

    return `
      <div class="entry-card goal-card">
        <div class="goal-header">
          <div>
            <div class="entry-title">${g.goal}</div>
            <div class="entry-meta">
              <span>${g.category}</span>
              ${deadlineStr ? `<span>${deadlineStr}</span>` : ''}
              ${g.notes ? `<span style="font-style:italic">${g.notes}</span>` : ''}
            </div>
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <span class="priority-badge ${g.priority}">${g.priority}</span>
            <button class="btn-delete" data-id="${g.id}" data-store="goals">✕</button>
          </div>
        </div>
        <div class="progress-bar-wrap">
          <div class="progress-bar-fill ${isDone ? 'done' : ''}" style="width:${pct}%"></div>
        </div>
        <div class="goal-footer">
          <span style="color:${isDone ? 'var(--green)' : 'var(--muted)'}">
            ${isDone ? '✓ Completed' : `${pct}% complete`}
          </span>
          <div style="display:flex;align-items:center;gap:6px;font-size:.8rem;color:var(--muted)">
            Update:
            <input class="progress-edit" type="number" min="0" max="100" value="${pct}"
              data-id="${g.id}" placeholder="%" />
            <button class="btn-add" style="padding:4px 10px;font-size:.8rem"
              data-update="${g.id}">Save</button>
          </div>
        </div>
      </div>`;
  }).join('');

  // Update progress handlers
  $$('[data-update]', list).forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.update;
      const inp = $(`[data-id="${id}"].progress-edit`, list);
      const goals = store.get('goals');
      const idx = goals.findIndex(g => g.id === id);
      if (idx !== -1) {
        goals[idx].progress = Math.min(100, Math.max(0, parseInt(inp.value) || 0));
        store.set('goals', goals);
        renderGoals();
      }
    });
  });
}

function renderGoalsSummary({ total, done } = {}) {
  const el = $('#goalsSummary');
  if (!total) { el.innerHTML = ''; return; }
  el.innerHTML = `
    <div class="stat"><span class="label">Total</span><span class="val blue">${total}</span></div>
    <div class="stat"><span class="label">Completed</span><span class="val green">${done}</span></div>
    <div class="stat"><span class="label">In Progress</span><span class="val yellow">${total - done}</span></div>`;
}

$('#goalsForm').addEventListener('submit', e => {
  e.preventDefault();
  const data = formData(e.target);
  data.id = uid();
  const goals = store.get('goals');
  goals.push(data);
  store.set('goals', goals);
  e.target.reset();
  renderGoals();
});

// ── Global delete ─────────────────────────────────────────────────────────────
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-store][data-id]');
  if (!btn || btn.classList.contains('progress-edit')) return;
  const { store: key, id } = btn.dataset;
  const items = store.get(key).filter(i => i.id !== id);
  store.set(key, items);
  const renders = { trades: renderTrading, gym: renderGym, eating: renderEating, money: renderMoney, goals: renderGoals };
  renders[key]?.();
});

// ── Init ──────────────────────────────────────────────────────────────────────
renderTrading();
renderGym();
renderEating();
renderMoney();
renderGoals();

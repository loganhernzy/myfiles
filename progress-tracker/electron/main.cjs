const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const Database = require('better-sqlite3');

const isDev = process.env.NODE_ENV !== 'production';

let db;

function initDB() {
  const dbPath = path.join(app.getPath('userData'), 'progress-tracker.db');
  db = new Database(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS trades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      symbol TEXT NOT NULL,
      type TEXT NOT NULL,
      entry REAL NOT NULL,
      exit REAL,
      quantity REAL NOT NULL,
      pnl REAL,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      name TEXT NOT NULL,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workout_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      sets INTEGER NOT NULL,
      reps INTEGER NOT NULL,
      weight REAL,
      FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      category TEXT NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      category TEXT NOT NULL,
      target_value REAL,
      current_value REAL DEFAULT 0,
      unit TEXT,
      deadline TEXT,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS goal_milestones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      goal_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      completed INTEGER DEFAULT 0,
      FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE CASCADE
    );
  `);
}

// --- IPC Handlers ---

// Trades
ipcMain.handle('trades:getAll', () => db.prepare('SELECT * FROM trades ORDER BY date DESC').all());
ipcMain.handle('trades:add', (_, trade) => {
  const stmt = db.prepare(
    'INSERT INTO trades (date, symbol, type, entry, exit, quantity, pnl, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const result = stmt.run(trade.date, trade.symbol, trade.type, trade.entry, trade.exit ?? null, trade.quantity, trade.pnl ?? null, trade.notes ?? null);
  return { id: result.lastInsertRowid, ...trade };
});
ipcMain.handle('trades:delete', (_, id) => db.prepare('DELETE FROM trades WHERE id = ?').run(id));

// Workouts
ipcMain.handle('workouts:getAll', () => {
  const workouts = db.prepare('SELECT * FROM workouts ORDER BY date DESC').all();
  return workouts.map(w => ({
    ...w,
    exercises: db.prepare('SELECT * FROM exercises WHERE workout_id = ?').all(w.id),
  }));
});
ipcMain.handle('workouts:add', (_, workout) => {
  const wStmt = db.prepare('INSERT INTO workouts (date, name, notes) VALUES (?, ?, ?)');
  const wResult = wStmt.run(workout.date, workout.name, workout.notes ?? null);
  const wId = wResult.lastInsertRowid;
  const exStmt = db.prepare('INSERT INTO exercises (workout_id, name, sets, reps, weight) VALUES (?, ?, ?, ?, ?)');
  const exercises = (workout.exercises || []).map(ex => {
    const exResult = exStmt.run(wId, ex.name, ex.sets, ex.reps, ex.weight ?? null);
    return { id: exResult.lastInsertRowid, ...ex };
  });
  return { id: wId, ...workout, exercises };
});
ipcMain.handle('workouts:delete', (_, id) => db.prepare('DELETE FROM workouts WHERE id = ?').run(id));

// Transactions
ipcMain.handle('transactions:getAll', () => db.prepare('SELECT * FROM transactions ORDER BY date DESC').all());
ipcMain.handle('transactions:add', (_, tx) => {
  const stmt = db.prepare('INSERT INTO transactions (date, category, type, amount, description) VALUES (?, ?, ?, ?, ?)');
  const result = stmt.run(tx.date, tx.category, tx.type, tx.amount, tx.description ?? null);
  return { id: result.lastInsertRowid, ...tx };
});
ipcMain.handle('transactions:delete', (_, id) => db.prepare('DELETE FROM transactions WHERE id = ?').run(id));

// Goals
ipcMain.handle('goals:getAll', () => {
  const goals = db.prepare('SELECT * FROM goals ORDER BY created_at DESC').all();
  return goals.map(g => ({
    ...g,
    milestones: db.prepare('SELECT * FROM goal_milestones WHERE goal_id = ?').all(g.id),
  }));
});
ipcMain.handle('goals:add', (_, goal) => {
  const gStmt = db.prepare(
    'INSERT INTO goals (title, description, category, target_value, current_value, unit, deadline) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const gResult = gStmt.run(goal.title, goal.description ?? null, goal.category, goal.target_value ?? null, goal.current_value ?? 0, goal.unit ?? null, goal.deadline ?? null);
  const gId = gResult.lastInsertRowid;
  const mStmt = db.prepare('INSERT INTO goal_milestones (goal_id, title) VALUES (?, ?)');
  const milestones = (goal.milestones || []).map(m => {
    const mResult = mStmt.run(gId, m.title);
    return { id: mResult.lastInsertRowid, goal_id: gId, title: m.title, completed: 0 };
  });
  return { id: gId, ...goal, milestones };
});
ipcMain.handle('goals:update', (_, goal) => {
  db.prepare('UPDATE goals SET current_value = ?, status = ? WHERE id = ?').run(goal.current_value, goal.status, goal.id);
  return goal;
});
ipcMain.handle('goals:toggleMilestone', (_, { id, completed }) => {
  db.prepare('UPDATE goal_milestones SET completed = ? WHERE id = ?').run(completed ? 1 : 0, id);
});
ipcMain.handle('goals:delete', (_, id) => db.prepare('DELETE FROM goals WHERE id = ?').run(id));

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    backgroundColor: '#0f172a',
  });

  if (isDev) {
    win.loadURL('http://localhost:5173');
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  initDB();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

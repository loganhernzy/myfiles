import { useEffect, useState } from 'react';
import { Plus, Trash2, TrendingUp, TrendingDown, X } from 'lucide-react';
import type { Trade } from '../types';

const today = () => new Date().toISOString().split('T')[0];

const empty = (): Omit<Trade, 'id'> => ({
  date: today(),
  symbol: '',
  type: 'long',
  entry: 0,
  exit: undefined,
  quantity: 1,
  pnl: undefined,
  notes: '',
});

export default function TradingView() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(empty());

  useEffect(() => {
    window.api.trades.getAll().then(setTrades);
  }, []);

  const stats = {
    total: trades.length,
    totalPnl: trades.reduce((s, t) => s + (t.pnl ?? 0), 0),
    wins: trades.filter((t) => (t.pnl ?? 0) > 0).length,
    winRate: trades.length ? Math.round((trades.filter((t) => (t.pnl ?? 0) > 0).length / trades.length) * 100) : 0,
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const pnl =
      form.exit != null
        ? form.type === 'long'
          ? (form.exit - form.entry) * form.quantity
          : (form.entry - form.exit) * form.quantity
        : undefined;
    const trade = await window.api.trades.add({ ...form, pnl });
    setTrades((prev) => [trade, ...prev]);
    setShowForm(false);
    setForm(empty());
  }

  async function deleteTrade(id: number) {
    await window.api.trades.delete(id);
    setTrades((prev) => prev.filter((t) => t.id !== id));
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-white">Trading</h2>
          <p className="text-slate-400 text-sm">Track your trades and performance</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={16} /> Log Trade
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total Trades', value: stats.total },
          { label: 'Total P&L', value: `$${stats.totalPnl.toFixed(2)}`, color: stats.totalPnl >= 0 ? 'text-emerald-400' : 'text-red-400' },
          { label: 'Win Rate', value: `${stats.winRate}%`, color: stats.winRate >= 50 ? 'text-emerald-400' : 'text-red-400' },
          { label: 'Wins', value: `${stats.wins} / ${stats.total}` },
        ].map((s) => (
          <div key={s.label} className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <p className="text-xs text-slate-400 mb-1">{s.label}</p>
            <p className={`text-xl font-bold ${s.color ?? 'text-white'}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Trade list */}
      <div className="space-y-2">
        {trades.length === 0 && (
          <div className="text-center py-12 text-slate-500">No trades logged yet. Click "Log Trade" to start.</div>
        )}
        {trades.map((t) => (
          <div key={t.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex items-center gap-4">
            <div className={`rounded-lg p-2 ${t.type === 'long' ? 'bg-emerald-900/50' : 'bg-red-900/50'}`}>
              {t.type === 'long' ? <TrendingUp size={18} className="text-emerald-400" /> : <TrendingDown size={18} className="text-red-400" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-white">{t.symbol.toUpperCase()}</span>
                <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${t.type === 'long' ? 'bg-emerald-900 text-emerald-300' : 'bg-red-900 text-red-300'}`}>
                  {t.type.toUpperCase()}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Entry: ${t.entry} {t.exit != null ? `→ Exit: $${t.exit}` : '(open)'} · Qty: {t.quantity} · {t.date}
              </p>
              {t.notes && <p className="text-xs text-slate-500 truncate mt-0.5">{t.notes}</p>}
            </div>
            <div className="text-right shrink-0">
              {t.pnl != null && (
                <p className={`font-bold text-sm ${t.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {t.pnl >= 0 ? '+' : ''}${t.pnl.toFixed(2)}
                </p>
              )}
            </div>
            <button onClick={() => deleteTrade(t.id!)} className="text-slate-600 hover:text-red-400 transition-colors">
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>

      {/* Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-2xl border border-slate-700 w-full max-w-md">
            <div className="flex items-center justify-between p-4 border-b border-slate-700">
              <h3 className="font-semibold text-white">Log Trade</h3>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Symbol">
                  <input required value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} placeholder="AAPL" className={input} />
                </Field>
                <Field label="Date">
                  <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={input} />
                </Field>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Type">
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'long' | 'short' })} className={input}>
                    <option value="long">Long</option>
                    <option value="short">Short</option>
                  </select>
                </Field>
                <Field label="Entry $">
                  <input required type="number" step="0.01" value={form.entry || ''} onChange={(e) => setForm({ ...form, entry: parseFloat(e.target.value) })} className={input} />
                </Field>
                <Field label="Exit $">
                  <input type="number" step="0.01" value={form.exit ?? ''} onChange={(e) => setForm({ ...form, exit: e.target.value ? parseFloat(e.target.value) : undefined })} placeholder="optional" className={input} />
                </Field>
              </div>
              <Field label="Quantity">
                <input required type="number" step="0.01" value={form.quantity || ''} onChange={(e) => setForm({ ...form, quantity: parseFloat(e.target.value) })} className={input} />
              </Field>
              <Field label="Notes">
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="optional" className={input} />
              </Field>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 text-sm">Cancel</button>
                <button type="submit" className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm">Save Trade</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const input = 'w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs text-slate-400 mb-1">{label}</label>
      {children}
    </div>
  );
}

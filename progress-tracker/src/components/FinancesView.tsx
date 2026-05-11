import { useEffect, useState } from 'react';
import { Plus, Trash2, X, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import type { Transaction } from '../types';

const today = () => new Date().toISOString().split('T')[0];

const INCOME_CATS = ['Salary', 'Trading', 'Freelance', 'Investment', 'Other'];
const EXPENSE_CATS = ['Rent', 'Food', 'Transport', 'Health', 'Entertainment', 'Gym', 'Subscriptions', 'Other'];

const emptyTx = (): Omit<Transaction, 'id'> => ({
  date: today(), category: 'Salary', type: 'income', amount: 0, description: '',
});

export default function FinancesView() {
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyTx());
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');

  useEffect(() => {
    window.api.transactions.getAll().then(setTxs);
  }, []);

  const income = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const net = income - expenses;

  const visible = txs.filter((t) => filter === 'all' || t.type === filter);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const tx = await window.api.transactions.add(form as Transaction);
    setTxs((prev) => [tx, ...prev]);
    setShowForm(false);
    setForm(emptyTx());
  }

  async function deleteTx(id: number) {
    await window.api.transactions.delete(id);
    setTxs((prev) => prev.filter((t) => t.id !== id));
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-white">Finances</h2>
          <p className="text-slate-400 text-sm">Track income and expenses</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={16} /> Add Transaction
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <p className="text-xs text-slate-400 mb-1">Total Income</p>
          <p className="text-xl font-bold text-emerald-400">${income.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <p className="text-xs text-slate-400 mb-1">Total Expenses</p>
          <p className="text-xl font-bold text-red-400">${expenses.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <p className="text-xs text-slate-400 mb-1">Net Balance</p>
          <p className={`text-xl font-bold ${net >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {net >= 0 ? '+' : ''}${net.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Filter */}
      <div className="flex gap-2 mb-4">
        {(['all', 'income', 'expense'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize ${filter === f ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="space-y-2">
        {visible.length === 0 && (
          <div className="text-center py-12 text-slate-500">No transactions yet. Click "Add Transaction" to start.</div>
        )}
        {visible.map((t) => (
          <div key={t.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex items-center gap-4">
            <div className={`rounded-lg p-2 ${t.type === 'income' ? 'bg-emerald-900/50' : 'bg-red-900/50'}`}>
              {t.type === 'income' ? <ArrowUpCircle size={18} className="text-emerald-400" /> : <ArrowDownCircle size={18} className="text-red-400" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-white">{t.category}</span>
                {t.description && <span className="text-xs text-slate-400 truncate">· {t.description}</span>}
              </div>
              <p className="text-xs text-slate-500">{t.date}</p>
            </div>
            <p className={`font-bold text-sm ${t.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
              {t.type === 'income' ? '+' : '-'}${t.amount.toFixed(2)}
            </p>
            <button onClick={() => deleteTx(t.id!)} className="text-slate-600 hover:text-red-400 transition-colors">
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-2xl border border-slate-700 w-full max-w-md">
            <div className="flex items-center justify-between p-4 border-b border-slate-700">
              <h3 className="font-semibold text-white">Add Transaction</h3>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Type">
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'income' | 'expense', category: e.target.value === 'income' ? 'Salary' : 'Rent' })} className={inp}>
                    <option value="income">Income</option>
                    <option value="expense">Expense</option>
                  </select>
                </Field>
                <Field label="Date">
                  <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inp} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Category">
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inp}>
                    {(form.type === 'income' ? INCOME_CATS : EXPENSE_CATS).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Amount ($)">
                  <input required type="number" step="0.01" min="0.01" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) })} className={inp} />
                </Field>
              </div>
              <Field label="Description (optional)">
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Netflix, groceries..." className={inp} />
              </Field>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 text-sm">Cancel</button>
                <button type="submit" className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inp = 'w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs text-slate-400 mb-1">{label}</label>
      {children}
    </div>
  );
}

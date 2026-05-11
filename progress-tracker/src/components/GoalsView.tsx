import { useEffect, useState } from 'react';
import { Plus, Trash2, X, CheckCircle2, Circle, ChevronDown, ChevronUp } from 'lucide-react';
import type { Goal } from '../types';

const CATEGORIES = ['Trading', 'Gym', 'Finance', 'Health', 'Learning', 'Personal', 'Other'];

const emptyGoal = (): Omit<Goal, 'id'> => ({
  title: '',
  description: '',
  category: 'Personal',
  target_value: undefined,
  current_value: 0,
  unit: '',
  deadline: '',
  status: 'active',
  milestones: [{ title: '', completed: 0 }],
});

export default function GoalsView() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [form, setForm] = useState(emptyGoal());
  const [editingProgress, setEditingProgress] = useState<{ id: number; value: number } | null>(null);

  useEffect(() => {
    window.api.goals.getAll().then(setGoals);
  }, []);

  function addMilestone() {
    setForm({ ...form, milestones: [...form.milestones, { title: '', completed: 0 }] });
  }

  function updateMilestone(i: number, title: string) {
    const milestones = form.milestones.map((m, idx) => (idx === i ? { ...m, title } : m));
    setForm({ ...form, milestones });
  }

  function removeMilestone(i: number) {
    setForm({ ...form, milestones: form.milestones.filter((_, idx) => idx !== i) });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...form, milestones: form.milestones.filter((m) => m.title.trim()) };
    const goal = await window.api.goals.add(payload as Goal);
    setGoals((prev) => [goal, ...prev]);
    setShowForm(false);
    setForm(emptyGoal());
  }

  async function deleteGoal(id: number) {
    await window.api.goals.delete(id);
    setGoals((prev) => prev.filter((g) => g.id !== id));
  }

  async function toggleMilestone(goalId: number, mId: number, completed: boolean) {
    await window.api.goals.toggleMilestone({ id: mId, completed });
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? { ...g, milestones: g.milestones.map((m) => (m.id === mId ? { ...m, completed: completed ? 1 : 0 } : m)) }
          : g
      )
    );
  }

  async function saveProgress(goal: Goal) {
    if (!editingProgress) return;
    const ep = editingProgress;
    const updated = await window.api.goals.update({ id: goal.id!, current_value: ep.value, status: goal.status });
    setGoals((prev) => prev.map((g) => (g.id === updated.id ? { ...g, current_value: ep.value } : g)));
    setEditingProgress(null);
  }

  const active = goals.filter((g) => g.status === 'active').length;
  const done = goals.filter((g) => g.status === 'completed').length;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-white">Goals</h2>
          <p className="text-slate-400 text-sm">Set goals and track your milestones</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={16} /> New Goal
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <p className="text-xs text-slate-400 mb-1">Active Goals</p>
          <p className="text-2xl font-bold text-white">{active}</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <p className="text-xs text-slate-400 mb-1">Completed</p>
          <p className="text-2xl font-bold text-emerald-400">{done}</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <p className="text-xs text-slate-400 mb-1">Total Goals</p>
          <p className="text-2xl font-bold text-white">{goals.length}</p>
        </div>
      </div>

      <div className="space-y-3">
        {goals.length === 0 && (
          <div className="text-center py-12 text-slate-500">No goals yet. Click "New Goal" to get started.</div>
        )}
        {goals.map((g) => {
          const pct = g.target_value ? Math.min(100, Math.round((g.current_value / g.target_value) * 100)) : 0;
          const milestonesDone = g.milestones.filter((m) => m.completed).length;
          const isExpanded = expanded === g.id;

          return (
            <div key={g.id} className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-white">{g.title}</span>
                      <span className="text-xs px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">{g.category}</span>
                      <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${g.status === 'completed' ? 'bg-emerald-900 text-emerald-300' : g.status === 'paused' ? 'bg-yellow-900 text-yellow-300' : 'bg-indigo-900 text-indigo-300'}`}>
                        {g.status}
                      </span>
                    </div>
                    {g.description && <p className="text-xs text-slate-400 mt-0.5">{g.description}</p>}
                    {g.deadline && <p className="text-xs text-slate-500 mt-0.5">Deadline: {g.deadline}</p>}

                    {/* Progress bar */}
                    {g.target_value != null && (
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-slate-400">
                            {g.current_value}{g.unit ? ` ${g.unit}` : ''} / {g.target_value}{g.unit ? ` ${g.unit}` : ''}
                          </span>
                          <span className="text-white font-medium">{pct}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${pct >= 100 ? 'bg-emerald-400' : 'bg-indigo-500'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {editingProgress?.id === g.id ? (
                          <div className="flex items-center gap-2 mt-2">
                            <input
                              type="number" step="any"
                              value={editingProgress!.value}
                              onChange={(e) => setEditingProgress({ id: g.id!, value: +e.target.value })}
                              className="w-24 bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-white"
                            />
                            <button onClick={() => saveProgress(g)} className="text-xs text-emerald-400 hover:text-emerald-300">Save</button>
                            <button onClick={() => setEditingProgress(null)} className="text-xs text-slate-500 hover:text-slate-300">Cancel</button>
                          </div>
                        ) : (
                          <button onClick={() => setEditingProgress({ id: g.id!, value: g.current_value })} className="text-xs text-indigo-400 hover:text-indigo-300 mt-1">
                            Update progress
                          </button>
                        )}
                      </div>
                    )}

                    {/* Milestones summary */}
                    {g.milestones.length > 0 && (
                      <p className="text-xs text-slate-400 mt-2">
                        Milestones: {milestonesDone}/{g.milestones.length} done
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {g.milestones.length > 0 && (
                      <button onClick={() => setExpanded(isExpanded ? null : g.id!)} className="text-slate-400 hover:text-white p-1">
                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>
                    )}
                    <button onClick={() => deleteGoal(g.id!)} className="text-slate-600 hover:text-red-400 transition-colors p-1">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Milestones expanded */}
              {isExpanded && g.milestones.length > 0 && (
                <div className="border-t border-slate-700 px-4 py-3 space-y-2">
                  {g.milestones.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => toggleMilestone(g.id!, m.id!, !m.completed)}
                      className="w-full flex items-center gap-2 text-left hover:bg-slate-700/50 rounded px-1 py-0.5 transition-colors"
                    >
                      {m.completed ? (
                        <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                      ) : (
                        <Circle size={15} className="text-slate-500 shrink-0" />
                      )}
                      <span className={`text-sm ${m.completed ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                        {m.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-2xl border border-slate-700 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-slate-700 sticky top-0 bg-slate-800">
              <h3 className="font-semibold text-white">New Goal</h3>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <Field label="Goal Title">
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Hit $10k profit this month" className={inp} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Category">
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inp}>
                    {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Deadline (optional)">
                  <input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className={inp} />
                </Field>
              </div>
              <Field label="Description (optional)">
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="More context..." className={inp} />
              </Field>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Target value">
                  <input type="number" step="any" value={form.target_value ?? ''} onChange={(e) => setForm({ ...form, target_value: e.target.value ? +e.target.value : undefined })} placeholder="e.g. 10000" className={inp} />
                </Field>
                <Field label="Current value">
                  <input type="number" step="any" value={form.current_value} onChange={(e) => setForm({ ...form, current_value: +e.target.value })} className={inp} />
                </Field>
                <Field label="Unit (optional)">
                  <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="$, lbs, km..." className={inp} />
                </Field>
              </div>

              <div className="border-t border-slate-700 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-white">Milestones</p>
                  <button type="button" onClick={addMilestone} className="text-xs text-indigo-400 hover:text-indigo-300">+ Add milestone</button>
                </div>
                <div className="space-y-2">
                  {form.milestones.map((m, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        value={m.title}
                        onChange={(e) => updateMilestone(i, e.target.value)}
                        placeholder={`Milestone ${i + 1}`}
                        className={`${inp} flex-1`}
                      />
                      {form.milestones.length > 1 && (
                        <button type="button" onClick={() => removeMilestone(i)} className="text-slate-500 hover:text-red-400"><X size={14} /></button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 text-sm">Cancel</button>
                <button type="submit" className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm">Create Goal</button>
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

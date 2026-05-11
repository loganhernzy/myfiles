import { useEffect, useState } from 'react';
import { Plus, Trash2, X, Dumbbell } from 'lucide-react';
import type { Workout, Exercise } from '../types';

const today = () => new Date().toISOString().split('T')[0];

const emptyExercise = (): Exercise => ({ name: '', sets: 3, reps: 10, weight: undefined });

const emptyWorkout = () => ({ date: today(), name: '', notes: '', exercises: [emptyExercise()] });

export default function GymView() {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyWorkout());

  useEffect(() => {
    window.api.workouts.getAll().then(setWorkouts);
  }, []);

  const totalWorkouts = workouts.length;
  const totalVolume = workouts.reduce(
    (s, w) => s + w.exercises.reduce((es, e) => es + (e.weight ?? 0) * e.sets * e.reps, 0),
    0
  );

  function addExercise() {
    setForm({ ...form, exercises: [...form.exercises, emptyExercise()] });
  }

  function removeExercise(i: number) {
    setForm({ ...form, exercises: form.exercises.filter((_, idx) => idx !== i) });
  }

  function updateExercise(i: number, patch: Partial<Exercise>) {
    const exercises = form.exercises.map((e, idx) => (idx === i ? { ...e, ...patch } : e));
    setForm({ ...form, exercises });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const workout = await window.api.workouts.add(form as Workout);
    setWorkouts((prev) => [workout, ...prev]);
    setShowForm(false);
    setForm(emptyWorkout());
  }

  async function deleteWorkout(id: number) {
    await window.api.workouts.delete(id);
    setWorkouts((prev) => prev.filter((w) => w.id !== id));
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-white">Gym</h2>
          <p className="text-slate-400 text-sm">Track your workouts and volume</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={16} /> Log Workout
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <p className="text-xs text-slate-400 mb-1">Total Workouts</p>
          <p className="text-2xl font-bold text-white">{totalWorkouts}</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <p className="text-xs text-slate-400 mb-1">Total Volume (lbs)</p>
          <p className="text-2xl font-bold text-white">{totalVolume.toLocaleString()}</p>
        </div>
      </div>

      <div className="space-y-3">
        {workouts.length === 0 && (
          <div className="text-center py-12 text-slate-500">No workouts logged yet. Click "Log Workout" to start.</div>
        )}
        {workouts.map((w) => (
          <div key={w.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="bg-indigo-900/50 rounded-lg p-2"><Dumbbell size={18} className="text-indigo-400" /></div>
                <div>
                  <p className="font-semibold text-white">{w.name}</p>
                  <p className="text-xs text-slate-400">{w.date}{w.notes ? ` · ${w.notes}` : ''}</p>
                </div>
              </div>
              <button onClick={() => deleteWorkout(w.id!)} className="text-slate-600 hover:text-red-400 transition-colors">
                <Trash2 size={15} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {w.exercises.map((ex, i) => (
                <div key={i} className="bg-slate-700/50 rounded-lg px-3 py-2">
                  <p className="text-sm font-medium text-white">{ex.name}</p>
                  <p className="text-xs text-slate-400">
                    {ex.sets} × {ex.reps}{ex.weight ? ` @ ${ex.weight}lbs` : ''}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-2xl border border-slate-700 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-slate-700 sticky top-0 bg-slate-800">
              <h3 className="font-semibold text-white">Log Workout</h3>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Workout Name">
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Push Day, Legs..." className={inp} />
                </Field>
                <Field label="Date">
                  <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inp} />
                </Field>
              </div>
              <Field label="Notes (optional)">
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Felt strong today..." className={inp} />
              </Field>

              <div className="border-t border-slate-700 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-white">Exercises</p>
                  <button type="button" onClick={addExercise} className="text-xs text-indigo-400 hover:text-indigo-300">+ Add exercise</button>
                </div>
                <div className="space-y-2">
                  {form.exercises.map((ex, i) => (
                    <div key={i} className="bg-slate-700/50 rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <input
                          required value={ex.name} onChange={(e) => updateExercise(i, { name: e.target.value })}
                          placeholder="Exercise name" className={`${inp} flex-1`}
                        />
                        {form.exercises.length > 1 && (
                          <button type="button" onClick={() => removeExercise(i)} className="ml-2 text-slate-500 hover:text-red-400"><X size={14} /></button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Field label="Sets">
                          <input type="number" required min={1} value={ex.sets} onChange={(e) => updateExercise(i, { sets: +e.target.value })} className={inp} />
                        </Field>
                        <Field label="Reps">
                          <input type="number" required min={1} value={ex.reps} onChange={(e) => updateExercise(i, { reps: +e.target.value })} className={inp} />
                        </Field>
                        <Field label="Weight (lbs)">
                          <input type="number" step="0.5" value={ex.weight ?? ''} onChange={(e) => updateExercise(i, { weight: e.target.value ? +e.target.value : undefined })} placeholder="0" className={inp} />
                        </Field>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 text-sm">Cancel</button>
                <button type="submit" className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm">Save Workout</button>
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

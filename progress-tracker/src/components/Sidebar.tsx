import { TrendingUp, Dumbbell, DollarSign, Target } from 'lucide-react';
import type { View } from '../App';

const nav: { id: View; label: string; icon: React.ReactNode }[] = [
  { id: 'goals', label: 'Goals', icon: <Target size={20} /> },
  { id: 'trading', label: 'Trading', icon: <TrendingUp size={20} /> },
  { id: 'gym', label: 'Gym', icon: <Dumbbell size={20} /> },
  { id: 'finances', label: 'Finances', icon: <DollarSign size={20} /> },
];

interface Props {
  current: View;
  onChange: (v: View) => void;
}

export default function Sidebar({ current, onChange }: Props) {
  return (
    <aside className="w-56 bg-slate-800 border-r border-slate-700 flex flex-col shrink-0">
      <div className="drag-region h-8 shrink-0" />
      <div className="px-4 pb-4">
        <h1 className="text-lg font-bold text-white tracking-tight">Progress</h1>
        <p className="text-xs text-slate-400">Track everything</p>
      </div>

      <nav className="flex-1 px-2 space-y-1">
        {nav.map(({ id, label, icon }) => (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={`no-drag w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              current === id
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:bg-slate-700 hover:text-white'
            }`}
          >
            {icon}
            {label}
          </button>
        ))}
      </nav>

      <div className="p-4 text-xs text-slate-600">v1.0.0</div>
    </aside>
  );
}

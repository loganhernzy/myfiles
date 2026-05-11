import { useState } from 'react';
import Sidebar from './components/Sidebar';
import TradingView from './components/TradingView';
import GymView from './components/GymView';
import FinancesView from './components/FinancesView';
import GoalsView from './components/GoalsView';

export type View = 'trading' | 'gym' | 'finances' | 'goals';

export default function App() {
  const [view, setView] = useState<View>('goals');

  return (
    <div className="flex h-screen bg-slate-900 overflow-hidden">
      <Sidebar current={view} onChange={setView} />
      <main className="flex-1 overflow-y-auto">
        {view === 'trading' && <TradingView />}
        {view === 'gym' && <GymView />}
        {view === 'finances' && <FinancesView />}
        {view === 'goals' && <GoalsView />}
      </main>
    </div>
  );
}

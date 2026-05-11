export interface Trade {
  id?: number;
  date: string;
  symbol: string;
  type: 'long' | 'short';
  entry: number;
  exit?: number;
  quantity: number;
  pnl?: number;
  notes?: string;
}

export interface Exercise {
  id?: number;
  name: string;
  sets: number;
  reps: number;
  weight?: number;
}

export interface Workout {
  id?: number;
  date: string;
  name: string;
  notes?: string;
  exercises: Exercise[];
}

export interface Transaction {
  id?: number;
  date: string;
  category: string;
  type: 'income' | 'expense';
  amount: number;
  description?: string;
}

export interface Milestone {
  id?: number;
  goal_id?: number;
  title: string;
  completed: number;
}

export interface Goal {
  id?: number;
  title: string;
  description?: string;
  category: string;
  target_value?: number;
  current_value: number;
  unit?: string;
  deadline?: string;
  status: 'active' | 'completed' | 'paused';
  milestones: Milestone[];
}

declare global {
  interface Window {
    api: {
      trades: {
        getAll: () => Promise<Trade[]>;
        add: (t: Trade) => Promise<Trade>;
        delete: (id: number) => Promise<void>;
      };
      workouts: {
        getAll: () => Promise<Workout[]>;
        add: (w: Workout) => Promise<Workout>;
        delete: (id: number) => Promise<void>;
      };
      transactions: {
        getAll: () => Promise<Transaction[]>;
        add: (tx: Transaction) => Promise<Transaction>;
        delete: (id: number) => Promise<void>;
      };
      goals: {
        getAll: () => Promise<Goal[]>;
        add: (g: Goal) => Promise<Goal>;
        update: (g: Partial<Goal> & { id: number }) => Promise<Goal>;
        toggleMilestone: (data: { id: number; completed: boolean }) => Promise<void>;
        delete: (id: number) => Promise<void>;
      };
    };
  }
}

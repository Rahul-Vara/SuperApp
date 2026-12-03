import { useMemo, useState } from 'react';
import {
  CheckSquare,
  CreditCard,
  ListTodo,
  PieChart,
  Plus,
  ShieldCheck,
  Square,
  Trash2,
  Wallet,
} from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card, Input, NoticeBanner } from '@superapp/ui';
import { useCustomerStore, type ExpenseEntry, type TodoEntry } from '@/store/useCustomerStore';

const EXPENSE_CATEGORIES: ExpenseEntry['category'][] = [
  'Food',
  'Grocery',
  'Mobility',
  'Bills',
  'Healthcare',
  'Other',
];

const TODO_TAGS: TodoEntry['tag'][] = ['Daily', 'Shopping', 'Bills', 'Health'];

const UTILITY_BILLERS = [
  'Mobile Prepaid / Postpaid',
  'Electricity Board',
  'DTH & Cable',
  'FASTag Recharge',
  'Broadband & Fiber',
  'Piped Gas & Water',
];

export function FinanceToolsWorkspace() {
  const { expenses, addExpense, removeExpense, todos, addTodo, toggleTodo, removeTodo } =
    useCustomerStore();

  const [upiInput, setUpiInput] = useState('aarav@okicici');
  const [upiStatus, setUpiStatus] = useState<string | null>(null);

  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseEntry['category']>('Food');
  const [expAmount, setExpAmount] = useState('');

  const [todoText, setTodoText] = useState('');
  const [todoTag, setTodoTag] = useState<TodoEntry['tag']>('Daily');
  const [todoFilter, setTodoFilter] = useState<'All' | 'Open' | 'Done'>('All');

  const totalSpend = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amount, 0),
    [expenses],
  );

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of expenses) {
      map.set(item.category, (map.get(item.category) ?? 0) + item.amount);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  const filteredTodos = useMemo(
    () =>
      todos.filter((t) => {
        if (todoFilter === 'Open') return !t.completed;
        if (todoFilter === 'Done') return t.completed;
        return true;
      }),
    [todos, todoFilter],
  );

  const handleValidateUpi = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(upiInput.trim());
    setUpiStatus(
      valid
        ? `Syntax valid (${upiInput.trim()}) — Gateway adapter ready (no live debit executed).`
        : 'Enter a valid UPI ID format such as name@bankhandle.',
    );
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expTitle.trim() || !amt || amt <= 0) return;
    addExpense({
      title: expTitle.trim(),
      category: expCategory,
      amount: Math.round(amt),
      dateLabel: 'Today',
    });
    setExpTitle('');
    setExpAmount('');
  };

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoText.trim()) return;
    addTodo(todoText.trim(), todoTag);
    setTodoText('');
  };

  return (
    <div className="space-y-8">
      <NoticeBanner
        title="Regulated Payment Safety"
        description="Wallet & UPI tools below show authorized gateway readiness and local personal tracking. No real banking transactions are executed or simulated as settled."
        tone="warning"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 1. Wallet & UPI Gateway Preview */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">Wallet &amp; UPI Preview</h2>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  Authorized Gateway Ready
                </p>
              </div>
            </div>
            <Badge variant="warning">Gateway Preview</Badge>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-orange-600 via-rose-600 to-fuchsia-700 p-4 text-white">
            <div className="flex items-center justify-between text-xs text-white/80">
              <span>SuperApp Pay Architecture</span>
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="mt-2 font-display text-xl font-extrabold">NPCI / Razorpay Ready</div>
            <p className="mt-1 text-[11px] text-white/85">
              Keys stay strictly server-side inside apps/backend-api. Never simulated as settled
              cash.
            </p>
          </div>

          <form onSubmit={handleValidateUpi} className="space-y-2">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-200">
              Verify UPI Handle Format
            </label>
            <div className="flex gap-2">
              <Input
                value={upiInput}
                onChange={(e) => setUpiInput(e.target.value)}
                placeholder="name@bank"
                className="h-9 text-xs"
              />
              <Button type="submit" size="sm">
                Check
              </Button>
            </div>
            {upiStatus && (
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                {upiStatus}
              </p>
            )}
          </form>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-200">
              <CreditCard className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" /> BBPS
              Utility Discovery
            </div>
            <div className="grid grid-cols-2 gap-2">
              {UTILITY_BILLERS.map((biller) => (
                <div
                  key={biller}
                  className="rounded-xl border border-[#EAE2D6] bg-[#FAF7F2] px-2.5 py-2 text-[11px] font-semibold text-stone-700 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-200"
                >
                  {biller}
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* 2. Personal Expense Tracker */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <PieChart className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">Expense Tracker</h2>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  Logged Total: {formatCurrency(totalSpend)}
                </p>
              </div>
            </div>
            <Badge variant="success">{expenses.length} entries</Badge>
          </div>

          <form onSubmit={handleAddExpense} className="space-y-2">
            <Input
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="Expense item (e.g. Fuel, Lunch)"
              className="h-9 text-xs"
            />
            <div className="flex gap-2">
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseEntry['category'])}
                aria-label="Expense category"
                className="h-9 flex-1 rounded-xl border border-stone-200 bg-[#FFFDF9] px-2.5 text-xs text-stone-800 dark:border-[#322B37] dark:bg-[#1E1A22] dark:text-stone-100"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <Input
                type="number"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="₹ Amount"
                className="h-9 w-28 text-xs"
              />
              <Button type="submit" size="sm" className="shrink-0">
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>
          </form>

          {/* Spend Breakdown Bars */}
          <div className="space-y-2">
            {categoryTotals.map(([cat, amt]) => {
              const pct = totalSpend > 0 ? Math.round((amt / totalSpend) * 100) : 0;
              return (
                <div key={cat} className="space-y-1 text-[11px]">
                  <div className="flex justify-between font-semibold">
                    <span>{cat}</span>
                    <span>
                      {formatCurrency(amt)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-[#241F29]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 to-rose-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="max-h-48 space-y-1.5 overflow-y-auto pt-1">
            {expenses.map((exp) => (
              <div
                key={exp.id}
                className="flex items-center justify-between rounded-xl border border-[#EAE2D6] px-3 py-2 text-xs dark:border-[#2B252E]"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate font-semibold">{exp.title}</div>
                  <div className="text-[10px] text-stone-400">
                    {exp.category} • {exp.dateLabel}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold">{formatCurrency(exp.amount)}</span>
                  <button
                    type="button"
                    onClick={() => removeExpense(exp.id)}
                    aria-label={`Delete ${exp.title}`}
                    className="text-stone-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* 3. Interactive Daily To-Do List */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
                <ListTodo className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold">Daily To-Do List</h2>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  {todos.filter((t) => !t.completed).length} remaining
                </p>
              </div>
            </div>
            <div className="flex gap-1">
              {(['All', 'Open', 'Done'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTodoFilter(tab)}
                  className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                    todoFilter === tab
                      ? 'bg-orange-600 text-white'
                      : 'bg-stone-100 text-stone-600 dark:bg-[#241F29] dark:text-stone-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleAddTodo} className="space-y-2">
            <Input
              value={todoText}
              onChange={(e) => setTodoText(e.target.value)}
              placeholder="Add task (e.g. Renew car insurance)"
              className="h-9 text-xs"
            />
            <div className="flex gap-2">
              <select
                value={todoTag}
                onChange={(e) => setTodoTag(e.target.value as TodoEntry['tag'])}
                aria-label="Task tag"
                className="h-9 flex-1 rounded-xl border border-stone-200 bg-[#FFFDF9] px-2.5 text-xs text-stone-800 dark:border-[#322B37] dark:bg-[#1E1A22] dark:text-stone-100"
              >
                {TODO_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm">
                <Plus className="h-3.5 w-3.5" /> Add Task
              </Button>
            </div>
          </form>

          <div className="max-h-64 space-y-2 overflow-y-auto">
            {filteredTodos.map((todo) => (
              <div
                key={todo.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE2D6] px-3 py-2 text-xs dark:border-[#2B252E]"
              >
                <button
                  type="button"
                  onClick={() => toggleTodo(todo.id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  {todo.completed ? (
                    <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0 text-stone-400" />
                  )}
                  <span
                    className={`truncate font-medium ${
                      todo.completed ? 'text-stone-400 line-through' : ''
                    }`}
                  >
                    {todo.text}
                  </span>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="secondary">{todo.tag}</Badge>
                  <button
                    type="button"
                    onClick={() => removeTodo(todo.id)}
                    aria-label={`Remove ${todo.text}`}
                    className="text-stone-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}


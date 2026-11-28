// Pure budget calculation helpers. No React, no browser APIs, so they are easy to test.

export interface BudgetData {
  income: { salary: number; additional: number; other: number };
  expenses: {
    rent: number;
    groceries: number;
    transport: number;
    utilities: number;
    internet: number;
    education: number;
    shopping: number;
    entertainment: number;
    other: number;
  };
  goal: { targetAmount: number; monthlyTarget: number };
}

export type ExpenseKey = keyof BudgetData["expenses"];
export type IncomeKey = keyof BudgetData["income"];

export const EXPENSE_LABELS: Record<ExpenseKey, string> = {
  rent: "Rent",
  groceries: "Groceries",
  transport: "Transportation",
  utilities: "Electricity & Utilities",
  internet: "Internet & Mobile",
  education: "Education",
  shopping: "Shopping",
  entertainment: "Entertainment",
  other: "Other",
};

export const INCOME_LABELS: Record<IncomeKey, string> = {
  salary: "Monthly salary",
  additional: "Additional income",
  other: "Other income",
};

export const EMPTY_BUDGET: BudgetData = {
  income: { salary: 0, additional: 0, other: 0 },
  expenses: {
    rent: 0,
    groceries: 0,
    transport: 0,
    utilities: 0,
    internet: 0,
    education: 0,
    shopping: 0,
    entertainment: 0,
    other: 0,
  },
  goal: { targetAmount: 0, monthlyTarget: 0 },
};

export type BudgetStatus = "empty" | "good" | "warning" | "attention";

export interface BudgetSummary {
  totalIncome: number;
  totalExpenses: number;
  remaining: number;
  potentialSavings: number; // never negative
  spentPercent: number;
  savedPercent: number;
  status: BudgetStatus;
  statusMessage: string;
  monthsToGoal: number | null; // null = not computable
  monthsToGoalAtTarget: number | null;
}

/** Round to 2 decimals while avoiding floating point noise (0.1 + 0.2). */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Coerce anything into a finite, non-negative number. */
export function safeNumber(v: unknown): number {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function sum(values: number[]): number {
  return round2(values.reduce((a, b) => a + safeNumber(b), 0));
}

export function percent(part: number, whole: number): number {
  if (!(whole > 0)) return 0;
  return round2((part / whole) * 100);
}

/** Whole months needed to reach `target` saving `monthly` each month. */
export function monthsToReach(target: number, monthly: number, alreadySaved = 0): number | null {
  const remaining = target - alreadySaved;
  if (remaining <= 0) return 0;
  if (!(monthly > 0)) return null;
  return Math.ceil(round2(remaining / monthly));
}

export function calculateSummary(data: BudgetData): BudgetSummary {
  const totalIncome = sum(Object.values(data.income));
  const totalExpenses = sum(Object.values(data.expenses));
  const remaining = round2(totalIncome - totalExpenses);
  const potentialSavings = Math.max(0, remaining);
  const spentPercent = percent(totalExpenses, totalIncome);
  const savedPercent = percent(potentialSavings, totalIncome);

  const target = safeNumber(data.goal.targetAmount);
  const monthlyTarget = safeNumber(data.goal.monthlyTarget);

  let status: BudgetStatus;
  let statusMessage: string;
  if (totalIncome === 0 && totalExpenses === 0) {
    status = "empty";
    statusMessage = "Enter your income and expenses to see your budget status.";
  } else if (totalExpenses > totalIncome) {
    status = "attention";
    statusMessage = `Your expenses are higher than your income by ${formatPKR(Math.abs(remaining))}. Look for expenses you can reduce.`;
  } else if (spentPercent >= 90) {
    status = "warning";
    statusMessage = `You are spending ${spentPercent}% of your income, which leaves very little room for savings.`;
  } else if (monthlyTarget > potentialSavings) {
    status = "warning";
    statusMessage = `Your monthly savings target (${formatPKR(monthlyTarget)}) is more than what is left over (${formatPKR(potentialSavings)}).`;
  } else {
    status = "good";
    statusMessage = `Your expenses are within your income. You can save about ${formatPKR(potentialSavings)} each month.`;
  }

  return {
    totalIncome,
    totalExpenses,
    remaining,
    potentialSavings,
    spentPercent,
    savedPercent,
    status,
    statusMessage,
    monthsToGoal: target > 0 ? monthsToReach(target, potentialSavings) : null,
    monthsToGoalAtTarget: target > 0 ? monthsToReach(target, monthlyTarget) : null,
  };
}

export function formatPKR(n: number): string {
  const rounded = round2(n);
  const hasDecimals = Math.abs(rounded % 1) > 0;
  return (
    "Rs " +
    new Intl.NumberFormat("en-PK", {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(rounded)
  );
}

/** Validate/sanitize untrusted data (from localStorage or an API request). */
export function sanitizeBudget(raw: unknown): BudgetData {
  const r = (raw ?? {}) as Partial<Record<string, Record<string, unknown>>>;
  const out: BudgetData = structuredClone(EMPTY_BUDGET);
  for (const k of Object.keys(out.income) as IncomeKey[]) out.income[k] = safeNumber(r.income?.[k]);
  for (const k of Object.keys(out.expenses) as ExpenseKey[]) out.expenses[k] = safeNumber(r.expenses?.[k]);
  out.goal.targetAmount = safeNumber(r.goal?.targetAmount);
  out.goal.monthlyTarget = safeNumber(r.goal?.monthlyTarget);
  return out;
}

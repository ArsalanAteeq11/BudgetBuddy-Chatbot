import { describe, expect, it } from "vitest";
import { EMPTY_BUDGET, calculateSummary, monthsToReach, round2, sanitizeBudget, type BudgetData } from "@/lib/budget";
import { evaluateExpression } from "@/lib/calculator";
import { runTool } from "@/lib/tools";

const make = (income: number, expenses: number, extra: Partial<BudgetData["goal"]> = {}): BudgetData => ({
  ...structuredClone(EMPTY_BUDGET),
  income: { salary: income, additional: 0, other: 0 },
  expenses: { ...EMPTY_BUDGET.expenses, rent: expenses },
  goal: { targetAmount: 0, monthlyTarget: 0, ...extra },
});

describe("calculateSummary", () => {
  it("matches the spec example (60,000 income, 45,000 expenses)", () => {
    const s = calculateSummary(make(60000, 45000));
    expect(s.totalIncome).toBe(60000);
    expect(s.totalExpenses).toBe(45000);
    expect(s.remaining).toBe(15000);
    expect(s.potentialSavings).toBe(15000);
    expect(s.spentPercent).toBe(75);
    expect(s.savedPercent).toBe(25);
    expect(s.status).toBe("good");
  });
  it("sums multiple sources without float noise", () => {
    const b = make(0, 0);
    b.income = { salary: 0.1, additional: 0.2, other: 0 };
    expect(calculateSummary(b).totalIncome).toBe(0.3);
  });
  it("flags expenses above income as attention with zero savings", () => {
    const s = calculateSummary(make(40000, 45000));
    expect(s.status).toBe("attention");
    expect(s.remaining).toBe(-5000);
    expect(s.potentialSavings).toBe(0);
  });
  it("warns when spending is >= 90% of income", () => {
    expect(calculateSummary(make(50000, 46000)).status).toBe("warning");
    expect(calculateSummary(make(50000, 50000)).status).toBe("warning");
  });
  it("warns when the monthly target exceeds leftover money", () => {
    expect(calculateSummary(make(100000, 50000, { monthlyTarget: 60000 })).status).toBe("warning");
  });
  it("is empty with no data and never divides by zero", () => {
    const s = calculateSummary(EMPTY_BUDGET);
    expect(s.status).toBe("empty");
    expect(s.spentPercent).toBe(0);
    expect(s.savedPercent).toBe(0);
  });
  it("computes months to reach a goal (rounded up)", () => {
    expect(monthsToReach(120000, 10000)).toBe(12);
    expect(monthsToReach(100000, 30000)).toBe(4);
    expect(monthsToReach(1000, 0)).toBeNull();
    expect(monthsToReach(1000, 100, 1000)).toBe(0);
  });
  it("rounds correctly", () => expect(round2(1.005 + 0.0001)).toBe(1.01));
});

describe("sanitizeBudget", () => {
  it("drops junk and negatives", () => {
    const b = sanitizeBudget({ income: { salary: "abc", additional: -5, other: 100 }, expenses: { rent: "2500.5" }, goal: null });
    expect(b.income).toEqual({ salary: 0, additional: 0, other: 100 });
    expect(b.expenses.rent).toBe(2500.5);
  });
  it("handles non-objects", () => expect(sanitizeBudget("x")).toEqual(EMPTY_BUDGET));
});

describe("evaluateExpression", () => {
  it("handles precedence, parentheses and commas", () => {
    expect(evaluateExpression("50,000 * 0.2")).toBe(10000);
    expect(evaluateExpression("(60000 - 45000) / 60000 * 100")).toBe(25);
    expect(evaluateExpression("2 + 3 * 4")).toBe(14);
    expect(evaluateExpression("-(2+3)^2")).toBe(-25);
  });
  it("rejects unsafe or invalid input", () => {
    for (const bad of ["process.exit()", "1 / 0", "2 +", "alert(1)", "", "(1+2", "1;2"]) {
      expect(() => evaluateExpression(bad)).toThrow();
    }
  });
});

describe("tools", () => {
  it("budget_summary", () => {
    expect(runTool("budget_summary", { incomes: [60000], expenses: [45000] })).toMatchObject({
      total_income: 60000, total_expenses: 45000, remaining_balance: 15000, percent_of_income_saved: 25,
    });
  });
  it("split_income 50/30/20 on 50,000", () => {
    const r = runTool("split_income", { income: 50000, categories: [{ name: "Needs", percent: 50 }, { name: "Wants", percent: 30 }, { name: "Savings", percent: 20 }] }) as { split: { amount: number }[] };
    expect(r.split.map((c) => c.amount)).toEqual([25000, 15000, 10000]);
  });
  it("savings_timeline", () => {
    expect(runTool("savings_timeline", { target: 120000, monthly_saving: 7000 })).toMatchObject({ months_needed: 18 });
    expect(runTool("savings_timeline", { target: 100, monthly_saving: 0 })).toHaveProperty("error");
  });
  it("unknown tool and bad calc return errors, not throws", () => {
    expect(runTool("nope", {})).toHaveProperty("error");
    expect(runTool("calculate", { expression: "1/0" })).toHaveProperty("error");
  });
});

import { Type, type FunctionDeclaration } from "@google/genai";
import { evaluateExpression } from "./calculator";
import { monthsToReach, percent, round2, safeNumber, sum } from "./budget";

// Calculation tools exposed to Gemini via function calling. The model decides when
// to call them; the server computes the exact result so numbers are never guessed.

export const toolDeclarations: FunctionDeclaration[] = [
  {
    name: "calculate",
    description:
      "Evaluate an arithmetic expression exactly (supports + - * / % ^ and parentheses). Use for any maths such as percentages, multiplication or division.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        expression: { type: Type.STRING, description: 'e.g. "50000 * 0.2" or "(60000 - 45000) / 60000 * 100"' },
      },
      required: ["expression"],
    },
  },
  {
    name: "budget_summary",
    description:
      "Compute a monthly budget summary from the numbers the USER provided: total income, total expenses, remaining balance, potential savings, percent spent and percent saved.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        incomes: { type: Type.ARRAY, items: { type: Type.NUMBER }, description: "Monthly income amounts" },
        expenses: { type: Type.ARRAY, items: { type: Type.NUMBER }, description: "Monthly expense amounts" },
      },
      required: ["incomes", "expenses"],
    },
  },
  {
    name: "split_income",
    description:
      "Split a monthly income into category amounts by percentages (e.g. 50/30/20). Percentages should add up to 100.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        income: { type: Type.NUMBER, description: "Total monthly income" },
        categories: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: { name: { type: Type.STRING }, percent: { type: Type.NUMBER } },
            required: ["name", "percent"],
          },
        },
      },
      required: ["income", "categories"],
    },
  },
  {
    name: "savings_timeline",
    description:
      "Calculate how many months it takes to reach a savings target, given a monthly saving amount and an optional amount already saved.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        target: { type: Type.NUMBER, description: "Savings target amount" },
        monthly_saving: { type: Type.NUMBER, description: "Amount saved each month" },
        already_saved: { type: Type.NUMBER, description: "Amount already saved (default 0)" },
      },
      required: ["target", "monthly_saving"],
    },
  },
];

type Args = Record<string, unknown>;

const nums = (v: unknown): number[] => (Array.isArray(v) ? v.slice(0, 100).map(safeNumber) : []);

export function runTool(name: string, args: Args): Record<string, unknown> {
  try {
    switch (name) {
      case "calculate":
        return { result: evaluateExpression(String(args.expression ?? "")) };

      case "budget_summary": {
        const totalIncome = sum(nums(args.incomes));
        const totalExpenses = sum(nums(args.expenses));
        const remaining = round2(totalIncome - totalExpenses);
        const potentialSavings = Math.max(0, remaining);
        return {
          total_income: totalIncome,
          total_expenses: totalExpenses,
          remaining_balance: remaining,
          potential_monthly_savings: potentialSavings,
          percent_of_income_spent: percent(totalExpenses, totalIncome),
          percent_of_income_saved: percent(potentialSavings, totalIncome),
          status: remaining < 0 ? "expenses exceed income" : "within income",
        };
      }

      case "split_income": {
        const income = safeNumber(args.income);
        const cats = Array.isArray(args.categories) ? (args.categories as Args[]).slice(0, 20) : [];
        const split = cats.map((c) => ({
          name: String(c.name ?? "").slice(0, 50),
          percent: safeNumber(c.percent),
          amount: round2((income * safeNumber(c.percent)) / 100),
        }));
        const totalPercent = round2(split.reduce((a, c) => a + c.percent, 0));
        return { income, split, total_percent: totalPercent, percentages_sum_to_100: totalPercent === 100 };
      }

      case "savings_timeline": {
        const target = safeNumber(args.target);
        const monthly = safeNumber(args.monthly_saving);
        const saved = safeNumber(args.already_saved);
        const months = monthsToReach(target, monthly, saved);
        if (months === null) return { error: "Monthly saving must be greater than 0" };
        return {
          target,
          already_saved: saved,
          monthly_saving: monthly,
          months_needed: months,
          years_and_months: `${Math.floor(months / 12)} years ${months % 12} months`,
          progress_percent_now: percent(saved, target),
        };
      }

      default:
        return { error: `Unknown tool: ${name}` };
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Calculation failed" };
  }
}

/**
 * Expense list & suggestion tuning. See the `configure-expense-list` skill
 * (.claude/skills/configure-expense-list/SKILL.md) before changing these.
 */

/** Expenses loaded per chunk: first render and every "scroll to bottom". */
export const EXPENSES_PAGE_SIZE = 50;

/** Quick-pick chips (category, counterparty): most used in the last N expenses… */
export const SUGGEST_TOP_WINDOW = 100;
/** …showing this many chips. */
export const SUGGEST_TOP_COUNT = 12;

/** Picker order: options sorted by how often they were used in the last N expenses, then by name. */
export const SUGGEST_SORT_WINDOW = 200;

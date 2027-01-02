/** HQ budget per approved hour: $8.50. */
export const BUDGET_CENTS_PER_HOUR = 850;

export type Label = "actual" | "published" | "estimate";

/** Every money value says what it is, how old it is and where it came from. */
export interface MoneyValue {
  cents: number;
  label: Label;
  asOf: string | null;
  source: string;
}

export const budgetCents = (approvedHours: number) => Math.round(approvedHours * BUDGET_CENTS_PER_HOUR);

export const payoutCents = (approvedHours: number, centsPerHour: number) =>
  Math.round(approvedHours * centsPerHour);

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const formatCents = (cents: number) => usd.format(cents / 100);

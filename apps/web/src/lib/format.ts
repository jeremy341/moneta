import { formatCents } from "@moneta/db";

/** Shown where we have no value. */
export const dash = "-";

export const num = (n: number | null | undefined) =>
  n === null || n === undefined ? dash : Math.round(n).toLocaleString("en-US");

export const decimal = (n: number | null | undefined) =>
  n === null || n === undefined ? dash : n.toLocaleString("en-US", { maximumFractionDigits: 1 });

export const money = (cents: number | null | undefined) =>
  cents === null || cents === undefined ? dash : formatCents(cents);

/** Large totals without cents. */
export const dollars = (cents: number | null | undefined) =>
  cents === null || cents === undefined ? dash : `${cents < 0 ? "-" : ""}$${Math.round(Math.abs(cents) / 100).toLocaleString("en-US")}`;

const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
/** 12,400 as 12.4K, for axes. */
export const compact = (n: number) => short.format(n);
export const compactDollars = (cents: number) => `${cents < 0 ? "-" : ""}$${short.format(Math.abs(cents) / 100)}`;

export const percent = (share: number | null | undefined) =>
  share === null || share === undefined ? dash : `${(share * 100).toFixed(share > 0 && share < 0.1 ? 1 : 0)}%`;

/** Adds values, ignoring missing ones. Null if all are missing. */
export const total = (values: (number | null)[]) => {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};

/** HCB's own transaction kinds. */
const types: Record<string, string> = {
  card_charge: "Card charges",
  card_grant: "Card grants",
  card_grant_return: "Card grants returned",
  transfer: "Transfers",
  donation: "Donations",
  invoice: "Invoices",
  ach_transfer: "ACH transfers",
  check: "Checks",
  check_deposit: "Check deposits",
  reimbursed_expense: "Reimbursements",
  bank_account_transaction: "Bank transactions",
  wire_transfer: "Wire transfers",
  wise_transfer: "Wise transfers",
  paypal_transfer: "PayPal transfers",
  hcb_fee: "HCB fees",
};

export const typeName = (type: string) => types[type] ?? type.replaceAll("_", " ");

/** Nodes and links for the money flow chart. */
export function flow(rows: { type: string; in: number; out: number }[], middle: string) {
  const nodes = [{ name: middle }];
  const links: { source: string; target: string; value: number }[] = [];
  let balance = 0;
  for (const row of rows) {
    balance += row.in - row.out;
    if (row.in > 0) {
      const name = `${typeName(row.type)} in`;
      nodes.push({ name });
      links.push({ source: name, target: middle, value: row.in / 100 });
    }
    if (row.out > 0) {
      const name = `${typeName(row.type)} out`;
      nodes.push({ name });
      links.push({ source: middle, target: name, value: row.out / 100 });
    }
  }
  if (balance > 0) {
    nodes.push({ name: "Not spent" });
    links.push({ source: middle, target: "Not spent", value: balance / 100 });
  }
  return { nodes, links };
}

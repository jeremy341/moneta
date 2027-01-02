// Chart colours. The categorical set passes the dataviz validator on black; keep the order.
export const SERIES = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181"] as const;
export const OTHER = "#5c5c5c";
/** One blue in order, dim to bright, for groups that have an order, such as hours per project. */
export const STEPS = ["#1c4a7d", "#2460a0", "#2f76c2", "#3987e5", "#63a8f5", "#9ccbff"] as const;
export const MONEY_IN = "#4ac26b";
export const MONEY_OUT = "#f75f63";

/** One blue from dim to bright, for "how much". */
const RAMP = ["#10273f", "#17416b", "#2160a0", "#3987e5", "#86c0ff"] as const;
export const EMPTY = "#141414";

/** Colour of a value against the largest one. Square root, so small values stay visible. */
export function heat(value: number, max: number) {
  if (value <= 0 || max <= 0) return EMPTY;
  return RAMP[Math.min(RAMP.length - 1, Math.floor(Math.sqrt(value / max) * RAMP.length))]!;
}

export const RAMP_STEPS = [EMPTY, ...RAMP];

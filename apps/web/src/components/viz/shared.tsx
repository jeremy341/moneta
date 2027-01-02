import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const count = (value: number) => value.toLocaleString("en-US");

export const usd = (value: number) => `${value < 0 ? "-" : ""}$${Math.abs(value).toLocaleString("en-US")}`;

const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
/** Dollars in the short form an axis has room for, such as $120K. */
export const usdShort = (value: number) => `${value < 0 ? "-" : ""}$${short.format(Math.abs(value))}`;

export const CHART_MARGIN ={ top: 16, right: 24, bottom: 36, left: 56 };

/** Charts take their height from the class, not from a fixed ratio. */
export const CHART_SIZE = { aspectRatio: "auto", className: "h-60", margin: CHART_MARGIN };

export function ChartHeader({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="font-medium">{title}</h2>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      {children}
    </div>
  );
}

export function Toggle<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="inline-flex rounded-md border p-0.5 text-xs">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className={cn(
            "cursor-pointer rounded px-2.5 py-1",
            id === value ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children = "No data yet." }: { children?: ReactNode }) {
  return <p className="py-6 text-muted-foreground">{children}</p>;
}

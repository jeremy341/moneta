import { curveStepAfter } from "d3-shape";
import { Area } from "@/components/charts/area";
import { AreaChart } from "@/components/charts/area-chart";
import { Bar } from "@/components/charts/bar";
import { BarChart } from "@/components/charts/bar-chart";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { Grid } from "@/components/charts/grid";
import { ChartTooltip } from "@/components/charts/tooltip/chart-tooltip";
import { XAxis } from "@/components/charts/x-axis";
import { YAxis } from "@/components/charts/y-axis";
import { localDate, monthName } from "@/lib/dates";
import { CHART_SIZE, ChartHeader, Empty, usd, usdShort } from "./shared";

interface Props {
  /** Every month, in whole cents. `net` is the running difference. */
  months: { month: string; in: number; out: number; net: number }[];
}

/** The running difference on top, and money in (up) and out (down) per month below it. */
export function MoneyChart({ months }: Props) {
  const balance = months.map((m) => ({ date: localDate(m.month), net: m.net / 100 }));
  const flows = months.map((m) => ({ month: monthName(m.month), in: m.in / 100, out: -m.out / 100 }));

  if (months.length === 0) {
    return (
      <>
        <ChartHeader title="In minus out, running total" />
        <Empty>No HCB data.</Empty>
      </>
    );
  }

  return (
    <>
      <ChartHeader title="In minus out, running total" note="From the matched HCB organization" />
      <AreaChart data={balance} {...CHART_SIZE}>
        <Grid horizontal />
        <Area dataKey="net" fillOpacity={0.3} curve={curveStepAfter} />
        <XAxis numTicks={{ base: 3, sm: 5 }} labels={months.map((m) => monthName(m.month))} />
        <YAxis formatValue={usdShort} />
        <ChartTooltip
          rows={(point) => [{ color: "var(--chart-1)", label: "Running total", value: usd(point.net as number) }]}
        />
      </AreaChart>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <h3 className="font-medium">Money in and out per month</h3>
        <p className="flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <i className="size-2 rounded-xs bg-money-in" /> In
          </span>
          <span className="flex items-center gap-1.5">
            <i className="size-2 rounded-xs bg-money-out" /> Out
          </span>
        </p>
      </div>
      <BarChart data={flows} xDataKey="month" barGap={0.3} stacked {...CHART_SIZE}>
        <Grid horizontal />
        <Bar dataKey="in" fill="var(--money-in)" lineCap="butt" />
        <Bar dataKey="out" fill="var(--money-out)" lineCap="butt" />
        <BarXAxis maxLabels={{ base: 4, sm: 6 }} />
        <YAxis formatValue={usdShort} />
        <ChartTooltip
          rows={(point) => [
            { color: "var(--money-in)", label: "In", value: usd(point.in as number) },
            { color: "var(--money-out)", label: "Out", value: usd(-(point.out as number)) },
          ]}
        />
      </BarChart>
    </>
  );
}

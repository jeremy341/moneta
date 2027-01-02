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
import { dayLabels, localDate } from "@/lib/dates";
import { CHART_SIZE, ChartHeader, Empty, usd } from "./shared";

interface Props {
  /** Whole cents. */
  weeks: { week: string; in: number; out: number; net: number }[];
}

/** The balance on top, and money in (up) and out (down) per week below it. */
export function MoneyChart({ weeks }: Props) {
  const labels = dayLabels(weeks.map((w) => w.week));
  const balance = weeks.map((w) => ({ date: localDate(w.week), net: w.net / 100 }));
  const flows = weeks.map((w, i) => ({ week: labels[i]!, in: w.in / 100, out: -w.out / 100 }));

  if (weeks.length === 0) {
    return (
      <>
        <ChartHeader title="Money not yet spent" />
        <Empty>No HCB data.</Empty>
      </>
    );
  }

  return (
    <>
      <ChartHeader title="Money not yet spent" note="Running difference of matched HCB transactions" />
      <AreaChart data={balance} {...CHART_SIZE}>
        <Grid horizontal />
        <Area dataKey="net" fillOpacity={0.3} curve={curveStepAfter} />
        <XAxis numTicks={{ base: 3, sm: 5 }} />
        <YAxis formatValue={usd} />
        <ChartTooltip
          rows={(point) => [{ color: "var(--chart-1)", label: "Not spent", value: usd(point.net as number) }]}
        />
      </AreaChart>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <h3 className="font-medium">Money in and out per week</h3>
        <p className="flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <i className="size-2 rounded-xs bg-money-in" /> In
          </span>
          <span className="flex items-center gap-1.5">
            <i className="size-2 rounded-xs bg-money-out" /> Out
          </span>
        </p>
      </div>
      <BarChart data={flows} xDataKey="week" barGap={0.3} stacked {...CHART_SIZE}>
        <Grid horizontal />
        <Bar dataKey="in" fill="var(--money-in)" lineCap="butt" />
        <Bar dataKey="out" fill="var(--money-out)" lineCap="butt" />
        <BarXAxis maxLabels={{ base: 4, sm: 6 }} />
        <YAxis formatValue={usd} />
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

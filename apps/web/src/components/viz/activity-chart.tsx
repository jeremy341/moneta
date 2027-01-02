import { useState } from "react";
import { Bar } from "@/components/charts/bar";
import { BarChart } from "@/components/charts/bar-chart";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { Grid } from "@/components/charts/grid";
import { ChartTooltip } from "@/components/charts/tooltip/chart-tooltip";
import { YAxis } from "@/components/charts/y-axis";
import { dayLabels } from "@/lib/dates";
import { CHART_SIZE, ChartHeader, count, Empty, Toggle } from "./shared";

const names = { ships: "Ships", hours: "Approved hours", shippers: "Shippers" } as const;
type Measure = keyof typeof names;

interface Props {
  weeks: { week: string; ships: number; hours: number; shippers: number }[];
  /** Shippers only make sense for one program: one person can ship to several. */
  measures: Measure[];
}

export function ActivityChart({ weeks, measures }: Props) {
  const [measure, setMeasure] = useState<Measure>(measures[0]!);
  const labels = dayLabels(weeks.map((w) => w.week));
  const data = weeks.map((w, i) => ({ week: labels[i]!, [measure]: w[measure] }));

  return (
    <>
      <ChartHeader
        title={`${names[measure]} per week`}
        note={measure === "shippers" ? "A count of activity in each week, not retention" : undefined}
      >
        <Toggle options={measures.map((m) => [m, names[m]] as const)} value={measure} onChange={setMeasure} />
      </ChartHeader>
      {weeks.length === 0 ? (
        <Empty />
      ) : (
        <BarChart key={measure} data={data} xDataKey="week" barGap={0.3} {...CHART_SIZE}>
          <Grid horizontal />
          <Bar dataKey={measure} lineCap={3} />
          <BarXAxis maxLabels={{ base: 4, sm: 6 }} />
          <YAxis formatValue={count} />
          <ChartTooltip
            rows={(point) => [{ color: "var(--chart-1)", label: names[measure], value: count(point[measure] as number) }]}
          />
        </BarChart>
      )}
    </>
  );
}

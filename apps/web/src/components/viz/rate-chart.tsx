import { curveStepAfter } from "d3-shape";
import { Grid } from "@/components/charts/grid";
import { Line } from "@/components/charts/line";
import { LineChart } from "@/components/charts/line-chart";
import { ChartTooltip } from "@/components/charts/tooltip/chart-tooltip";
import { XAxis } from "@/components/charts/x-axis";
import { YAxis } from "@/components/charts/y-axis";
import { localDate } from "@/lib/dates";
import { CHART_SIZE, ChartHeader, Empty, usd } from "./shared";

interface Props {
  points: { date: string; cents: number }[];
}

export function RateChart({ points }: Props) {
  const data = points.map((p) => ({ date: localDate(p.date), rate: p.cents / 100 }));
  return (
    <>
      <ChartHeader title="Hourly rate over time" note="Published" />
      {data.length === 0 ? (
        <Empty>No published rate yet.</Empty>
      ) : (
        <LineChart data={data} {...CHART_SIZE}>
          <Grid horizontal />
          <Line dataKey="rate" curve={curveStepAfter} fadeEdges={false} />
          <XAxis numTicks={{ base: 3, sm: 4 }} />
          <YAxis formatValue={usd} />
          <ChartTooltip
            rows={(point) => [{ color: "var(--chart-1)", label: "Per hour", value: usd(point.rate as number) }]}
          />
        </LineChart>
      )}
    </>
  );
}

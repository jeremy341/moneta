import { Bar } from "@/components/charts/bar";
import { BarChart } from "@/components/charts/bar-chart";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { Grid } from "@/components/charts/grid";
import { ChartTooltip } from "@/components/charts/tooltip/chart-tooltip";
import { YAxis } from "@/components/charts/y-axis";
import { CHART_SIZE, ChartHeader, count, Empty } from "./shared";

const colors = ["var(--chart-1)", "var(--chart-2)"];

interface Props {
  title: string;
  names: string[];
  /** One list per program, starting at its first week. */
  values: number[][];
}

export function CompareChart({ title, names, values }: Props) {
  const length = Math.max(0, ...values.map((v) => v.length));
  const data = Array.from({ length }, (_, week) => ({
    week: `W${week + 1}`,
    a: values[0]?.[week] ?? 0,
    b: values[1]?.[week] ?? 0,
  }));

  return (
    <>
      <ChartHeader title={title} note="By week of each program">
        <p className="flex flex-wrap gap-4 text-xs text-muted-foreground">
          {names.map((name, i) => (
            <span key={name} className="flex items-center gap-1.5">
              <i className="size-2 rounded-xs" style={{ background: colors[i] }} /> {name}
            </span>
          ))}
        </p>
      </ChartHeader>
      {length === 0 ? (
        <Empty />
      ) : (
        <BarChart data={data} xDataKey="week" barGap={0.25} {...CHART_SIZE}>
          <Grid horizontal />
          <Bar dataKey="a" fill={colors[0]} lineCap={2} />
          <Bar dataKey="b" fill={colors[1]} lineCap={2} />
          <BarXAxis maxLabels={{ base: 4, sm: 8 }} />
          <YAxis formatValue={count} />
          <ChartTooltip
            rows={(point) =>
              names.map((name, i) => ({ color: colors[i]!, label: name, value: count(point[i ? "b" : "a"] as number) }))
            }
          />
        </BarChart>
      )}
    </>
  );
}

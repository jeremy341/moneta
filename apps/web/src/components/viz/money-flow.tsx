import { SankeyChart } from "@/components/charts/sankey/sankey-chart";
import { SankeyLink } from "@/components/charts/sankey/sankey-link";
import { SankeyNode } from "@/components/charts/sankey/sankey-node";
import { SankeyTooltip } from "@/components/charts/sankey/sankey-tooltip";
import { ChartHeader, count, Empty, usd } from "./shared";

interface Props {
  nodes: { name: string }[];
  links: { source: string; target: string; value: number }[];
  /** Set to false where the page already has a heading. */
  heading?: boolean;
  /** What the values are. Money unless said otherwise. */
  unit?: "usd" | "shippers";
  /** Taller than usual where there are many names. */
  tall?: boolean;
}

export function MoneyFlow({ nodes, links, heading = true, unit = "usd", tall = false }: Props) {
  const show = unit === "usd" ? usd : (n: number) => `${count(n)} shippers`;
  // The chart refers to nodes by position, and its built-in value labels assume
  // another unit, so the amount goes into the node name.
  const index = new Map(nodes.map((node, i) => [node.name, i]));
  const through = (i: number) => {
    const side = (end: "source" | "target") =>
      links.filter((l) => index.get(l[end]) === i).reduce((sum, l) => sum + l.value, 0);
    return Math.max(side("source"), side("target"));
  };
  const data = {
    nodes: nodes.map((node, i) => ({ name: `${node.name} ${unit === "usd" ? usd(through(i)) : count(through(i))}` })),
    links: links.map((l) => ({ source: index.get(l.source)!, target: index.get(l.target)!, value: l.value })),
  };

  // Room beside the chart for the longest name.
  const side = Math.min(240, Math.max(130, ...data.nodes.map((node) => node.name.length * 7.4)));

  return (
    <>
      {heading && <ChartHeader title="Where the money came from and went" note="Matched HCB transactions" />}
      {links.length === 0 ? (
        <Empty>No HCB data, so there is no money flow to show.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[40rem]">
            <SankeyChart
              data={data}
              aspectRatio="auto"
              className={tall ? "h-[34rem]" : "h-80"}
              margin={{ top: 16, right: side, bottom: 16, left: side }}
              nodeWidth={10}
              nodePadding={22}
            >
              <SankeyLink stroke="var(--chart-1)" strokeOpacity={0.25} useGradient={false} />
              <SankeyNode fill="var(--chart-1)" lineCap={2} showValueLabels={false} />
              <SankeyTooltip formatValue={show} />
            </SankeyChart>
          </div>
        </div>
      )}
    </>
  );
}

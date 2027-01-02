import { SankeyChart } from "@/components/charts/sankey/sankey-chart";
import { SankeyLink } from "@/components/charts/sankey/sankey-link";
import { SankeyNode } from "@/components/charts/sankey/sankey-node";
import { SankeyTooltip } from "@/components/charts/sankey/sankey-tooltip";
import { ChartHeader, Empty, usd } from "./shared";

interface Props {
  nodes: { name: string }[];
  links: { source: string; target: string; value: number }[];
}

export function MoneyFlow({ nodes, links }: Props) {
  // The chart refers to nodes by position, and its built-in value labels assume
  // another unit, so the amount goes into the node name.
  const index = new Map(nodes.map((node, i) => [node.name, i]));
  const through = (i: number) => {
    const side = (end: "source" | "target") =>
      links.filter((l) => index.get(l[end]) === i).reduce((sum, l) => sum + l.value, 0);
    return Math.max(side("source"), side("target"));
  };
  const data = {
    nodes: nodes.map((node, i) => ({ name: `${node.name} ${usd(through(i))}` })),
    links: links.map((l) => ({ source: index.get(l.source)!, target: index.get(l.target)!, value: l.value })),
  };

  return (
    <>
      <ChartHeader title="Where the money came from and went" note="Matched HCB transactions" />
      {links.length === 0 ? (
        <Empty>No HCB data, so there is no money flow to show.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[40rem]">
            <SankeyChart
              data={data}
              aspectRatio="auto"
              className="h-80"
              margin={{ top: 16, right: 170, bottom: 16, left: 170 }}
              nodeWidth={10}
              nodePadding={22}
            >
              <SankeyLink stroke="var(--chart-1)" strokeOpacity={0.25} useGradient={false} />
              <SankeyNode fill="var(--chart-1)" lineCap={2} showValueLabels={false} />
              <SankeyTooltip formatValue={usd} />
            </SankeyChart>
          </div>
        </div>
      )}
    </>
  );
}

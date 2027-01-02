// shadcn tables. Rendered on the server only, so they ship no script.
import type { Label, MoneyValue } from "@moneta/db";
import { LabelBadge } from "@/components/label-badge";
import { TypeIcon } from "@/components/TypeIcon";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { dash, money, num, typeName } from "@/lib/format";

export function ProgramsTable({
  programs,
}: {
  programs: {
    slug: string;
    name: string;
    status: string | null;
    category: string | null;
    ships: number | null;
    hours: number | null;
    rateCents: number | null;
    budgetCents: number | null;
    spendCents: number | null;
  }[];
}) {
  return (
    <Table className="tabular-nums">
      <TableHeader>
        <TableRow>
          <TableHead>Program</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Category</TableHead>
          <TableHead className="text-right">Ships</TableHead>
          <TableHead className="text-right">Hours</TableHead>
          <TableHead className="text-right">Rate</TableHead>
          <TableHead className="text-right">Budget (est.)</TableHead>
          <TableHead className="text-right">HCB spending</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {programs.map((p) => (
          <TableRow key={p.slug}>
            <TableCell>
              <a className="font-medium underline-offset-4 hover:underline" href={`/programs/${p.slug}`}>
                {p.name}
              </a>
            </TableCell>
            <TableCell className="text-muted-foreground">{p.status ?? dash}</TableCell>
            <TableCell className="text-muted-foreground">{p.category ?? dash}</TableCell>
            <TableCell className="text-right">{num(p.ships)}</TableCell>
            <TableCell className="text-right">{num(p.hours)}</TableCell>
            <TableCell className="text-right">{p.rateCents === null ? dash : `${money(p.rateCents)}/h`}</TableCell>
            <TableCell className="text-right">{money(p.budgetCents)}</TableCell>
            <TableCell className="text-right">{money(p.spendCents)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Rows are tinted by direction. No names of cardholders or recipients. */
export function TransactionsTable({
  transactions,
}: {
  transactions: {
    id: string;
    date: string;
    type: string;
    amountCents: number;
    /** Leave out on a program page, where every row is the same program. */
    program?: string | null;
    slug?: string | null;
  }[];
}) {
  const withProgram = transactions.some((t) => t.program !== undefined);
  return (
    <Table className="tabular-nums">
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Category</TableHead>
          {withProgram && <TableHead>Program</TableHead>}
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((t) => {
          const incoming = t.amountCents > 0;
          return (
            <TableRow
              key={t.id}
              className={incoming ? "bg-money-in-row hover:bg-money-in-row" : "bg-money-out-row hover:bg-money-out-row"}
            >
              <TableCell className="text-muted-foreground">{t.date}</TableCell>
              <TableCell>
                <span className="flex items-center gap-2">
                  <TypeIcon type={t.type} /> {typeName(t.type)}
                </span>
              </TableCell>
              {withProgram && (
                <TableCell>
                  {t.slug ? (
                    <a className="underline-offset-4 hover:underline" href={`/programs/${t.slug}`}>
                      {t.program}
                    </a>
                  ) : (
                    "Unassigned"
                  )}
                </TableCell>
              )}
              <TableCell className={cn("text-right", incoming && "text-money-in")}>
                {incoming ? "+" : ""}
                {money(t.amountCents)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export function MoneyTable({ rows }: { rows: [string, MoneyValue | null, string?][] }) {
  return (
    <Table className="tabular-nums">
      <TableHeader>
        <TableRow>
          <TableHead>Money</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead>Label</TableHead>
          <TableHead>Source</TableHead>
          <TableHead className="text-right">As of</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(([name, value, unit = ""]) => (
          <TableRow key={name}>
            <TableCell>{name}</TableCell>
            <TableCell className="text-right">{value ? money(value.cents) + unit : dash}</TableCell>
            <TableCell>{value && <LabelBadge label={value.label as Label} />}</TableCell>
            <TableCell className="text-muted-foreground">{value?.source ?? "not available"}</TableCell>
            <TableCell className="text-right text-muted-foreground">{value?.asOf ?? ""}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function CompareTable({
  programs,
  rows,
}: {
  programs: { slug: string; name: string }[];
  rows: { name: string; values: string[] }[];
}) {
  return (
    <Table className="tabular-nums">
      <TableHeader>
        <TableRow>
          <TableHead />
          {programs.map((p) => (
            <TableHead key={p.slug} className="text-right whitespace-normal">
              <a className="underline-offset-4 hover:underline" href={`/programs/${p.slug}`}>
                {p.name}
              </a>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.name}>
            <TableCell className="whitespace-normal text-muted-foreground">{row.name}</TableCell>
            {row.values.map((value, i) => (
              <TableCell key={programs[i]!.slug} className="text-right">
                {value}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

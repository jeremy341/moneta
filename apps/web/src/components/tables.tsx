// shadcn tables. Rendered on the server only, so they ship no script.
import type { MoneyValue } from "@moneta/db";
import { TypeIcon } from "@/components/TypeIcon";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { dash, money, typeName } from "@/lib/format";

/** The sign and colour give the direction. No names of cardholders or recipients. */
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
          <TableHead className={withProgram ? "max-sm:hidden" : ""}>Kind</TableHead>
          {withProgram && <TableHead>Program</TableHead>}
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((t) => {
          const incoming = t.amountCents > 0;
          return (
            <TableRow key={t.id}>
              <TableCell className="text-muted-foreground">{t.date}</TableCell>
              <TableCell className={withProgram ? "max-sm:hidden" : ""}>
                <span className="flex items-center gap-2">
                  <TypeIcon type={t.type} /> {typeName(t.type)}
                </span>
              </TableCell>
              {withProgram && (
                <TableCell className="max-w-40 truncate">
                  {t.slug ? (
                    <a className="underline-offset-4 hover:underline" href={`/programs/${t.slug}`}>
                      {t.program}
                    </a>
                  ) : (
                    "Unassigned"
                  )}
                </TableCell>
              )}
              <TableCell className={cn("text-right", incoming ? "text-money-in" : "text-money-out")}>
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
            <TableCell>
              <span className={cn(value?.label === "estimate" && "border-b border-dashed border-muted-foreground")}>{value?.label}</span>
            </TableCell>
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

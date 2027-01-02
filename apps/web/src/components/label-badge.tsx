import type { Label } from "@moneta/db";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Says whether a number is actual, published or an estimate. Dashed = estimate. */
export function LabelBadge({ label }: { label: Label }) {
  return (
    <Badge variant="outline" className={cn("font-normal text-muted-foreground", label === "estimate" && "border-dashed border-muted-foreground")}>
      {label}
    </Badge>
  );
}

import { ArrowRightLeft, CalendarDays, CircleDollarSign, Gift, HeartHandshake, Package, Receipt } from "lucide-react";

const icons = {
  hq_transfer: ArrowRightLeft,
  sponsor: HeartHandshake,
  prize: Gift,
  shipping: Package,
  event: CalendarDays,
  fee: Receipt,
};

export function TypeIcon({ type }: { type: string }) {
  const Icon = icons[type as keyof typeof icons] ?? CircleDollarSign;
  return (
    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border bg-card">
      <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
    </span>
  );
}

import { ArrowRightLeft, CircleDollarSign, CreditCard, FileText, HeartHandshake, Landmark, Receipt } from "lucide-react";

const icons = {
  card_charge: CreditCard,
  transfer: ArrowRightLeft,
  donation: HeartHandshake,
  invoice: FileText,
  ach_transfer: Landmark,
  bank_account_transaction: Landmark,
  reimbursed_expense: Receipt,
};

export function TypeIcon({ type }: { type: string }) {
  const Icon = icons[type as keyof typeof icons] ?? CircleDollarSign;
  return <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />;
}

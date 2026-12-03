import Link from "next/link";
import { Ban, CircleCheck, Clock, CreditCard, FlaskConical, Syringe, type LucideIcon } from "lucide-react";

import { StatusPill } from "@/components/ui/status-pill";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { OrderSummary } from "@/lib/data/orders";
import { formatDate, formatMoney } from "@/lib/format";
import { ORDER_STATUS_LABELS, ROUTE_LABELS, type OrderStatus } from "@/lib/orders/constants";

const STATUS: Record<OrderStatus, { tone: "warning" | "success" | "neutral" | "info" | "danger"; icon: LucideIcon }> = {
  sent_to_patient: { tone: "warning", icon: CreditCard },
  paid: { tone: "info", icon: Clock },
  sample_taken: { tone: "info", icon: Syringe },
  results_in: { tone: "success", icon: FlaskConical },
  reviewed: { tone: "success", icon: CircleCheck },
  cancelled: { tone: "neutral", icon: Ban },
};

export function OrderStatusPill({ status, refunded = false }: { status: OrderStatus; refunded?: boolean }) {
  return <StatusPill tone={STATUS[status].tone} icon={STATUS[status].icon} label={refunded ? "Refunded" : ORDER_STATUS_LABELS[status]} />;
}

export function OrdersTable({
  rows,
  base,
  showPatient,
  actions,
}: {
  rows: OrderSummary[];
  base?: string;
  showPatient: boolean;
  /** What the signed-in person can do to an order, in its own row. Empty for an order with nothing to do. */
  actions?: (row: OrderSummary) => React.ReactNode;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Order</TableHead>
          {showPatient ? <TableHead>Patient</TableHead> : null}
          <TableHead>How</TableHead>
          <TableHead>Due by</TableHead>
          <TableHead>Price</TableHead>
          <TableHead>Status</TableHead>
          {actions ? <TableHead>Actions</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.id}>
            <TableCell>
              {base ? (
                <Link href={`${base}/${r.id}`} className="text-content underline underline-offset-4">
                  {r.panelName}
                </Link>
              ) : (
                r.panelName
              )}
              <span className="type-small text-content-muted"> · {r.orderRef}</span>
            </TableCell>
            {showPatient ? (
              <TableCell>
                <Link href={`/clinic/patients/${r.patientId}`} className="text-content underline underline-offset-4">
                  {r.patientName}
                </Link>
                <span className="type-small text-content-muted"> · {r.clinicRef}</span>
              </TableCell>
            ) : null}
            <TableCell>{r.route ? ROUTE_LABELS[r.route] : "Not recorded"}</TableCell>
            <TableCell>{r.dueBy ? formatDate(r.dueBy) : "No date"}</TableCell>
            <TableCell>
              {formatMoney(r.pricePence)}
              {r.partRefundedPence > 0 ? <span className="type-small block text-content-muted">{formatMoney(r.partRefundedPence)} refunded</span> : null}
            </TableCell>
            <TableCell>
              <OrderStatusPill status={r.status} refunded={Boolean(r.refundedAt)} />
            </TableCell>
            {actions ? <TableCell>{actions(r)}</TableCell> : null}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

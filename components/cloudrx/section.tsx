import { CancelCloudRxForm, CheckCloudRxButton, SendToCloudRxForm, SettleCloudRxForm } from "@/components/cloudrx/forms";
import { FlaskConical } from "lucide-react";

import { AlertBar } from "@/components/ui/alert-bar";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { COURIERS } from "@/lib/cloudrx/client";
import { getPatientForCloudRx, listCloudRxOrders } from "@/lib/data/cloudrx";
import { isCloudRxEnabled, isCloudRxSandbox } from "@/lib/env";
import { formatDate, formatTime } from "@/lib/format";

const OURS: Record<string, string> = { sending: "Being sent: not confirmed by CloudRx yet", failed: "Not sent", received: "Received by CloudRx", cancelled: "Cancelled" };

/** On a repeat request: orders sent to CloudRx, and the form a doctor sends one with. */
export async function CloudRxSection({ requestId, patientId, itemNames, userId, isDoctor, canCheck, approved }: { requestId: string; patientId: string; itemNames: string[]; userId: string; isDoctor: boolean; canCheck: boolean; approved: boolean }) {
  const on = isCloudRxEnabled();
  const orders = await listCloudRxOrders(requestId, userId);
  const live = orders.some((o) => o.status !== "failed" && o.status !== "cancelled");
  const canSend = on && isDoctor && approved && !live;
  if (orders.length === 0 && !canSend) return null;
  const patient = canSend ? await getPatientForCloudRx(patientId) : null;
  return (
    <Card className="mb-6">
      <CardTitle>CloudRx</CardTitle>
      <CardContent className="flex flex-col gap-4">
        {on && isCloudRxSandbox() ? (
          <AlertBar tone="info" icon={FlaskConical} lead="Test system.">
            CloudRx is set to its sandbox: orders are not dispensed. Use made-up patients only.
          </AlertBar>
        ) : null}
        {orders.map((o) => (
          <div key={o.id} className="flex flex-col gap-2 border-b border-surface-border pb-4 last:border-0 last:pb-0">
            <p className="type-body">
              {OURS[o.status] ?? `CloudRx: ${o.status}`}
              {o.cloudRxOrderId ? `. Order ${o.cloudRxOrderId}` : ""}, our reference {o.clinicOrderId}. Sent {formatDate(o.sentAt)} at {formatTime(o.sentAt)}.
              {o.trackingId ? ` Tracking ${o.trackingId}.` : ""}
              {o.dispatchedAt ? ` Dispatched ${formatDate(o.dispatchedAt)}.` : ""}
              {o.lastError ? ` ${o.lastError}` : ""}
              {o.cancelReason ? ` Reason: ${o.cancelReason}` : ""}
            </p>
            <ul className="type-small text-content-muted">
              {o.items.map((item, i) => (
                <li key={i}>
                  {item.medication}: {item.pack} {item.pack === 1 ? "pack" : "packs"}, quantity {item.quantity}. {item.dosageInstructions}
                </li>
              ))}
            </ul>
            {o.status === "sending" && isDoctor ? <SettleCloudRxForm id={o.id} /> : null}
            {on && o.cloudRxOrderId && o.status !== "cancelled" ? (
              <div className="flex flex-wrap items-start gap-4">
                {canCheck ? <CheckCloudRxButton id={o.id} /> : null}
                {isDoctor ? <CancelCloudRxForm id={o.id} /> : null}
              </div>
            ) : null}
          </div>
        ))}
        {canSend && patient ? (
          patient.patient ? (
            <SendToCloudRxForm requestId={requestId} itemNames={itemNames} couriers={COURIERS.map((c) => ({ code: c.code, label: c.label }))} />
          ) : (
            <p className="type-body text-content-muted">Before it can go to CloudRx, the patient&apos;s record needs {patient.missing.join(", ")}. A PA adds these under their contact details.</p>
          )
        ) : null}
      </CardContent>
    </Card>
  );
}

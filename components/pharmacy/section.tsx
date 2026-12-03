import { ClosePrescriptionForm, PharmacyPrescriptionForm } from "@/components/pharmacy/forms";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { listEmailedPrescriptions, listPharmacies } from "@/lib/data/pharmacy";
import { getMyStaffId } from "@/lib/data/patient-record";
import { isPharmacyEmailOn } from "@/lib/env";
import { formatDate, formatTime } from "@/lib/format";

const STATE = { sent: "Sent", failed: "Not sent", unknown: "Not confirmed: check with the pharmacy" } as const;

/** On a repeat request: the prescriptions emailed to a pharmacy, and the form a doctor writes one on. */
export async function PharmacySection({ requestId, itemNames, userId, isDoctor, approved }: { requestId: string; itemNames: string[]; userId: string; isDoctor: boolean; approved: boolean }) {
  const on = isPharmacyEmailOn();
  const sent = await listEmailedPrescriptions(requestId, isDoctor ? await getMyStaffId(userId) : null);
  const canWrite = on && isDoctor && approved && !sent.some((x) => x.state !== "failed");
  if (sent.length === 0 && !canWrite) return null;
  const pharmacies = canWrite ? (await listPharmacies()).filter((p) => p.active && p.email) : [];
  return (
    <Card className="mb-6">
      <CardTitle>Prescription by email</CardTitle>
      <CardContent className="flex flex-col gap-4">
        {sent.map((x) => (
          <div key={x.id} className="flex flex-col gap-2">
            <p className="type-body">
              {x.pharmacyName}: {STATE[x.state]}. Written by {x.prescriberName} on {formatDate(x.createdAt)} at {formatTime(x.createdAt)}.{x.state === "failed" ? "" : " The copy is in the patient's documents."}
            </p>
            {x.state === "unknown" && x.mine ? <ClosePrescriptionForm id={x.id} /> : null}
          </div>
        ))}
        {canWrite ? (
          pharmacies.length === 0 ? (
            <p className="type-body text-content-muted">No pharmacy has an email address yet. An admin adds them under Prescriptions.</p>
          ) : (
            <PharmacyPrescriptionForm requestId={requestId} itemNames={itemNames} pharmacies={pharmacies} />
          )
        ) : null}
      </CardContent>
    </Card>
  );
}

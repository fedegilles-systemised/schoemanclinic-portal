"use client";

import { useActionState, useState } from "react";

import { FormMessage } from "@/components/profile/form-message";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { closePharmacyPrescription, savePharmacy, sendPharmacyPrescription, type PharmacyFormState } from "@/lib/pharmacy/actions";

const initial: PharmacyFormState = {};

export function PharmacyPrescriptionForm({ requestId, itemNames, pharmacies }: { requestId: string; itemNames: string[]; pharmacies: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(sendPharmacyPrescription, initial);
  const [items, setItems] = useState(() => itemNames.map((name) => ({ name, directions: "", quantity: "" })));
  const [pharmacyId, setPharmacyId] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const set = (index: number, key: "name" | "directions" | "quantity", value: string) => setItems((all) => all.map((item, i) => (i === index ? { ...item, [key]: value } : item)));
  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <Field id="pharmacyId" label="Pharmacy">
        <Select id="pharmacyId" name="pharmacyId" value={pharmacyId} onChange={(e) => setPharmacyId(e.target.value)} required>
          <option value="">Choose a pharmacy</option>
          {pharmacies.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>
      {items.map((item, i) => (
        <fieldset key={i} className="grid gap-3 sm:grid-cols-3">
          <legend className="sr-only">Medicine {i + 1}</legend>
          <Field id={`name-${i}`} label="Medicine and strength">
            <Input id={`name-${i}`} value={item.name} onChange={(e) => set(i, "name", e.target.value)} maxLength={200} required />
          </Field>
          <Field id={`directions-${i}`} label="Directions">
            <Input id={`directions-${i}`} value={item.directions} onChange={(e) => set(i, "directions", e.target.value)} maxLength={500} required />
          </Field>
          <Field id={`quantity-${i}`} label="Quantity">
            <Input id={`quantity-${i}`} value={item.quantity} onChange={(e) => set(i, "quantity", e.target.value)} maxLength={100} required />
          </Field>
        </fieldset>
      ))}
      <label className="type-body flex items-start gap-3">
        <input type="checkbox" name="confirmed" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 size-4 accent-secondary" required />
        I have checked this prescription and I am signing it with my signature on file.
      </label>
      <FormMessage state={state} />
      <div>
        <ConfirmButton loading={pending} confirmTitle="Sign and email this prescription?" confirmText="It goes to the pharmacy at once, as a PDF with your signature." confirmLabel="Sign and send">
          Sign and send
        </ConfirmButton>
      </div>
    </form>
  );
}

export function ClosePrescriptionForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(closePharmacyPrescription, initial);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="sent" value="yes" variant="outline" loading={pending}>
          The pharmacy has it
        </Button>
        <Button type="submit" name="sent" value="no" variant="ghost" loading={pending}>
          It did not arrive
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function PharmacyAddressForm({ id, name, email }: { id?: string; name: string; email: string | null }) {
  const [state, action, pending] = useActionState(savePharmacy, initial);
  const [values, setValues] = useState({ name, email: email ?? "" });
  const key = id ?? "new";
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <Field id={`pharmacy-name-${key}`} label="Name">
        <Input id={`pharmacy-name-${key}`} name="name" value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} maxLength={120} required />
      </Field>
      <Field id={`pharmacy-email-${key}`} label="Email for prescriptions">
        <Input id={`pharmacy-email-${key}`} name="email" type="email" value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} maxLength={254} />
      </Field>
      <Button type="submit" variant="outline" loading={pending} aria-label={id ? `Save ${name}` : "Add the pharmacy"}>
        {id ? "Save" : "Add"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}

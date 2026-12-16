"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { addLead, type AddLeadState } from "./actions";
import { SOURCES } from "@/lib/types";

function SaveButton() {
  const { pending } = useFormStatus();
  return <button className="primary" type="submit" disabled={pending}>{pending ? "Sine-save…" : "Save lead"}</button>;
}

export default function AddLeadForm() {
  const [state, action] = useActionState<AddLeadState, FormData>(addLead, {});
  return (
    <form action={action} className="stack">
      <input name="name" placeholder="Pangalan" required aria-label="Name" />
      <input name="phone" placeholder="09XX XXX XXXX (optional)" inputMode="tel" aria-label="Mobile" />
      <select name="source" aria-label="Source" defaultValue="messenger">{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>
      <textarea name="message" rows={3} placeholder="Unang message niya, hal. “HM po?”" aria-label="First message" />
      <label className="row muted" style={{ flexWrap: "nowrap" }}><input type="checkbox" name="consent" style={{ width: "auto", flex: "none" }} /> Pumayag siya sa SMS follow-ups</label>
      {state.error && <p className="err" role="alert">{state.error}</p>}
      <SaveButton />
    </form>
  );
}

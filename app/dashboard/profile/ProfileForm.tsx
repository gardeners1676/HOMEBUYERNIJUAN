"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { saveProfile, type ProfileState } from "../actions";
import type { Agent } from "@/lib/types";

function SaveButton() {
  const { pending } = useFormStatus();
  return <button className="primary" type="submit" disabled={pending}>{pending ? "Sine-save…" : "I-save ang profile"}</button>;
}

export default function ProfileForm({ agent }: { agent: Agent }) {
  const [state, action] = useActionState<ProfileState, FormData>(saveProfile, {});
  return (
    <form action={action} className="stack" style={{ maxWidth: 520 }}>
      <label htmlFor="full_name">Pangalan</label>
      <input key={String(agent.full_name ?? "")} id="full_name" name="full_name" required defaultValue={agent.full_name} autoComplete="name" />
      <label htmlFor="title">Title</label>
      <input key={String(agent.title ?? "")} id="title" name="title" defaultValue={agent.title ?? ""} placeholder="hal. Senior Sales Consultant" />
      <label htmlFor="phone">Mobile (dito rin dadating ang SMS alert ng bagong lead)</label>
      <input key={String(agent.phone ?? "")} id="phone" name="phone" inputMode="tel" defaultValue={agent.phone ?? ""} placeholder="09XX XXX XXXX" autoComplete="tel" />
      <label htmlFor="email">Email na makikita ng buyers</label>
      <input key={String(agent.email ?? "")} id="email" name="email" type="email" defaultValue={agent.email ?? ""} autoComplete="email" />
      <label htmlFor="office">Office address</label>
      <input key={String(agent.office ?? "")} id="office" name="office" defaultValue={agent.office ?? ""} />
      <label htmlFor="bio">Maikling bio</label>
      <textarea key={String(agent.bio ?? "")} id="bio" name="bio" rows={4} defaultValue={agent.bio ?? ""} maxLength={600} />
      {state.error && <p className="err" role="alert">{state.error}</p>}
      {state.ok && <p className="muted" role="status">Naka-save na. Updated na rin ang mini-site mo.</p>}
      <SaveButton />
    </form>
  );
}

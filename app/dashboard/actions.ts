"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { normalizePH, displayPH } from "@/lib/phone";
import { sendSms } from "@/lib/sms";
import { scheduleFollowups } from "@/lib/followups";
import { TAGS, SOURCES } from "@/lib/types";

async function me() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  // Agents are publicly readable (for mini-sites), so pick the signed-in agent explicitly.
  const { data: agent } = await supabase.from("agents").select("id, slug, full_name").eq("user_id", user.id).maybeSingle();
  if (!agent) redirect("/login");
  return { supabase, agent };
}
const str = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);

/** Manually add a lead (e.g. from a Messenger or FB comment) until those channels are connected. */
export type AddLeadState = { error?: string };

export async function addLead(_prev: AddLeadState, f: FormData): Promise<AddLeadState> {
  const { supabase, agent } = await me();
  const name = str(f, "name", 80);
  if (!name) return { error: "Ilagay ang pangalan." };
  const source = (SOURCES as readonly string[]).includes(str(f, "source")) ? str(f, "source") : "other";
  const rawPhone = str(f, "phone", 20);
  const phone = normalizePH(rawPhone);
  if (rawPhone && !phone) return { error: "Mali ang mobile number. Halimbawa: 0917 123 4567" };
  const consent = f.get("consent") === "on";

  // Same number already saved: open that lead instead of failing on the duplicate.
  if (phone) {
    const { data: existing } = await supabase.from("leads").select("id").eq("agent_id", agent.id).eq("phone", phone).maybeSingle();
    if (existing) redirect(`/dashboard/leads/${existing.id}`);
  }

  const { data: lead, error } = await supabase.from("leads").insert({
    agent_id: agent.id, name, phone, source, tag: "Hot", sms_opt_in: consent && !!phone,
  }).select("id").single();
  if (error || !lead) return { error: "Hindi na-save: " + (error?.message ?? "unknown error") };
  const first = str(f, "message", 1000);
  if (first) await supabase.from("messages").insert({ agent_id: agent.id, lead_id: lead.id, direction: "in", channel: source, body: first });
  if (consent && phone) await scheduleFollowups(supabase, agent.id, lead.id);
  revalidatePath("/dashboard");
  redirect(`/dashboard/leads/${lead.id}`);
}

export async function setTag(f: FormData) {
  const { supabase } = await me();
  const tag = str(f, "tag");
  if (!(TAGS as readonly string[]).includes(tag)) return;
  const id = str(f, "id");
  await supabase.from("leads").update({ tag }).eq("id", id);
  // Closed or cold leads stop receiving the automatic sequence.
  if (["Reserved", "Sold", "Cold"].includes(tag))
    await supabase.from("followup_jobs").update({ status: "skipped" }).eq("lead_id", id).eq("status", "queued");
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/leads/${id}`);
}

/** Log a message, a note, or send an SMS. Anything but a note counts as a follow-up. */
export async function logMessage(f: FormData) {
  const { supabase, agent } = await me();
  const id = str(f, "id"), body = str(f, "body", 1000), kind = str(f, "kind");
  if (!body) return;
  const { data: lead } = await supabase.from("leads").select("phone").eq("id", id).single();
  if (!lead) return;
  let channel = str(f, "channel") || "other";
  if (kind === "sms") {
    if (!lead.phone) return;
    const r = await sendSms(lead.phone, body);
    if (!r.ok) throw new Error(r.error);
    channel = "sms";
  }
  const direction = kind === "note" ? "note" : kind === "in" ? "in" : "out";
  await supabase.from("messages").insert({ agent_id: agent.id, lead_id: id, direction, channel, body });
  if (direction === "out") await supabase.from("leads").update({ last_contact_at: new Date().toISOString() }).eq("id", id);
  revalidatePath(`/dashboard/leads/${id}`);
}

export async function markContacted(f: FormData) {
  const { supabase } = await me();
  const id = str(f, "id");
  await supabase.from("leads").update({ last_contact_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/leads/${id}`);
}

export async function setBooking(f: FormData) {
  const { supabase } = await me();
  const status = str(f, "status");
  if (!["pending", "confirmed", "done", "no-show", "cancelled"].includes(status)) return;
  await supabase.from("bookings").update({ status }).eq("id", str(f, "id"));
  revalidatePath(`/dashboard/leads/${str(f, "lead")}`);
}

export async function saveSteps(f: FormData) {
  const { supabase, agent } = await me();
  const rows = [0, 1, 3, 7].map((d) => ({
    agent_id: agent.id, day_offset: d,
    body: str(f, `body${d}`, 480), active: f.get(`active${d}`) === "on",
  })).filter((r) => r.body);
  await supabase.from("followup_steps").upsert(rows, { onConflict: "agent_id,day_offset" });
  revalidatePath("/dashboard/followups");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export type ProfileState = { ok?: boolean; error?: string };

/** Update the signed-in agent's public profile (shown on the mini-site). */
export async function saveProfile(_prev: ProfileState, f: FormData): Promise<ProfileState> {
  const { supabase, agent } = await me();
  const full_name = str(f, "full_name", 80);
  if (!full_name) return { error: "Ilagay ang pangalan." };
  const rawSms = str(f, "phone", 20);
  const sms = normalizePH(rawSms);
  if (rawSms && !sms) return { error: "Mali ang mobile number. Halimbawa: 0917 123 4567" };
  const email = str(f, "email", 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Mali ang email." };
  const { error } = await supabase.from("agents").update({
    full_name,
    title: str(f, "title", 80) || null,
    phone: sms ? displayPH(sms) : null,
    sms_number: sms,
    email: email || null,
    office: str(f, "office", 200) || null,
    bio: str(f, "bio", 600) || null,
  }).eq("id", agent.id);
  if (error) return { error: "Hindi na-save: " + error.message };
  revalidatePath("/dashboard", "layout");
  revalidatePath(`/sites/${agent.slug}`);
  return { ok: true };
}

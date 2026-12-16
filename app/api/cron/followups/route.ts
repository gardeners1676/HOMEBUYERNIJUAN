import { NextResponse } from "next/server";
import { createAdmin } from "@/lib/supabase/admin";
import { sendSms, fill } from "@/lib/sms";

export const maxDuration = 60;

/** Daily job (vercel.json): send due follow-ups, then text each agent their overdue leads. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = createAdmin();
  if (!db) return NextResponse.json({ error: "SUPABASE_SECRET_KEY is not set yet" }, { status: 503 });
  const now = new Date().toISOString();
  let sent = 0, skipped = 0, failed = 0, reminders = 0;

  const { data: jobs } = await db.from("followup_jobs")
    .select("id, agent_id, lead_id, followup_steps(body, active), leads(name, phone, tag, sms_opt_in, listings(project)), agents(full_name, phone)")
    .eq("status", "queued").lte("due_at", now).limit(200);

  for (const j of (jobs ?? []) as unknown as Job[]) {
    const lead = j.leads, step = j.followup_steps;
    const stop = !lead?.phone || !lead.sms_opt_in || !step?.active || ["Reserved", "Sold", "Cold"].includes(lead.tag);
    if (stop) { await db.from("followup_jobs").update({ status: "skipped" }).eq("id", j.id); skipped++; continue; }
    const text = fill(step.body, { name: lead.name.split(" ")[0], agent: j.agents?.full_name ?? "", project: lead.listings?.project ?? "", phone: j.agents?.phone ?? "" });
    const r = await sendSms(lead.phone!, text);
    if (r.ok) {
      await db.from("followup_jobs").update({ status: "sent", sent_at: now }).eq("id", j.id);
      await db.from("messages").insert({ agent_id: j.agent_id, lead_id: j.lead_id, direction: "auto", channel: "sms", body: text });
      sent++;
    } else {
      await db.from("followup_jobs").update({ status: "failed", error: r.error }).eq("id", j.id);
      failed++;
    }
  }

  // "Boss, 3 days mo nang hindi na-follow up si ..." digest per agent
  const cutoff = new Date(Date.now() - 3 * 86400000).toISOString();
  const { data: stale } = await db.from("leads")
    .select("name, last_contact_at, agent_id, agents(sms_number)")
    .in("tag", ["Hot", "Warm", "Tripping"]).lt("last_contact_at", cutoff).limit(1000);
  const byAgent = new Map<string, { to: string | null; names: string[] }>();
  for (const l of (stale ?? []) as unknown as Stale[]) {
    const days = Math.floor((Date.now() - Date.parse(l.last_contact_at)) / 86400000);
    const e = byAgent.get(l.agent_id) || { to: l.agents?.sms_number ?? null, names: [] };
    e.names.push(`${l.name.split(" ")[0]} (${days}d)`);
    byAgent.set(l.agent_id, e);
  }
  for (const { to, names } of byAgent.values()) {
    if (!to) continue;
    const r = await sendSms(to, `HomeBuyer ni Juan: Boss, ${names.length} lead${names.length > 1 ? "s" : ""} na hindi pa na-follow up: ${names.slice(0, 6).join(", ")}${names.length > 6 ? "…" : ""}.`);
    if (r.ok) reminders++;
  }
  return NextResponse.json({ sent, skipped, failed, reminders });
}

type Job = {
  id: string; agent_id: string; lead_id: string;
  followup_steps: { body: string; active: boolean } | null;
  leads: { name: string; phone: string | null; tag: string; sms_opt_in: boolean; listings: { project: string } | null } | null;
  agents: { full_name: string; phone: string | null } | null;
};
type Stale = { name: string; last_contact_at: string; agent_id: string; agents: { sms_number: string | null } | null };

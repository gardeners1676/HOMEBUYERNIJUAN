import { NextResponse } from "next/server";
import { createAdmin } from "@/lib/supabase/admin";
import { normalizePH, displayPH } from "@/lib/phone";
import { sendSms, fill } from "@/lib/sms";
import { scheduleFollowups } from "@/lib/followups";

const s = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Very small in-memory rate limit per IP (per server instance).
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(), list = (hits.get(ip) || []).filter((t) => now - t < 600000);
  list.push(now); hits.set(ip, list);
  return list.length > 5;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  if (limited(ip)) return NextResponse.json({ error: "Masyadong maraming request. Subukan ulit mamaya." }, { status: 429 });

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  if (s(b.website)) return NextResponse.json({ ok: true }); // honeypot: bots fill hidden field

  const name = s(b.name, 80), phone = normalizePH(s(b.phone, 20)), slug = s(b.slug, 40);
  const date = s(b.date, 10), unit = s(b.unit, 40), time = s(b.time, 40), msg = s(b.message, 1000);
  const email = s(b.email, 120) || null, consent = b.consent === true;
  if (!name || !phone || !slug || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return NextResponse.json({ error: "Pakikumpleto ang pangalan, tamang mobile number (09XX) at petsa." }, { status: 400 });

  const db = createAdmin();
  const { data: agent } = await db.from("agents").select("id, full_name, phone, sms_number").eq("slug", slug).single();
  if (!agent) return NextResponse.json({ error: "Agent not found" }, { status: 404 });
  const { data: listing } = await db.from("listings").select("id, project")
    .eq("agent_id", agent.id).eq("is_published", true).order("sort").limit(1).maybeSingle();

  // Same phone = same lead; refresh it to Tripping.
  const { data: lead, error: le } = await db.from("leads").upsert({
    agent_id: agent.id, listing_id: listing?.id ?? null, name, phone, email, source: "website",
    tag: "Tripping", sms_opt_in: consent, last_contact_at: new Date().toISOString(),
  }, { onConflict: "agent_id,phone" }).select("id").single();
  if (le || !lead) return NextResponse.json({ error: "Hindi na-save. Subukan ulit." }, { status: 500 });

  await db.from("bookings").insert({
    agent_id: agent.id, lead_id: lead.id, listing_id: listing?.id ?? null,
    unit_type: unit, preferred_date: date, preferred_time: time, message: msg || null,
  });
  const summary = `Tripping request: ${unit || "unit"} on ${date}, ${time}.${msg ? " Message: " + msg : ""}`;
  await db.from("messages").insert({ agent_id: agent.id, lead_id: lead.id, direction: "in", channel: "website", body: summary });

  // Alert the agent right away.
  if (agent.sms_number)
    await sendSms(agent.sms_number, `HomeBuyer ni Juan: Bagong tripping request! ${name} (${displayPH(phone)}), ${unit}, ${date} ${time}.`);

  // Instant reply + Day 1/3/7 sequence, only with the buyer's consent.
  if (consent) {
    const { data: step0 } = await db.from("followup_steps").select("body")
      .eq("agent_id", agent.id).eq("day_offset", 0).eq("active", true).maybeSingle();
    if (step0) {
      const text = fill(step0.body, { name: name.split(" ")[0], agent: agent.full_name, project: listing?.project ?? "", phone: agent.phone ?? "" });
      const r = await sendSms(phone, text);
      if (r.ok) await db.from("messages").insert({ agent_id: agent.id, lead_id: lead.id, direction: "auto", channel: "sms", body: text });
    }
    await scheduleFollowups(db, agent.id, lead.id);
  }
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { createPublic } from "@/lib/supabase/public";
import { normalizePH, displayPH } from "@/lib/phone";
import { sendSms, fill } from "@/lib/sms";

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
  const consent = b.consent === true;
  if (!name || !phone || !slug || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return NextResponse.json({ error: "Pakikumpleto ang pangalan, tamang mobile number (09XX) at petsa." }, { status: 400 });

  // One database function saves the lead, booking, message and follow-up queue.
  const { data, error } = await createPublic().rpc("submit_booking", {
    p_slug: slug, p_name: name, p_phone: phone, p_email: s(b.email, 120) || null, p_unit: unit,
    p_date: date, p_time: time, p_message: msg || null, p_consent: consent,
  });
  if (error || !data) {
    console.error("submit_booking failed", error);
    return NextResponse.json({ error: "Hindi na-save. Subukan ulit." }, { status: 500 });
  }
  const r = data as { agent_name: string; agent_phone: string | null; agent_sms: string | null; project: string | null; step0: string | null };

  // Alert the agent right away.
  if (r.agent_sms)
    await sendSms(r.agent_sms, `HomeBuyer ni Juan: Bagong tripping request! ${name} (${displayPH(phone)}), ${unit}, ${date} ${time}.`);

  // Instant reply to the buyer, only with consent.
  if (consent && r.step0)
    await sendSms(phone, fill(r.step0, { name: name.split(" ")[0], agent: r.agent_name, project: r.project ?? "", phone: r.agent_phone ?? "" }));

  return NextResponse.json({ ok: true });
}

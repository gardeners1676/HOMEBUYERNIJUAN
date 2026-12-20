import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { displayPH } from "@/lib/phone";
import { TAGS, type Lead } from "@/lib/types";
import { setTag, logMessage, markContacted, setBooking } from "../../actions";
import SaveButton from "../../SaveButton";

type Msg = { id: string; direction: string; channel: string; body: string; created_at: string };
type Booking = { id: string; unit_type: string | null; preferred_date: string | null; preferred_time: string | null; status: string };
type Job = { id: string; due_at: string; status: string; followup_steps: { day_offset: number } | null };

const fmt = (iso: string) => new Date(iso).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" });
const LABEL: Record<string, string> = { in: "Buyer", out: "Ikaw", auto: "Auto-sent ni HomeBuyer ni Juan", note: "Note" };

export default async function LeadPage({ params }: PageProps<"/dashboard/leads/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: lead } = await supabase.from("leads").select("*").eq("id", id).maybeSingle();
  if (!lead) notFound();
  const l = lead as Lead;
  const [{ data: msgs }, { data: bookings }, { data: jobs }] = await Promise.all([
    supabase.from("messages").select("*").eq("lead_id", id).order("created_at"),
    supabase.from("bookings").select("*").eq("lead_id", id).order("created_at", { ascending: false }),
    supabase.from("followup_jobs").select("id, due_at, status, followup_steps(day_offset)").eq("lead_id", id).order("due_at"),
  ]);

  return (
    <>
      <p><Link href="/dashboard">← Lead Inbox</Link></p>
      <div className="grid2">
        <section className="card">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h1 style={{ margin: 0, flex: "1 1 auto" }}>{l.name}</h1>
            <form action={setTag} className="row" style={{ flex: "0 1 260px" }}>
              <input type="hidden" name="id" value={l.id} />
              <select key={l.tag} name="tag" defaultValue={l.tag} aria-label="Tag">{TAGS.map((t) => <option key={t}>{t}</option>)}</select>
              <SaveButton style={{ flex: "none" }}>Save</SaveButton>
            </form>
          </div>
          <p className="muted">
            {l.phone ? <a href={`tel:+${l.phone}`}>{displayPH(l.phone)}</a> : "Walang number"} · via {l.source} · last follow-up {fmt(l.last_contact_at)}
            {l.sms_opt_in ? " · SMS OK" : " · walang SMS consent"}
          </p>
          <div className="msgs">
            {((msgs ?? []) as Msg[]).slice().reverse().map((m) => (
              <div key={m.id} className={`m ${m.direction}`}>{m.body}<small>{LABEL[m.direction]} · {m.channel} · {fmt(m.created_at)}</small></div>
            ))}
            {!msgs?.length && <p className="muted">Wala pang usapan.</p>}
          </div>
          <form action={logMessage} className="stack">
            <input type="hidden" name="id" value={l.id} />
            <textarea name="body" rows={3} required placeholder="Message o note…" aria-label="Message" />
            <div className="row">
              <select name="kind" defaultValue="out" aria-label="Type">
                <option value="out">Nag-reply ako (log)</option>
                <option value="in">Sagot ng buyer (log)</option>
                <option value="note">Private note</option>
                {l.phone && <option value="sms">I-send as SMS</option>}
              </select>
              <select name="channel" defaultValue={l.source} aria-label="Channel">
                {["messenger", "facebook", "tiktok", "viber", "sms", "call", "walk-in", "website", "other"].map((c) => <option key={c}>{c}</option>)}
              </select>
              <SaveButton className="primary">Save</SaveButton>
            </div>
          </form>
          <form action={markContacted} style={{ marginTop: 8 }}>
            <input type="hidden" name="id" value={l.id} />
            <SaveButton done="✓ Na-record">Na-follow up ko na (call/chat)</SaveButton>
          </form>
        </section>
        <aside className="stack">
          <section className="card">
            <h2>Trippings</h2>
            {((bookings ?? []) as Booking[]).map((b) => (
              <form key={b.id} action={setBooking} className="stack" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 10, marginBottom: 10 }}>
                <input type="hidden" name="id" value={b.id} /><input type="hidden" name="lead" value={l.id} />
                <b>{b.preferred_date} · {b.preferred_time}</b><span className="muted">{b.unit_type}</span>
                <div className="row">
                  <select key={b.status} name="status" defaultValue={b.status} aria-label="Status">{["pending", "confirmed", "done", "no-show", "cancelled"].map((s) => <option key={s}>{s}</option>)}</select>
                  <SaveButton style={{ flex: "none" }}>Update</SaveButton>
                </div>
              </form>
            ))}
            {!bookings?.length && <p className="muted">Wala pang tripping.</p>}
          </section>
          <section className="card">
            <h2>Auto follow-ups</h2>
            <table><tbody>
              {((jobs ?? []) as unknown as Job[]).map((j) => (
                <tr key={j.id}><td>Day {j.followup_steps?.day_offset ?? "?"}</td><td>{fmt(j.due_at)}</td><td>{j.status}</td></tr>
              ))}
            </tbody></table>
            {!jobs?.length && <p className="muted">Walang naka-schedule (kailangan ng SMS consent at mobile number).</p>}
          </section>
        </aside>
      </div>
    </>
  );
}

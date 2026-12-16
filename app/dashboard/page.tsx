import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TAGS, SOURCES, ACTIVE_TAGS, type Lead } from "@/lib/types";
import { addLead } from "./actions";

const daysSince = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 86400000);

export default async function Inbox({ searchParams }: PageProps<"/dashboard">) {
  const sp = await searchParams;
  const tag = typeof sp.tag === "string" && (TAGS as readonly string[]).includes(sp.tag) ? sp.tag : null;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const supabase = await createClient();

  let query = supabase.from("leads").select("*, messages(body, created_at)")
    .order("last_contact_at", { ascending: true }).order("created_at", { referencedTable: "messages", ascending: false })
    .limit(1, { referencedTable: "messages" }).limit(300);
  if (tag) query = query.eq("tag", tag);
  if (q) query = query.ilike("name", `%${q.replace(/[%_,()]/g, "")}%`);
  const { data } = await query;
  const leads = (data ?? []) as (Lead & { messages: { body: string }[] })[];
  const late = leads.filter((l) => ACTIVE_TAGS.includes(l.tag) && daysSince(l.last_contact_at) >= 3);
  const { count: trips } = await supabase.from("bookings").select("id", { count: "exact", head: true }).eq("status", "pending");

  return (
    <>
      <h1>Lead Inbox</h1>
      {late.length > 0 && (
        <div className="alert"><b>Boss,</b> {late.length} lead{late.length > 1 ? "s" : ""} na 3+ days nang hindi na-follow up: {late.slice(0, 5).map((l, i) => (
          <span key={l.id}>{i ? ", " : ""}<Link href={`/dashboard/leads/${l.id}`}>{l.name.split(" ")[0]} ({daysSince(l.last_contact_at)}d)</Link></span>
        ))}</div>
      )}
      {!!trips && <p className="muted">{trips} tripping request{trips > 1 ? "s" : ""} na hindi pa na-confirm.</p>}
      <div className="grid2">
        <section>
          <div className="chips">
            <Link href="/dashboard" className={!tag ? "on" : ""}>All</Link>
            {TAGS.map((t) => <Link key={t} href={`/dashboard?tag=${t}`} className={tag === t ? "on" : ""}>{t}</Link>)}
          </div>
          <form className="row" style={{ marginBottom: 12 }}>
            {tag && <input type="hidden" name="tag" value={tag} />}
            <input name="q" defaultValue={q} placeholder="Hanapin ang pangalan…" aria-label="Search leads" />
          </form>
          <ul className="list">
            {leads.map((l) => {
              const d = daysSince(l.last_contact_at);
              return (
                <li key={l.id}><Link href={`/dashboard/leads/${l.id}`}>
                  <b>{l.name}</b><span className={`tag t-${l.tag}`}>{l.tag}</span>
                  <span className="sub">{l.messages?.[0]?.body ?? "Walang message pa"}</span>
                  <span className={`muted ${ACTIVE_TAGS.includes(l.tag) && d >= 3 ? "late" : ""}`} style={{ justifySelf: "end" }}>{l.source} · {d === 0 ? "today" : `${d}d`}</span>
                </Link></li>
              );
            })}
            {!leads.length && <li className="card muted">Wala pang leads dito. Kapag may nag-book sa mini-site mo, lalabas sila rito.</li>}
          </ul>
        </section>
        <section className="card">
          <h2>Add lead</h2>
          <p className="muted">Galing Messenger, FB comment o TikTok? I-paste dito para may record at follow-up.</p>
          <form action={addLead} className="stack">
            <input name="name" placeholder="Pangalan" required aria-label="Name" />
            <input name="phone" placeholder="09XX XXX XXXX (optional)" inputMode="tel" aria-label="Mobile" />
            <select name="source" aria-label="Source" defaultValue="messenger">{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>
            <textarea name="message" rows={3} placeholder="Unang message niya, hal. “HM po?”" aria-label="First message" />
            <label className="row muted" style={{ flexWrap: "nowrap" }}><input type="checkbox" name="consent" style={{ width: "auto", flex: "none" }} /> Pumayag siya sa SMS follow-ups</label>
            <button className="primary" type="submit">Save lead</button>
          </form>
        </section>
      </div>
    </>
  );
}

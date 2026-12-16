import { notFound } from "next/navigation";
import type { Metadata } from "next";
import qrcode from "qrcode-generator";
import { createPublic } from "@/lib/supabase/public";
import type { Agent, Listing } from "@/lib/types";
import Calculator from "./Calculator";
import BookingForm from "./BookingForm";
import "./site.css";

async function load(slug: string) {
  const db = createPublic();
  const { data: agent } = await db.from("agents")
    .select("id, slug, full_name, title, phone, sms_number, email, office, bio").eq("slug", slug).maybeSingle();
  if (!agent) return null;
  const { data: listings } = await db.from("listings").select("*")
    .eq("agent_id", agent.id).eq("is_published", true).order("sort");
  return { agent: agent as Agent, listing: (listings?.[0] ?? null) as Listing | null };
}

export async function generateMetadata({ params }: PageProps<"/sites/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) return {};
  const l = d.listing;
  return {
    title: l ? `${l.project} | ${d.agent.full_name}` : d.agent.full_name,
    description: l?.description ?? d.agent.bio ?? undefined,
  };
}

const peso = (n: number) => "₱" + (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";

const ICONS: Record<string, string> = {
  pool: "M3 17q3-2 6 0t6 0 6 0M3 21q3-2 6 0t6 0 6 0M8 15V5a2 2 0 0 1 4 0M16 15V5a2 2 0 0 0-4 0M8 9h8",
  sky: "M3 20h18M5 20V10l7-5 7 5v10M9 20v-5h6v5",
  kids: "M12 7v7M8 10h8M9 21l3-7 3 7M12 3a2 2 0 1 0 0 4a2 2 0 1 0 0-4",
  alf: "M12 3 3 9h18zM6 9v8M18 9v8M3 21h18M9 17h6",
  hall: "M3 21h18M4 21V8h16v13M2 8l10-5 10 5M8 12v5M12 12v5M16 12v5",
  gym: "M3 12h18M6 8v8M18 8v8M3 10v4M21 10v4",
  dance: "M13 6l-2 6 4 3v6M11 12l-5 2M13 8l5-2M13 2a2 2 0 1 0 0 4a2 2 0 1 0 0-4",
  music: "M9 18V5l12-2v13M6 15a3 3 0 1 0 0 6a3 3 0 1 0 0-6M18 13a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
};

function Room({ beds }: { beds: number }) {
  const s = "#0b4f6c";
  return (
    <svg viewBox="0 0 300 150" aria-hidden="true">
      <rect x="20" y="20" width="260" height="110" rx="6" fill="none" stroke={s} strokeWidth="4" />
      {beds >= 1 && <line x1="150" y1="20" x2="150" y2="90" stroke={s} strokeWidth="4" />}
      {beds >= 2 && <line x1="220" y1="20" x2="220" y2="90" stroke={s} strokeWidth="4" />}
      <rect x={beds ? 40 : 180} y="40" width="70" height="44" rx="6" fill="#bfe6f5" />
      {beds >= 2 && <rect x="232" y="40" width="36" height="40" rx="5" fill="#bfe6f5" />}
      <rect x={beds ? 170 : 40} y="96" width="60" height="22" rx="5" fill="#f4d9a6" />
      <rect x={beds ? 40 : 110} y="104" width="40" height="16" rx="3" fill="#ff6b4a" opacity=".8" />
    </svg>
  );
}

export default async function Site({ params, searchParams }: PageProps<"/sites/[slug]">) {
  const { slug } = await params;
  const { unit } = await searchParams;
  // Today in Manila, as YYYY-MM-DD, for the date picker minimum
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
  const d = await load(slug);
  if (!d) notFound();
  const { agent: a, listing: l } = d;
  const first = a.full_name.charAt(0);

  const q = qrcode(0, "M");
  q.addData(
    `BEGIN:VCARD\nVERSION:3.0\nFN:${a.full_name}\nTITLE:${a.title ?? ""}\n` +
    (a.sms_number ? `TEL;TYPE=CELL:+${a.sms_number}\n` : "") +
    (a.email ? `EMAIL:${a.email}\n` : "") + `END:VCARD`
  );
  q.make();
  const qr = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
  const mapQ = encodeURIComponent(l?.map_query ?? "");

  return (
    <>
      <nav><div className="in">
        <a className="me" href="#top"><span className="av">{first}</span><span>{a.full_name}<br /><span className="url">{a.slug}.{process.env.ROOT_DOMAIN ?? "homebuyernijuan.ph"}</span></span></a>
        <div className="links"><a href="#units">Units</a><a href="#amenities">Amenities</a><a href="#calc">Computation</a><a href="#book">Tripping</a><a href="#card">Contact</a></div>
        <a className="btn" href="#book">Book Tripping</a>
      </div></nav>

      {l && (
        <header className="hero band" id="top" style={{ paddingBottom: 0 }}><div className="wrap">
          <div className="copy">
            <div className="kick">{[l.project, l.developer, l.location].filter(Boolean).join(" · ")}</div>
            <h1>{l.headline ?? l.project}</h1>
            <p style={{ fontSize: 18, opacity: .9 }}>{l.description} {a.bio}</p>
            <div className="facts">
              {l.price_min != null && <div><b>{peso(l.price_min)}{l.price_max ? " – " + peso(l.price_max) : ""}</b><span>Price range</span></div>}
              {l.area_min != null && <div><b>{l.area_min} – {l.area_max} sqm</b><span>Unit areas</span></div>}
              <div><b>{l.unit_types.map((u) => u.name.replace("Harbor A ", "")).join(", ")}</b><span>Unit types</span></div>
            </div>
            <div className="cta"><a className="btn" href="#book">Book a Tripping</a><a className="ghost" href="#calc">Compute my monthly</a></div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hero-resort.svg" alt={`Illustration of ${l.project}`} style={{ width: "100%", display: "block" }} />
        </div></header>
      )}

      {l && (
        <section className="band" id="units"><div className="wrap">
          <h2>Pumili ng unit para sa lifestyle mo</h2>
          <p className="mute">Versatile at functional na spaces, mula solo living hanggang growing family.</p>
          <div className="units">
            {l.unit_types.map((u) => (
              <article className="unit" key={u.name}><Room beds={u.beds} />
                <div><h3>{u.name}</h3><span className="mute">{u.desc}</span>
                  <a className="ghost" href={`?unit=${encodeURIComponent(u.name)}#book`}>Itanong ang available units</a></div>
              </article>
            ))}
          </div>
          <p className="small note">Itanong sa akin ang available units at exact price per floor.</p>
        </div></section>
      )}

      {l && l.amenities.length > 0 && (
        <section className="band alt" id="amenities"><div className="wrap">
          <h2>Amenities</h2>
          <div className="amen">
            {l.amenities.map((m) => (
              <div key={m.key}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[m.key] ?? ICONS.sky} /></svg>
                <h3>{m.name}</h3><span className="mute" style={{ fontSize: 15 }}>{m.desc}</span>
              </div>
            ))}
          </div>
          {l.tour_url && <div className="maplinks"><a className="ghost" style={{ color: "var(--sea)" }} href={l.tour_url}>Panoorin ang Virtual Tour</a></div>}
        </div></section>
      )}

      {l && (
        <section className="band" id="calc"><div className="wrap">
          <h2>Magkano ang monthly mo?</h2>
          <p className="mute">Bank financing sample computation, kasama ang VAT, misc fees at required monthly income.</p>
          <Calculator cfg={l.calc_config} start={l.price_min ?? 0} label={`${l.project} sample computation (${a.full_name}, ${a.phone ?? ""})`} />
          {l.disclaimer && <p className="small note">{l.disclaimer}</p>}
        </div></section>
      )}

      <section className="band alt" id="book"><div className="wrap two">
        <div className="box">
          <h2>Book a Tripping</h2>
          <p className="mute">Ise-schedule kita ng site visit at ako mismo ang mag-aasikaso sa’yo.</p>
          <BookingForm slug={a.slug} units={l?.unit_types.map((u) => u.name) ?? []} agentName={a.full_name.split(" ")[0]}
            initialUnit={typeof unit === "string" ? unit : undefined} min={today} />
        </div>
        {l?.map_query && (
          <div>
            <h3>Location</h3>
            <p className="mute">{l.project}, {l.location}.</p>
            <div className="maplinks">
              <a className="ghost" style={{ color: "var(--sea)" }} href={`https://www.google.com/maps/search/?api=1&query=${mapQ}`}>Open in Google Maps</a>
              <a className="ghost" style={{ color: "var(--sea)" }} href={`https://www.google.com/maps/dir/?api=1&destination=${mapQ}`}>Get directions</a>
            </div>
          </div>
        )}
      </div></section>

      <section className="band" id="card"><div className="wrap two">
        <div>
          <h2>I-save ang number ko</h2>
          <p className="mute">I-scan ang QR para ma-save agad ang contact ko sa phone mo.</p>
          {a.office && <p className="small">Office: {a.office}</p>}
        </div>
        <div className="vcard">
          <div>
            <span className="av" style={{ display: "grid" }}>{first}</span>
            <h3 style={{ margin: "12px 0 2px", fontSize: 24 }}>{a.full_name}</h3>
            <div style={{ opacity: .85 }}>{a.title}{l ? ` · ${l.project}` : ""}</div>
            <div style={{ marginTop: 12, display: "grid", gap: 4 }}>
              {a.sms_number && <a href={`tel:+${a.sms_number}`}>{a.phone}</a>}
              {a.email && <a href={`mailto:${a.email}`}>{a.email}</a>}
            </div>
          </div>
          <div className="qr" aria-label={`QR code to save ${a.full_name}'s contact`} dangerouslySetInnerHTML={{ __html: qr }} />
        </div>
      </div></section>

      <footer className="band" style={{ paddingBlock: 24 }}><div className="wrap">
        <span>{a.full_name} · Independent listing page</span><span>Powered by HomeBuyer ni Juan</span>
      </div></footer>
    </>
  );
}

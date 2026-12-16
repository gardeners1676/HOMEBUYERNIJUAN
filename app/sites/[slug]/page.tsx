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

type Photo = { src: string; alt: string; label: string; w: number; h: number };
// Real project photos per agent (frames from the agent's own reel). Missing slug = text-only layout.
const PHOTOS: Record<string, { hero: Photo; gallery: Photo[] }> = {
  juan: {
    hero: { src: "/juan/aerial.jpg", alt: "Aerial view ng Sydney Oasis sa Aguinaldo Highway, Bacoor", label: "Aguinaldo Highway, Bacoor", w: 1080, h: 1180 },
    gallery: [
      { src: "/juan/club.jpg", alt: "Club Oasis clubhouse entrance", label: "Club Oasis", w: 1080, h: 1100 },
      { src: "/juan/pool.jpg", alt: "Pool deck at clubhouse lounge", label: "Pool deck", w: 1080, h: 1100 },
      { src: "/juan/skylounge.jpg", alt: "Open-air Sky Lounge na may city view", label: "Sky Lounge", w: 1080, h: 1100 },
      { src: "/juan/bedroom.jpg", alt: "Bedroom ng 2-bedroom unit, shown furnished", label: "2-Bedroom, shown furnished", w: 1080, h: 980 },
      { src: "/juan/living.jpg", alt: "Living area, shown furnished", label: "Living area, shown furnished", w: 1080, h: 1020 },
    ],
  },
};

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

  const photos = PHOTOS[a.slug];
  const unitLabel = (n: string) => n.replace("Harbor A ", "");

  return (
    <div className="lux">
      <nav><div className="in">
        <a className="me" href="#top"><span className="av">{first}</span><span><b>{a.full_name}</b><span className="url">{a.title ?? "Property Consultant"}</span></span></a>
        <div className="links"><a href="#residences">Residences</a><a href="#amenities">Amenities</a><a href="#calc">Computation</a><a href="#card">Contact</a></div>
        <a className="btn" href="#book">Book a viewing</a>
      </div></nav>

      {l && (
        <header className="hero" id="top">
          <div className="copy">
            <div className="eyebrow">{[l.developer, l.location].filter(Boolean).join("  ·  ")}</div>
            <h1>{l.project}</h1>
            <p className="lede">{l.headline}</p>
            <p className="mute">{l.description}</p>
            <dl className="facts">
              {l.price_min != null && <div><dt>Starts at</dt><dd>{peso(l.price_min)}</dd></div>}
              {l.area_min != null && <div><dt>Unit sizes</dt><dd>{l.area_min}–{l.area_max} sqm</dd></div>}
              <div><dt>Residences</dt><dd>{l.unit_types.length} types</dd></div>
            </dl>
            <div className="cta"><a className="btn" href="#book">Book a site viewing</a><a className="ghost" href="#calc">Compute monthly</a></div>
          </div>
          {photos ? (
            <figure className="heroimg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photos.hero.src} alt={photos.hero.alt} width={photos.hero.w} height={photos.hero.h} fetchPriority="high" />
              <figcaption>{photos.hero.label}</figcaption>
            </figure>
          ) : <div className="heroimg blank" aria-hidden="true" />}
        </header>
      )}

      {photos && (
        <section className="band gallery" aria-label="Photos"><div className="wrap">
          <div className="sectionhead"><span className="num">01</span><h2>Life at {l?.project}</h2></div>
          <div className="grid">
            {photos.gallery.map((p, i) => (
              <figure key={p.src} className={`g${i}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.src} alt={p.alt} width={p.w} height={p.h} loading="lazy" />
                <figcaption>{p.label}</figcaption>
              </figure>
            ))}
          </div>
          <p className="small">Artist’s perspective at sample interiors mula sa developer. Ang actual na unit ay maaaring iba.</p>
        </div></section>
      )}

      {l && (
        <section className="band" id="residences"><div className="wrap">
          <div className="sectionhead"><span className="num">02</span><h2>Residences</h2></div>
          <div className="units">
            {l.unit_types.map((u) => (
              <article className="unit" key={u.name}>
                <div className="kind">{u.beds === 0 ? "Studio" : `${u.beds} Bedroom`}</div>
                <h3>{unitLabel(u.name)}</h3>
                <p className="mute">{u.desc}</p>
                <a className="textlink" href={`?unit=${encodeURIComponent(u.name)}#book`}>Itanong ang available units →</a>
              </article>
            ))}
          </div>
          <p className="small note">Price range {l.price_min != null && peso(l.price_min)}{l.price_max ? " – " + peso(l.price_max) : ""}. Itanong sa akin ang exact price per floor.</p>
        </div></section>
      )}

      {l && l.amenities.length > 0 && (
        <section className="band alt" id="amenities"><div className="wrap">
          <div className="sectionhead"><span className="num">03</span><h2>Amenities</h2></div>
          <ul className="amen">
            {l.amenities.map((m) => (<li key={m.key}><h3>{m.name}</h3><span className="mute">{m.desc}</span></li>))}
          </ul>
          {l.tour_url && <a className="ghost" href={l.tour_url}>Panoorin ang 360° virtual tour</a>}
        </div></section>
      )}

      {l && (
        <section className="band" id="calc"><div className="wrap">
          <div className="sectionhead"><span className="num">04</span><h2>Magkano ang monthly mo?</h2></div>
          <p className="mute">Sample bank financing computation, kasama ang VAT, misc fees at required monthly income.</p>
          <Calculator cfg={l.calc_config} start={l.price_min ?? 0} label={`${l.project} sample computation (${a.full_name}, ${a.phone ?? ""})`} />
          {l.disclaimer && <p className="small note">{l.disclaimer}</p>}
        </div></section>
      )}

      <section className="band dark" id="book"><div className="wrap two">
        <div>
          <div className="eyebrow">Private site viewing</div>
          <h2>Book a viewing</h2>
          <p>Ako mismo ang sasalubong at mag-aasikaso sa’yo sa site, mula tour hanggang computation.</p>
          {l?.map_query && (
            <div className="maplinks">
              <a className="ghost" href={`https://www.google.com/maps/search/?api=1&query=${mapQ}`}>Open in Google Maps</a>
              <a className="ghost" href={`https://www.google.com/maps/dir/?api=1&destination=${mapQ}`}>Get directions</a>
            </div>
          )}
        </div>
        <div className="box">
          <BookingForm slug={a.slug} units={l?.unit_types.map((u) => u.name) ?? []} agentName={a.full_name.split(" ")[0]}
            initialUnit={typeof unit === "string" ? unit : undefined} min={today} />
        </div>
      </div></section>

      <section className="band" id="card"><div className="wrap two">
        <div>
          <div className="sectionhead"><span className="num">05</span><h2>Your consultant</h2></div>
          {a.bio && <p className="lede">{a.bio}</p>}
          {a.office && <p className="small">Office: {a.office}</p>}
        </div>
        <div className="vcard">
          <div>
            <h3>{a.full_name}</h3>
            <div className="url">{a.title}{l ? ` · ${l.project}` : ""}</div>
            <div className="contact">
              {a.sms_number && <a href={`tel:+${a.sms_number}`}>{a.phone}</a>}
              {a.email && <a href={`mailto:${a.email}`}>{a.email}</a>}
            </div>
          </div>
          <div>
            <div className="qr" aria-label={`QR code to save ${a.full_name}'s contact`} dangerouslySetInnerHTML={{ __html: qr }} />
            <div className="small" style={{ textAlign: "center", marginTop: 6 }}>Scan to save</div>
          </div>
        </div>
      </div></section>

      <footer><div className="wrap">
        <span>{a.full_name} · Independent property consultant</span><span>Powered by HomeBuyer ni Juan</span>
      </div></footer>
    </div>
  );
}

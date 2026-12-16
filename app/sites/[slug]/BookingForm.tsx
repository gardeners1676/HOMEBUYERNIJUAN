"use client";
import { useState } from "react";

export default function BookingForm({ slug, units, agentName, initialUnit, min }: {
  slug: string; units: string[]; agentName: string; initialUnit?: string; min: string;
}) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState("");
  const [unit, setUnit] = useState(initialUnit && units.includes(initialUnit) ? initialUnit : units[0] ?? "Not sure yet");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setErr(""); setState("sending");
    const res = await fetch("/api/book", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug, name: f.get("name"), phone: f.get("phone"), email: f.get("email"), unit,
        date: f.get("date"), time: f.get("time"), message: f.get("message"),
        consent: f.get("consent") === "on", website: f.get("website"),
      }),
    }).catch(() => null);
    if (res?.ok) return setState("done");
    setState("idle");
    setErr((await res?.json().catch(() => null))?.error ?? "Hindi na-send. Pakisubukan ulit.");
  }

  if (state === "done")
    return (
      <div className="ok" role="status" style={{ display: "block" }}>
        <b>Salamat! Natanggap ni {agentName} ang request mo.</b> Kokontakin ka niya para i-confirm ang schedule.
      </div>
    );

  return (
    <form className="form" onSubmit={submit}>
      <div className="r">
        <div><label htmlFor="bn">Full name</label><input id="bn" name="name" required autoComplete="name" /></div>
        <div><label htmlFor="bm">Mobile number</label><input id="bm" name="phone" required inputMode="tel" placeholder="09XX XXX XXXX" autoComplete="tel" /></div>
      </div>
      <div className="r">
        <div><label htmlFor="bu">Unit type</label>
          <select id="bu" value={unit} onChange={(e) => setUnit(e.target.value)}>
            {[...units, "Not sure yet"].map((u) => <option key={u}>{u}</option>)}
          </select></div>
        <div><label htmlFor="bd">Preferred date</label><input id="bd" name="date" type="date" required min={min} /></div>
      </div>
      <div className="r">
        <div><label htmlFor="bt">Preferred time</label>
          <select id="bt" name="time"><option>Morning (9AM–12NN)</option><option>Afternoon (1PM–5PM)</option></select></div>
        <div><label htmlFor="be">Email (optional)</label><input id="be" name="email" type="email" autoComplete="email" /></div>
      </div>
      <div><label htmlFor="bx">Message (optional)</label><textarea id="bx" name="message" rows={3} /></div>
      <label className="consent"><input type="checkbox" name="consent" /> Pumapayag akong makatanggap ng SMS updates at follow-ups tungkol sa property na ito. Pwede akong mag-opt out anytime.</label>
      <div className="hp" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Request Tripping"}</button>
    </form>
  );
}

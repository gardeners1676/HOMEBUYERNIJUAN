"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";

export default function Account() {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw !== pw2) { setMsg("Hindi magkapareho ang dalawang password."); return; }
    setBusy(true); setMsg("");
    const { error } = await createClient().auth.updateUser({ password: pw });
    setBusy(false);
    setMsg(error ? error.message : "Naka-save na. Sa susunod, email at password na lang ang gamitin mo sa login.");
    if (!error) { setPw(""); setPw2(""); }
  }

  return (
    <div className="card">
      <h1>Account</h1>
      <p className="muted">Maglagay ng password para hindi mo na kailangan ng email link tuwing magla-login.</p>
      <form onSubmit={save} className="stack" style={{ maxWidth: 360 }}>
        <label htmlFor="pw">Bagong password (8+ characters)</label>
        <input id="pw" type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
        <label htmlFor="pw2">Ulitin ang password</label>
        <input id="pw2" type="password" required minLength={8} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
        {msg && <p className="muted">{msg}</p>}
        <button className="primary" disabled={busy}>{busy ? "Sandali…" : "I-save ang password"}</button>
      </form>
    </div>
  );
}

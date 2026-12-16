"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import "../dashboard/dash.css";

export default function Login() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending"); setErr("");
    const { error } = await createClient().auth.signInWithOtp({
      email, options: { emailRedirectTo: `${location.origin}/auth/callback` },
    });
    if (error) { setErr(error.message); setState("idle"); } else setState("sent");
  }

  return (
    <main className="login">
      <div className="panel">
        <div className="brand"><i>H</i>HomeBuyer ni Juan</div>
        <h1>Mag-login</h1>
        {state === "sent" ? (
          <p>Check mo ang email mo ({email}). I-click ang link para makapasok sa dashboard.</p>
        ) : (
          <form onSubmit={submit} className="stack">
            <label htmlFor="em">Email</label>
            <input id="em" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            {err && <p className="err">{err}</p>}
            <button className="primary" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send login link"}</button>
          </form>
        )}
      </div>
    </main>
  );
}

"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import "../dashboard/dash.css";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"password" | "link">("password");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending"); setErr("");
    const sb = createClient();
    if (mode === "password") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) { setErr("Mali ang email o password. Kung wala ka pang password, gamitin ang login link."); setState("idle"); return; }
      location.href = "/dashboard";
      return;
    }
    const { error } = await sb.auth.signInWithOtp({
      email, options: { emailRedirectTo: `${location.origin}/auth/callback`, shouldCreateUser: true },
    });
    if (error) {
      setErr(/rate limit/i.test(error.message)
        ? "Naubos ang login email ngayong oras. Subukan ulit makalipas ang isang oras, o gamitin ang password mo."
        : error.message);
      setState("idle");
    } else setState("sent");
  }

  return (
    <main className="login">
      <div className="panel">
        <div className="brand"><i>H</i>HomeBuyer ni Juan</div>
        <h1>Mag-login</h1>
        {state === "sent" ? (
          <p>Check mo ang email mo ({email}), pati spam. I-click ang link para makapasok, tapos maglagay ng password sa “Account” para hindi na kailangan ng email.</p>
        ) : (
          <form onSubmit={submit} className="stack">
            <label htmlFor="em">Email</label>
            <input id="em" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            {mode === "password" && (<>
              <label htmlFor="pw">Password</label>
              <input id="pw" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </>)}
            {err && <p className="err">{err}</p>}
            <button className="primary" disabled={state === "sending"}>
              {state === "sending" ? "Sandali…" : mode === "password" ? "Mag-login" : "Send login link"}
            </button>
            <button type="button" onClick={() => { setMode(mode === "password" ? "link" : "password"); setErr(""); }}>
              {mode === "password" ? "Wala pang password? Mag-login gamit ang email link" : "May password na ako"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

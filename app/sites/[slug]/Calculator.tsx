"use client";
import { useMemo, useState } from "react";
import type { CalcConfig } from "@/lib/types";

const php = (n: number) => "₱" + n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Calculator({ cfg, start, label }: { cfg: CalcConfig; start: number; label: string }) {
  const years = Object.keys(cfg.rates).map(Number).sort((a, b) => a - b);
  const [tcpText, setTcp] = useState(start ? start.toLocaleString("en-US") : "");
  const [st, setSt] = useState({ res: cfg.res[1] ?? cfg.res[0], pct: cfg.pct[0], term: cfg.term[2] ?? cfg.term[0], yrs: years[years.length - 1] });
  const [copied, setCopied] = useState("");

  const r = useMemo(() => {
    const t = parseFloat(tcpText.replace(/[^0-9]/g, "")) || 0;
    const vat = t * cfg.vat, misc = t * cfg.misc, bank = t * cfg.bank, gross = t + vat + misc + bank;
    const dp = gross * st.pct / 100, ndp = Math.max(dp - st.res, 0), mdp = ndp / st.term, loan = gross - dp;
    const rate = cfg.rates[String(st.yrs)], n = st.yrs * 12, i = rate / 12;
    const am = t ? loan * i / (1 - (1 + i) ** -n) : 0;
    return { t, vat, misc, bank, gross, dp, ndp, mdp, loan, rate, n, am };
  }, [tcpText, st, cfg]);

  const rows: [string, string, boolean?][] = [
    ["Total Contract Price", php(r.t)], [`Add: VAT (${cfg.vat * 100}%)`, php(r.vat)],
    [`Miscellaneous fees (${cfg.misc * 100}%)`, php(r.misc)], [`Bank fees (${cfg.bank * 100}%)`, php(r.bank)],
    ["Gross TCP", php(r.gross), true], [`Downpayment (${st.pct}%)`, php(r.dp)], ["Less: reservation fee", php(st.res)],
    ["Net downpayment", php(r.ndp)], [`Monthly DP × ${st.term}`, php(r.mdp), true], ["Loan amount", php(r.loan)],
    ["Bank rate (indicative)", (r.rate * 100).toFixed(2) + "%"], ["Period", r.n + " months"],
    ["Monthly amortization", php(r.am), true], ["Required monthly income", php(r.am / cfg.income), true],
  ];
  const parts: [string, number, string][] = [["TCP", r.t, "#0b2a5b"], ["VAT", r.vat, "#a8865a"], ["Fees", r.misc + r.bank, "#d9c9ac"]];

  const group = (k: keyof typeof st, vals: number[], fmt: (v: number) => string, title: string) => (
    <>
      <label>{title}</label>
      <div className="opts">
        {vals.map((v) => (
          <button key={v} type="button" aria-pressed={st[k] === v} onClick={() => setSt({ ...st, [k]: v })}>{fmt(v)}</button>
        ))}
      </div>
    </>
  );

  async function copy() {
    const text = `${label}\n` + rows.map(([a, b]) => `${a}: ${b}`).join("\n");
    try { await navigator.clipboard.writeText(text); setCopied("Na-copy!"); } catch { setCopied("Hindi ma-copy"); }
    setTimeout(() => setCopied(""), 2000);
  }

  return (
    <div className="calc">
      <div className="box">
        <label htmlFor="tcp">Total Contract Price (₱)</label>
        <input id="tcp" inputMode="numeric" value={tcpText}
          onChange={(e) => { const d = e.target.value.replace(/[^0-9]/g, ""); setTcp(d ? Number(d).toLocaleString("en-US") : ""); }} />
        {group("res", cfg.res, (v) => "₱" + v.toLocaleString("en-PH"), "Reservation fee")}
        {group("pct", cfg.pct, (v) => v + "%", "Downpayment")}
        {group("term", cfg.term, (v) => v + " months", "Downpayment term")}
        {group("yrs", years, (v) => v + " years", "Bank loan term")}
      </div>
      <div className="box">
        <div className="big">
          <div className="hl"><b>{php(r.mdp)}</b><span className="small">Monthly downpayment</span></div>
          <div><b>{php(r.am)}</b><span className="small">Monthly amortization</span></div>
        </div>
        <div className="bar">{r.gross > 0 && parts.map(([k, v, c]) => <i key={k} style={{ width: `${v / r.gross * 100}%`, background: c }} />)}</div>
        <div className="legend">{parts.map(([k, v, c]) => <span key={k} style={{ ["--c" as string]: c }}>{k} {r.gross ? Math.round(v / r.gross * 100) : 0}%</span>)}</div>
        <div className="rows" style={{ marginTop: 12 }}>
          {rows.map(([a, b, t]) => <div key={a} className={t ? "t" : ""}><span>{a}</span><span>{b}</span></div>)}
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
          <button className="ghost" type="button" onClick={copy} style={{ color: "var(--sea)" }}>{copied || "Copy computation"}</button>
          <a className="btn" href="#book">I-tripping ito</a>
        </div>
      </div>
    </div>
  );
}

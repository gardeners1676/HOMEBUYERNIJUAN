import { createClient } from "@/lib/supabase/server";
import { saveSteps } from "../actions";

const DAYS = [0, 1, 3, 7];
const LABEL: Record<number, string> = { 0: "Instant reply pagka-book", 1: "Day 1", 3: "Day 3", 7: "Day 7" };
import SaveButton from "../SaveButton";

export default async function Followups() {
  const supabase = await createClient();
  const { data } = await supabase.from("followup_steps").select("day_offset, body, active");
  const by = new Map((data ?? []).map((s) => [s.day_offset as number, s]));
  return (
    <>
      <h1>Auto Follow-Up</h1>
      <p className="muted">Ise-send ito bilang SMS sa buyers na pumayag sa SMS. Placeholders: {"{name}"} {"{agent}"} {"{project}"} {"{phone}"}. Humihinto ang sequence kapag Reserved, Sold o Cold na ang lead. Ang Day 1/3/7 ay ipinapadala tuwing 9AM.</p>
      <form action={saveSteps} className="card">
        {DAYS.map((d) => {
          const s = by.get(d);
          return (
            <div className="step" key={d}>
              <b>{d === 0 ? "0" : "D" + d}</b>
              <div className="stack">
                <label htmlFor={`b${d}`} className="muted">{LABEL[d]}</label>
                <textarea key={s?.body ?? ""} id={`b${d}`} name={`body${d}`} rows={3} maxLength={480} defaultValue={s?.body ?? ""} />
                <label className="row muted" style={{ flexWrap: "nowrap" }}><input key={String(s?.active ?? true)} type="checkbox" name={`active${d}`} defaultChecked={s?.active ?? true} style={{ width: "auto", flex: "none" }} /> Active</label>
              </div>
            </div>
          );
        })}
        <SaveButton className="primary" style={{ marginTop: 12 }}>Save sequence</SaveButton>
      </form>
    </>
  );
}

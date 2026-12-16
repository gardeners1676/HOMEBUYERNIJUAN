import "server-only";

export type SmsResult = { ok: boolean; dryRun?: boolean; error?: string };

/**
 * Send one SMS through Semaphore (https://semaphore.co/docs).
 * With no SEMAPHORE_API_KEY set, the message is only logged (dry run).
 */
export async function sendSms(number: string, message: string): Promise<SmsResult> {
  const key = process.env.SEMAPHORE_API_KEY;
  if (!key) {
    console.log(`[sms dry-run] to ${number}: ${message}`);
    return { ok: true, dryRun: true };
  }
  const body = new URLSearchParams({ apikey: key, number, message });
  if (process.env.SEMAPHORE_SENDER_NAME) body.set("sendername", process.env.SEMAPHORE_SENDER_NAME);
  try {
    const res = await fetch("https://api.semaphore.co/api/v4/messages", { method: "POST", body });
    if (!res.ok) return { ok: false, error: `Semaphore ${res.status}: ${(await res.text()).slice(0, 200)}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

export function fill(tpl: string, v: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
}

/**
 * The HANGING route. Copied minimal-version from production
 * (cief-mvp.vercel.app /api/inbound/1688).
 *
 * On Vercel, POSTs to this route hang indefinitely:
 *   - TLS + body upload complete
 *   - Server never responds
 *   - `vercel logs` shows ZERO entries for the request
 *   - `maxDuration = 30` is not enforced (per Vercel Support telemetry)
 *
 * Same code at the working /api/img route returns 200 fast on POST.
 * The only difference: this route imports processWebhookEvent (which
 * transitively imports @supabase/supabase-js + node:crypto).
 */
import { processWebhookEvent } from "@/lib/webhooks/process";

export const runtime = "nodejs";
export const preferredRegion = "sin1";
export const maxDuration = 30;

export async function POST(req: Request) {
  const rawBody = await req.text();
  let payload: any;
  try {
    payload = JSON.parse(rawBody || "{}");
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "invalid_json" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }
  const result = await processWebhookEvent({
    payload,
    signatureOk: false,
    rawBody,
    source: "1688",
  });
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

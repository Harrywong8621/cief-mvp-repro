/**
 * Shared webhook processing pipeline — copied from production with minor edits.
 *
 * The hang's symptoms point to one of the imports here (supabase or
 * 1688-handlers or createHash from node:crypto) silently failing at Lambda
 * cold-start when imported by /api/inbound/1688/route.ts.
 */
import { createHash } from "node:crypto";
import { getServiceClient } from "@/lib/supabase/server";
import { handle1688Event } from "@/lib/webhooks/1688-handlers";

export interface ProcessResult {
  ok: boolean;
  eventId: string;
  eventType: string;
  summary?: string;
}

export async function processWebhookEvent(input: {
  payload: any;
  signatureOk: boolean;
  rawBody: string;
  source?: string;
}): Promise<ProcessResult> {
  const { payload, signatureOk, rawBody, source = "1688" } = input;

  const eventId =
    String(payload?.eventId ?? payload?.event_id ?? "") ||
    `synth-${createHash("sha256").update(rawBody).digest("hex").slice(0, 24)}`;
  const eventType = String(payload?.eventType ?? payload?.event_type ?? "unknown");

  const supabase = getServiceClient();

  // Try to insert into webhook_events table (if it exists). For repro
  // purposes the table doesn't need to exist — the insert will error but
  // the function should still complete and return.
  const { error: insertErr } = await supabase
    .from("webhook_events")
    .insert({
      event_id: eventId,
      source,
      event_type: eventType,
      payload,
      signature_ok: signatureOk,
    });

  const result = await handle1688Event({ eventType, payload });

  return {
    ok: true,
    eventId,
    eventType,
    summary: insertErr ? `insert err: ${insertErr.message}; handler: ${result.summary}` : result.summary,
  };
}

// Force OpenAI + zod into bundle (mimic production import graph)
import "@/lib/ai-stub";

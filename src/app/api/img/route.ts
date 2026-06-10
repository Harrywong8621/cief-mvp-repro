/**
 * Control route — works fine. Returns 200 fast on both GET and POST.
 * Identical config to /api/inbound/1688 except it has no shared-lib imports.
 */
export const runtime = "nodejs";
export const preferredRegion = "sin1";

export async function GET() {
  return new Response(JSON.stringify({ ok: true, route: "/api/img", method: "GET", ts: Date.now() }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

export async function POST(req: Request) {
  const body = await req.text();
  return new Response(JSON.stringify({ ok: true, route: "/api/img", method: "POST", bodyLen: body.length, ts: Date.now() }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

# cief-mvp-repro

Minimal reproduction for **Vercel Pro support case `#0115k5O4XYVaZrnY`** — POST routes silently hang on Next.js 15.5.18 + Vercel (sin1, nodejs runtime).

## Symptom

On the affected deployment, POST to `/api/inbound/1688` hangs indefinitely:
- TLS handshake completes
- Body uploads (curl `-v` confirms full upload)
- Server **never responds** — client times out after 10–30s with `HTTP 000, 0 bytes received`
- `vercel logs` shows **ZERO entries** for the hanging requests
- HEAD on the same route **also hangs** (rules out body-consumption theories)
- `maxDuration = 30` is **not being enforced** (per Vercel Support telemetry; eventually returns 504 after much longer than 30s)

The control route `/api/img` — identical config, no shared-lib imports — returns 200 fast on both GET and POST.

## Two routes only

```
src/app/api/img/route.ts            # ✅ works fast (no shared imports)
src/app/api/inbound/1688/route.ts   # ❌ hangs (imports processWebhookEvent)
```

Both routes:
- `export const runtime = "nodejs"`
- `export const preferredRegion = "sin1"`
- Deploy to sin1 region (`vercel.json`)

Only difference: `/api/inbound/1688` imports `@/lib/webhooks/process` which transitively imports `@supabase/supabase-js` and `node:crypto`.

## How to reproduce

```bash
# 1. Clone + install
git clone https://github.com/Harrywong8621/cief-mvp-repro.git
cd cief-mvp-repro
npm install

# 2. Set env vars (any Supabase project URL works — the route doesn't need
#    a working DB; the insert will fail with table-not-found but the function
#    should still respond)
cp .env.example .env.local
# Edit .env.local with any Supabase URL + secret key

# 3. Deploy to Vercel (sin1 region forced by vercel.json)
vercel --prod

# 4. Test
ALIAS=<your-deployment-alias>

# Control — should return 200 fast (~0.5s)
curl -sS -w "\nHTTP %{http_code} t=%{time_total}s\n" \
  --max-time 5 -X POST https://$ALIAS/api/img

# The hang — times out
curl -sS -w "\nHTTP %{http_code} t=%{time_total}s\n" \
  --max-time 12 -X POST https://$ALIAS/api/inbound/1688 \
  -H "content-type: application/json" \
  -d '{"eventId":"test","eventType":"X"}'
```

## What's been ruled out

- ✗ Middleware body consumption — HEAD also hangs (no body), and the affected project has no middleware on /api/*
- ✗ Project state corruption — original project (`cief-mvp`) was deleted and rebuilt; behavior persists
- ✗ Env vars missing — pages render fine, GETs work, control POST works
- ✗ Vercel Deployment Protection — `ssoProtection: None`
- ✗ Rate limiting / WAF — sat idle 2.5h, behavior unchanged
- ✗ Cold start — repeated POSTs all hang identically
- ✗ Bundle size — all functions reported at 252–258 B in build manifest
- ✗ `dynamic = "force-dynamic"` — tested both with and without
- ✗ `NextResponse` vs native `Response` — same hang either way
- ✗ Path-based blocking — bit-identical clone at `/api/inbound2` also hangs

## Vercel CS notes (from case)

> "Requests to the hanging routes are being dispatched to the function infrastructure, but the function handler is never reached — which is consistent with the zero runtime log entries. I also confirmed that the configured `maxDuration` of 30s is not being enforced on these invocations."  
> — Nick Vigier, Vercel Support, 2026-06-09

Escalated to Vercel Engineering. This minimal repro is provided per their request.

## Production project (for engineering reference)

Full project where the hang originally surfaced:
- Project: `cief-mvp` (slug `harrywong8621s-projects/cief-mvp`)
- Project ID: `prj_NP2xRqGH7wi7ySRhNLxOxoNvnTsu`
- Latest hanging deployment: `dpl_FPQDiy5hKFiEi1q65gSdT7j7xtk8`
- Alias: https://cief-mvp.vercel.app
- Vercel Support Code Visibility: **enabled** on that project

## Stack

- Next.js 15.5.18 (App Router)
- React 19
- Node.js runtime (`runtime = "nodejs"`)
- Region: sin1
- Vercel tier: Pro (upgraded specifically to escalate this)

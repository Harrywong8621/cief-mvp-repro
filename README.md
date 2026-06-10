# cief-mvp-repro

⚠️ **UPDATE (2026-06-10):** This minimal repro **does NOT reproduce the hang**, even after stacking the suspect ingredients. The negative result is itself informative — see "What we learned" below.

For Vercel Pro support case **`#0115k5O4XYVaZrnY`** — POST routes silently hang on the **production project `cief-mvp`** (Next.js 15.5.18 + Vercel sin1, nodejs runtime).

## Production project where the hang DOES occur

- **Project**: `harrywong8621s-projects/cief-mvp` (Project ID `prj_NP2xRqGH7wi7ySRhNLxOxoNvnTsu`)
- **Latest hanging deployment**: `dpl_FPQDiy5hKFiEi1q65gSdT7j7xtk8` (or `cief-34gh8sjux-harrywong8621s-projects.vercel.app`)
- **Alias**: https://cief-mvp.vercel.app
- **Vercel Support Code Visibility**: enabled (please look directly)

## Symptoms recap (from main case)

- POST to `/api/inbound/1688`, `/api/cart/add`, `/api/admin/orders/[id]/status`, `/api/orders/create` etc. hang indefinitely (HTTP 000, 0 bytes received after 10–30s curl timeout)
- `vercel logs` shows **zero entries** for the hanging requests → handler never invoked
- **HEAD requests also hang** → rules out body-consumption theories
- `maxDuration = 30` is **not enforced** (per Nick Vigier's internal telemetry)
- Persists across full project delete + rebuild from scratch with fresh env vars

## This repro's structure

```
src/app/api/img/route.ts            # working control — POST 200 fast
src/app/api/inbound/1688/route.ts   # in production this hangs; here it works fine
src/lib/webhooks/process.ts         # imports supabase + node:crypto + 1688-handlers
src/lib/webhooks/1688-handlers.ts   # imports supabase
src/lib/supabase/server.ts          # supabase service client
src/middleware.ts                   # next-intl middleware (matcher excludes /api)
src/app/[locale]/{page,layout}.tsx  # next-intl locale page
src/lib/ai-stub.ts                  # forces openai + zod into bundle
package.json                        # mirrors cief-mvp's deps
vercel.json                         # regions: ["sin1"]
```

## Test commands

```bash
# Repro deployment alias: https://cief-mvp-repro.vercel.app

# Both return 200 fast (~1s) here — but the equivalent in cief-mvp hangs forever:
curl -sS -w "\nHTTP %{http_code} t=%{time_total}s\n" --max-time 8 \
  -X POST https://cief-mvp-repro.vercel.app/api/img -d 'hi'

curl -sS -w "\nHTTP %{http_code} t=%{time_total}s\n" --max-time 12 \
  -X POST https://cief-mvp-repro.vercel.app/api/inbound/1688 \
  -H "content-type: application/json" \
  -d '{"eventId":"test","eventType":"X"}'

# vs in cief-mvp (hangs):
curl -sS -w "\nHTTP %{http_code} t=%{time_total}s\n" --max-time 12 \
  -X POST https://cief-mvp.vercel.app/api/inbound/1688 \
  -H "content-type: application/json" \
  -d '{"eventId":"test","eventType":"X"}'
# → HTTP 000 t=12s
```

## What we learned (negative results)

The bug is **NOT** caused by any of:
- `@supabase/supabase-js` / `@supabase/ssr` imports — repro has them, no hang
- `node:crypto` (`createHash`, `createHmac`) — repro uses them, no hang
- Default vs named imports of `node:crypto` — tested both, neither matters
- `processWebhookEvent` / `handle1688Event` logic — bit-identical code here works
- `next-intl` middleware + plugin — present here, no hang
- `[locale]` dynamic page + locale routing — present here, no hang
- `openai` package + `zod` in bundle — present here, no hang
- `vercel.json` `regions: ["sin1"]` — same in both
- `runtime = "nodejs"` + `preferredRegion = "sin1"` on the route — same in both
- `maxDuration = 30` — same in both
- Body consumption by middleware — HEAD also hangs in cief-mvp

## Inferred cause

Whatever triggers the hang is **specific to the `cief-mvp` Vercel project** itself — likely some Vercel-side state (build cache, function bundle, AWS Lambda image pinned to a poisoned state) that **did NOT clear when we deleted + rebuilt the project** with the same name.

Recommendation: please have engineering inspect the **AWS-side Lambda init logs for `dpl_FPQDiy5hKFiEi1q65gSdT7j7xtk8` directly**. Source Code Visibility is enabled on that project so they can compare the function bundle to this repro's bundle.

## Stack

- Next.js 15.5.18 (App Router)
- React 19
- nodejs runtime, sin1 region
- Pro plan

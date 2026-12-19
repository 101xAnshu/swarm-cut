# Swarm Cut

A blind A/B screening room for AI video. Each screening shows two cuts of the same one-line brief, rendered by the same model (`wan3.0-video`, 720P, 5 seconds):

- **Solo, $0.50:** one director, one take, the raw brief as the prompt.
- **Swarm, $5.00:** ten directors write ten different shot prompts, ten takes are rendered, and the best-scored take is screened.

Visitors pick which cut had the 10× budget. The reveal shows real costs, both prompts, GMI request IDs, and all ten swarm takes. A **Live Challenger** runs the same pipeline on a visitor's own brief against live GMI Cloud APIs, behind hard spend caps.

Built with Next.js 15 (App Router, React 19, TypeScript, Tailwind CSS v4) and deployable to Vercel as-is.

## GMI Cloud models

| Model | Used for | Endpoint | List price |
| --- | --- | --- | --- |
| `deepseek-ai/DeepSeek-V4.1-Flash` | Director shot prompts and narration script | `POST https://api.gmi-serving.com/v1/chat/completions` | per token |
| `wan3.0-video` | Every solo and swarm take | `POST https://console.gmicloud.ai/api/v1/ie/requestqueue/apikey/requests` | $0.10/s at 720P, $0.05/s at 480P |
| `gemini-3.1-flash-image-preview` | Theatrical poster | same request queue | ~$0.04 per image (GMI token rate) |
| `inworld-tts-2-flash` | Narrator voiceover (voice `Alaric`) | same request queue | $15 per 1M characters |

Request-queue jobs are polled with `GET .../requests/{request_id}`. Video URLs come from `outcome.media_urls[0].url`; audio from `outcome.audio_url`, falling back to `outcome.media_urls[0].url`.

DeepSeek-V4.1-Flash emits `reasoning_content` before `content`, so every chat call sends `max_tokens >= 2048` and the JSON answer is parsed from `choices[0].message.content`. If content is empty, the parser falls back to the last JSON block in `reasoning_content`, and then to built-in director templates.

## Architecture

```
src/
  app/
    page.tsx                     screening room (server component, loads the catalog)
    api/challenger/route.ts      POST: validate, spend guard, DeepSeek, submit jobs to GMI
    api/challenger/status/       GET ?ids=uuid,uuid: stateless polling proxy
    api/challenger/[id]/         GET: same, single id
    api/votes/route.ts           GET/POST: anonymous blind-vote accuracy per challenge
    api/health/route.ts          GET: kill switch, remaining sponsored runs, models
    opengraph-image.tsx          social card
  components/                    screening deck, reveal, filmstrip, inspector, live challenger
  hooks/                         synced dual-video player, narrator audio
  lib/gmi/                       payload builders, HTTP client, outcome + DeepSeek parsing, duel runner
  lib/limits.ts                  spend cap, per-IP cooldown, fixed-window rate limits
  lib/store/kv.ts                Upstash Redis (REST) with in-memory fallback
  data/challenges.json           screening catalog (schema in src/types/swarm.ts)
public/media/                    clips, thumbnails, posters, narration referenced by the catalog
```

### Live Challenger flow

1. `POST /api/challenger` validates the brief (8–140 characters, no links, basic content filter) and checks the kill switch.
2. **Sponsored mode** (no user key): per-IP cooldown of one run per 10 minutes, then an atomic `INCR` on a global run counter that is rolled back if it passes `MAX_SPONSORED_RUNS`. Sponsored runs render at 480P: one solo take plus two swarm directors, 3 × $0.25 = **$0.75 per run**, so the default cap of 10 runs bounds video spend at $7.50.
3. **BYOK mode**: the visitor's key arrives in the `x-gmi-api-key` header, is forwarded to GMI Cloud for that request only, and is never logged or stored (the browser keeps it in component state, not storage). BYOK renders at 720P by default ($1.50 per run) and is rate limited to 5 runs per 10 minutes per IP.
4. DeepSeek-V4.1-Flash writes two director prompts and a narration line. The solo take, both swarm takes and the TTS job are submitted in parallel, and the route returns request IDs right away. If nothing was accepted, the sponsored run and the IP cooldown are refunded.
5. The browser polls `GET /api/challenger/status?ids=...` every 5 seconds. The route accepts at most 6 ids, each strictly validated as a UUID before it becomes part of an upstream URL, so it cannot be used as an open proxy. No database or long-running function is needed, which keeps it within Vercel's serverless limits and survives cold starts.

### Votes

`POST /api/votes` with `{ "challengeId": "moon", "spottedSwarm": true }` records one vote per visitor per challenge per day (IP addresses are stored only as salted SHA-256 hashes). Counts start at zero. Without Upstash they live in process memory and reset on cold starts; the UI labels that case as a per-server count.

## Local setup

Requires Node.js 22.12+ and pnpm.

```bash
pnpm install
cp .env.example .env.local    # add GMI_API_KEY to enable sponsored Live Challenger runs
pnpm dev
```

Open http://localhost:3000. The curated screenings work without any key; Live Challenger needs either `GMI_API_KEY` on the server or a key pasted in the UI.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `GMI_API_KEY` | unset | Server-side key for sponsored runs and polling. Never sent to the browser. |
| `LIVE_CHALLENGER_ENABLED` | `true` | Set to `false` to turn Live Challenger off. |
| `MAX_SPONSORED_RUNS` | `10` | Lifetime cap on sponsored runs (reset by deleting `swarmcut:sponsored:runs` in Redis). |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | unset | Shared store for votes, the spend counter and rate limits. |
| `ALLOW_IN_MEMORY_SPEND_CAP` | `false` | On Vercel, sponsored runs are refused without Upstash because serverless instances do not share memory. Set to `true` to accept a per-instance cap. |
| `IP_HASH_SALT` | `swarm-cut` | Salt for hashing visitor IPs. |
| `NEXT_PUBLIC_SITE_URL` | Vercel production URL | Base URL for Open Graph tags. |

## Scripts

```bash
pnpm lint        # ESLint, zero warnings allowed
pnpm typecheck   # tsc --noEmit (strict)
pnpm test        # Vitest: payload builders, DeepSeek parsing, UUID guard, spend cap, rate limits, votes
pnpm build       # Next.js production build
pnpm verify      # all of the above
```

## Replacing the catalog

`src/data/challenges.json` follows the `ChallengesCatalog` type in `src/types/swarm.ts`. Media paths are relative to `public/` (for example `/media/moon/solo.mp4`). Any missing clip, thumbnail, poster or narration file renders as a labeled placeholder instead of breaking the page. The catalog loader also repairs a missing or stale `swarmWinnerId` from the `isWinner` flags.

## Deploying to Vercel

1. Import the repository in Vercel (framework preset: Next.js, install command `pnpm install`).
2. Add `GMI_API_KEY`, `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (create a free Upstash Redis database from the Vercel Marketplace), plus `IP_HASH_SALT`.
3. Deploy. Check `GET /api/health`: `sponsoredAvailable` should be `true` and `persistence` should be `redis`.

To stop all live spend immediately, set `LIVE_CHALLENGER_ENABLED=false` and redeploy, or set `MAX_SPONSORED_RUNS=0`.

## License

MIT

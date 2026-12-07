# Talewood

Online pet memorial: memorial video, illustrated storybook and a living memorial garden.
A ZeeTech product. Working name, changeable in `apps/web/src/lib/site.ts`.

## What is built (phase 0: SEO marketing site and waitlist)

- `apps/web`: Next.js 16 (App Router) + Tailwind v4, Manrope, Phosphor icons
- Pages: home, memorial garden, memorial video, storybook for kids, gift, pricing, how it works, FAQ, our promise, partners, guides (2 articles), privacy and terms drafts, 404
- SEO: per page title, description and canonical; Open Graph image; JSON-LD (Organization, WebSite, Product with Offers, FAQPage, Article, BreadcrumbList, CollectionPage); `sitemap.xml`; `robots.txt`; `llms.txt` for AI assistants
- Tracking: GA4 and/or Plausible via env, Search Console and Bing verification via env, events `waitlist_join`, `cta_click`, `faq_open`
- Waitlist and partner applications: `POST /api/waitlist` (validation, honeypot, rate limit). Stores to `WAITLIST_WEBHOOK_URL` in production, `.data/waitlist.jsonl` locally

SEO strategy docs: `docs/seo/keyword-map.md`, `docs/seo/backlinks.md`, `docs/seo/tracking.md`.

## Run

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm build && pnpm start
```

## Environment

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Site address. Defaults to the workers.dev address; set to `https://talewood.com` once the domain is live |
| `WAITLIST_WEBHOOK_URL` | Where waitlist entries are posted in production (Google Sheets Apps Script, Zapier, Make) |
| `NEXT_PUBLIC_GA4_ID` | Google Analytics 4 |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | Plausible (cookieless) |
| `NEXT_PUBLIC_GSC_VERIFICATION` | Google Search Console HTML tag value |
| `NEXT_PUBLIC_BING_VERIFICATION` | Bing Webmaster value |

## Deploy

Vercel: import the repo, set root directory to `apps/web`, add the env variables above.

## Product (phases 1 and 2)

- `/create` start a memorial (no account needed), `/create/[id]` four step builder with autosave
- `/m/[slug]` memorial page with memories, gallery, voices and guestbook
- `/login` magic link sign in, `/account` the owner's memorials
- Data: Cloudflare D1 `talewood` (binding `DB`, schema in `apps/web/migrations`), files: R2 `talewood-media` (binding `MEDIA`)
- Email: without `RESEND_API_KEY` the sign-in link is shown on screen (preview mode). Set `RESEND_API_KEY` and `EMAIL_FROM` as Worker secrets to email it.
- Local: `pnpm dev` uses local copies of D1 and R2; apply the schema with `npx wrangler d1 execute talewood --local --file migrations/0002_core.sql`

## Next phases

1. Foundation: NestJS API, PostgreSQL, auth (magic link), storage (R2), memorial builder
2. Memorial page, garden and gifts
3. Video and storybook pipeline (mock image provider until model tests)
4. Checkout (mock MoR adapter), dashboard, export, admin review queue

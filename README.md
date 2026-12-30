# NomoLabs website

The Playroom theme connects the studio homepage, collection, product pages, journal, policies, support and Blog Studio. See [the rollout plan and design reference](PLAYROOM.md) for the shared artwork and layout.

Run `npm ci`, `npm run build`, then `npm run dev` for http://127.0.0.1:4174.

The homepage and About page include Nomo's interactive greeting. A browser that blocks sound until a user gesture will show a prompt on the first hover. The robot button works with a tap or keyboard, and reduced motion keeps the greeting without the wave.

With Playwright and Chrome available, run `node scripts/qa.mjs` and `node scripts/qa-pages.mjs` against the local server. The second check visits the sitemap, missing pages and Blog Studio. Editor screens use public stories as browser-only fixtures, with no sign-in or publishing.

## Vercel

Import this folder as the project root, select Other, build with `npm run build`, output `dist`. The included vercel.json configures these settings. Or sign in to Vercel and run `vercel` from this folder to create a preview; `vercel --prod` publishes production. Add nomolabs.pro through the Vercel domain settings and use the DNS values Vercel provides.

Production is live at [https://nomolabs.pro/](https://nomolabs.pro/) on Vercel. The apex domain uses HTTPS and `www.nomolabs.pro` redirects to the apex domain. See `DEPLOYMENT.md` for the deployment record.

## Before public product launches

- Confirm legal owner and each product's release/store links. Public support email is confirmed as support@nomolabs.pro.
- Replace illustration cards with actual approved screenshots where available.
- Confirm Color Draw and Real Life Quest descriptions before adding detailed claims.
- Finalize per-product privacy policies. Alphabet Beach is a children's product and needs its own review.
- Confirm the AdMob publisher entry against the account's personalized app-ads.txt snippet, then place the verified file at the website root.
- The studio homepage, About, Team and Contact pages permit indexing and have canonical metadata. The Last Caravan privacy and terms pages are also indexable; the unfinished game landing/support pages retain their intentional noindex state. See `SEO_REVIEW.md` for the remaining Search Console follow-up.
- This homepage uses Google Fonts; account for this third-party font request in the finalized website privacy notice or self-host the fonts.

No analytics, contact form, ad SDK, or fabricated store buttons are added.

## Studio pages

`/about/`, `/team/`, and `/contact/` use the shared header/footer and have unique SEO metadata, canonical URLs and sitemap entries. Edit `src/team.json` to update confirmed names/roles. `npm run build` regenerates these pages with `scripts/pages.mjs`. Team WebPs preserve transparent alpha; PNG masters and the imagegen prompt are saved in `src/team-originals/` outside the deployed files. Contact links open the visitor's email app and the copy button copies the confirmed email; this website does not send messages itself or verify mailbox delivery.

Browser validation: 320, 390, 768, 1440px; navigation stays visible, no page overflow, portraits load, contact copy works, FAQs expand. Production deployment and the primary public routes were reverified on 17 November 2026.

## Blog & Blog Studio (`/blog/` & `/admin/`)

- **Public Blog (`/blog/` & `/blog/<slug>`):** Full-width editorial journal with category filtering, search, featured story card, 4-column article grid, reading progress bar, table of contents rail, Markdown rendering, and `BlogPosting` structured data.
- **Blog Studio Dashboard (`/admin/`):** Protected 3-column CMS (`noindex,nofollow`) with login, live KPI counters, search/status tabs, cover upload/studio asset picker, Markdown formatting toolbar, split live preview, and publish/draft/delete controls.
- **Local Development:** `npm run build` then `npm run dev` serves the site and `/api/*` endpoints at `http://127.0.0.1:4174`, persisting posts to `data/blogs.json` and uploads to `public/uploads/`. Default local passcode is `nomolabs2026` (or set `ADMIN_PASSWORD` in `.env.local`).
- **Production Persistence on Vercel:** Set `ADMIN_PASSWORD` and `AUTH_SECRET` in Vercel Environment Variables, plus either **Supabase** (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) for instant publishing or **GitHub Repo Storage** (`GITHUB_TOKEN`, optional `GITHUB_REPO`).

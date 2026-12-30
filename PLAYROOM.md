# Playroom rollout

## Action plan

1. Share the homepage header, mobile menu, skip link, footer, typefaces and accessible interactions. Keep the homepage as the visual reference and use its existing Nomo animation.
2. Give the studio pages a common sky and scalloped edge. Center the Team introduction above the four studio portraits. Pair About with Nomo, Contact with Nomo holding a letter and the journal with a storybook.
3. Carry the same hero and controls into the product pages. Keep the games' own art, the Super Tasker screens, all downloads, gallery controls, chapters and support links.
4. Apply the same typography, spacing and buttons to article readers, both privacy pages, terms, support, missing pages and Blog Studio. Retain the policy text, SEO metadata, article rendering and editing functions.
5. Build the site, check every page from the sitemap plus admin and both missing-page routes, and exercise navigation, keyboard controls, filters, galleries, dialogs and reduced motion on desktop and mobile.

## Design reference

- The sky is lavender `#d3bafa`, the page ivory `#fffdf7`, the ink plum `#251538`, the primary action violet `#6935eb` and the highlight yellow `#ffe475`.
- Use Outfit for headings, DM Sans for text and Manrope for the NomoLabs wordmark. Use the local font files.
- Wide pages pair a left-aligned title and action with a single illustration on the right. Narrow screens stack them. Keep reading pages narrower and the studio editor compact.
- Keep the main navigation in the same place. Put product-specific navigation directly under its hero. Links to third-party stores and policies keep their original destinations.

## Maintenance

Run `npm ci` before the first build. The build bundles the interactive homepage from `src/playroom/scene.js` into `dist/nomo-scene.js` and `dist/nomo-scene.css`. The game guide in `public/playroom.js` reads the collection cards. Its voice clips and no-WebGL sprites live in `public/assets/playroom/`. About and 404 retain the simpler greeting.

Run `npm run build` from the repository root, then `npm run dev`. The local preview defaults to port 4174. Set `PORT` to run the preview and the browser tests on another port. Edit studio content in the page generator and the team data in `src/team.json`. Alphabet Beach, Super Tasker and The Last Caravan live under `public/games/alphabet-beach`, `public/super-tasker` and `src/caravan`. Server-rendered journal pages share the templates in `public/blog`.

The newer game pages, collection tiles and sitemap entries use `src/games.mjs`. Each entry points to an article slug in `data/blogs.json`. The gallery uses full screenshots and small thumbnails in each game’s assets directory. See `src/GAME_IMAGES.md` for the original studio images. Run the build after changing these sources.

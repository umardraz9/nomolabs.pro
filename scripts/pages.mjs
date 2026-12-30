import { studioPages, teamCards } from './studio.mjs';
import { gamePages, gameTiles } from './games.mjs';
import { releases } from '../src/games.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { buildRssXml } from '../api/rss.js';
import { storyCards } from '../public/stories.js';

const email = 'support@nomolabs.pro';
let home = await readFile('public/index.html', 'utf8');

home = home.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/, (_, json) => {
  const data = JSON.parse(json);
  const org = data['@graph']?.find((n) => n['@type'] === 'Organization');
  if (org) org.email = email;
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
});

const nav = `<nav aria-label="Main navigation"><a href="/#collection">Collection</a><a href="/about/">About</a><a href="/team/">Team</a><a href="/blog/">Blog</a><a class="nav-cta" href="/contact/">Contact <span aria-hidden="true">↗</span></a></nav>`;
home = home.replace(/<nav aria-label="Main navigation">[\s\S]*?<\/nav>/, nav);

home = home.replace(
  '<a href="#studio">THE STUDIO</a>',
  '<a href="/about/">ABOUT</a><a href="/team/">TEAM</a><a href="/blog/">BLOG</a><a href="/contact/">CONTACT</a>'
);
home = home.replace('href="#studio">THE STUDIO', 'href="/about/">ABOUT');
if (!home.includes('href="/blog/">BLOG</a>')) {
  home = home.replace(
    '<a href="/team/">TEAM</a>',
    '<a href="/team/">TEAM</a><a href="/blog/">BLOG</a>'
  );
}
home = home.replaceAll('/games/the-last-caravan/support.html', '/games/the-last-caravan/support');
home = home.replace(
  '<a class="text-link" href="#collection">Explore what we’re making ↗</a>',
  '<a class="text-link" href="/about/">Get to know our studio ↗</a>'
);

const header = home.match(/<header>[\s\S]*?<\/header>/)[0];
const footer = home
  .match(/<footer[\s\S]*?<\/footer>/)[0]
  .replaceAll('href="#collection"', 'href="/#collection"')
  .replaceAll('href="#studio"', 'href="/about/"');

const team = JSON.parse(await readFile('src/team.json', 'utf8'));
home = home.replace(
  /<!-- team -->[\s\S]*?<!-- \/team -->/,
  () => `<!-- team -->${teamCards(team)}
      <!-- /team -->`
);
const blogs = JSON.parse(await readFile('data/blogs.json', 'utf8'));
const blogPosts = blogs.filter((post) => post.status === 'published');
const blogSlugs = blogPosts.map((post) => `blog/${encodeURIComponent(post.slug)}`);
home = home.replace(
  /<!-- games -->[\s\S]*?<!-- \/games -->/,
  () => `<!-- games -->${gameTiles()}
      <!-- /games -->`
);
home = home.replace(
  /Showing all \d+ products/,
  `Showing all ${home.match(/data-kind=/g).length} products`
);
const pages = { ...studioPages(home, team), ...gamePages(blogPosts) };

for (const [slug, p] of Object.entries(pages)) {
  let head = home.match(/<head>[\s\S]*?<\/head>/)[0];
  head = head
    .replace('<link rel="stylesheet" href="/nomo-scene.css">', '')
    .replace(
      '<script src="/playroom.js" defer></script>',
      '<link rel="stylesheet" href="/pages.css">' +
        (p.body.includes('class="nomo"') ? '<script src="/playroom.js" defer></script>' : '')
    )
    .replace(/<title>.*?<\/title>/, `<title>${p.title}</title>`)
    .replace(
      /<meta name="description"[^>]*>/,
      `<meta name="description" content="${p.description}">`
    )
    .replace(
      /<link rel="canonical"[^>]*>/,
      `<link rel="canonical" href="https://nomolabs.pro/${slug}/">`
    )
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${p.title}">`)
    .replace(
      /<meta property="og:description"[^>]*>/,
      `<meta property="og:description" content="${p.description}">`
    )
    .replace(
      /<meta property="og:url"[^>]*>/,
      `<meta property="og:url" content="https://nomolabs.pro/${slug}/">`
    )
    .replace(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${p.title}">`)
    .replace(
      /<meta name="twitter:description"[^>]*>/,
      `<meta name="twitter:description" content="${p.description}">`
    )
    .replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
      `<script type="application/ld+json">${JSON.stringify(
        p.game || {
          '@context': 'https://schema.org',
          '@type':
            slug === 'about' ? 'AboutPage' : slug === 'contact' ? 'ContactPage' : 'CollectionPage',
          name: p.title,
          description: p.description,
          url: `https://nomolabs.pro/${slug}/`,
          isPartOf: { '@id': 'https://nomolabs.pro/#website' },
          about: { '@type': 'Organization', name: 'NomoLabs', url: 'https://nomolabs.pro/', email }
        }
      )}</script>`
    );
  if (p.game) {
    head = head
      .replace(
        '</head>',
        '<link rel="stylesheet" href="/products.css"><script src="/screenshots.js" defer></script></head>'
      )
      .replaceAll('https://nomolabs.pro/social-preview.png', p.game.image)
      .replace(/<meta property="og:image:(width|height)"[^>]*>/g, '')
      .replace(
        /<meta property="og:image:alt"[^>]*>/,
        `<meta property="og:image:alt" content="${p.game.name}">`
      );
  }
  const bodyClass = p.game ? 'product game-page' : `studio ${slug}-page`;
  const missing = slug === '404';
  if (missing)
    head = head
      .replace(
        /<link rel="canonical"[^>]*>|<meta property="og:url"[^>]*>|<script type="application\/ld\+json">[\s\S]*?<\/script>/g,
        ''
      )
      .replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex,nofollow">');
  const activeHeader = header.replace(`href="/${slug}/"`, `href="/${slug}/" aria-current="page"`);
  if (!missing) await mkdir(`public/${slug}`, { recursive: true });
  await writeFile(
    missing ? 'public/404.html' : `public/${slug}/index.html`,
    `<!doctype html><html lang="en">${head}<body class="${bodyClass}"><a class="skip" href="#main">Skip to content</a>${activeHeader}<main id="main">${p.body}</main>${footer}</body></html>`
  );
}

// Keep product content and journal placeholders in their own HTML sources.
for (const file of [
  'public/blog/index.html',
  'public/blog/post.html',
  'public/games/alphabet-beach/index.html',
  'public/games/alphabet-beach/privacy/index.html',
  'public/super-tasker/index.html',
  'src/caravan/index.html',
  'src/caravan/support.html',
  'src/caravan/privacy.html',
  'src/caravan/terms.html'
]) {
  const navHtml = file.startsWith('public/blog/')
    ? header.replace('href="/blog/"', 'href="/blog/" aria-current="page"')
    : header;
  const source = await readFile(file, 'utf8');
  const html = source
    .replace(/<header[\s\S]*?<\/header>/, () => navHtml)
    .replace(/<footer[\s\S]*?<\/footer>/, () => footer);
  if (source !== html) await writeFile(file, html);
}

home = home.replace(
  /<!-- stories -->[\s\S]*?<!-- \/stories -->/,
  () =>
    `<!-- stories -->${storyCards(blogPosts)}
    <!-- /stories -->`
);
await writeFile('public/index.html', home);
await writeFile('public/rss.xml', buildRssXml(blogPosts));

await writeFile(
  'public/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[
    '',
    'about/',
    'team/',
    'blog/',
    'contact/',
    'super-tasker/',
    ...releases.map(({ slug }) => `games/${slug}/`),
    'games/alphabet-beach/',
    'games/alphabet-beach/privacy/',
    'games/the-last-caravan/',
    'games/the-last-caravan/support',
    'games/the-last-caravan/privacy',
    'games/the-last-caravan/terms',
    ...blogSlugs
  ]
    .map((s) => `<url><loc>https://nomolabs.pro/${s}</loc></url>`)
    .join('')}</urlset>`
);

console.log('Built Playroom studio pages and synced shared navigation.');

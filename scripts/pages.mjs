import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { buildRssXml } from '../api/rss.js';
import { escapeHtml } from '../public/blog/markdown.js';
import { storyCards } from '../public/stories.js';

const email = 'support@nomolabs.pro';
let home = await readFile('public/index.html', 'utf8');

home = home.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/, (_, json) => {
  const data = JSON.parse(json);
  const org = data['@graph']?.find(n => n['@type'] === 'Organization');
  if (org) org.email = email;
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
});

const nav = `<nav aria-label="Main navigation"><a href="/#collection">Collection</a><a href="/about/">About</a><a href="/team/">Team</a><a href="/blog/">Blog</a><a class="nav-cta" href="/contact/">Contact <span aria-hidden="true">↗</span></a></nav>`;
home = home.replace(/<nav aria-label="Main navigation">[\s\S]*?<\/nav>/, nav);

home = home.replace('<a href="#studio">THE STUDIO</a>', '<a href="/about/">ABOUT</a><a href="/team/">TEAM</a><a href="/blog/">BLOG</a><a href="/contact/">CONTACT</a>');
home = home.replace('href="#studio">THE STUDIO', 'href="/about/">ABOUT');
if (!home.includes('href="/blog/">BLOG</a>')) {
  home = home.replace('<a href="/team/">TEAM</a>', '<a href="/team/">TEAM</a><a href="/blog/">BLOG</a>');
}
home = home.replaceAll('/games/the-last-caravan/support.html', '/games/the-last-caravan/support');
home = home.replace('<a class="text-link" href="#collection">Explore what we’re making ↗</a>', '<a class="text-link" href="/about/">Get to know our studio ↗</a>');

const header = home.match(/<header>[\s\S]*?<\/header>/)[0];
const footer = home
  .match(/<footer[\s\S]*?<\/footer>/)[0]
  .replaceAll('href="#collection"', 'href="/#collection"')
  .replaceAll('href="#studio"', 'href="/about/"');

const team = JSON.parse(await readFile('src/team.json', 'utf8'));
const homeTeam = team.map((person, index) => `
        <article>
          <div class="portrait"><img src="/assets/team/portrait-${index + 1}.webp" alt="" loading="lazy"></div>
          <h3>${escapeHtml(person.name)}</h3>
          <p>${escapeHtml(person.role)}</p>
        </article>`).join('');
home = home.replace(/<!-- team -->[\s\S]*?<!-- \/team -->/, () => `<!-- team -->${homeTeam}
      <!-- /team -->`);
const portraitCards = team
  .map(
    (p, i) =>
      `<article class="maker"><div class="maker-photo"><img src="/assets/team/portrait-${i + 1}.webp" width="800" height="1000" alt="${p.name}"></div><h2>${p.name}</h2><strong>${p.role}</strong><p>${p.description}</p></article>`
  )
  .join('');

const pages = {
  about: {
    title: 'About NomoLabs — Independent Games & Apps Studio',
    description:
      'Get to know NomoLabs, the independent studio behind The Last Caravan, Nomo Runner, Alphabet Beach and a growing collection of games and apps.',
    body: `<section class="page-intro about-intro"><p class="eyebrow">A LITTLE ABOUT US</p><h1>We follow curiosity.<br><em>Then build something.</em></h1><p class="page-lead">A story worth getting lost in. A challenge that makes you try again. A small idea that becomes part of your day.</p><a class="text-link" href="/team/">Meet the people behind the pixels ↗</a></section><section class="about-collage" aria-label="A glimpse of our studio's work"><div class="collage-note"><span class="eyebrow">THE NOMOLABS WAY</span><strong>Start small.<br>Imagine <em>more.</em></strong><span class="note-star" aria-hidden="true">✳</span></div><img src="/games/the-last-caravan/assets/hero.png" width="1536" height="1024" alt="The sunset world of The Last Caravan"><div class="collage-caption"><span>ONE STUDIO. DIFFERENT WORLDS.</span><p>Games to explore.<br>Apps to discover.</p></div></section><section class="story-row"><p class="eyebrow">WHY WE MAKE THINGS</p><div><h2>For the moments<br>that <em>stay with you.</em></h2><p>NomoLabs is an independent games and apps studio. Our collection brings together story adventures, arcade challenges, playful learning and ideas for everyday life.</p><p>We're building each experience with the same question: what would make this worth coming back to? Sometimes it's a world to explore. Sometimes it's a simple interaction that feels just right.</p></div></section><section class="values-section"><p class="eyebrow">WHAT GUIDES THE WORK</p><div class="values-grid"><article><span>01 / CURIOSITY</span><h3>Room to explore.</h3><p>Different ideas deserve different worlds. We keep experimenting across games and apps.</p></article><article><span>02 / CRAFT</span><h3>The details matter.</h3><p>From a character's movement to a button on a small screen, the experience lives in the details.</p></article><article><span>03 / PEOPLE</span><h3>Made to connect.</h3><p>We listen to the people who play and use our work, then bring those observations into what we build next.</p></article></div></section><section class="page-cta"><p class="eyebrow">COME A LITTLE CLOSER</p><h2>Meet the minds.<br><em>Explore the worlds.</em></h2><div><a class="button dark" href="/team/">Meet our team ↗</a><a class="text-link" href="/#collection">Explore the collection ↗</a></div></section>`
  },
  team: {
    title: 'Our Team — The People Behind NomoLabs',
    description: 'Meet the people behind NomoLabs and our growing collection of independent games and apps.',
    body: `<section class="makers-hero"><h1>Different minds.<br><em>One curious studio.</em></h1><p>Meet the people who plan, build and test NomoLabs games and apps.</p></section><section class="makers" aria-label="Meet the team">${portraitCards}</section><section class="maker-note"><div><h2>A little imagination. A lot of making.</h2><p>Explore our work, from letter hunts in <a href="/games/alphabet-beach/">Alphabet Beach</a> to the journey through the Broken Marches in <a href="/games/the-last-caravan/">The Last Caravan</a>.</p></div><a href="/contact/">Say hello ↗</a></section>`
  },
  contact: {
    title: 'Contact NomoLabs — Game & App Support',
    description: 'Contact NomoLabs at support@nomolabs.pro for game and app support, feedback or collaboration enquiries.',
    body: `<section class="page-intro contact-intro"><p class="eyebrow">LET'S START A CONVERSATION</p><h1>A question. An idea.<br><em>A simple hello.</em></h1><p class="page-lead">Need a hand with a game, spotted something we can improve, or want to talk about working together? We'd love to hear from you.</p></section><section class="contact-layout"><div class="contact-letter"><span class="eyebrow">WRITE TO THE STUDIO</span><a class="contact-email" href="mailto:${email}">support@<br>nomolabs.pro <span aria-hidden="true">↗</span></a><p>For support, feedback and collaboration.</p><button class="copy-email" type="button" data-copy-email="${email}">Copy email address <span aria-hidden="true">⧉</span></button><p class="copy-status" role="status" aria-live="polite"></p><span class="letter-art" aria-hidden="true">✳</span></div><div class="contact-guidance"><p class="eyebrow">A LITTLE DETAIL GOES A LONG WAY</p><h2>Help us<br><em>help you.</em></h2><div class="guidance-item"><span>01</span><div><h3>Tell us which game or app.</h3><p>Include its name, your device and the app version if you know it.</p></div></div><div class="guidance-item"><span>02</span><div><h3>Show us what happened.</h3><p>Describe the issue and the steps that led to it. A screenshot can help — keep personal details out of it.</p></div></div><div class="guidance-item"><span>03</span><div><h3>Ideas are welcome, too.</h3><p>For partnerships or general feedback, tell us a little about your idea and how we can get back to you.</p></div></div><a class="button dark" href="mailto:${email}?subject=NomoLabs%20enquiry">Open your email app ↗</a><p class="email-note">Opens your own email app. No message is sent from this website.</p></div></section><section class="contact-faq"><p class="eyebrow">BEFORE YOU WRITE</p><h2>A few helpful <em>answers.</em></h2><details><summary>Where can I find the games and apps?</summary><p>Browse our <a href="/#collection">collection</a> for current product information. Product pages and store links will be added as each release is ready.</p></details><details><summary>What should I include in a bug report?</summary><p>The product name, device model, app version, what you expected to happen and what happened instead. Please do not send passwords, payment details or other sensitive information.</p></details><details><summary>Can I suggest a feature or discuss a collaboration?</summary><p>Yes. Email <a href="mailto:${email}">${email}</a> with a short description of your idea.</p></details></section>`
  }
};

for (const [slug, p] of Object.entries(pages)) {
  let head = home.match(/<head>[\s\S]*?<\/head>/)[0];
  head = head
    .replace('<link rel="stylesheet" href="/playroom.css"><script src="/playroom.js" defer></script>',
      '<link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/refined.css"><link rel="stylesheet" href="/pages.css">')
    .replace('#d2bafa', '#f1f1ed')
    .replace(/<title>.*?<\/title>/, `<title>${p.title}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${p.description}">`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="https://nomolabs.pro/${slug}/">`)
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${p.title}">`)
    .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${p.description}">`)
    .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="https://nomolabs.pro/${slug}/">`)
    .replace(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${p.title}">`)
    .replace(/<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${p.description}">`)
    .replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
      `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': slug === 'about' ? 'AboutPage' : slug === 'contact' ? 'ContactPage' : 'CollectionPage',
        name: p.title,
        description: p.description,
        url: `https://nomolabs.pro/${slug}/`,
        isPartOf: { '@id': 'https://nomolabs.pro/#website' },
        about: { '@type': 'Organization', name: 'NomoLabs', url: 'https://nomolabs.pro/', email }
      })}</script>`
    );
  if (slug === 'team') head = head.replace('</head>', '<link rel="stylesheet" href="/team/team.css"></head>');
  const activeHeader = header.replace(`href="/${slug}/"`, `href="/${slug}/" aria-current="page"`);
  await mkdir(`public/${slug}`, { recursive: true });
  await writeFile(
    `public/${slug}/index.html`,
    `<!doctype html><html lang="en">${head}<body class="inner-page ${slug}-page"><a class="skip" href="#main">Skip to content</a>${activeHeader}<main id="main">${p.body}</main>${footer}</body></html>`
  );
}

// Keep blog pages synced with shared header & footer
for (const blogFile of ['public/blog/index.html', 'public/blog/post.html']) {
  try {
    let html = await readFile(blogFile, 'utf8');
    const blogHeader = header.replace('href="/blog/"', 'href="/blog/" aria-current="page"');
    html = html.replace(/<header>[\s\S]*?<\/header>/, blogHeader);
    html = html.replace(/<footer class="site-footer"[\s\S]*?<\/footer>/, footer);
    await writeFile(blogFile, html);
  } catch {
    // blog files may not exist before creation
  }
}

let blogPosts = [];
let blogSlugs = [];
try {
  const blogs = JSON.parse(await readFile('data/blogs.json', 'utf8'));
  if (Array.isArray(blogs)) {
    blogPosts = blogs.filter(p => p.status === 'published');
    blogSlugs = blogPosts.map(p => `blog/${encodeURIComponent(p.slug)}`);
  }
} catch {
  // optional
}

home = home.replace(/<!-- stories -->[\s\S]*?<!-- \/stories -->/, () =>
  `<!-- stories -->${storyCards(blogPosts)}
    <!-- /stories -->`);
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
    'games/alphabet-beach/',
    'games/alphabet-beach/privacy/',
    'games/the-last-caravan/',
    'games/the-last-caravan/support',
    'games/the-last-caravan/privacy',
    'games/the-last-caravan/terms',
    ...blogSlugs
  ]
    .map(s => `<url><loc>https://nomolabs.pro/${s}</loc></url>`)
    .join('')}</urlset>`
);

console.log('Updated navigation and built About, Team, Contact and Blog layout.');

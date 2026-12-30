import { escapeHtml } from '../public/blog/markdown.js';
import { releases } from '../src/games.mjs';

export function gameTiles() {
  return releases
    .map(
      ({ slug, name, genre }) => `
      <a class="choice" data-kind="game" href="/games/${slug}/">
        <span class="tile"><img src="/games/${slug}/assets/icon.webp" width="512" height="512" alt=""></span>
        <h3>${escapeHtml(name)}</h3><p>${genre}</p>
      </a>`
    )
    .join('');
}

function gallery(game, assets) {
  const screens = game.shots.map(([id, caption]) => ({
    src: assets + (id === 'cover' ? id : 'screen-' + id) + '.webp',
    caption: escapeHtml(caption)
  }));
  const first = screens[0];
  const arrows = `<button type="button" data-step="-1" aria-label="Previous screenshot">←</button>
    <button type="button" data-step="1" aria-label="Next screenshot">→</button>`;
  return `<div class="reel" id="screenshots" role="region" aria-label="${game.name} screenshots">
    <button type="button" class="reel-view" aria-label="Enlarge screenshot" aria-haspopup="dialog">
      <img src="${first.src}" alt="${first.caption}"><span aria-hidden="true">⤢</span>
    </button>
    <div class="reel-nav">
      <p aria-live="polite" aria-atomic="true"><strong data-counter>1 / ${screens.length}</strong> <span data-caption>${first.caption}</span></p>
      ${arrows}
    </div>
    <div class="reel-strip">${screens
      .map(
        ({ src, caption }, i) => `
      <a href="${src}" aria-label="${caption}" ${i === 0 ? 'aria-current="true"' : ''}><img src="${assets}thumb-${i + 1}.webp" loading="lazy" alt=""></a>`
      )
      .join('')}
    </div>
    <dialog aria-label="Enlarged screenshots">
      <button type="button" data-close aria-label="Close screenshot" autofocus>×</button>
      <img alt="">
      <div class="reel-nav"><p aria-live="polite"><strong data-counter></strong> <span data-caption></span></p>${arrows}</div>
    </dialog>
  </div>`;
}

export function gamePages(posts) {
  const pages = {};
  for (const game of releases) {
    const { slug, name, subtitle, genre, intro, gamepix, story, controls } = game;
    const fullName = subtitle ? name + ' — ' + subtitle : name;
    const assets = '/games/' + slug + '/assets/';
    const itch = 'https://nomolabs.itch.io/' + (game.itch || slug);
    const pix = gamepix && 'https://www.gamepix.com/play/' + gamepix;
    const post = posts.find((p) => p.slug === story);
    const storyLink = '/blog/' + story;
    const storySection = post
      ? `<section class="lilac">
      <div class="container split game-story">
        <img src="${escapeHtml(post.coverImage)}" loading="lazy" alt="">
        <div><h2>${escapeHtml(post.title)}</h2><p>${escapeHtml(post.excerpt)}</p>
          <a class="button" href="${storyLink}">Read the guide <span aria-hidden="true">↗</span></a></div>
      </div>
    </section>`
      : '';
    const heroName = subtitle ? `${name} <span>${subtitle}</span>` : name.replace(' ', ' <br>');
    pages['games/' + slug] = {
      title: fullName + ' — NomoLabs',
      description: intro,
      game: {
        '@context': 'https://schema.org',
        '@type': 'VideoGame',
        name: fullName,
        description: intro,
        genre,
        gamePlatform: ['Web browser', 'Windows'],
        url: 'https://nomolabs.pro/games/' + slug + '/',
        image: 'https://nomolabs.pro' + assets + 'cover.webp',
        publisher: { '@type': 'Organization', name: 'NomoLabs', url: 'https://nomolabs.pro/' },
        sameAs: [itch, pix].filter(Boolean)
      },
      body: `<section class="sky" aria-labelledby="hero-title">
        <div class="container sky-layout">
          <div class="sky-copy">
            <h1 id="hero-title">${heroName}</h1>
            <p>${intro}</p>
            <div class="product-actions">
              <a class="button" href="${itch}">Play on itch.io <span aria-hidden="true">↗</span></a>
              ${pix ? `<a class="preview-link" href="${pix}">Play on GamePix ↗</a>` : '<a class="preview-link" href="#screenshots">See screenshots ↓</a>'}
            </div>
            <p class="platform">${genre} · Browser and Windows</p>
          </div>
          <div class="sky-art">
            <div class="handheld"><img src="${assets}cover.webp" alt="${game.coverAlt}" fetchpriority="high"><span aria-hidden="true"></span></div>
            <i class="spark" aria-hidden="true"></i><i class="token" aria-hidden="true"></i>
          </div>
        </div><div class="edge"></div>
      </section>
      <nav class="container guide" aria-label="Explore ${name}">
        <a href="#how-to-play">How to play</a><a href="#screenshots">Screenshots</a>
        ${post ? `<a href="${storyLink}">Player guide</a>` : ''}<a href="/#collection">More games</a>
      </nav>
      <section class="container game-play" id="how-to-play" aria-labelledby="play-title">
        <div><h2 id="play-title">${game.heading}</h2>
          <p>${game.advice}</p>
          <div class="game-controls">${controls
            .map(
              ([key, desc], i) => `
            <details${i === 0 ? ' open' : ''}><summary>${key}</summary><p>${desc}</p></details>`
            )
            .join('')}
          </div>
        </div>
        ${gallery(game, assets)}
      </section>
      ${storySection}`
    };
  }
  return pages;
}

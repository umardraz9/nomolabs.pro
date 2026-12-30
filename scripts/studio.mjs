import { escapeHtml } from '../public/blog/markdown.js';

const assets = '/assets/playroom/';
const email = 'support@nomolabs.pro';

function action(href, label, arrow = '↗') {
  return `<a class="button" href="${href}">${label} <span aria-hidden="true">${arrow}</span></a>`;
}

function sky(title, lead, actions, art = '') {
  return `<section class="sky">
    <div class="container ${art ? 'sky-layout' : 'sky-intro'}">
      <div class="sky-copy"><h1>${title}</h1><p>${lead}</p>${actions}</div>${art ? `\n      <div class="sky-art">${art}</div>` : ''}
    </div>
    <div class="edge"></div>
  </section>`;
}

function notes(title, rows) {
  return `<section class="container notes">
    <h2>${title}</h2>
    <div class="notes-grid">${rows
      .map(
        ([name, text, icon]) => `
      <article><img src="${assets}${icon}.webp" alt="" loading="lazy">
        <h3>${name}</h3><p>${text}</p></article>`
      )
      .join('')}
    </div></section>`;
}

export function teamCards(team, { detailed = false } = {}) {
  return team
    .map(({ name, role, description }, i) => {
      const job = `<p class="job">${escapeHtml(role)}</p>`;
      const details = detailed ? `${job}<p class="bio">${escapeHtml(description)}</p>` : '';
      return `
        <article>
          <div class="snapshot">
            <div class="portrait"><img src="/assets/team/portrait-${i + 1}.webp" alt="" loading="${detailed ? 'eager' : 'lazy'}"></div>
            <h3>${escapeHtml(name)}</h3>${detailed ? '' : job}
          </div>${details}
        </article>`;
    })
    .join('');
}

export function studioPages(home, team) {
  const hello = home.match(/<section class="hello"[\s\S]*?<\/section>/)[0];
  // Interior pages keep the lightweight greeting without the homepage game guide.
  function withNomo(title, text, href, label) {
    return `<section class="hero" aria-labelledby="welcome">
    <div class="scene">
      <div class="scenery" aria-hidden="true">
        <span class="cloud"></span>
        <span class="trail"></span>
        <span class="star"></span><span class="star small"></span>
        <span class="heart"></span><span class="cartridge"></span>
        <span class="coin"></span><span class="coin middle"></span><span class="coin far"></span>
        <span class="shadow"></span>
      </div>
      <button class="nomo" type="button" aria-label="Say hello to Nomo">
        <span class="float" aria-hidden="true">
          <span class="arm"><span class="glove"></span></span>
          <img class="console" src="/assets/playroom/body.webp" width="690" height="670" alt="" fetchpriority="high">
          <span class="face">
            <span class="eyes"><span></span><span></span></span>
            <span class="mouth"></span>
          </span>
        </span>
      </button>
      <span class="bubble" role="status" aria-live="polite"></span>
    </div>
    <div class="container intro">
      <h1 id="welcome">${title}</h1><p>${text}</p>
      <div class="actions">
        ${action(href, label)}
        <button class="sound" type="button" aria-label="Nomo’s voice" aria-pressed="false">
          <span class="speaker" aria-hidden="true"></span><span class="sound-label">Enable sound</span>
        </button>
      </div>
    </div>
    <div class="edge"></div>
  </section>`;
  }
  return {
    about: {
      title: 'About NomoLabs — Independent Games & Apps Studio',
      description:
        'Get to know NomoLabs, the studio behind Warbound, Dungeon Raiders, Nomo Runner, Missile Dodge, The Last Caravan, Alphabet Beach and Super Tasker.',
      body:
        withNomo(
          'Meet<br>NomoLabs.',
          'We’re a team of four building games and apps for curious kids, busy families and anyone who loves a good adventure.',
          '/team/',
          'Meet the team'
        ) +
        `<section class="container split story">
        <div><h2>What makes you come back?</h2>
          <p>Sometimes it’s a road you haven’t explored yet. Sometimes it’s the moment a child sounds out a word on their own.</p>
          <p>That’s where we start. We build a small version, play through it and look for the moments worth keeping.</p>
          ${action('/#collection', 'Explore the collection')}</div>
        <div class="prints"><img src="/games/the-last-caravan/assets/chapter-1.webp" loading="lazy" alt="The Broken Marches in The Last Caravan"><img src="/games/alphabet-beach/assets/letter-discovery.webp" loading="lazy" alt="Explorers learning letters in Alphabet Beach"></div>
      </section>
      <div class="lilac">${notes('What guides our work', [
        [
          'Curiosity',
          'A new island, a different route or a small surprise gives players a reason to explore.',
          'star'
        ],
        [
          'Clarity',
          'A first jump or a first family mission should make sense from the first screen.',
          'chip'
        ],
        [
          'Care',
          'We play through each build, listen to feedback and keep refining the little things.',
          'heart'
        ]
      ])}</div>` +
        hello
    },
    team: {
      title: 'Our Team — NomoLabs',
      description:
        'Meet the people behind production, design, programming and quality assurance at NomoLabs.',
      body:
        sky(
          'Meet the team.',
          'We’re the four people behind NomoLabs games and apps.',
          action('#roles', 'Who does what', '↓')
        ) +
        `<section class="container roster" id="roles" aria-labelledby="roster-title">
          <h2 id="roster-title">Inside the studio</h2>
          <div class="people">${teamCards(team, { detailed: true })}</div>
        </section>` +
        hello
    },
    contact: {
      title: 'Contact NomoLabs — Support and Partnerships',
      description:
        'Contact the NomoLabs team for game and app support, feedback and collaborations.',
      body:
        sky(
          'Say hello!',
          'Need help with a game, spotted a bug or have an idea for us? Send a note to our team.',
          `<div class="contact-actions">${action('mailto:' + email, email)}<button type="button" data-copy-email="${email}">Copy email address</button>
          <p class="copy-status" role="status" aria-live="polite"></p></div>`,
          `<img class="sky-mascot" src="${assets}mail.webp" alt="Nomo delivering a letter" fetchpriority="high">`
        ) +
        notes('Help us help you', [
          [
            'Name the game or app',
            'Include its name, the device you’re using and the version number if you know it.',
            'chip'
          ],
          [
            'Show us what happened',
            'Share the steps that led to the issue and what you expected. Keep personal details out of screenshots.',
            'star'
          ],
          [
            'Share an idea',
            'For feedback or partnerships, tell us what you have in mind and how we can reach you.',
            'heart'
          ]
        ]) +
        `<section class="lilac"><div class="container split answers">
        <div><h2>Before you write</h2><p>The email link opens your email app. You decide when to send your message.</p></div>
        <div>
          <details><summary>Where can I find the games and apps?</summary><p>Visit the <a href="/#collection">collection</a> to find each product’s page and available downloads.</p></details>
          <details><summary>What should I include in a bug report?</summary><p>Share your device model, app version and the steps to reproduce the issue. Leave out passwords, payment details and other sensitive information.</p></details>
          <details><summary>Can I suggest a feature or a collaboration?</summary><p>Yes. Email <a href="mailto:${email}">${email}</a> with a short description of your idea.</p></details>
        </div></div></section>`
    },
    404: {
      title: 'Page Not Found — NomoLabs',
      description: 'Find your way back to the games, apps and stories at NomoLabs.',
      body:
        withNomo(
          'Lost in<br>the clouds?',
          'We couldn’t find this page. Head back to the collection or catch up on the latest studio stories.',
          '/',
          'Back to home'
        ) +
        `<div class="container missing-links"><a href="/#collection">Explore the collection ↗</a><a href="/blog/">Read studio stories ↗</a></div>`
    }
  };
}

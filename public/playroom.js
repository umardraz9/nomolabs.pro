const hero = document.querySelector('.hero');
const nomo = hero.querySelector('.nomo');
const body = nomo.querySelector('.float');
const eyes = nomo.querySelector('.eyes');
const arm = nomo.querySelector('.arm');
const glove = arm.querySelector('.glove');
const mouth = nomo.querySelector('.mouth');
const scenery = hero.querySelector('.scenery');
const bubble = hero.querySelector('.bubble');
const sound = hero.querySelector('.sound');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const voice = new Audio();
let muted = false;
let unlocked = false;
let currentClip;
let clearBubble;
let audioContext;
let analyser;
let mouthFrame;
let waving;
let lipMotion;
let trackingFrame;
let pointer;

// Ease into each change of direction. The wrist follows the shoulder by ~55 ms.
const waveTiming = { duration: 1780 };
const turn = 'cubic-bezier(.37, 0, .63, 1)';
function swing(part, poses) {
  return part.animate(
    poses.map(([offset, angle, depth = 0]) => ({
      offset,
      transform: `rotate(${angle}deg) rotateY(${depth}deg)`,
      easing: turn,
    })),
    waveTiming
  );
}

function wave() {
  if (reducedMotion.matches || waving?.playState === 'running') return;
  swing(arm, [
    [0, -10],
    [0.075, -14],
    [0.23, 1],
    [0.38, -6],
    [0.52, 0],
    [0.66, -5],
    [0.78, -1],
    [0.94, -11],
    [1, -10],
  ]);
  waving = swing(glove, [
    [0, 3],
    [0.1, -6, -6],
    [0.26, 28, 8],
    [0.41, -17, -14],
    [0.55, 27, 9],
    [0.69, -12, -10],
    [0.81, 18, 5],
    [0.96, 1],
    [1, 3],
  ]);
  body.animate(
    [
      { offset: 0, translate: '0 0', rotate: '0deg', easing: turn },
      { offset: 0.08, translate: '0 0.6%', rotate: '-0.6deg', easing: turn },
      { offset: 0.25, translate: '0 -1.8%', rotate: '2.2deg', easing: turn },
      { offset: 0.45, translate: '0 -0.6%', rotate: '1.1deg', easing: turn },
      { offset: 0.62, translate: '0 -1.2%', rotate: '1.7deg', easing: turn },
      { offset: 1, translate: '0 0', rotate: '0deg' },
    ],
    waveTiming
  );
}

function loadClip(clip) {
  if (currentClip === clip) {
    voice.currentTime = 0;
    return;
  }
  currentClip = clip;
  voice.src = '/assets/playroom/' + clip + '.mp3';
}
voice.preload = 'auto';

function stopTalking() {
  cancelAnimationFrame(mouthFrame);
  lipMotion?.cancel();
  nomo.classList.remove('talking');
  mouth.style.removeProperty('transform');
}

// The short "Hi!" has one open vowel. Keep it visible even with sound disabled.
function smileHi() {
  if (reducedMotion.matches) return;
  lipMotion = mouth.animate(
    [
      { offset: 0, transform: 'scale(1)', easing: turn },
      { offset: 0.22, transform: 'scale(1, .32)', easing: turn },
      { offset: 0.39, transform: 'scale(.78, 1.2)', easing: turn },
      { offset: 0.73, transform: 'scale(1.13, .55)', easing: turn },
      { offset: 1, transform: 'scale(1)' },
    ],
    { duration: 940 }
  );
}

// Read the actual playback level so the smile closes between words.
function syncMouth() {
  if (reducedMotion.matches || voice.paused) return;
  if (currentClip === 'hi') return smileHi();
  if (!analyser || audioContext.state !== 'running') {
    nomo.classList.add('talking');
    return;
  }
  const samples = new Uint8Array(analyser.fftSize);
  let level = 0;
  function draw() {
    analyser.getByteTimeDomainData(samples);
    let peak = 0;
    for (const value of samples) peak = Math.max(peak, Math.abs(value - 128));
    level += (Math.min(1, peak / 30) - level) * 0.4;
    nomo.level = level;
    mouth.style.transform = 'scale(' + (1 - level * 0.18) + ',' + (0.3 + level * 0.88) + ')';
    mouthFrame = requestAnimationFrame(draw);
  }
  draw();
}
// The homepage has a full guide. About and 404 keep the quick greeting.
const leaveHero = hero.querySelector('#nomo-guide') ? startGuide() : startGreeting();

function resetPose() {
  cancelAnimationFrame(trackingFrame);
  trackingFrame = null;
  eyes.style.transform = '';
  scenery.style.translate = '';
}
hero.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
  pointer = event;
  if (trackingFrame) return;
  trackingFrame = requestAnimationFrame(() => {
    trackingFrame = null;
    const bounds = nomo.getBoundingClientRect();
    const dx = pointer.clientX - bounds.left - bounds.width * 0.54;
    const dy = pointer.clientY - bounds.top - bounds.height * 0.33;
    const distance = Math.max(100, Math.hypot(dx, dy));
    const x = dx / distance;
    const y = dy / distance;
    eyes.style.transform = 'translate(' + x * 11 + '%, ' + y * 13 + '%)';
    scenery.style.translate = x * 4 + 'px ' + y * 3 + 'px';
  });
});
hero.addEventListener('pointerleave', resetPose);
reducedMotion.addEventListener('change', () => {
  resetPose();
  stopTalking();
  if (reducedMotion.matches) {
    for (const target of [nomo, body, arm, glove, eyes.lastElementChild]) {
      for (const animation of target.getAnimations()) animation.cancel();
    }
  }
});

if (!reducedMotion.matches) {
  nomo.animate([{ translate: '0 -5%' }, { translate: '0 1%' }, { translate: '0 0' }], {
    duration: 850,
    easing: 'ease-out',
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) leaveHero();
});
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) leaveHero();
  });
  observer.observe(nomo);
}

// Keep the build-time cards when the journal is temporarily unavailable.
async function refreshStories() {
  const response = await fetch('/api/posts');
  if (!response.ok) return;
  const { posts } = await response.json();
  if (!Array.isArray(posts)) return;
  const { storyCards } = await import('./stories.js');
  const cards = storyCards(posts);
  document.querySelector('.news').innerHTML = cards;
  document.querySelector('.journal').hidden = !cards;
}
if (document.querySelector('.journal') && location.protocol !== 'file:')
  refreshStories().catch(() => {});

function startGreeting() {
  const enableVoice = document.createElement('button');
  enableVoice.type = 'button';
  enableVoice.textContent = 'Click to hear me';
  enableVoice.addEventListener('click', hi);
  const lines = [
    ['hello', 'Hey there! I’m Nomo!'],
    ['welcome', 'Welcome to NomoLabs!'],
    ['adventure', 'Ready for an adventure?'],
    ['play', 'Let’s play something!'],
    ['tickles', 'Hehe, that tickles!'],
  ];
  let lineIndex = 0;
  loadClip('hi');
  voice.addEventListener('playing', () => {
    unlocked = true;
    updateSound();
    stopTalking();
    syncMouth();
  });
  voice.addEventListener('ended', stopTalking);
  voice.addEventListener('waiting', stopTalking);

  function updateSound() {
    const enabled = unlocked && !muted;
    sound.setAttribute('aria-pressed', String(enabled));
    sound.querySelector('.sound-label').textContent = muted
      ? 'Sound off'
      : enabled
        ? 'Sound on'
        : 'Enable sound';
  }

  function say(text, clip) {
    clearTimeout(clearBubble);
    bubble.textContent = text;
    clearBubble = setTimeout(
      () => {
        bubble.textContent = '';
      },
      clip === 'hi' ? 2300 : 3100
    );
    voice.pause();
    stopTalking();
    if (muted) {
      if (clip === 'hi') smileHi();
      return;
    }
    // Use plain media playback on hover. Create the analyser only on a user gesture.
    if (clip !== 'hi' && window.AudioContext && !audioContext) {
      try {
        audioContext = new AudioContext();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 512;
        audioContext
          .createMediaElementSource(voice)
          .connect(analyser)
          .connect(audioContext.destination);
      } catch {
        analyser = null;
      }
    }
    if (audioContext?.state === 'suspended') audioContext.resume().catch(() => {});
    loadClip(clip);
    voice.play().catch((error) => {
      if (error.name === 'AbortError' || muted || currentClip !== clip || !bubble.textContent)
        return;
      unlocked = false;
      updateSound();
      if (clip === 'hi') smileHi();
      if (error.name === 'NotAllowedError') bubble.append(enableVoice);
    });
  }

  function hi() {
    wave();
    say('Hi!', 'hi');
  }

  function greet() {
    if (!unlocked && !muted) return hi();
    if (currentClip === 'hi' && !voice.paused) return;
    wave();
    if (!reducedMotion.matches) {
      eyes.lastElementChild.animate(
        [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.1)' }, { transform: 'scaleY(1)' }],
        { duration: 410, easing: 'ease-in-out' }
      );
    }
    const [clip, text] = lines[lineIndex];
    lineIndex = (lineIndex + 1) % lines.length;
    say(text, clip);
  }
  sound.addEventListener('click', () => {
    muted = unlocked && !muted;
    updateSound();
    if (muted) {
      voice.pause();
      stopTalking();
    } else hi();
  });
  nomo.addEventListener('click', greet);
  nomo.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse' || waving?.playState === 'running') return;
    if (!voice.paused) return wave();
    hi();
  });

  function leaveHero() {
    voice.pause();
    stopTalking();
    clearTimeout(clearBubble);
    bubble.textContent = '';
  }
  return leaveHero;
}

function startGuide() {
  // Nomo's guide shares one voice and the existing animated face.
  const guide = hero.querySelector('#nomo-guide');
  const intro = hero.querySelector('.normal-intro');
  const ask = hero.querySelector('.ask-nomo');
  const speaker = guide.querySelector('.guide-sound');
  const back = guide.querySelector('.guide-back');
  const closeGuide = guide.querySelector('.guide-close');
  const replayLine = guide.querySelector('.guide-replay');
  const picker = guide.querySelector('[data-view="pick"]');
  const visit = guide.querySelector('.guide-visit');
  const heading = guide.querySelector('h2');
  const paragraph = guide.querySelector('.guide-line p');
  const art = guide.querySelector('.guide-art');
  const genre = guide.querySelector('.guide-genre');
  const pageCopy = {
    intro: ['Hey there!', 'I’m Nomo, your guide at NomoLabs. Want me to pick a game for you?'],
    studio: [
      'Our team',
      'There are four people behind NomoLabs. We make games and apps for kids and families.',
    ],
    'nomo-runner': ['', 'Follow the coins. They’ll show you where to jump!'],
    'dungeon-raiders': ['', 'Bounce off the wall to get behind that shield!'],
    warbound: ['', 'Steer left for recruits or right for supplies. Your squad needs you!'],
    'the-last-caravan': ['', 'You’re in charge of the wagon. Can you get everyone home?'],
    'alphabet-beach': ['', 'Collect letters, then put them together to make a word.'],
    'missile-dodge': ['', 'Turn tight and get those missiles to hit each other!'],
    'super-tasker': [
      '',
      'Even making your bed can be a mission! In Super Tasker, your family picks the rewards.',
    ],
  };
  const captions = {
    eggs: 'Psst! Those eggs are wiggling!',
    friends: 'Meet Pip & Pogo!',
    oops: 'Oops! Soft landing!',
    back: 'And… you’re back!',
    more: 'Found a favorite?',
    hello: 'Hey there! I’m Nomo!',
    adventure: 'Ready for an adventure?',
    play: 'Let’s play something!',
    tickles: 'That tickles!',
  };
  const entries = new Map();
  for (const link of document.querySelectorAll('a.choice[data-kind]')) {
    const key = new URL(link.href).pathname.split('/').filter(Boolean).at(-1);
    if (!pageCopy[key]) continue;
    entries.set(key, {
      title: link.querySelector('h3').textContent,
      tag: link.querySelector('p').textContent,
      href: link.href,
      art: link.querySelector('img').src,
      kind: link.dataset.kind,
    });
  }
  const games = [...entries.keys()].filter((k) => entries.get(k).kind === 'game');
  let deck = [],
    previous = '',
    view = null,
    returnTarget = nomo,
    gesture = [],
    token = 0,
    remarkTimer,
    hoverAt = 0,
    fallAt = -20000,
    friendAt = -20000;
  let soundWanted = false,
    hoverIndex = 0,
    tripName = '',
    eggHint = false,
    introduced = false;
  function pick() {
    if (!deck.length) {
      deck = games.slice();
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      if (deck[0] === previous && deck.length > 1) deck.push(deck.shift());
    }
    return (previous = deck.shift());
  }
  function updateSound() {
    const enabled = soundWanted && !muted;
    for (const btn of [speaker, sound]) {
      btn.setAttribute('aria-pressed', String(enabled));
      btn.title = enabled ? 'Mute Nomo' : 'Listen to Nomo';
    }
    sound.querySelector('.sound-label').textContent = enabled
      ? 'Sound on'
      : muted
        ? 'Sound off'
        : 'Enable sound';
  }
  function finishLine() {
    nomo.level = 0;
    stopTalking();
    hero.classList.remove('speaking');
  }
  function quiet() {
    token++;
    clearTimeout(clearBubble);
    clearTimeout(remarkTimer);
    bubble.textContent = '';
    voice.pause();
    finishLine();
  }

  function prepareAudio() {
    if (!audioContext && window.AudioContext) {
      try {
        audioContext = new AudioContext();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 512;
        audioContext
          .createMediaElementSource(voice)
          .connect(analyser)
          .connect(audioContext.destination);
      } catch {
        analyser = null;
      }
    }
    if (audioContext?.state === 'suspended') audioContext.resume().catch(() => {});
  }
  voice.addEventListener('playing', () => {
    if (muted || !soundWanted) {
      quiet();
      return;
    }
    unlocked = true;
    finishLine();
    hero.classList.add('speaking');
    syncMouth();
  });
  voice.addEventListener('ended', finishLine);
  voice.addEventListener('waiting', finishLine);
  voice.addEventListener('error', finishLine);
  function playLine(key, direct = false) {
    quiet();
    nomo.dispatchEvent(new CustomEvent('perform', { detail: key }));
    const stamp = token;
    if (direct && !muted) {
      soundWanted = true;
      prepareAudio();
      updateSound();
    }
    if (!direct) {
      bubble.textContent = captions[key] || '';
      clearBubble = setTimeout(
        () => {
          bubble.textContent = '';
        },
        key === 'friends' ? 3600 : key === 'oops' ? 2340 : 2920
      );
    }
    if (muted || !soundWanted || (!direct && !unlocked)) {
      if (!reducedMotion.matches) {
        nomo.classList.add('talking');
        remarkTimer = setTimeout(finishLine, direct ? 1840 : 920);
      }
      return;
    }
    loadClip(key);
    voice.play().catch((error) => {
      if (stamp !== token || error.name === 'AbortError') return;
      unlocked = soundWanted = false;
      finishLine();
      updateSound();
    });
  }
  function gestureFor(key) {
    if (reducedMotion.matches) return;
    for (const item of gesture) item.cancel();
    gesture = [];
    if (key === 'intro' || key === 'friends' || key === 'back') {
      wave();
      return;
    }
    waving?.cancel();
    const surprise = key === 'oops';
    const nod = key === 'studio' || key === 'eggs';
    const poses = surprise
      ? [
          [0, 0, 0],
          [0.18, -6, -7],
          [0.37, 3, 2.3],
          [0.64, -1, -1],
          [1, 0, 0],
        ]
      : nod
        ? [
            [0, 0, 0],
            [0.27, -1, -3],
            [0.46, 1, 0.6],
            [0.69, -0.8, -2.1],
            [1, 0, 0],
          ]
        : [
            [0, 0, 0],
            [0.19, 1, 2],
            [0.43, -3.5, -4.2],
            [0.74, -1.7, -2.5],
            [1, 0, 0],
          ];
    const timing = { duration: surprise ? 930 : 1650, easing: 'linear' };
    const swingPose = (part, keys) =>
      part.animate(
        keys.map(([offset, angle]) => ({
          offset,
          transform: 'rotate(' + angle + 'deg)',
          easing: turn,
        })),
        timing
      );
    gesture.push(
      body.animate(
        poses.map(([offset, y, r]) => ({
          offset,
          translate: '0 ' + y + '%',
          rotate: r + 'deg',
          easing: turn,
        })),
        timing
      )
    );
    gesture.push(
      swingPose(arm, [
        [0, -10],
        [0.28, surprise ? 7 : -23],
        [0.65, surprise ? -12 : -20],
        [1, -10],
      ])
    );
    gesture.push(
      swingPose(glove, [
        [0, 3],
        [0.35, surprise ? 20 : -21],
        [0.59, surprise ? -8 : -9],
        [1, 3],
      ])
    );
    if (surprise) {
      gesture.push(
        eyes.animate(
          [{ scale: '1 1' }, { scale: '1.07 1.17', offset: 0.3 }, { scale: '1 1' }],
          timing
        )
      );
    } else if (!nod) {
      gesture.push(
        eyes.lastElementChild.animate(
          [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.12)' }, { transform: 'scaleY(1)' }],
          { delay: 300, duration: 345 }
        )
      );
    }
  }
  function portrait(url) {
    const img = document.createElement('img');
    img.alt = '';
    img.src = url;
    img.draggable = false;
    art.appendChild(img);
  }
  function showGuide(key, source = nomo, keyboard = false) {
    introduced = true;
    if (!view) returnTarget = source;
    const opening = !view;
    const choose = key === 'pick';
    if (choose) key = pick();
    const product = entries.get(key),
      first = key === 'intro';
    view = key;
    guide.dataset.page = key;
    tripName = '';
    guide.hidden = false;
    intro.hidden = ask.hidden = true;
    hero.classList.add('guiding');
    hero.setAttribute('aria-labelledby', 'guide-title');
    heading.id = 'guide-title';
    nomo.setAttribute('aria-expanded', 'true');
    nomo.setAttribute('aria-label', 'Ask Nomo for another game');
    art.replaceChildren();
    if (product) portrait(product.art);
    if (key === 'studio')
      document.querySelectorAll('#studio .portrait img').forEach((img) => portrait(img.src));
    genre.textContent = product
      ? product.kind === 'app'
        ? 'Family routines'
        : product.tag
      : key === 'studio'
        ? 'Uzair, Umar, Asghar & Malik'
        : '';
    heading.textContent = product?.title || pageCopy[key][0];
    paragraph.textContent = pageCopy[key][1];
    back.hidden = first;
    visit.hidden = first;
    if (!first) {
      visit.href = product?.href || '/team/';
      visit.querySelector('span').textContent = product
        ? product.kind === 'app'
          ? 'See app'
          : 'See game'
        : 'Meet the team';
    }
    guide
      .querySelectorAll('[data-view]:not([data-view="pick"])')
      .forEach((button) => (button.hidden = !first));
    picker.querySelector('span').textContent =
      product?.kind === 'game' ? 'Next game' : 'Pick a game';
    if (!opening && !reducedMotion.matches) {
      guide.querySelector('.guide-stage').animate(
        [
          { opacity: 0.2, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 235, easing: 'ease-out' }
      );
    }
    playLine(key, true);
    gestureFor(key);
    if (keyboard && (opening || source.hidden || source === back))
      heading.focus({ preventScroll: true });
  }
  function closeTalk(restoreFocus = true) {
    if (!view) return;
    quiet();
    view = null;
    guide.hidden = true;
    intro.hidden = ask.hidden = false;
    hero.setAttribute('aria-labelledby', 'welcome');
    hero.classList.remove('guiding');
    nomo.setAttribute('aria-expanded', 'false');
    nomo.setAttribute('aria-label', 'Talk to Nomo');
    if (restoreFocus) returnTarget.focus({ preventScroll: true });
  }
  function toggleVoice() {
    if (soundWanted && !muted) {
      muted = true;
      quiet();
      updateSound();
      return;
    }
    muted = false;
    if (!view) showGuide('intro', sound);
    else playLine(view, true);
  }

  for (const target of [nomo, ask]) {
    target.addEventListener('click', (e) =>
      showGuide(view ? 'pick' : 'intro', target, e.detail === 0)
    );
    if (target === ask) continue;
    target.addEventListener('pointerenter', (e) => {
      if (
        e.pointerType !== 'mouse' ||
        view ||
        !voice.paused ||
        bubble.textContent ||
        performance.now() < hoverAt
      )
        return;
      hoverAt = performance.now() + 4200;
      wave();
      if (!introduced) {
        introduced = true;
        playLine('hello');
        return;
      }
      const intact = document.querySelectorAll('.shell[data-form="egg"]').length === 2;
      if (intact && !eggHint) {
        eggHint = true;
        playLine('eggs');
      } else {
        const cycle = previous
          ? ['more', 'adventure', 'tickles']
          : ['adventure', 'play', 'tickles'];
        playLine(cycle[hoverIndex++ % cycle.length]);
      }
    });
  }
  bubble.addEventListener('click', (e) => showGuide('intro', nomo, e.detail === 0));
  hero.querySelector('.hatchery').addEventListener(
    'click',
    () => {
      if (view) closeTalk(false);
    },
    true
  );
  for (const button of guide.querySelectorAll('[data-view]')) {
    button.addEventListener('click', (e) => showGuide(button.dataset.view, button, e.detail === 0));
  }
  speaker.addEventListener('click', toggleVoice);
  sound.addEventListener('click', toggleVoice);
  back.addEventListener('click', (e) => showGuide('intro', back, e.detail === 0));
  closeGuide.addEventListener('click', () => closeTalk());
  visit.addEventListener('click', quiet);
  replayLine.addEventListener('click', () => {
    muted = false;
    playLine(view, true);
    gestureFor(view);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeTalk();
  });
  hero.addEventListener('companion', (event) => {
    const { action, name } = event.detail,
      now = performance.now();
    if (action === 'reset') {
      if (!view) quiet();
      tripName = '';
      eggHint = false;
      return;
    }
    if (view || document.hidden) return;
    if (action === 'friends') {
      if (now - friendAt < 5500) return;
      friendAt = now;
    } else if (action === 'oops') {
      if (now - fallAt < 9500 || (!voice.paused && currentClip === 'friends')) return;
      tripName = name;
      fallAt = now;
    } else if (action === 'back') {
      if (name !== tripName) return;
      tripName = '';
      if (!voice.paused && currentClip !== 'oops') return;
    } else return;
    playLine(action);
    gestureFor(action);
  });
  updateSound();
  return () => {
    quiet();
    tripName = '';
  };
}

const header = document.querySelector('header');
const nav = header.querySelector('nav');
const menu = document.createElement('button');
menu.type = 'button';
menu.className = 'menu';
menu.setAttribute('aria-label', 'Navigation menu');
menu.setAttribute('aria-expanded', 'false');
nav.id = 'main-nav';
menu.setAttribute('aria-controls', nav.id);
header.insertBefore(menu, nav);

menu.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
});
document.addEventListener('click', (event) => {
  if (event.target !== menu) menu.setAttribute('aria-expanded', 'false');
});
header.addEventListener('focusout', (event) => {
  if (!header.contains(event.relatedTarget)) menu.setAttribute('aria-expanded', 'false');
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});

const hero = document.querySelector('.hero');
const nomo = hero.querySelector('.nomo');
const eyes = nomo.querySelector('.eyes');
const arm = nomo.querySelector('.arm');
const mouth = nomo.querySelector('.mouth');
const scenery = hero.querySelector('.scenery');
const bubble = hero.querySelector('.bubble');
const sound = hero.querySelector('.sound');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const lines = [
  ['hello', 'Hey there! I’m Nomo!'],
  ['welcome', 'Welcome to NomoLabs!'],
  ['adventure', 'Ready for an adventure?'],
  ['play', 'Let’s play something!'],
  ['tickles', 'Hehe, that tickles!']
];
const voice = new Audio();
let soundEnabled = false;
let lineIndex = 0;
let clearBubble;
let audioContext;
let analyser;
let mouthFrame;
let waving;
let trackingFrame;
let pointer;

function wave() {
  if (reducedMotion.matches) return;
  waving?.cancel();
  waving = arm.animate(
    [0, 15, -7, 14, -6, 11, 0].map((angle) => ({ transform: 'rotate(' + angle + 'deg)' })),
    { duration: 1040, easing: 'ease-in-out' }
  );
}

function react() {
  wave();
  if (reducedMotion.matches) return;
  eyes.lastElementChild.animate(
    [
      { transform: 'scaleY(1)' },
      { transform: 'scaleY(.1)', offset: 0.3 },
      { transform: 'scaleY(.1)', offset: 0.65 },
      { transform: 'scaleY(1)' }
    ],
    { duration: 470 }
  );
  nomo.animate(
    [{ translate: '0 0' }, { translate: '0 -3%', rotate: '-2deg' }, { translate: '0 0' }],
    { duration: 580, easing: 'ease-out' }
  );
}

function stopTalking() {
  cancelAnimationFrame(mouthFrame);
  nomo.classList.remove('talking');
  mouth.style.removeProperty('transform');
}

// Read the actual playback level so the smile closes between words.
function syncMouth() {
  if (reducedMotion.matches || voice.paused) return;
  if (!analyser || audioContext.state !== 'running') {
    nomo.classList.add('talking');
    return;
  }
  const samples = new Uint8Array(analyser.fftSize);
  function draw() {
    analyser.getByteTimeDomainData(samples);
    let peak = 0;
    for (const value of samples) peak = Math.max(peak, Math.abs(value - 128));
    const level = Math.min(1, peak / 30);
    mouth.style.transform = 'scale(' + (1 - level * 0.18) + ',' + (0.3 + level * 0.88) + ')';
    mouthFrame = requestAnimationFrame(draw);
  }
  draw();
}
voice.addEventListener('playing', () => {
  stopTalking();
  syncMouth();
});
voice.addEventListener('ended', stopTalking);
voice.addEventListener('waiting', stopTalking);

function setSound(enabled) {
  soundEnabled = enabled;
  sound.setAttribute('aria-pressed', String(enabled));
  sound.querySelector('.sound-label').textContent = enabled ? 'Sound on' : 'Sound off';
  if (!enabled) {
    voice.pause();
    stopTalking();
  }
}

function say(text, clip) {
  clearTimeout(clearBubble);
  bubble.textContent = text;
  clearBubble = setTimeout(() => {
    bubble.textContent = '';
  }, 3100);
  if (!clip || !soundEnabled) return;
  voice.pause();
  stopTalking();
  if (window.AudioContext && !audioContext) {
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
  voice.src = '/assets/playroom/' + clip + '.mp3';
  voice.play().catch((error) => {
    if (error.name !== 'AbortError') setSound(false);
  });
}

function greet() {
  react();
  const [clip, text] = lines[lineIndex];
  lineIndex = (lineIndex + 1) % lines.length;
  say(text, clip);
}
sound.addEventListener('click', () => {
  setSound(!soundEnabled);
  if (soundEnabled) {
    lineIndex = 0;
    greet();
  }
});
nomo.addEventListener('click', greet);
nomo.addEventListener('pointerenter', (event) => {
  if (event.pointerType !== 'mouse' || !voice.paused) return;
  wave();
  say('Hi! I’m Nomo.');
});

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
    for (const target of [nomo, arm, eyes.lastElementChild]) {
      for (const animation of target.getAnimations()) animation.cancel();
    }
  }
});

if (!reducedMotion.matches) {
  nomo.animate([{ translate: '0 -5%' }, { translate: '0 1%' }, { translate: '0 0' }], {
    duration: 850,
    easing: 'ease-out'
  });
  wave();
}

function leaveHero() {
  voice.pause();
  stopTalking();
  clearTimeout(clearBubble);
  bubble.textContent = '';
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leaveHero();
});
if ('IntersectionObserver' in window) {
  let visible = false;
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (visible && entry.intersectionRatio < 0.84 && entry.boundingClientRect.top < 0) {
        visible = false;
        wave();
      } else if (entry.intersectionRatio >= 0.84) {
        visible = true;
      }
      if (!entry.isIntersecting) leaveHero();
    },
    { threshold: [0, 0.84] }
  );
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
if (location.protocol !== 'file:') refreshStories().catch(() => {});

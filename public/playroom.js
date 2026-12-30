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
const enableVoice = document.createElement('button');
enableVoice.type = 'button';
enableVoice.textContent = 'Click to hear me';
enableVoice.addEventListener('click', hi);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const lines = [
  ['hello', 'Hey there! I’m Nomo!'],
  ['welcome', 'Welcome to NomoLabs!'],
  ['adventure', 'Ready for an adventure?'],
  ['play', 'Let’s play something!'],
  ['tickles', 'Hehe, that tickles!']
];
const voice = new Audio();
let muted = false;
let unlocked = false;
let currentClip;
let lineIndex = 0;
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
      easing: turn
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
    [1, -10]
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
    [1, 3]
  ]);
  body.animate(
    [
      { offset: 0, translate: '0 0', rotate: '0deg', easing: turn },
      { offset: 0.08, translate: '0 0.6%', rotate: '-0.6deg', easing: turn },
      { offset: 0.25, translate: '0 -1.8%', rotate: '2.2deg', easing: turn },
      { offset: 0.45, translate: '0 -0.6%', rotate: '1.1deg', easing: turn },
      { offset: 0.62, translate: '0 -1.2%', rotate: '1.7deg', easing: turn },
      { offset: 1, translate: '0 0', rotate: '0deg' }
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
loadClip('hi');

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
      { offset: 1, transform: 'scale(1)' }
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
    mouth.style.transform = 'scale(' + (1 - level * 0.18) + ',' + (0.3 + level * 0.88) + ')';
    mouthFrame = requestAnimationFrame(draw);
  }
  draw();
}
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
    if (error.name === 'AbortError' || muted || currentClip !== clip || !bubble.textContent) return;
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
    easing: 'ease-out'
  });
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

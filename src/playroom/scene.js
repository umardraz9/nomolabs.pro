import * as T from 'three';
import { studio, createPal } from './art.js';
import './stage.css';
import './guide.css';
import './moves.css';
import { advance, nudge, clearRun } from './motion.js';
import { renderEffects } from './fall.js';
import { performer } from './moves.js';
const effects = document.querySelector('.cloud-fx');
const el = document.querySelector('.hatchery'),
  canvas = el.querySelector('canvas'),
  hero = el.closest('.hero');
const mobile = matchMedia('(max-width:740px)'),
  reduced = matchMedia('(prefers-reduced-motion:reduce)');
const prompt = el.querySelector('.prompt'),
  replay = el.querySelector('.replay'),
  announce = el.querySelector('.announce');
const { sin, cos, PI, abs, exp, min, max, hypot } = Math;
const clamp = (x, l = 0, r = 1) => max(l, min(r, x)),
  mix = (a, b, f) => a + (b - a) * f;
const ease = (x) => x * x * (3 - 2 * x);
const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
const renderer = gl && new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
const stage = renderer && studio(renderer);
const big = stage && performer(stage, hero);
const pals = Array.from(el.querySelectorAll('.shell'), (b, i) => ({
  b,
  i,
  name: i ? 'Pogo' : 'Pip',
  model: stage && createPal(stage.s, i),
  x: 0,
  v: 0,
  age: -1,
  wait: 0,
  aim: 0,
  walk: 0,
  bop: 0,
  turn: 0,
  hover: 0,
}));
const pointer = { x: -999, y: -999, touch: false, when: -999, id: 0, dx: 0 };
for (const p of pals) clearRun(p);
if (!stage)
  for (const p of pals) {
    p.img = document.createElement('img');
    p.img.alt = '';
    p.img.draggable = false;
    p.b.appendChild(p.img);
  }
let visible = true,
  clock = 0,
  last = 0,
  frame;
function notifyNomo(action, name) {
  hero.dispatchEvent(new CustomEvent('companion', { detail: { action, name } }));
}
function loop() {
  if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
}
function home(p) {
  const i = p.i;
  p.size = (i ? 0.815 : 1) * (mobile.matches ? 1.015 : 1);
  p.start = mobile.matches ? (i ? 844 : 713) : i ? 746 : 612;
  p.floor = mobile.matches ? (i ? 66 : 57) : i ? 76 : 64;
  if (p.age < 0) {
    p.x = p.start;
    p.aim = p.start;
  }
}
function resize() {
  const r = min(2.5, max(1.15, window.devicePixelRatio), 1570 / canvas.clientWidth);
  effects.width = Math.round(canvas.clientWidth * r);
  effects.height = Math.round((canvas.clientHeight * r * 420) / 720);
  renderer?.setSize(effects.width, Math.round(canvas.clientHeight * r), false);
  for (const p of pals) home(p);
  label();
  loop();
}
function label() {
  const count = pals.filter((p) => p.age >= 0).length;
  const action = mobile.matches || matchMedia('(pointer:coarse)').matches ? 'Tap' : 'Click';
  prompt.hidden = count === 2;
  replay.hidden = count !== 2;
  prompt.querySelector('span').textContent = count ? 'One more!' : action + ' to hatch!';
  for (const p of pals) {
    if (p.img) setSprite(p, Number(p.age >= 0));
    p.b.setAttribute(
      'aria-label',
      p.age < 0
        ? 'Hatch ' + p.name + ' from the ' + (p.i ? 'orange' : 'mint') + ' egg'
        : 'Make ' + p.name + ' jump'
    );
    p.b.dataset.form = p.age < 0 ? 'egg' : 'friend';
  }
}
function open(p) {
  if (p.trip) return;
  if (p.age < 0) {
    p.age = reduced.matches ? 2 : 0;
    p.bop = 0;
    p.lastMove = pointer.id;
    announce.textContent =
      p.name +
      ' hatched! ' +
      (pals.every((q) => q.age >= 0)
        ? 'Move your pointer near the friends or tap to play.'
        : 'One egg left.');
    label();
    if (prompt.hidden) notifyNomo('friends');
  } else {
    if (!reduced.matches) nudge(p, pals, pointer, clock, mobile.matches);
  }
  loop();
}
function reset() {
  notifyNomo('reset');
  for (const p of pals) {
    p.age = -1;
    p.reaction = null;
    clearRun(p);
    home(p);
  }
  pointer.x = -999;
  label();
  announce.textContent = 'Both eggs are back.';
  loop();
}
function setSprite(p, form) {
  if (p.sprite === form) return;
  p.sprite = form;
  const state = ['egg', 'friend', 'surprised', 'angry'][form];
  p.img.src = '/assets/playroom/' + p.name.toLowerCase() + '-' + state + '.webp';
}
function track(e) {
  if (e.type === 'pointerdown' && e.target.closest('.shell,.replay,.prompt')) return;
  const box = el.getBoundingClientRect();
  const prev = pointer.x;
  pointer.x = ((e.clientX - box.left) * 1440) / box.width;
  pointer.y = ((box.bottom - e.clientY) * 720) / box.height;
  pointer.dx = prev < 0 ? 0 : pointer.x - prev;
  pointer.touch = e.pointerType !== 'mouse';
  pointer.when = clock;
  pointer.id++;
  loop();
}
hero.addEventListener('pointermove', track, { passive: true });
hero.addEventListener('pointerdown', track, { passive: true });
hero.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') pointer.x = -999;
});
for (const p of pals) {
  p.b.addEventListener('click', () => open(p));
  p.b.addEventListener('keydown', (e) => {
    if (reduced.matches || p.age < 0.96 || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    if (!e.repeat) nudge(p, pals, pointer, clock, mobile.matches, e.key === 'ArrowLeft' ? -1 : 1);
  });
}
prompt.addEventListener('click', () => {
  const p = pals.find((p) => p.age < 0);
  if (p) open(p);
});
replay.addEventListener('click', (e) => {
  reset();
  if (!e.detail) pals[0].b.focus({ preventScroll: true });
});
function draw(p, dt, t) {
  const { i, b, model: m, size, x, age, pose: q } = p;
  const closed = age < 0,
    phase = t * 2.65 + i * 2.45;
  const run = clamp(abs(p.v) / 350);
  const bounce = sin(PI * clamp(p.bop / 0.43));
  const rise = age > 0 && age < 1 ? clamp((age - 0.19) / 0.63) : 0;
  const neighbor = pals[1 - i];
  const hop =
    age > 0.96 && neighbor.age < 0.96 ? ease(clamp(1 - abs(neighbor.x - x) / 130)) * 147 : 0;
  const jump = q
    ? 0
    : 4 * rise * (1 - rise) * 96 + abs(sin(p.walk)) * 14 * run + max(hop, 38 * bounce);
  const floor = q ? q.y : p.floor + (x - p.start) * 0.013;
  const active =
    closed && hypot((pointer.x - x) / 0.84, pointer.y - (floor + 72 * size)) < 88 * size;
  p.hover = mix(p.hover, active && !reduced.matches ? 1 : 0, 1 - exp(-12 * dt));
  const lift = closed ? p.hover * 9 : jump;
  b.style.left = x / 14.4 + '%';
  b.style.bottom = (floor + lift) / 7.2 + '%';
  b.style.width = ((closed ? 122 : 120) * size) / 14.4 + '%';
  b.style.height = (150 * size) / 7.2 + '%';
  if (!m) {
    setSprite(p, closed ? 0 : q?.face || 1);
    p.b.style.rotate = (q ? -q.tilt * 57.3 : p.v * 0.015) + 'deg';
    return;
  }
  m.root.position.set(x, floor, i * 145);
  m.root.scale.setScalar(size);
  m.base.position.set(q?.shadowX ?? x, q?.shadowY ?? floor, -80);
  m.base.scale.setScalar(size * (1 - 0.24 * clamp(lift / 100)) * (q?.shadow ?? 1));
  m.contact.material.opacity = 0.85 * clamp(1 - lift / 43);
  m.shade.material.opacity = 0.6 - 0.34 * clamp(lift / 117);
  m.egg.visible = age < 0.54;
  if (m.egg.visible) {
    const squeeze = closed ? 0 : sin(PI * clamp(age / 0.18));
    const split = clamp((age - 0.155) / 0.38);
    m.egg.position.y = 74 + lift - 9 * squeeze;
    m.egg.scale.set(1 + 0.11 * squeeze + p.hover * 0.03, 1 - 0.15 * squeeze + p.hover * 0.04, 1);
    m.egg.rotation.z = closed
      ? 0.023 * sin(phase) + p.hover * 0.092 * sin(t * 13)
      : 0.13 * sin(age * 56) * squeeze;
    m.glow.visible = m.inside.visible = split < 0.12;
    m.gem.position.y = 4.5 * sin(phase);
    m.gem.rotation.y = 0.25 * sin(phase * 0.64) - 0.32;
    m.gem.rotation.z = (i ? -0.13 : 0.15) + 0.11 * sin(phase * 0.8);
    m.gem.scale.setScalar(1 + 0.04 * sin(phase * 1.5) + p.hover * 0.12);
    m.flares.forEach((f, j) => {
      f.material.opacity = 0.75 + 0.25 * sin(phase * 1.7 + j * 6.9);
      f.rotation.z = 0.14 * cos(t + j * 4);
    });
    m.pieces.forEach((part, k) => {
      const dir = k ? 1 : -1;
      part.position.set(dir * split * 52, (k ? 116 : -25) * split, 0);
      part.rotation.z = -dir * split * 1.1;
      part.scale.setScalar(1 - 0.42 * split);
      for (const q of part.children) q.material.uniforms.opacity.value = 1 - split;
    });
  }
  const burst = clamp((age - 0.18) / 0.84);
  m.bits.forEach((bit, j) => {
    bit.visible = burst > 0 && burst < 1;
    if (!bit.visible) return;
    const angle = j * 2.4,
      r = (1 - (1 - burst) ** 2) * (80 + (j % 5) * 12);
    bit.position.set(
      cos(angle) * r,
      89 + sin(angle) * r * 0.72 + 160 * burst - 166 * burst * burst,
      85
    );
    bit.rotation.z = angle + burst * 6;
    const scale = (1 - burst) ** 0.61;
    if (j % 3 === 0) bit.scale.setScalar(((j % 4) + 2) * 7 * scale);
    else bit.scale.set(4 * scale, 7 * scale, 3 * scale);
  });
  m.pal.visible = age >= 0.164;
  if (!m.pal.visible) return;
  const grow = 0.09 + 0.91 * ease(clamp((age - 0.16) / 0.23));
  const squash = q ? q.squat : age < 1.1 ? 0.135 * sin(PI * clamp((age - 0.812) / 0.18)) : 0;
  const breath = 0.016 * sin(phase) + 0.008 * sin(phase * 0.64);
  const look =
    neighbor.trip && neighbor.trip.elapsed < 2.4
      ? neighbor.trip.dir
      : pointer.x < -300
        ? i
          ? -0.4
          : 0.35
        : clamp((pointer.x - x) / 210, -1, 1);
  p.turn = q
    ? mix(q.turn, look * 0.18, q.fade)
    : mix(p.turn, look * 0.18 + clamp(p.v / 410, -1, 1) * 0.67, 1 - exp(-12 * dt));
  const step = q ? q.skidStep : sin(p.walk) * run;
  m.angry.visible = q?.face === 3;
  m.shocked.visible = q?.face === 2;
  m.happy.visible = !m.angry.visible && !m.shocked.visible;
  m.pal.rotation.z = q?.tilt || 0;
  m.pal.scale.set(grow * (1 + squash - breath * 0.6), grow * (1 - squash + breath), grow);
  m.pal.position.y = jump + (1 - grow) * 54;
  m.pal.rotation.y = p.turn;
  m.head.rotation.z =
    sin(phase * 0.8) * 0.065 - 0.15 * p.turn + step * 0.08 + 0.17 * sin(rise * PI * 2);
  m.head.rotation.x = -0.065 + 0.052 * cos(phase * 0.85);
  m.head.position.y = 68 + 1.1 * sin(phase) - 2.3 * abs(step);
  if (q) {
    m.head.rotation.x += 0.32 * q.panic - 0.14 * q.rage + 0.15 * q.stompSquash;
    m.head.rotation.z += q.shudder * 0.045;
    m.brows.forEach((b, k) => (b.rotation.z = (k ? 1 : -1) * q.stompSquash * 0.09));
  }
  m.gaze.position.x = mix(m.gaze.position.x, look * 1.8, 0.18);
  const cycle = (t + 0.63 + i * 2.64) % 4.2;
  const blink = 1 - 0.94 * sin(PI * clamp((cycle - 3.87) / 0.16));
  m.eyes.forEach((q, k) => {
    q.scale.y = blink;
    q.rotation.z = k ? -0.03 : 0.03;
  });
  m.feet.forEach((leg, j) => {
    const d = j ? 1 : -1;
    leg.rotation.z =
      d * (0.1 + 0.29 * bounce + 0.55 * sin(rise * PI) + (q?.legs || 0)) - 0.12 * step;
    leg.rotation.x = d * (step * 0.95 + (q ? q.air * sin(34 * t) * 0.6 + 0.6 * q.arc : 0));
    leg.position.y = 33 + max(0, d * step) * 6;
    leg.position.x = d * (20 - 6 * run);
  });
  m.hands.forEach((arm, j) => {
    const d = j ? 1 : -1;
    arm.rotation.z =
      d *
      (0.036 +
        0.09 * sin(phase * 1.3 + d) +
        0.98 * sin(PI * rise) +
        0.61 * bounce +
        0.52 * run +
        (q?.arm || 0));
    arm.rotation.x = -d * step * 1.16 + (q?.rage || 0) * -0.52;
  });
  m.ears.forEach(
    (ear, j) =>
      (ear.rotation.z =
        (i ? (j ? -0.29 : 0.29) : 0.12) +
        0.14 * sin(phase + i) +
        0.36 * step +
        0.13 * sin(PI * rise * 3) +
        (q?.ear || 0))
  );
}
function tick(now) {
  frame = null;
  const active =
    big?.fast ||
    pals.some(
      (p) => p.trip || (p.age >= 0 && (p.age < 1 || abs(p.v) > 1 || p.wait > 0)) || p.hover > 0.02
    );
  if (!reduced.matches && now - last < (active ? 14 : 30)) {
    loop();
    return;
  }
  const dt = clamp((now - last) * 0.001, 0.001, 0.042);
  last = now;
  clock += dt;
  const t = reduced.matches ? 0 : clock;
  advance(pals, pointer, dt, clock, mobile.matches, reduced.matches);
  el.classList.toggle(
    'left-drop',
    pals.some((p) => p.trip?.dir === -1 && p.trip.elapsed < 3.28)
  );
  for (const p of pals) {
    if (p.trip && p.trip.elapsed > 0.45 && p.reaction !== p.trip) {
      p.reaction = p.trip;
      notifyNomo('oops', p.name);
    } else if (p.reaction && p.trip?.elapsed > 3.28 && !p.reaction.done) {
      p.reaction.done = true;
      notifyNomo('back', p.name);
    }
    draw(p, dt, t);
  }
  if (big) {
    big.visible = !reduced.matches;
    if (!reduced.matches) big.step(dt, pointer, pals, mobile.matches);
    hero.classList.toggle('has-runner', !reduced.matches);
    if (big.chip.disabled !== reduced.matches) big.chip.disabled = reduced.matches;
  }
  if (stage) renderer.render(stage.s, stage.cam);
  renderEffects(effects, pals);
  if (!reduced.matches) loop();
}
new ResizeObserver(resize).observe(el);
new IntersectionObserver(([e]) => {
  visible = e.isIntersecting;
  if (visible) loop();
}).observe(hero);
document.addEventListener('visibilitychange', loop);
reduced.addEventListener('change', reset);
mobile.addEventListener('change', reset);
resize();

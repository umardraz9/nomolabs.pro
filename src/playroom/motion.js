import { topple, pose } from './fall.js';
const { min, max, abs, exp, hypot, sign } = Math;
const clamp = (x, l, h) => max(l, min(h, x));
const HI = 1217,
  SPACE = 127;
const lo = (narrow) => (narrow ? 703 : 595);
const ready = (p) => p.age >= 0.96 && !p.trip;

export function clearRun(p) {
  p.trip = p.pose = null;
  p.direction = p.rest = p.wait = p.bop = p.walk = p.turn = p.v = p.hover = 0;
  p.lastPush = -1000;
  p.lastMove = -1;
  p.chainX = 0;
  p.b.removeAttribute('data-falling');
  p.b.dataset.motion = 'idle';
}
function dash(p, d, x, aim, pointer, time) {
  p.aim = aim;
  p.direction = d;
  p.wait = p.i ? 1.86 : 1.67;
  p.bop = 0.38;
  p.chainX = x;
  p.lastPush = time;
  p.lastMove = pointer.id;
}
function push(p, pals, pointer, time, narrow, d, manual = false) {
  const low = lo(narrow),
    rim = d > 0 ? HI : low;
  const mate = pals[1 - p.i];
  const room = abs(rim - p.x);
  const paired = ready(mate) && d * (mate.x - p.x) > 0;
  // A second push while cornered, never just a parked cursor, can tip a friend over.
  const advancing = manual || (pointer.x - p.chainX) * d > 24;
  const chase = p.direction === d && time - p.lastPush < 2.3 && advancing;
  const lead = paired ? mate : p;
  const close = abs(lead.x - rim) < 62;
  if (
    chase &&
    close &&
    (!paired || abs(p.x - mate.x) < 165) &&
    !(mate.trip && mate.trip.dir === d && mate.trip.elapsed < 2.65)
  ) {
    topple(lead, d, narrow);
    lead.lastMove = pointer.id;
    if (lead !== p) {
      dash(p, d, pointer.x, rim - d * 31, pointer, time);
      p.wait = 0.87;
    }
    return;
  }
  // Keep an unopened egg intact. A lone runner can jump over it.
  let dest = clamp(p.x + (p.i ? 267 : 317) * d, low, HI);
  if (mate.age < 0.96 && abs(dest - mate.x) < SPACE) {
    const across = mate.x + d * (SPACE + 6);
    if (across < low || across > HI) {
      // No landing space past the egg. Leap away to the clear side.
      dest = clamp(mate.x - d * 350, low, HI);
    } else dest = across;
  }
  if (paired && (dest - mate.aim) * d > -SPACE) {
    dest = d > 0 ? min(dest, HI - SPACE) : max(dest, low + SPACE);
    dash(mate, d, pointer.x, dest + d * SPACE, pointer, time);
  }
  if (room <= 62 && ((!paired && mate.age >= 0.96) || abs(mate.x - rim) > SPACE)) dest = rim;
  dash(p, d, pointer.x, dest, pointer, time);
}
export function nudge(p, pals, pointer, time, narrow, dir) {
  if (!ready(p) || p.rest > 0) return;
  const d = dir || (p.wait > 0.05 ? p.direction : p.x < 960 ? 1 : -1);
  push(p, pals, pointer, time, narrow, d, true);
}
function checkPointer(p, pals, pointer, time, narrow) {
  if (p.rest > 0 || p.lastMove === pointer.id || pointer.x < 0) return;
  if (time - pointer.when > 0.34) return;
  const dist = p.x - pointer.x;
  if (hypot(dist, p.floor + 62 * p.size - pointer.y) > (pointer.touch ? 170 : 143)) return;
  let d = dist >= 0 ? 1 : -1;
  if (abs(dist) < 40 && pointer.dx) d = sign(pointer.dx);
  if (p.wait > 0 && p.direction * dist > -38) d = p.direction;
  const following = p.wait > 0 && p.direction === d;
  if (following && d * (pointer.x - p.chainX) < 25) return;
  if (time - p.lastPush < (following ? 0.21 : 0.31)) return;
  if (following && abs(p.aim - p.x) > 110 && abs(p.x - (d > 0 ? HI : lo(narrow))) > 80) return;
  push(p, pals, pointer, time, narrow, d);
}
export function advance(pals, pointer, dt, time, narrow, reduced) {
  const low = lo(narrow);
  if (pointer.touch && time - pointer.when > 0.32) pointer.x = -999;
  for (const p of pals) {
    if (p.age < 0) continue;
    p.age += dt;
    if (p.trip) {
      p.trip.elapsed += dt;
      if (p.trip.elapsed < 3.65) {
        p.pose = pose(p);
        p.x = p.pose.x;
        p.b.dataset.motion = p.pose.motion;
        continue;
      }
      clearRun(p);
      p.x = p.aim = p.start;
      p.rest = 0.92;
      p.lastMove = pointer.id;
    }
    p.rest = max(0, p.rest - dt);
    p.wait = max(0, p.wait - dt);
    p.bop = max(0, p.bop - dt);
    if (p.age < 0.96 || reduced) {
      p.x = p.aim = p.start;
      p.v = 0;
      continue;
    }
    const mate = pals[1 - p.i];
    if (mate.trip?.elapsed > 1.61 || mate.rest > 0 || p.rest > 0) {
      p.aim = p.start;
      p.wait = 0;
      p.lastMove = pointer.id;
    } else {
      checkPointer(p, pals, pointer, time, narrow);
      if (p.wait <= 0 && !p.trip) p.aim = p.start;
    }
  }
  const both = pals.every(ready);
  const [a, b] = pals[0].x < pals[1].x ? pals : [pals[1], pals[0]];
  if (both) {
    if (!a.wait && !b.wait) {
      a.aim = pals[0].start;
      b.aim = pals[1].start;
    }
    if (b.aim - a.aim < SPACE) {
      if (a.wait > b.wait) {
        a.aim = min(a.aim, HI - SPACE);
        b.aim = a.aim + SPACE;
      } else {
        b.aim = max(b.aim, low + SPACE);
        a.aim = b.aim - SPACE;
      }
    }
  }
  for (const p of pals) {
    if (!ready(p) || reduced) continue;
    // Give the other friend room to pop out above the cloud.
    const fall = pals[1 - p.i].trip;
    if (fall && fall.elapsed < 2.3) {
      const limit = fall.landing - fall.dir * 188;
      if ((p.aim - limit) * fall.dir > 0) p.aim = limit;
    }
    const dx = p.aim - p.x;
    const returning = fall?.elapsed > 1.61;
    const cap = (p.wait > 0 || returning ? 1 : 0.45) * (p.i ? 665 : 590);
    const target = clamp(dx * 7, -cap, cap);
    p.v += (target - p.v) * (1 - exp(-15 * dt));
    if (abs(dx) < 0.55 && abs(p.v) < 3) {
      p.x = p.aim;
      p.v = 0;
    }
    p.x = clamp(p.x + p.v * dt, low, HI);
    p.walk += dt * abs(p.v) * 0.056;
    const tag = abs(p.v) > 3 ? 'run' : 'idle';
    if (p.b.dataset.motion !== tag) p.b.dataset.motion = tag;
  }
  if (both && b.x - a.x < 117) {
    const mid = clamp((a.x + b.x) * 0.5, low + 58.5, HI - 58.5);
    a.x = mid - 58.5;
    b.x = mid + 58.5;
  }
}

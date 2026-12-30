// The stage uses 1440 x 720 units, with y measured up from the bottom.
const { PI, sin, cos, abs, min, max, exp } = Math;
const sat = (x) => min(1, max(0, x)),
  mix = (a, b, u) => a + (b - a) * u;
function smooth(u) {
  u = sat(u);
  return u * u * (3 - 2 * u);
}
const between = (t, a, b) => sat((t - a) / (b - a));
const S = (t, a, b) => smooth((t - a) / (b - a));
const arch = (u) => 4 * u * (1 - u);

export function topple(p, dir, isNarrow) {
  const edge = dir > 0 ? 1217 : isNarrow ? 703 : 595;
  // The narrow layout runs out of horizontal room at the left edge.
  // There the character falls over the near lip, towards the camera.
  const landing = dir > 0 ? (isNarrow ? 1291 : 1321) : isNarrow ? 711 : 486;
  p.trip = {
    dir,
    edge,
    landing,
    startX: p.x,
    elapsed: 0,
    height: p.floor + (p.x - p.start) * 0.013,
    startTurn: p.turn,
    startStep: sin(p.walk) * sat(abs(p.v) / 350),
  };
  p.v = p.wait = p.bop = 0;
  p.pose = pose(p);
  p.b.toggleAttribute('data-falling', true);
}

export function pose(p) {
  const f = p.trip,
    t = f.elapsed,
    { landing, dir, edge } = f;
  const skid = between(t, 0, 0.29),
    slip = between(t, 0.29, 0.76);
  const peek = between(t, 0.83, 1.17),
    startled = sin(PI * skid);
  const reveal = S(t, 0.83, 1.17),
    huff = between(t, 1.13, 2.26);
  const rage = S(t, 0.99, 1.2) * (1 - S(t, 2.16, 2.41));
  const wind = sin(PI * between(t, 2.16, 2.44));
  const leap = between(t, 2.44, 3.25),
    arc = arch(leap);
  const settle = max(0, t - 3.25),
    snap = sin(PI * between(t, 3.25, 3.42));
  const fade = S(t, 3.34, 3.65);
  const impact = sin(PI * between(t, 0.48, 0.85));
  const air = sin(PI * slip),
    panic = startled + 0.72 * air;
  const cloudY = 28 + (1 - p.size) * 19;
  const below = -166 * p.size;
  const shudder = sin(huff * PI * 15) * rage;
  const stomp = abs(sin(huff * PI * 3)) * rage;
  const stompSquash = sin(PI * huff * 6) * rage;
  const lip = mix(edge, landing, 0.46);
  let x = mix(f.startX, lip, skid);
  let y = f.height + startled * 9;
  if (t >= 0.29) {
    x = mix(lip, landing, slip * (2 - slip));
    y = mix(f.height, below, slip * slip) + 8 * air;
  }
  if (t > 0.83) {
    x = landing + shudder * 2.3;
    y = mix(below, cloudY, reveal) + 16 * sin(PI * peek) + stomp * 9 - wind * 21;
  }
  if (t >= 2.44) {
    x = mix(landing, p.start, leap * (0.88 + 0.12 * leap));
    y = mix(cloudY, p.floor, leap) + (134 + abs(p.start - landing) * 0.05) * arc;
    if (settle > 0.12) y += 12 * arch(between(settle, 0.12, 0.35));
  }
  const motion =
    t < 0.29
      ? 'wobble'
      : t < 0.83
        ? 'fall'
        : t < 1.09
          ? 'pop'
          : t < 2.44
            ? 'angry'
            : t < 3.25
              ? 'return'
              : 'land';
  const startledFace = t < 1.03;
  const angryFace = t >= 1.03 && t < 2.37;
  const tilt =
    -dir * (0.23 * startled + 0.75 * air + 0.1 * sin(PI * skid * 4) * startled) +
    shudder * 0.075 +
    dir * 0.18 * arc;
  const turn =
    f.startTurn * (1 - S(t, 0, 0.24)) +
    0.22 * dir * startled -
    0.13 * dir * rage -
    0.54 * dir * arc;
  return {
    x,
    y,
    dir,
    motion,
    tilt,
    turn,
    air,
    shudder,
    panic,
    rage,
    arc,
    impact,
    fade,
    face: startledFace ? 2 : angryFace ? 3 : 1,
    stompSquash,
    skidStep: f.startStep * (1 - skid) + sin(skid * PI * 4) * startled,
    arm: panic * (1.55 + 0.29 * sin(47 * t)) + 1.18 * rage + 0.39 * stomp + 0.95 * arc,
    legs: 0.52 * air + 0.42 * arc + 0.19 * startled,
    ear: dir * (0.38 * air - 0.34 * arc) + 0.15 * shudder,
    squat:
      0.15 * wind + 0.17 * snap - 0.075 * air + 0.035 * stompSquash - 0.045 * sin(PI * leap * 2),
    shadow: 1 - S(t, 0.03, 0.32) + S(t, 3.05, 3.28),
    shadowX: t < 0.32 ? mix(f.startX, edge, skid) : p.start,
    shadowY: t < 0.32 ? f.height : p.floor,
  };
}

// Soft cloud banks, little steam rings and a pulsing comic anger mark.
function cloud(ctx, x, y, r, alpha = 1, aspect = 0.82) {
  if (r <= 0.1 || alpha <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r * aspect);
  const g = ctx.createRadialGradient(-0.27, 0.62, 0, -0.05, 0.26, 1.29);
  g.addColorStop(0, '#fffefa');
  g.addColorStop(0.38, '#fff5ed');
  g.addColorStop(0.68, '#fae4e9');
  g.addColorStop(0.95, '#e2caec');
  g.addColorStop(1, '#d9c5ee');
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, PI * 2);
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}
function temper(ctx, x, y, r, t) {
  if (r < 0.1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.rotate(0.22 + 0.1 * sin(17 * t));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let j = 0; j < 4; j++) {
    ctx.moveTo(-0.95, 0.23);
    ctx.quadraticCurveTo(-0.26, 0.24, -0.23, 0.95);
    ctx.rotate(PI * 0.5);
  }
  ctx.lineWidth = 0.47;
  ctx.strokeStyle = '#fff6ea';
  ctx.stroke();
  ctx.lineWidth = 0.32;
  ctx.strokeStyle = '#ce264c';
  ctx.stroke();
  ctx.translate(-0.014, 0.043);
  ctx.lineWidth = 0.245;
  ctx.strokeStyle = '#ff5135';
  ctx.stroke();
  ctx.restore();
}
function steam(ctx, x, y, sign, u) {
  if (u <= 0 || u >= 1) return;
  const q = sin(u * PI);
  ctx.save();
  ctx.translate(x + sign * (10 + 41 * u), y + 9 * u + 43 * u * u);
  ctx.scale(q * sign, q);
  ctx.globalAlpha = 0.96;
  cloud(ctx, -11, -5, 5.6);
  cloud(ctx, 2, 2, 11);
  cloud(ctx, 15, 6, 12);
  cloud(ctx, 8, 14, 10);
  ctx.restore();
}
function streak(ctx, x, y, dx, dy, width, alpha, color = '#fffefa') {
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx, y + dy);
  ctx.stroke();
  ctx.globalAlpha = 1;
}
export function paintCloud(ctx, p) {
  const { dir, landing, elapsed: t } = p.trip;
  const q = p.pose;
  const swell = S(t, 0.47, 0.77) * (1 - S(t, 2.58, 3.26));
  const puff = sin(PI * between(t, 0.47, 1.05)) + 0.69 * sin(PI * between(t, 2.32, 2.94));
  const { x, y } = q,
    k = p.size;
  // Three brief surprise lines, speed trails on the way down.
  if (t < 0.46) {
    const u = sin(PI * between(t, 0.025, 0.4));
    for (const a of [-0.66, 0, 0.66]) {
      streak(
        ctx,
        x + sin(a) * 38,
        y + k * 150 + cos(a) * 23,
        sin(a) * 12,
        cos(a) * 14,
        5,
        u,
        '#fff7dc'
      );
    }
  }
  if (t > 0.4 && t < 0.83) {
    const u = sin(PI * between(t, 0.4, 0.83));
    for (let i = -1; i <= 1; i++) {
      streak(
        ctx,
        x - 18 * dir + 42 * i,
        110 + 44 * i * i - 32 * dir * i,
        -9 * dir,
        (30 + 12 * i) * u,
        4,
        0.86 * u
      );
    }
  }
  if (swell > 0) {
    ctx.save();
    ctx.translate(landing, 0);
    ctx.scale(0.95 + 0.08 * k, 1);
    ctx.globalAlpha = swell;
    // Staggered lobes cover just the lower body as the head peeks out.
    for (const [cx, cy, r] of [
      [-102, 8, 41],
      [100, 13, 43],
      [-66, 25, 57],
      [65, 19, 58],
      [-23, 16, 52],
      [20, 9, 55],
    ]) {
      const wiggle = sin(t * 5 + cx * 0.04) * 2;
      cloud(
        ctx,
        cx * (1 + 0.12 * puff),
        cy + wiggle + puff * 12 - 12 * (1 - swell),
        r * (1 + 0.13 * puff)
      );
    }
    for (let j = 0; j < 12; j++) {
      const u = between(
        t,
        (t < 2 ? 0.52 : 2.36) + (j % 4) * 0.026,
        (t < 2 ? 1.24 : 3.08) + 0.08 * cos(j * 3)
      );
      if (u <= 0 || u >= 1) continue;
      const d = j % 2 ? 1 : -1;
      const dist = 30 + u * (57 + ((j * 41) % 89));
      cloud(
        ctx,
        d * dist,
        27 + arch(u) * (48 + ((j * 37) % 65)) - u * 14,
        (8 + 5 * cos(8 * j)) * (1 - u * 0.43),
        sin(PI * u) ** 0.52,
        0.97
      );
    }
    ctx.restore();
  }
  if (q.rage > 0) {
    const side = dir > 0 ? -1 : 1;
    for (const d of [-1, 1])
      for (let j = 0; j < 2; j++) {
        steam(
          ctx,
          x + d * 52 * k,
          y + 74 * k,
          d,
          between(t, 1.11 + j * 0.51 + 0.05 * d, 1.61 + j * 0.51 + 0.05 * d)
        );
      }
    temper(ctx, x + side * (p.i ? 71 : 53) * k, y + 132 * k, (17 + 2.7 * sin(18 * t)) * q.rage, t);
  }
}
export function renderEffects(canvas, pals) {
  const trips = pals.filter((p) => p.trip);
  canvas.hidden = trips.length === 0;
  if (canvas.hidden) return;
  const g = canvas.getContext('2d');
  const k = canvas.width / 1120,
    h = canvas.height / 420;
  g.setTransform(k, 0, 0, -h, -320 * k, canvas.height);
  g.clearRect(320, 0, 1120, 420);
  for (const p of trips) paintCloud(g, p);
}

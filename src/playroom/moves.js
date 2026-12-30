import * as T from 'three';
import { character } from './toy.js';

const { sin, cos, PI, abs, sqrt, exp, max, min } = Math,
  tau = 2 * PI;
const clamp = (n, a = 0, b = 1) => max(a, min(b, n));
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const blend = (a, b, t) => smooth((t - a) / (b - a));
const pulse = (x, start, width) => sin(PI * clamp((x - start) / width)) ** 2;
const arc = (x) => 4 * clamp(x) * (1 - clamp(x));
const up = v(0, 1, 0);
function plant(boot, x, y, z, yaw, pitch, bank) {
  boot.rotation.set(pitch, yaw, bank, 'YXZ');
  const soft = boot.quaternion;
  let low = 999;
  // Pivot at the part of the outsole touching the stage, not the shoe centre.
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18,
      w = cos(a);
    const p = v(54 * sin(a) * (1 + w * 0.115), 1 + 7 * max(w, 0) ** 3, 9 + w * 79).applyQuaternion(
      soft
    );
    low = min(low, p.y);
  }
  boot.position.set(x, y - low, z);
  return v(0, 85, -25).applyQuaternion(soft).add(boot.position);
}
// Phase, forward travel, swing height, toe pitch. The support foot rolls
// heel to toe. On recovery the heel lifts behind the trailing knee.
const gait = [
  [0, 69, 0, -0.28],
  [0.1, 26, 0, -0.015],
  [0.21, -26, 0, 0],
  [0.3, -65, 0, 0.21],
  [0.42, -104, 25, 0.76],
  [0.54, -109, 54, 1.0],
  [0.65, -44, 56, 0.64],
  [0.765, 55, 51, -0.09],
  [0.86, 104, 37, -0.6],
  [0.93, 94, 14, -0.44],
  [1, 69, 0, -0.28],
];
function track(s, col) {
  let idx = 0;
  while (idx < gait.length - 2 && s > gait[idx + 1][0]) idx++;
  const a = gait[idx],
    b = gait[idx + 1],
    prev = gait[idx - 1] || gait[gait.length - 2],
    next = gait[idx + 2] || gait[1];
  const t = (s - a[0]) / (b[0] - a[0]),
    t2 = t * t;
  const m0 =
    idx === 0
      ? (b[col] - prev[col]) * 0.5
      : ((b[col] - prev[col]) * (b[0] - a[0])) / (b[0] - prev[0]);
  const m1 =
    idx === gait.length - 2
      ? (next[col] - a[col]) * 0.5
      : ((next[col] - a[col]) * (b[0] - a[0])) / (next[0] - a[0]);
  return mix(a[col], b[col], t2 * (3 - 2 * t)) + m0 * t * (1 - t) ** 2 - m1 * t2 * (1 - t);
}
function speedLines(parent) {
  const geo = new T.SphereGeometry(1, 16, 8);
  const marks = [
    [-24, 89, 0xfff8e4],
    [7, 51, 0xffffff],
    [-73, 58, 0xffd966],
    [-137, 76, 0xfff9ed],
    [-165, 34, 0xfff9ed],
  ].map(([y, w, color]) => {
    const item = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false })
    );
    item.renderOrder = -14;
    parent.add(item);
    return { item, y, w };
  });
  return (age, height, dir, amount) => {
    for (const [j, { item, y, w }] of marks.entries()) {
      const phase = (age * 2.6 + 0.39 * j) % 1;
      const sweep = arc(phase) * amount;
      item.visible = sweep > 0.02;
      if (!item.visible) continue;
      item.position.set(-dir * (86 + phase * 215), height + y - 21 * phase, -255);
      item.rotation.z = dir * 0.075;
      item.material.opacity = sweep * 0.88;
      item.scale.set(w * sweep, 3.4 * sweep, 1);
    }
  };
}
export function performer(stage, hero) {
  const toy = character(stage.s),
    { root, body, limbs, screen, eyes, mouth, gasp } = toy;
  const trails = speedLines(root);
  const hit = hero.querySelector('.nomo'),
    chip = hero.querySelector('.dash');
  const shadow = hero.querySelector('.shadow');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let time = 0,
    cycle = 0.77,
    jog = 1,
    faceX = 1,
    faceY = 1,
    talk = 0,
    gazeX = 0,
    gazeY = 0;
  let xTravel = 0,
    heading = 0,
    hover = false,
    clip = '',
    stamp = -100,
    start = -100;
  let glance = 0,
    fall = -50,
    bounce = -50,
    spot = 0,
    watch = 0,
    grin = 0;
  let waveAt = -50,
    showGame = 0;
  hit.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    hover = true;
    if (!hero.classList.contains('guiding') && time - waveAt > 3.6) waveAt = time;
  });
  hit.addEventListener('pointerleave', () => (hover = false));
  hit.addEventListener('perform', (e) => {
    if (clip === e.detail && time - stamp < 0.25) return;
    clip = e.detail;
    stamp = time;
    if (['intro', 'hello', 'friends', 'wave', 'back'].includes(clip)) waveAt = time;
    else if (hero.classList.contains('guiding')) waveAt = -50;
    if (hero.classList.contains('guiding') && time - start < 2.92) start = -100;
  });
  hero.addEventListener('companion', (e) => {
    if (e.detail.action === 'oops') fall = time;
    if (e.detail.action === 'back') bounce = time;
    if (e.detail.action === 'reset') {
      fall = bounce = -50;
    }
  });
  function sprint() {
    if (reduced.matches || time - start < 2.92) return;
    start = time;
    chip.classList.add('fast');
  }
  chip.addEventListener('click', sprint);
  function step(dt, cursor, pals, small) {
    time += dt;
    const t = time,
      age = t - stamp,
      r = t - start;
    const running = r < 2.92;
    const guide = hero.classList.contains('guiding');
    const speaking = hero.classList.contains('speaking') || hit.classList.contains('talking');
    const cue = age < 2.15 && !running;
    const waveAge = t - waveAt;
    const presenting = guide && clip !== 'intro';
    const pal = pals.find((p) => p.trip);
    if (pal) spot = pal.trip.dir > 0 ? 1 : -1;
    const worried = blend(0, 0.32, t - fall) * (1 - blend(2.2, 2.78, t - fall));
    const startled = arc((t - fall) / 0.58),
      cheer = arc((t - bounce) / 0.7);
    const active = guide || hover || speaking || cue || worried > 0.03;
    const sprintMix = blend(0, 0.36, r) * (1 - blend(2.31, 2.92, r));
    const dash = r < 1.49 ? -1 : 1;
    const fast = running ? sprintMix : 0;
    const away = blend(0.19, 1.26, r) * (1 - blend(1.42, 2.62, r));
    const skid = pulse(r, 1.08, 0.47);
    const pause = active && !running;
    const phase = (t + 1.2) % 11;
    const rest = blend(6, 7, phase) * (1 - blend(9.12, 10.38, phase));
    const breath = sin(t * 3.15);
    const targetSpeed = pause ? 0 : running ? 1 : 1 - rest;
    jog = mix(jog, targetSpeed, 1 - exp(-dt * (pause ? 10 : 6)));
    const wave = running ? 0 : blend(0, 0.26, waveAge) * (1 - blend(1.54, 2.11, waveAge));
    grin = mix(grin, wave, 1 - exp(-12 * dt));
    glance = mix(glance, guide && !running ? 1 : 0, 1 - exp(-7 * dt));
    showGame = mix(showGame, presenting && !running ? 1 : 0, 1 - exp(-8 * dt));
    watch = mix(watch, worried, 1 - exp(-9 * dt));
    talk = mix(talk, speaking && !running ? 1 : 0, 1 - exp(-6 * dt));
    const loud =
      hero.classList.contains('speaking') && !hit.classList.contains('talking')
        ? (hit.level ?? 0.36)
        : 0.5 + 0.4 * sin(t * 19);
    const focus = cursor.x < 0 ? 0 : 1;
    const px = focus * clamp((cursor.x - (small ? 1075 : 1040)) / 310, -1, 1);
    const py = focus * clamp((cursor.y - 452) / 310, -1, 1);
    const lookX = mix(mix(px, -0.76, glance), spot, watch);
    const lookY = mix(mix(py, -0.04, glance), -1, watch);
    gazeX = mix(gazeX, running ? 0.95 * dash : lookX, 1 - exp(-dt * 10));
    gazeY = mix(gazeY, running ? 0.2 : lookY, 1 - exp(-dt * 10));
    cycle = (cycle + dt * (1.16 + 0.61 * fast) * (0.68 + 0.32 * jog)) % 1;
    const stride = sin(tau * (cycle + 0.21)) * jog;
    const dip = cos(2 * tau * (cycle - 0.125));
    const slow = 1 - jog;
    const stepBob = (1 - dip) * 0.5;
    const sprintJump = arc((r - 1.7) / 0.67) * 55;
    const height = cheer * 59 + startled * 28 + sprintJump;
    const landing = pulse(r, 2.34, 0.26) * 11 + pulse(t - bounce, 0.66, 0.25) * 9;
    const floor = small ? 103 : 106;
    const cx = small ? 1071 : 1048;
    xTravel = mix(xTravel, -away * (small ? 99 : 151) + sin(r * PI) * fast * 16, 1 - exp(-dt * 23));
    const lookDir = -0.36 - 0.06 * glance + 0.16 * gazeX + 0.11 * watch * spot;
    const yaw = mix(lookDir, -1.21 + 2.16 * blend(1.13, 1.64, r), fast);
    heading = mix(heading, yaw, 1 - exp(-dt * 12));
    const sway = slow * 9 * sin(2.65 * t) - stride * 7;
    const tilt =
      -0.12 +
      0.095 * stride +
      0.047 * slow * sin(t * 2.45) +
      0.08 * glance +
      0.1 * grin -
      0.08 * spot * watch +
      0.13 * skid;
    const lean =
      0.061 +
      0.085 * jog +
      0.09 * fast -
      0.08 * gazeY +
      talk * (0.04 * sin(t * 5) - 0.045 * loud) +
      0.41 * watch -
      0.12 * startled;
    const heightBase = 298 + 16 * jog + stepBob * (19 + fast * 10) * jog + 4 * breath * slow;
    const heightPose =
      heightBase +
      height -
      landing -
      31 * watch +
      10 * grin +
      talk * (loud * 5 + 3 * sin(t * 5.4)) -
      skid * 28;
    root.position.set(cx + xTravel, floor, -620);
    root.scale.setScalar(small ? 0.917 : 1);
    body.position.set(sway + spot * watch * 13, heightPose, -4);
    trails(r, heightPose, dash, fast * (1 - blend(1.05, 1.27, r) + blend(1.61, 1.84, r)));
    body.rotation.set(lean, heading + 0.12 * stride, tilt, 'YXZ');
    body.updateMatrix();
    screen.position.set(8 * gazeX, 43 + 6 * gazeY, 62.6);
    const blink = 1 - 0.95 * pulse(t % 3.88, 2.12, 0.149);
    const wink = presenting ? pulse(age, 0.48, 0.36) : 0;
    eyes.forEach((e, j) => {
      e.scale.y = blink * (1 + (startled ? 0.19 * startled : 0)) * (1 - (j ? 0.96 : 0) * wink);
      e.rotation.z = watch * (j ? -0.27 : 0.27);
    });
    const oops = startled > 0.24 || watch > 0.57;
    mouth.visible = !oops;
    gasp.visible = oops;
    gasp.scale.y = 10 + talk * loud * 3;
    faceX = mix(faceX, 1 - talk * loud * 0.16, 1 - exp(-dt * 24));
    faceY = mix(faceY, mix(1, 0.27 + 0.88 * loud, talk), 1 - exp(-dt * 26));
    mouth.scale.set(faceX * 1.1, faceY * 1.12, 1);
    const footYaw = mix(-0.27, heading, jog);
    for (const { d, hip, boot, hand, arm, leg, shoulder, shadow: contact } of limbs) {
      const legTime = (cycle + (d === 1 ? 0.5 : 0)) % 1;
      const forward = track(legTime, 1) * jog * (1 + 0.15 * fast);
      const lift = max(0, track(legTime, 2)) * jog + height;
      const pitch = track(legTime, 3) * jog - 0.25 * cheer * d;
      const width = 82 - jog * 10;
      const fx = d * width * cos(footYaw) + forward * sin(footYaw) + d * slow * 10;
      const fz = forward * cos(footYaw) - d * width * sin(footYaw);
      const fy = lift + 0.025 * (100 - fz);
      const ankle = plant(
        boot,
        fx,
        fy,
        fz,
        footYaw + d * (0.34 - 0.13 * jog),
        pitch,
        d * (-0.035 * jog - 0.15 * cheer)
      );
      const socket = hip.clone().applyMatrix4(body.matrix);
      const legKnee = socket.clone().lerp(ankle, 0.52);
      const bend = clamp((118 - socket.distanceTo(ankle)) * 0.8 + 18, 14, 78);
      legKnee.x += sin(footYaw) * bend + d * 16;
      legKnee.z += cos(footYaw) * bend;
      legKnee.y += bend * 0.23;
      leg(socket, legKnee, ankle);
      contact.position.set(fx, 1 + 0.025 * (100 - fz), fz - 24);
      contact.material.opacity = 0.74 * exp(-lift * 0.031);
      contact.scale.set(1 + 0.002 * lift, 1 + 0.004 * lift, 1);
      const a = shoulder.clone().applyMatrix4(body.matrix);
      const pump = -forward / 110;
      const point = d < 0 ? showGame : 0;
      const left = d === -1;
      const greet = left ? grin : 0;
      const open = slow * glance * (left ? 1 : 0.15) + slow * talk * (left ? 0.84 : 0.34);
      const gesture = clamp(greet + open * 0.84 + watch * 0.6 + cheer);
      // Swing the opposite hand forward and tuck the trailing elbow.
      const drive = (70 + 20 * fast) * pump;
      const handX = d * (192 + sin(t * 3.3 + d) * 6 * slow + 16 * point * slow + 21 * watch);
      const stretch = d * (182 - 16 * abs(pump));
      const runningX = stretch * mix(1, cos(heading), fast) + sin(heading) * drive;
      const runningZ = 32 + drive * cos(heading) - mix(d * 66, stretch, fast) * sin(heading);
      const runningY = -82 + 55 * pump + 27 * abs(pump) + 7 * stepBob;
      const standingY =
        -142 + open * (34 + 13 * sin(t * 3.35)) + point * (61 + 12 * sin(t * 4.2)) + 6 * breath;
      const origin = v(
        mix(handX, runningX, jog),
        heightPose + mix(standingY, runningY, jog),
        mix(37 + 38 * open - d * 43 * sin(heading), runningZ, jog)
      );
      const upHand = clamp(max(greet, startled, cheer) * 1.25);
      origin.lerp(
        v(d * (202 + 8 * cheer) + sway, heightPose + 34 + 15 * sin(8 * waveAge), 49),
        upHand
      );
      origin.y += watch * 22;
      const elbow = a.clone().lerp(origin, 0.56);
      elbow.x += d * (33 + 16 * slow) * cos(heading) - sin(heading) * jog * 68;
      elbow.y += 23 - 65 * gesture - 102 * jog - 33 * upHand;
      elbow.z -= (35 + 35 * jog) * cos(heading) + d * 33 * sin(heading);
      hand.wrist.position.copy(origin);
      const hold = mix(
        2.78 - 1.06 * clamp(open) - 0.35 * point - 0.59 * watch,
        2.79 - 0.93 * pump,
        jog
      );
      const wristAngle = mix(
        hold,
        0.55 + (grin > 0.05 ? 0.54 * sin((waveAge - 0.08) * 13) * grin : 0.19 * sin(t * 12)),
        upHand
      );
      hand.wrist.rotation.set(
        -0.45 * jog - 0.18 * slow,
        0.08 * d + heading * 0.35,
        -d * wristAngle,
        'YXZ'
      );
      // Follow the elbow through a stride while keeping the wrist relaxed.
      const aim = origin.clone().sub(elbow).normalize();
      aim.y -= 0.16;
      const axis = up.clone().applyQuaternion(hand.wrist.quaternion);
      const bendWrist = new T.Quaternion().setFromUnitVectors(axis, aim.normalize());
      hand.wrist.quaternion.premultiply(
        new T.Quaternion().slerp(bendWrist, (0.59 + 0.31 * fast) * jog * (1 - upHand))
      );
      hand.palm.rotation.y = d * (0.25 + 0.1 * gesture) + point * 0.32;
      hand.grip(clamp(0.74 + 0.22 * jog - 0.74 * gesture - 0.95 * upHand));
      arm(a, elbow, origin);
    }
    shadow.style.left = (cx + xTravel) / 14.4 - 15 + '%';
    shadow.style.opacity = String(0.55 - 0.15 * stepBob * jog - height * 0.003);
    if (!running) chip.classList.remove('fast');
    const mode = running
      ? 'sprint'
      : watch > 0.35
        ? 'look'
        : cheer > 0.1
          ? 'jump'
          : grin > 0.14
            ? 'wave'
            : guide || talk > 0.33
              ? 'talk'
              : jog > 0.42
                ? 'run'
                : 'rest';
    if (hit.dataset.pose !== mode) hit.dataset.pose = mode;
  }
  return {
    step,
    chip,
    set visible(on) {
      root.visible = on;
      if (!on) {
        shadow.style.removeProperty('left');
        shadow.style.removeProperty('opacity');
        start = -100;
        chip.classList.remove('fast');
      }
    },
    get fast() {
      return jog > 0.03 || time - start < 3 || talk > 0.05 || grin > 0.02 || watch > 0.02;
    },
  };
}

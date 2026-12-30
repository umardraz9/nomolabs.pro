import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const { sin, cos, PI, max, min, sqrt, pow, abs, sign } = Math,
  TAU = 2 * PI;
const white = 0xfff5e9;
const pearl = new T.SphereGeometry(1, 24, 16);
const v = (x, y, z) => new T.Vector3(x, y, z);
const color = (c) => new T.Color(c);
function plastic(c, r = 0.34, sh = 0.35, m = 0.06) {
  return new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: sh });
}
const basic = (c) => new T.MeshBasicMaterial({ color: c });
const grape = plastic(0x6f23d7, 0.29, 0.36),
  lavender = plastic(0x9754fd, 0.29),
  edge = plastic(0x440c98, 0.35),
  seam = plastic(0x38156c, 0.38),
  lip = plastic(0x240f40, 0.27, 0.23),
  rubber = plastic(0x261927, 0.46, 0.14),
  joystick = plastic(0x251926, 0.27, 0.19),
  deep = plastic(0x120b1b, 0.4, 0.08),
  orange = plastic(0xff5905, 0.23, 0.43),
  scarlet = plastic(0xe7310c, 0.25),
  tangerine = plastic(0xff6304, 0.32),
  auburn = plastic(0x9c220b, 0.42),
  sun = plastic(0xff8b13, 0.26),
  coral = plastic(0xf73c05, 0.47, 0.26),
  cream = plastic(0xffeadd, 0.45, 0.27),
  pad = plastic(0xfff0e7, 0.55, 0.25),
  stitch = plastic(0xfffbf0, 0.41, 0.26),
  edgeLeather = plastic(0xd4a997, 0.48),
  sole = plastic(0xffebd7, 0.43),
  tread = plastic(0xdca998, 0.6),
  silver = plastic(0xbeb2bc, 0.25, 0.75, 0.72),
  glow = basic(0xfff9e7);
for (const mat of [cream, pad, stitch, sole, edgeLeather]) mat.color.multiplyScalar(0.59);
tread.color.multiplyScalar(0.42);
for (const mat of [orange, scarlet, coral, grape, lavender, tangerine])
  mat.color.multiplyScalar(0.84);
const glass = plastic(0xffffff, 0.19, 0.09, 0.18);
glass.map = decalTexture((c, w, h) => {
  const g = c.createLinearGradient(0, 0, w * 0.3, h);
  g.addColorStop(0, '#21172a');
  g.addColorStop(0.55, '#0d080d');
  g.addColorStop(1, '#21151a');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const shine = c.createLinearGradient(0, 0, w * 0.09, h * 0.47);
  shine.addColorStop(0, '#ffe9ff50');
  shine.addColorStop(0.88, '#f8dfff00');
  c.fillStyle = shine;
  c.beginPath();
  c.roundRect(14, 18, w - 28, h - 38, 76);
  c.fill();
});
function add(par, obj, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z);
  par.add(obj);
  return obj;
}
const node = (par, ...where) => add(par, new T.Group(), ...where);
const mesh = (par, geometry, mat, ...where) => add(par, new T.Mesh(geometry, mat), ...where);
function ball(par, mat, x, y, z, a, b = a, c = a) {
  const item = mesh(par, pearl, mat, x, y, z);
  item.scale.set(a, b, c);
  return item;
}
function box(par, mat, x, y, z, w, h, d, r = 3) {
  return mesh(par, new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z);
}
function line(par, mat, path, r, n = 16, closed = false) {
  const curve = new T.CatmullRomCurve3(
    path.map((t) => v(...t)),
    closed
  );
  const item = mesh(par, new T.TubeGeometry(curve, n, r, 8, closed), mat);
  if (!closed) {
    ball(par, mat, ...path[0], r);
    ball(par, mat, ...path.at(-1), r);
  }
  return item;
}
// Merge stationary details in each part of the toy, leaving the joints free.
function fuse(parent) {
  const groups = new Map();
  for (const m of [...parent.children]) {
    if (!m.isMesh || m.material.transparent) continue;
    m.updateMatrix();
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geo.applyMatrix4(m.matrix);
    parent.remove(m);
    if (!groups.has(m.material)) groups.set(m.material, []);
    groups.get(m.material).push(geo);
  }
  for (const [mat, parts] of groups) {
    mesh(parent, parts.length === 1 ? parts[0] : mergeGeometries(parts), mat);
  }
}
function loops(pts) {
  const width = pts[0].length,
    ids = [],
    positions = pts.flat(2);
  for (let j = 0; j < pts.length - 1; j++)
    for (let i = 0; i < width; i++) {
      const a = j * width + i,
        b = j * width + ((i + 1) % width);
      ids.push(a, b, a + width, a + width, b, b + width);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setIndex(ids);
  g.computeVertexNormals();
  const uv = new Float32Array((positions.length / 3) * 2);
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return g;
}
// Rounded rectangular mould with distinct corner and lip radii.
function slab(par, mat, x, y, z, w, h, d, r, b) {
  const rings = [];
  function slice(size, depth) {
    const points = [];
    for (let j = 0; j < 4; j++) {
      const cx = (j === 0 || j === 3 ? 1 : -1) * (w / 2 - r),
        cy = (j < 2 ? 1 : -1) * (h / 2 - r);
      for (let i = 0; i <= 10; i++) {
        const a = ((j + i / 10) * PI) / 2;
        points.push([cx + size * cos(a), cy + size * sin(a), depth]);
      }
    }
    rings.push(points);
  }
  b = min(r - 0.2, b, d * 0.49);
  for (let j = -1; j <= 1; j += 2) {
    for (let i = 0; i <= 6; i++) {
      const a = ((j < 0 ? 6 - i : i) * PI) / 12;
      slice(r - b + b * cos(a), j * (d / 2 - b + b * sin(a)));
    }
  }
  rings.unshift(rings[0].map(() => [0, 0, -d / 2]));
  rings.push(rings.at(-1).map(() => [0, 0, d / 2]));
  const geo = loops(rings),
    attr = geo.attributes;
  for (let i = 0; i < attr.position.count; i++)
    attr.uv.setXY(i, attr.position.getX(i) / w + 0.5, attr.position.getY(i) / h + 0.5);
  return mesh(par, geo, mat, x, y, z);
}
function disk(par, mat, x, y, z, r, h, b = 2) {
  return slab(par, mat, x, y, z, r * 2, r * 2, h, r - 0.01, b);
}
function decalTexture(draw, w = 512, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function gradient(map0, map1, high) {
  return decalTexture((c, w, h) => {
    const g = c.createLinearGradient(0, 0, w * 0.25, h);
    g.addColorStop(0, map0);
    g.addColorStop(0.54, map1);
    g.addColorStop(1, high);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}
const skin = plastic(0xffffff, 0.29, 0.29, 0.05);
skin.color.multiplyScalar(0.81);
skin.map = decalTexture((c, w, h) => {
  const g = c.createLinearGradient(0, 0, w * 0.5, h);
  g.addColorStop(0, '#9553ff');
  g.addColorStop(0.43, '#7326e7');
  g.addColorStop(0.91, '#5c1dc0');
  g.addColorStop(1, '#4b139e');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.scale(w / 254, h / 279);
  c.translate(127, 139.5);
  c.shadowBlur = 16;
  c.shadowColor = '#210547';
  c.fillStyle = '#3f117c';
  c.shadowOffsetY = 6;
  function cut(x, y, w, h, r) {
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, r);
    c.fill();
  }
  cut(0, -42, 194, 135, 27);
  cut(-67, 66, 65, 21, 3);
  cut(-67, 66, 21, 65, 3);
  for (const [x, y] of [
    [26, 73],
    [72, 54],
  ])
    cut(x, y, 37, 37, 18);
  for (let j = 0; j < 4; j++) cut(-24 + j * 13, 107, 6, 19, 3);
});
const silk = plastic(0xffffff, 0.56, 0.26);
silk.color.multiplyScalar(0.57);
silk.map = gradient('#fff3de', '#fff2e9', '#d1aa99');
const haloMap = decalTexture((c) => {
  const g = c.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, '#ffffff9a');
  g.addColorStop(0.64, '#ffffff26');
  g.addColorStop(1, '#ffffff00');
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 512);
}, 512);
function halo(par, x, y, z, w, h, hot = 0xff9b2a, opacity = 0.35) {
  const m = new T.MeshBasicMaterial({
    map: haloMap,
    color: hot,
    opacity,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const item = mesh(par, new T.PlaneGeometry(w, h), m, x, y, z);
  item.renderOrder = -7;
  return item;
}
function buttonDeck(body) {
  slab(body, edge, 0, 0, -29, 255, 280, 47, 43, 18);
  slab(body, seam, 0, 0, -13, 257, 279, 11, 44, 5);
  slab(body, grape, 0, 0, -8, 257, 281, 13, 44, 6);
  slab(body, skin, 0, 0, 19, 258, 282, 62, 44, 20);
  // Lip around the smoked glass.
  slab(body, lavender, 0, 43, 49, 206, 146, 5, 32, 2);
  slab(body, seam, 0, 43, 51, 202, 142, 7, 31, 3);
  slab(body, lip, 0, 43, 54, 196, 136, 7, 29, 3);
  slab(body, glass, 0, 43, 57, 190, 130, 8, 26, 3.8);
  for (const [x, y] of [
    [-99, 113],
    [99, 113],
    [-99, -112],
    [99, -112],
  ]) {
    disk(body, seam, x, y, 51, 9, 4, 1.6);
    disk(body, silver, x, y, 53, 6.2, 4, 1.9);
    for (const a of [PI * 0.08, PI * 0.58])
      box(body, deep, x, y, 55.4, 8.5, 2, 1.4, 0.55).rotation.z = a;
  }
  const shape = new T.Shape(),
    r = 2;
  const outline = [
    [-9, 30],
    [-9, 9],
    [-30, 9],
    [-30, -9],
    [-9, -9],
    [-9, -30],
    [9, -30],
    [9, -9],
    [30, -9],
    [30, 9],
    [9, 9],
    [9, 30],
  ];
  outline.forEach(([a, b], j) => (j ? shape.lineTo(a, b) : shape.moveTo(a, b)));
  shape.closePath();
  mesh(
    body,
    new T.ExtrudeGeometry(shape, { depth: 9, bevelSize: r, bevelThickness: 3.7, bevelSegments: 5 }),
    joystick,
    -67,
    -66,
    54
  );
  for (const [x, y] of [
    [26, -73],
    [72, -54],
  ]) {
    disk(body, deep, x, y, 51, 21, 5, 2);
    disk(body, scarlet, x, y, 55, 19.9, 12, 3);
    disk(body, orange, x, y, 60, 19.4, 13, 6);
  }
  for (let j = 0; j < 4; j++) {
    const x = -24 + j * 13;
    slab(body, lavender, x, -107, 50, 7.6, 20, 2, 3.7, 0.8);
    slab(body, deep, x, -106, 51, 6.3, 18.6, 2, 3.1, 0.7);
  }
}
function face(body) {
  const screen = node(body, 0, 43, 62);
  const eyes = [];
  for (const d of [-1, 1]) {
    const e = node(screen, 35 * d, 12, 0);
    slab(e, glow, 0, 0, 0, 18.6, 43, 2, 9.28, 0.87);
    halo(e, 0, 0, 0.1, 49, 84, 0xffad53, 0.23);
    eyes.push(e);
  }
  const mouth = node(screen, 0, -25, 0.5);
  const shape = new T.Shape();
  shape.moveTo(-23, 11);
  shape.bezierCurveTo(-24, 14, -17, 11, 0, 11);
  shape.bezierCurveTo(19, 11, 24, 14, 23, 10);
  shape.bezierCurveTo(21, -20, -20, -20, -23, 11);
  mesh(mouth, new T.ShapeGeometry(shape, 16), glow);
  halo(mouth, 0, 1, -0.05, 84, 54, 0xffa849, 0.24);
  const gasp = ball(screen, glow, 0, -23, 1, 9, 11, 2);
  gasp.visible = false;
  return { screen, eyes, mouth, gasp };
}
function cans(body) {
  const band = node(body);
  // Curved headband with an upper leather skin, cushion and two fine seams.
  function arc(mat, rx, ry, w, d, z = 0, from = 0.25, to = PI - 0.25) {
    const pts = [];
    for (let j = 0; j <= 52; j++) {
      const q = [],
        a = from + ((to - from) * j) / 52;
      for (let k = 0; k < 32; k++) {
        const u = (k / 32) * TAU;
        const round = Math.sign(cos(u)) * abs(cos(u)) ** 0.65;
        q.push([
          (rx + w * round) * cos(a),
          45 + (ry + w * round) * sin(a),
          z + d * Math.sign(sin(u)) * abs(sin(u)) ** 0.65,
        ]);
      }
      pts.push(q.reverse());
    }
    mesh(band, loops(pts), mat);
  }
  arc(silver, 137, 148, 4, 14, -3, 0.04, 0.45);
  arc(silver, 137, 148, 4, 14, -3, PI - 0.45, PI - 0.04);
  arc(edgeLeather, 139, 150, 12, 24, -2, 0.44, PI - 0.44);
  arc(pad, 139, 145, 16.5, 24.5, -2, 0.5, PI - 0.5);
  arc(silk, 140, 159, 7.3, 25, -2, 0.52, PI - 0.52);
  arc(cream, 140, 159, 2, 1.7, 23, 0.54, PI - 0.54);
  for (const d of [-1, 1]) {
    box(band, scarlet, d * 125, 111, -1, 29, 43, 57, 7).rotation.z = d * 0.45;
    box(band, silver, d * 136, 86, 0, 15, 29, 28, 5).rotation.z = d * 0.26;
    box(band, scarlet, d * 138, 77, 0, 23, 20, 33, 5).rotation.z = d * 0.12;
    const cup = node(body, d * 126, 19, 0);
    cup.rotation.y = (d * PI) / 2;
    cup.rotation.z = 0.03 * d;
    const layer = (mat, z, w, h, b) => {
      const part = disk(cup, mat, 0, 0, z, w, h, b);
      part.scale.y = 1.22;
      return part;
    };
    layer(edgeLeather, 1, 53, 14, 5);
    layer(cream, 15, 54, 35, 16.5);
    layer(edgeLeather, 23, 54.1, 1, 0.42);
    layer(stitch, 24, 54, 1, 0.43);
    layer(scarlet, 35, 54.3, 15, 7);
    layer(auburn, 42, 48, 5, 2);
    layer(orange, 46, 46, 13, 6.3);
    layer(tangerine, 51, 39.5, 9, 4);
    box(cup, scarlet, 0, 62, 28, 23, 27, 17, 6);
    fuse(cup);
  }
  fuse(band);
}

function shoe(par, side) {
  const boot = node(par);
  const rounded = (n, p = 0.86) => sign(n) * abs(n) ** p;
  function ring(y, w, len, z, tilt = 0, curve = 0) {
    const row = [];
    for (let j = 0; j < 52; j++) {
      const a = (j * TAU) / 52,
        f = rounded(cos(a)),
        s = rounded(sin(a));
      row.push([w * s * (1 + f * 0.115), y - tilt * f + curve * max(f, 0) ** 3, z + len * f]);
    }
    return row;
  }
  function layer(mat, profile) {
    const rings = profile.map((q) => ring(...q)),
      bot = profile[0],
      top = profile.at(-1);
    rings.unshift(ring(bot[0], 0.01, 0.01, bot[3]));
    rings.push(ring(top[0], 0.01, 0.01, top[3]));
    return mesh(boot, loops(rings), mat);
  }
  layer(tread, [
    [1, 51, 76, 9, 0, 6],
    [2, 55, 81, 9, 0, 7],
    [7, 57, 82, 9, 0, 7],
    [12, 57, 82, 9, 0, 7],
  ]);
  layer(sole, [
    [5, 54, 78, 9, 0, 6],
    [7, 58, 83, 9, 0, 7],
    [11, 59, 84, 9, 0, 7],
    [22, 59, 84, 9, 0, 7],
    [26, 58, 83, 9, 0, 7],
    [27, 54, 79, 9, 0, 6],
  ]);
  layer(cream, [
    [20, 58, 83, 9, 0, 7],
    [21, 59.15, 84.15, 9, 0, 7],
    [22, 59, 84, 9, 0, 7],
  ]);
  layer(coral, [
    [23, 55, 80, 9, 0, 6],
    [30, 56, 81, 9, 0, 5],
    [45, 55, 78, 8, 7, 3],
    [57, 52, 73, 5, 12],
    [64, 49, 66, 2, 14],
    [70, 46, 56, -5, 14],
    [80, 43, 44, -17, 8],
    [88, 38, 35, -23, 3],
    [90, 32, 29, -23],
  ]);
  layer(tangerine, [
    [25, 55, 79, 9, 0, 6],
    [30, 56.5, 81.5, 9, 0, 5],
    [43, 55.3, 79, 8, 6, 2],
    [57, 52.5, 74, 5, 12],
    [62, 51, 71, 3, 14],
  ]);
  // Curled toes and stitched leather caps.
  line(
    boot,
    orange,
    [
      [-53, 30, 42],
      [-46, 43, 48],
      [-29, 51, 54],
      [0, 56, 56],
      [29, 51, 54],
      [46, 43, 48],
      [53, 30, 42],
    ],
    1.65,
    30
  );
  ball(boot, scarlet, 0, 79, -27, 48.5, 16.5, 46);
  ball(boot, orange, 0, 81, -27, 48, 14, 46);
  ball(boot, auburn, 0, 91, -27, 34, 6, 32);
  ball(boot, rubber, 0, 92, -27, 24, 6, 24);
  const tongue = ball(boot, scarlet, 0, 73, 20, 32, 16, 41);
  tongue.rotation.x = 0.53;
  for (const d of [-1, 1]) {
    const l = [
      [32 * d, 52, 47],
      [34 * d, 63, 30],
      [30 * d, 74, 11],
      [27 * d, 84, -3],
    ];
    line(boot, tangerine, l, 8);
    line(
      boot,
      scarlet,
      l.map(([x, y, z]) => [x * 1.4, y - 13, z + 2]),
      2.2
    );
    for (let j = 0; j < 3; j++) {
      const [x, y, z] = l[j];
      ball(boot, silver, x, y + 6, z + 4, 6, 5, 6);
      ball(boot, auburn, x, y + 8, z + 5, 4.6, 4, 5);
    }
  }
  for (let j = 0; j < 3; j++) {
    const z = 52 - j * 17,
      y = 57 + j * 11,
      r = j === 1 ? 34 : 31;
    line(
      boot,
      cream,
      [
        [-r, y + 2, z],
        [-20, y + 11, z + 2],
        [0, y + 14, z + 1],
        [20, y + 10, z],
        [r, y + 2, z - 2],
      ],
      4.45,
      16
    );
  }
  for (const d of [-1, 1]) {
    line(
      boot,
      stitch,
      [
        [d * 4, 89, 21],
        [d * 16, 102, 13],
        [d * 29, 103, 10],
        [d * 35, 97, 14],
        [d * 29, 91, 20],
        [d * 14, 89, 24],
        [d * 3, 90, 23],
      ],
      3.5,
      24
    );
    line(
      boot,
      cream,
      [
        [d * 5, 90, 26],
        [d * 16, 90, 33],
        [d * 22, 79, 45],
        [d * 23, 73, 53],
      ],
      3.4
    );
  }
  ball(boot, stitch, 0, 91, 22, 10, 8, 9);
  // Sole detail is visible when the toe lifts.
  for (let j = 0; j < 9; j++) {
    const z = -52 + j * 15.8;
    const w = 42 * sqrt(1 - ((z - 6) / 84) ** 2) * (1 + (z - 9) * 0.0015);
    const h = 1 + 6 * max(0, (z - 9) / 76) ** 3;
    line(
      boot,
      edgeLeather,
      [
        [-w, h, z],
        [0, h - 0.5, z - 5],
        [w, h, z],
      ],
      2.1,
      9
    );
  }
  box(boot, scarlet, 0, 68, -67, 21, 45, 11, 4);
  fuse(boot);
  return boot;
}
// Dynamic swept tubes keep the cross-section round as the elbow or knee flexes.
function hose(par, radius, mat) {
  const N = 16,
    M = 12,
    ids = [],
    geo = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array((N + 1) * M * 3), 3).setUsage(
    T.DynamicDrawUsage
  );
  const normals = new T.BufferAttribute(new Float32Array((N + 1) * M * 3), 3).setUsage(
    T.DynamicDrawUsage
  );
  for (let j = 0; j < N; j++)
    for (let k = 0; k < M; k++) {
      const a = j * M + k,
        b = j * M + ((k + 1) % M);
      ids.push(a, b, a + M, b, b + M, a + M);
    }
  geo.setAttribute('position', positions);
  geo.setAttribute('normal', normals);
  geo.setIndex(ids);
  const tube = mesh(par, geo, mat);
  tube.frustumCulled = false;
  const mid = v(),
    tangent = v(),
    axis = v(),
    other = v(),
    curve = new T.QuadraticBezierCurve3();
  return (a, b, c) => {
    curve.v0.copy(a);
    curve.v1.copy(b);
    curve.v2.copy(c);
    axis.set(0, 0, 1);
    for (let j = 0; j <= N; j++) {
      const u = j / N;
      curve.getPoint(u, mid);
      curve.getTangent(u, tangent);
      if (abs(tangent.dot(axis)) > 0.985) axis.set(0, 1, 0);
      other.crossVectors(tangent, axis).normalize();
      axis.crossVectors(other, tangent).normalize();
      const r = radius * (1 - 0.055 * sin(PI * u));
      for (let k = 0; k < M; k++) {
        const f = cos((k * TAU) / M),
          g = sin((k * TAU) / M);
        const x = f * axis.x + g * other.x,
          y = f * axis.y + g * other.y,
          z = f * axis.z + g * other.z;
        positions.setXYZ(j * M + k, mid.x + r * x, mid.y + r * y, mid.z + r * z);
        normals.setXYZ(j * M + k, x, y, z);
      }
    }
    positions.needsUpdate = normals.needsUpdate = true;
  };
}
function glove(par, d) {
  const wrist = node(par),
    palm = node(wrist, 0, 26, 0),
    digits = [];
  // Four rounded fingers, a separately posed thumb, and an ivory cuff.
  ball(palm, pad, 0, 8, 0, 34, 32, 22);
  ball(palm, cream, d * 18, 5, 9, 14, 19, 12);
  for (let j = 0; j < 4; j++) {
    const finger = node(palm, (j - 1.5) * 14 * d, 21, 1);
    const size = [15, 19, 17, 12][j];
    ball(finger, pad, 0, size - 4, 0, 10.5, size + 3, 11);
    const tip = node(finger, 0, 2 * size - 6, 0);
    ball(tip, pad, 0, 3, 0, 10, 11.5, 10.7);
    digits.push({ finger, tip });
  }
  const thumb = node(palm, 24 * d, 2, 6);
  ball(thumb, pad, 0, 13, 0, 12.5, 23, 13);
  const cuff = disk(wrist, cream, 0, 0, 0, 31, 23, 8);
  const hem = disk(wrist, edgeLeather, 0, -6.6, 0, 30, 12, 5);
  for (const part of [cuff, hem]) {
    part.rotation.x = -PI / 2;
    part.scale.y = 0.83;
  }
  fuse(palm);
  return {
    wrist,
    palm,
    grip(curl) {
      for (const [j, { finger, tip }] of digits.entries()) {
        finger.rotation.order = 'ZXY';
        finger.rotation.z = -(j - 1.5) * d * (0.235 - 0.171 * curl);
        finger.rotation.x = 0.07 + curl * 1.28;
        tip.rotation.x = curl * 1.37;
      }
      thumb.rotation.z = d * (-1.12 + 0.84 * curl);
      thumb.rotation.x = 0.26 + curl * 1.13;
      palm.scale.set(1 + 0.04 * curl, 1 - 0.11 * curl, 1 + 0.065 * curl);
    },
  };
}
export function character(scene) {
  const root = node(scene, 0, 0, -620),
    body = node(root);
  buttonDeck(body);
  cans(body);
  const features = face(body);
  fuse(body);
  const limbs = [];
  for (const d of [-1, 1]) {
    const boot = shoe(root, d),
      hand = glove(root, -d);
    const arm = hose(root, 13, rubber),
      leg = hose(root, 17, rubber);
    const shadow = mesh(
      root,
      new T.PlaneGeometry(252, 46),
      new T.MeshBasicMaterial({
        map: haloMap,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        color: 0x48117c,
      })
    );
    shadow.renderOrder = -20;
    const hip = v(d * 62, -122, 0),
      shoulder = v(d * 112, -58, 2);
    limbs.push({ d, boot, hand, arm, leg, hip, shoulder, shadow });
  }
  return { root, body, limbs, ...features };
}

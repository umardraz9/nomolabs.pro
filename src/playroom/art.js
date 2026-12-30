import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
const pi = Math.PI,
  tau = pi * 2,
  { sin, cos, pow, abs, sqrt } = Math;
const sphere = new T.SphereGeometry(1, 48, 32);
const plane = new T.PlaneGeometry(1, 1);
function add(parent, obj, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
function group(parent, ...xyz) {
  return add(parent, new T.Group(), ...xyz);
}
function mesh(parent, geo, m, ...xyz) {
  return add(parent, new T.Mesh(geo, m), ...xyz);
}
function ball(parent, m, x, y, z, a, b = a, c = a) {
  const q = mesh(parent, sphere, m, x, y, z);
  q.scale.set(a, b, c);
  return q;
}
function tube(parent, m, path, radius) {
  const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
  const t = mesh(parent, new T.TubeGeometry(curve, 24, radius, 12, false), m);
  ball(parent, m, ...path[0], radius);
  ball(parent, m, ...path.at(-1), radius);
  return t;
}
const plastic = (color, roughness = 0.3, metalness = 0.03) =>
  new T.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: 0.5,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.58,
  });
const flat = (color) => new T.MeshBasicMaterial({ color });
const gold = plastic(0xffad0c, 0.25, 0.38),
  pink = plastic(0xff235d, 0.22, 0.17),
  ivory = plastic(0xfff3e7),
  black = plastic(0x1c0c27, 0.22, 0.1),
  ink = plastic(0x180e24, 0.3, 0.12),
  milk = flat(0xfff9da);
ink.envMapIntensity = 0.28;
ink.clearcoat = 0.17;
ink.roughness = 0.38;
black.envMapIntensity = 0.33;
black.clearcoat = 0.22;
const palettes = [
  [0x0bdcbe, 0x008f9d, 0x9dfff5, 0xff9c17],
  [0xffa51a, 0xed4b15, 0xffdc64, 0xfb3a53],
];
const materials = palettes.map((a) => a.map((c) => plastic(c)));
export function studio(renderer) {
  renderer.setClearColor(0, 0);
  const s = new T.Scene();
  const cam = new T.OrthographicCamera(320, 1440, 720, 0, 1, 2300);
  cam.position.z = 1000;
  const env = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer);
  s.environment = pmrem.fromScene(env, 0.037).texture;
  pmrem.dispose();
  env.dispose();
  s.add(new T.HemisphereLight(0xfff7ff, 0xf3aeff, 1.04));
  add(s, new T.DirectionalLight(0xffefdf, 1.52), -3, 5, 4);
  add(s, new T.DirectionalLight(0xbba6ff, 0.86), 4, 1, 1);
  add(s, new T.DirectionalLight(0xffedd9, 2.45), -0.5, 4, -4);
  return { s, cam };
}
function spriteTexture(type) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  const rad = g.createRadialGradient(0, 0, 0, 0, 0, 128);
  if (type === 'glint') {
    rad.addColorStop(0, '#fff');
    rad.addColorStop(0.2, '#fffff9');
    rad.addColorStop(1, '#fff9');
    g.fillStyle = rad;
    g.beginPath();
    g.moveTo(-127, 0);
    for (let j = 0; j < 4; j++) {
      g.quadraticCurveTo(-3, -3, 0, -127);
      g.rotate(pi / 2);
    }
    g.fill();
  } else {
    rad.addColorStop(0, '#fff');
    rad.addColorStop(0.34, '#fff9');
    rad.addColorStop(0.7, '#fff2');
    rad.addColorStop(1, '#fff0');
    g.fillStyle = rad;
    g.fillRect(-128, -128, 256, 256);
  }
  return new T.CanvasTexture(c);
}
const starMap = spriteTexture('glint'),
  blur = spriteTexture('blur');
function shine(parent, x, y, z, w, h, c, opacity = 1, sparkle = false, order = 3) {
  const a = mesh(
    parent,
    plane,
    new T.MeshBasicMaterial({
      map: sparkle ? starMap : blur,
      color: c,
      transparent: true,
      depthWrite: false,
      opacity,
    }),
    x,
    y,
    z
  );
  a.renderOrder = order;
  a.scale.set(w, h, 1);
  return a;
}
function jewel(i) {
  const N = 112,
    M = 40,
    verts = [],
    ix = [];
  for (let k = 0; k <= M; k++) {
    const a = (pi * k) / M,
      r = sin(a),
      z = cos(a);
    for (let j = 0; j < N; j++) {
      const u = (tau * j) / N;
      let x, y;
      if (i === 0) {
        const d = 0.61 + 0.39 * pow(abs(cos(2 * u)), 5);
        x = cos(u) * d * 32;
        y = sin(u) * d * 34;
      } else {
        x = 32 * pow(sin(u), 3);
        y = 2 * (13 * cos(u) - 5 * cos(2 * u) - 2 * cos(3 * u) - cos(4 * u)) + 5;
      }
      const d = k * N + j,
        b = k * N + ((j + 1) % N);
      verts.push(x * r, y * r, z * (i ? 15 : 12));
      if (k < M) ix.push(d, d + N, b, b, d + N, b + N);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setIndex(i ? ix.reverse() : ix);
  geo.computeVertexNormals();
  return geo;
}
function glass(isFront, i) {
  const tint = i ? [1, 0.49, 0.05] : [0.01, 0.9, 0.82],
    edge = i ? [0.99, 0.22, 0.03] : [0.03, 0.43, 0.71];
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: isFront ? T.FrontSide : T.BackSide,
    uniforms: {
      tint: { value: tint },
      edge: { value: edge },
      front: { value: isFront },
      opacity: { value: 1 },
    },
    vertexShader: `
 varying vec3 N;
 varying vec3 P;
 void main(){N=normalMatrix*normal;P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 varying vec3 N;varying vec3 P;
 uniform vec3 tint,edge;uniform bool front;uniform float opacity;
 float sq(float f){return f*f;}
 float oval(vec2 p,vec2 center,vec2 size,float angle,float width){
  vec2 d=p-center;d=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*d;
  return 1.-smoothstep(1.-width,1.+width,length(d/size));
 }
 void main(){
  vec3 n=normalize(N);vec2 p=P.xy;
  float z=abs(n.z);float f=1.-z;float h=p.y;
  vec3 ice=vec3(.99,1.,1.);
  float rim=pow(f,1.8);
  vec3 col=mix(tint,edge,smoothstep(.08,.9,f));
  float a=1.;
  if(!front){
   col=mix(col,vec3(1.,.97,.84),.6*pow(z,2.8)+.13*(1.+h));
   col=mix(col,edge,.52*smoothstep(.15,.91,-h));
   col+=.28*exp(-sq((h+.62+.27*sq(p.x))/.16));
   a=.8+.16*f;
  }else{
   a=.06+.99*pow(f,1.25)+.11*smoothstep(.0,.79,h);
   col=mix(col,ice,.82*smoothstep(.77,.98,f));
   float thin=.7*exp(-sq((z-.25)/.085));
   float bounce=.88*exp(-sq((z-.42)/.14))*smoothstep(.15,1.,-p.y);
   float fresnel=1.18*exp(-sq((z-.32)/.15))*smoothstep(-.2,.79,h-.15*p.x);
   float soft=oval(p,vec2(-.32,.58),vec2(.46,.28),-.65,.52)*.54;
   float hi=oval(p,vec2(-.42,.56),vec2(.097,.234),.59,.15);
   hi+=oval(p,vec2(-.601,.26),vec2(.054,.069),.33,.14)*.95;
   hi+=oval(p,vec2(.70,-.25),vec2(.04,.16),-.19,.55)*.68;
   hi+=oval(p,vec2(.58,.40),vec2(.056,.23),-.44,.37)*.55;
   float low=oval(p,vec2(-.27,-.76),vec2(.36,.06),.24,.9)*.8;
   float upper=1.-smoothstep(.055,.18,abs(h-.57+.34*sq(p.x-.5)));
   float l=clamp(hi+thin+bounce+fresnel+soft+low+.065*upper,0.,1.);
   col=mix(col,ice,smoothstep(.0,.99,l));a=clamp(a+l,0.,1.);
  }
  gl_FragColor=vec4(col,a*opacity);
 }`,
  });
}
function makeEgg(root, i) {
  const egg = group(root, 0, 74, 0);
  const pieces = [];
  for (const sign of [-1, 1]) {
    const part = group(egg);
    const geo = new T.SphereGeometry(1, 88, 40, 0, tau, sign === 1 ? 0 : pi / 2, pi / 2);
    const pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const y = pos.getY(j);
      pos.setXYZ(j, pos.getX(j) * (1 - y * 0.145), y, pos.getZ(j) * (1 - y * 0.145));
    }
    geo.computeVertexNormals();
    for (const front of [false, true]) {
      const q = mesh(part, geo, glass(front, i));
      q.scale.set(61, 75, 61);
      q.renderOrder = front ? 5 : 1;
    }
    pieces.push(part);
  }
  const glow = shine(egg, 0, 0, -44, 113, 122, 0xfffeed, 0.72, false, 2);
  const inside = group(egg);
  const gem = mesh(inside, jewel(i), i ? pink : gold);
  gem.rotation.set(0.1, -0.2, i ? -0.16 : 0.14);
  const flares = [
    [-51, 34, 28],
    [43, -41, 17],
    [23, 28, 10],
    [-28, -28, 11],
    [43, 8, 6],
    [-10, 44, 6],
    [-39, -7, 5],
    [50, 52, 14],
    [-12, -48, 5],
  ].map(([x, y, d]) => {
    return shine(inside, x, y, 68, d, d, 0xffffea, 1, true, 7);
  });
  return { egg, gem, inside, glow, pieces, flares };
}
function makePal(root, i) {
  const [coat, trim, light, accent] = materials[i];
  const pal = group(root),
    head = group(pal, 0, 68);
  const face = group(head, 0, 0, 0);
  const feet = [],
    hands = [],
    eyes = [],
    ears = [];
  const core = ball(head, coat, 0, 0, 0, 54, 50, 49);
  core.material.roughness = 0.26;
  ball(head, trim, 0, -1.5, 19, 48, 39.5, 34);
  ball(head, black, 0, -1, 21.5, 46, 37, 34);
  ball(head, ink, 0, -1, 22, 44.3, 35.5, 34.8);
  const happy = group(face),
    gaze = group(happy, 0, 0, 1);
  const shocked = group(face),
    angry = group(face);
  shocked.visible = angry.visible = false;
  const ember = flat(0xff5938),
    peach = flat(0xffd99c);
  const brows = [];
  const surpriseMouth = mesh(shocked, new T.TorusGeometry(4.2, 1.9, 10, 32), milk, 0, -13, 56.7);
  surpriseMouth.scale.y = 1.25;
  tube(
    angry,
    milk,
    [
      [-9, -17, 55.4],
      [-5, -13.4, 56.4],
      [0, -12, 56.8],
      [5, -13.4, 56.4],
      [9, -17, 55.4],
    ],
    2.1
  );
  for (const d of [-1, 1]) {
    ball(shocked, milk, d * 17, 4, 54, 6.15, 12.4, 3.8).rotation.y = d * 0.29;
    const brow = group(angry, d * 17, 5, 54);
    brow.rotation.y = 0.36 * d;
    // Lit, inward-sloping eyes on the curved faceplate.
    shine(brow, 0, 0, 3, 41, 36, 0xff4022, 0.68);
    ball(brow, peach, 0, -2, 1.2, 8, 4.7, 2.6).rotation.z = d * 0.36;
    tube(
      brow,
      ember,
      [
        [-d * 10, 0, 2.2],
        [0, 5, 3],
        [d * 10, 11, 1.4],
      ],
      2.9
    );
    shine(angry, d * 27, -9, 52, 24, 13, 0xff2f37, 0.8);
    brows.push(brow);
    const eye = group(gaze, d * 17.5, 2, 53.5);
    eye.rotation.y = d * 0.23;
    ball(eye, milk, 0, 0, 0, 5.25, 10, 3.1);
    shine(eye, 0, 0, 3.5, 21, 32, 0xffc596, 0.42);
    eyes.push(eye);
    ball(face, pink, d * 28, -9.5, 48, 4.6, 2.45, 1.7).rotation.y = 0.48 * d;
    const leg = group(pal, d * 21, 33, -3);
    ball(leg, ink, 0, -12, 0, 6.3, 13, 6.3);
    ball(leg, ivory, d * 2, -26, 3, 16, 6, 18);
    ball(leg, trim, d * 2, -21, 3, 16.4, 9.9, 18.4);
    ball(leg, coat, d * 2, -20.6, 5, 16.2, 10, 18);
    feet.push(leg);
    const hand = group(head, d * 42, -12, 0);
    ball(hand, trim, d * 6, -6, 0, 8, 14, 9).rotation.z = 0.55 * d;
    ball(hand, coat, d * 12, -13, 4, 9.6, 13.4, 12).rotation.z = 0.57 * d;
    hands.push(hand);
    if (!i) {
      ball(head, trim, d * 51, 1, 0, 9, 18, 19);
      ball(head, light, d * 55.4, 1, 0, 8.7, 14.8, 15);
      ball(head, accent, d * 59.4, 1, 0, 6, 10.7, 11);
    } else {
      const ear = group(head, d * 21, 35, -3);
      ball(ear, trim, 0, 19, -1, 12.8, 28, 10.5);
      ball(ear, coat, 0, 20, 0, 12.8, 27, 10.5);
      ball(ear, accent, 0, 22, 7, 7, 18, 5.4);
      ears.push(ear);
    }
  }
  if (!i) {
    const ear = group(head, 0, 45, -4);
    ball(ear, trim, 0, 2, 0, 10, 7, 9);
    tube(
      ear,
      trim,
      [
        [0, 2, 0],
        [0, 12, 0],
        [-4, 23, 0],
      ],
      3.6
    );
    ball(ear, gold, -4, 26, 0, 10.8);
    ears.push(ear);
    tube(
      happy,
      milk,
      [
        [-8, -11, 56],
        [-6, -14, 56],
        [0, -16.8, 56],
        [6, -14, 56],
        [8, -11, 56],
      ],
      2
    );
  } else {
    ball(happy, milk, 0, -13, 56, 7, 5.4, 2.4);
    ball(happy, ink, 0, -8.8, 56.4, 9, 2.1, 2.1);
  }
  return { pal, head, face, feet, hands, eyes, gaze, ears, angry, shocked, happy, brows };
}
export function createPal(s, i) {
  const root = group(s),
    base = group(s);
  base.position.z = -60;
  const shade = shine(base, 0, -3, 0, 192, 40, 0x42116c, 0.57, false, -3);
  const contact = shine(base, 0, 1, 1, 117, 22, 0x481446, 0.89, false, -2);
  shine(base, 0, 2, 2, 90, 17, i ? 0xffba18 : 0x67fffd, 0.57, false, -1);
  const bits = [];
  for (let j = 0; j < 18; j++) {
    const mat = [pink, gold, ivory, materials[i][0], materials[i][3]][j % 5];
    const piece =
      j % 3 === 0
        ? shine(root, 0, 0, 0, 18, 18, 0xffffea, 1, true, 7)
        : ball(root, mat, 0, 0, 0, 3, 6, 3);
    bits.push(piece);
  }
  return { root, base, shade, contact, bits, ...makeEgg(root, i), ...makePal(root, i) };
}

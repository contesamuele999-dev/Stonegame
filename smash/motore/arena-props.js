import * as THREE from '../../vendor/three180.js';
import { mergeGeometries, mergeVertices, toCreasedNormals } from '../../vendor/three180.js';
import { NOISE, shared } from './arena-shaders.js';

// Generatori di geometria procedurale per le scenografie. Tutto e' deterministico
// (stesso seme, stessa arena) e pensato per istanziamento o fusione statica.

export const TAU = Math.PI * 2;

export function seeded(seedText) {
  let seed = 2166136261;
  for (const char of seedText) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return () => {
    seed += 0x6d2b79f5;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise3(x, y = 0, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(x - X), v = s(y - Y), w = s(z - Z);
  const mix = (a, b, t) => a + (b - a) * t;
  const row = (j, k) => mix(hash3(X, Y + j, Z + k), hash3(X + 1, Y + j, Z + k), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}

export function fbm(x, y = 0, z = 0, octaves = 4) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < octaves; i++) { sum += noise3(x, y, z) * amp; norm += amp; amp *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 11.3; }
  return sum / norm;
}

export const smoothstep = THREE.MathUtils.smoothstep;
const v = new THREE.Vector3();

/** Sposta ogni vertice, salda i duplicati e ricalcola normali con spigoli vivi oltre `crease` radianti. */
function sculpt(geometry, move, crease = 0.6) {
  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  const g = mergeVertices(geometry, 1e-3);
  const position = g.attributes.position;
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    move(v);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  if (crease <= 0) { g.computeVertexNormals(); return g; }
  return toCreasedNormals(g, crease);
}

/** Masso: icosaedro con fbm e tagli piani, che danno le facce scheggiate della roccia vera. */
export function rockGeometry(random, { detail = 7, cuts = 10, rough = 0.6, stretch = [1, 1, 1] } = {}) {
  const planes = Array.from({ length: cuts }, () => [new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), 0.56 + random() * 0.3]);
  const o = random() * 100;
  return sculpt(new THREE.IcosahedronGeometry(1, detail), (p) => {
    p.multiplyScalar(1 + (fbm(p.x * 1.5 + o, p.y * 1.5, p.z * 1.5) - 0.5) * rough);
    for (const [n, off] of planes) { const t = p.dot(n) - off; if (t > 0) p.addScaledVector(n, -t * 0.93); }
    p.multiplyScalar(1 + (fbm(p.x * 6 + o, p.y * 6, p.z * 6, 3) - 0.5) * 0.09);
    p.set(p.x * stretch[0], p.y * stretch[1], p.z * stretch[2]);
  }, 0.5);
}

/** Lastra organica: piano superiore calpestabile perfettamente piatto, fianchi e fondo erosi. */
export function slabGeometry(w, h, d, { rough = 0.35, taper = 0.25, hang = 0.6, seed = 0, step = 0.45 } = {}) {
  const n = (s) => Math.max(2, Math.round(s / step));
  return sculpt(new THREE.BoxGeometry(w, h, d, n(w), n(h), n(d)), (p) => {
    const down = (h / 2 - p.y) / h; // 0 sul piano, 1 sul fondo
    const side = Math.max(Math.abs(p.x) / (w / 2), Math.abs(p.z) / (d / 2));
    const inner = 1 - taper * down * down;
    const k = fbm(p.x * 0.8 + seed, p.y * 0.9 + seed, p.z * 0.8, 4) - 0.5;
    if (side > 0.98) {
      const bite = rough * (k * 2 - 0.25) * Math.min(1, 0.35 + down * 2);
      const len = Math.hypot(p.x, p.z) || 1;
      p.x += (p.x / len) * bite; p.z += (p.z / len) * bite;
    }
    if (down > 0.98) p.y -= hang * Math.pow(Math.max(0, 1 - side * 0.8), 0.7) * (0.35 + fbm(p.x * 1.3 + seed, 4, p.z * 1.3) * 1.3);
    p.x *= inner; p.z *= inner;
  }, 0.75);
}

export function discGeometry(radius, h, { rough = 0.7, seed = 0, flare = 0.9 } = {}) {
  return sculpt(new THREE.CylinderGeometry(radius, radius + flare, h, 160, 7), (p) => {
    const r = Math.hypot(p.x, p.z), down = (h / 2 - p.y) / h;
    if (r < radius * 0.9) return;
    const k = fbm(p.x * 0.55 + seed, p.y * 0.8, p.z * 0.55, 4) - 0.5;
    const s = 1 + (rough * (k * 2.4 - 0.12) * Math.min(1, 0.3 + down * 2)) / r;
    p.x *= s; p.z *= s;
  }, 0.75);
}

/** Tubo lungo una curva con raggio variabile e lobi (tronchi, radici, rami, archi). */
export function sweepGeometry(points, radiusAt, { sides = 10, segments = 14, lobes = 0, lobeDepth = 0, seed = 0, rough = 0.08 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segments, false);
  const position = [], index = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, c = curve.getPointAt(t), N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU;
      const lobe = lobes ? 1 + Math.cos(a * lobes + seed) * lobeDepth * Math.pow(1 - t, 3) : 1;
      const r = radiusAt(t) * lobe * (1 + (noise3(Math.cos(a) * 2 + seed, t * segments * 0.6, Math.sin(a) * 2) - 0.5) * rough * 2);
      position.push(c.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * r, c.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * r, c.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * r);
    }
  }
  for (let i = 0; i < segments; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides;
    index.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------ vegetazione ---

class LeafBuffer {
  constructor() { this.position = []; this.normal = []; this.color = []; this.sway = []; this.index = []; }

  /** Foglia a rombo leggermente piegata: geometria vera, quindi depth e MSAA corretti senza alpha test. */
  leaf(at, direction, side, length, width, normal, color, sway) {
    const base = this.position.length / 3;
    const put = (k, s, lift) => {
      this.position.push(at.x + direction.x * k * length + side.x * s * width + normal.x * lift, at.y + direction.y * k * length + side.y * s * width + normal.y * lift, at.z + direction.z * k * length + side.z * s * width + normal.z * lift);
      this.normal.push(normal.x, normal.y, normal.z);
      const shade = 0.8 + k * 0.35;
      this.color.push(color.r * shade, color.g * shade, color.b * shade);
      this.sway.push(sway * (0.85 + 0.3 * k));
    };
    put(0, 0, 0); put(0.45, 1, length * 0.1); put(0.45, -1, length * 0.1); put(1, 0, 0);
    this.index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.sway, 1));
    g.setIndex(this.index);
    return g;
  }
}

const randomDirection = (random, target = new THREE.Vector3()) => {
  const z = random() * 2 - 1, a = random() * TAU, r = Math.sqrt(1 - z * z);
  return target.set(r * Math.cos(a), z, r * Math.sin(a));
};

/** Albero: tronco con contrafforti, rami che portano chiome di foglie con normali sferiche. */
export function treeGeometry(random, { height = 11, leaves = 1500, dark = 0x16351f, light = 0x7fae4a } = {}) {
  const wood = [];
  const lean = [(random() - 0.5) * 1.6, (random() - 0.5) * 1.6];
  const spine = [[0, -0.8, 0], [lean[0] * 0.1, height * 0.25, lean[1] * 0.1], [lean[0] * 0.55, height * 0.6, lean[1] * 0.4], [lean[0], height * 0.95, lean[1]]];
  const girth = 0.62 + random() * 0.25;
  wood.push(sweepGeometry(spine, (t) => girth * (1 - t * 0.78) + Math.pow(1 - t, 9) * 0.95, { sides: 16, segments: 18, lobes: 5, lobeDepth: 0.34, seed: random() * 9 }));
  const trunk = new THREE.CatmullRomCurve3(spine.map((p) => new THREE.Vector3(...p)));
  const blobs = [{ c: new THREE.Vector3(lean[0], height * 1.0, lean[1]), r: 2.5 + random() * 0.6 }];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const from = trunk.getPointAt(0.5 + (i / count) * 0.42), a = (i / count) * TAU + random() * 0.8;
    const reach = 2.3 + random() * 1.9, rise = 0.7 + random() * 1.6;
    const to = new THREE.Vector3(from.x + Math.cos(a) * reach, from.y + rise, from.z + Math.sin(a) * reach);
    wood.push(sweepGeometry([from.toArray(), [(from.x + to.x) / 2, from.y + rise * 0.28, (from.z + to.z) / 2], to.toArray()], (t) => girth * 0.36 * (1 - t * 0.8), { sides: 7, segments: 7, seed: i }));
    blobs.push({ c: to, r: 1.55 + random() * 0.85 });
  }
  const buffer = new LeafBuffer(), dir = new THREE.Vector3(), side = new THREE.Vector3(), normal = new THREE.Vector3(), at = new THREE.Vector3();
  const ca = new THREE.Color(dark), cb = new THREE.Color(light), c = new THREE.Color();
  const area = blobs.reduce((s, b) => s + b.r * b.r, 0);
  for (const b of blobs) {
    const n = Math.round((leaves * b.r * b.r) / area);
    for (let i = 0; i < n; i++) {
      randomDirection(random, normal);
      if (normal.y < -0.35) normal.y *= -0.5;
      normal.normalize();
      const depth = 0.55 + 0.5 * Math.pow(random(), 0.45);
      at.copy(normal).multiply(v.set(1.15, 0.72, 1.15)).multiplyScalar(b.r * depth * (0.8 + noise3(normal.x * 2.4 + b.c.x, normal.y * 2.4, normal.z * 2.4) * 0.45)).add(b.c);
      dir.copy(normal).multiplyScalar(0.45).add(randomDirection(random, side)).normalize();
      side.crossVectors(dir, normal).normalize();
      const lit = THREE.MathUtils.clamp((depth - 0.6) * 1.3 + normal.y * 0.34 + (random() - 0.5) * 0.35, 0, 1);
      c.copy(ca).lerp(cb, lit);
      normal.lerp(v.set(0, 1, 0), 0.22).normalize();
      buffer.leaf(at, dir, side, 0.32 + random() * 0.24, 0.1 + random() * 0.055, normal, c, 0.35 + random() * 0.35);
    }
  }
  return { wood: mergeGeometries(wood.map((g) => g.toNonIndexed())), leaves: buffer.build() };
}

/** Ciuffo di felce: fronde ad arco con foglioline opposte. */
export function fernGeometry(random, { fronds = 8, dark = 0x1d4a26, light = 0x7ec05a } = {}) {
  const buffer = new LeafBuffer(), ca = new THREE.Color(dark), cb = new THREE.Color(light), c = new THREE.Color();
  const at = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), out = new THREE.Vector3(), normal = new THREE.Vector3();
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * TAU + random() * 0.5, length = 0.8 + random() * 0.55, lift = 0.75 + random() * 0.4;
    out.set(Math.cos(a), 0, Math.sin(a));
    side.set(-out.z, 0, out.x);
    for (let i = 1; i < 11; i++) {
      const t = i / 11;
      at.copy(out).multiplyScalar(t * length);
      at.y = Math.sin(t * 2.2) * lift * 0.62;
      normal.set(out.x * t * 0.6, 1, out.z * t * 0.6).normalize();
      for (const s of [-1, 1]) {
        dir.copy(side).multiplyScalar(s).addScaledVector(out, 0.55).normalize();
        v.crossVectors(dir, normal);
        buffer.leaf(at, dir, v.clone(), 0.3 * Math.sin(t * 2.7 + 0.35), 0.055, normal, c.copy(ca).lerp(cb, t * 0.8 + random() * 0.2), t * 0.5);
      }
    }
  }
  return buffer.build();
}

/** Rampicanti che pendono da un bordo lungo `width`. */
export function vineGeometry(random, width, { strands = 8, length = 1.8, dark = 0x1b4324, light = 0x6fa94a } = {}) {
  const buffer = new LeafBuffer(), ca = new THREE.Color(dark), cb = new THREE.Color(light), c = new THREE.Color();
  const at = new THREE.Vector3(), dir = new THREE.Vector3(), normal = new THREE.Vector3(), side = new THREE.Vector3();
  for (let k = 0; k < strands; k++) {
    const x = (random() - 0.5) * width, l = length * (0.35 + random() * 0.8), n = Math.round(l * 9);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      at.set(x + Math.sin(t * 5 + k) * 0.05, -t * l, Math.cos(t * 4 + k) * 0.05);
      normal.set((random() - 0.5) * 0.9, 0.35, 1).normalize();
      dir.set((i % 2 ? 1 : -1) * (0.7 + random() * 0.4), -0.75, 0.25).normalize();
      side.crossVectors(dir, normal).normalize();
      buffer.leaf(at, dir, side, 0.2 * (1.15 - t * 0.5), 0.07, normal, c.copy(ca).lerp(cb, random() * 0.8), t * t * 0.9);
    }
  }
  return buffer.build();
}

/** Filo d'erba in quattro sezioni; altezza unitaria, scalata dall'istanza. */
export function bladeGeometry() {
  const position = [], normal = [], color = [], sway = [], index = [];
  const rows = [[0, 0.5], [0.4, 0.42], [0.75, 0.24], [1, 0]];
  for (const [y, w] of rows) for (const s of w ? [-1, 1] : [0]) {
    position.push(s * w * 0.075, y, y * y * 0.18);
    normal.push(0, 1, 0.25);
    const shade = 0.28 + y * 0.95;
    color.push(shade, shade, shade);
    sway.push(y * y);
  }
  index.push(0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1));
  g.setIndex(index);
  return g;
}

/**
 * Fogliame illuminato: vento, traslucenza in controluce, e piegamento sotto i
 * piedi dei lottatori e al passaggio dell'onda d'urto. Richiede l'attributo aSway.
 */
export function foliageMaterial({ wind = 0.5, color = 0xffffff, translucency = 0.6, sun = new THREE.Vector3(0, 1, 0), sunColor = 0xffffff, transparent = false, press = true, roughness = 0.75 } = {}) {
  const material = new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness, metalness: 0, side: THREE.DoubleSide, transparent, envMapIntensity: 0.7 });
  const uniforms = { ...shared, uWind: { value: wind }, uTrans: { value: new THREE.Color(sunColor).multiplyScalar(translucency) }, uSunW: { value: sun.clone().normalize() } };
  if (press) material.defines.PRESS = 1;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aSway;uniform float uTime,uWind,uShockPower;uniform vec3 uFeetA,uFeetB;uniform vec4 uShock;varying vec3 vWp;${NOISE}`)
      .replace('#include <project_vertex>', `
        vec4 mvPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        mvPosition=instanceMatrix*mvPosition;
        #endif
        vec3 w=(modelMatrix*mvPosition).xyz;
        float gust=n21(w.xz*.075-uTime*vec2(.55,.22));
        vec2 blow=vec2(.75,.35)*(gust*1.5-.25)+vec2(sin(uTime*2.1+w.x*.8+w.z*.6),cos(uTime*1.7+w.z*.9))*.16;
        blow+=vec2(sin(uTime*6.3+w.x*7.+w.y*5.),cos(uTime*5.6+w.z*7.))*.045;
        w.xz+=blow*aSway*uWind;w.y-=dot(blow,blow)*aSway*uWind*.22;
        #ifdef PRESS
        for(int i=0;i<2;i++){vec3 f=i==0?uFeetA:uFeetB;vec2 a=w.xz-f.xz;float k=smoothstep(1.35,.1,length(a))*smoothstep(1.2,.0,abs(f.y-w.y+.3));
          w.xz+=normalize(a+1e-4)*k*aSway*.55;w.y-=k*aSway*.30;}
        #endif
        vec2 sa=w.xz-uShock.xz;w.xz+=normalize(sa+1e-4)*shockRing(w,uShock)*uShockPower*aSway*.9;
        vWp=w;mvPosition=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTrans,uSunW;varying vec3 vWp;')
      // la normale "a sfera" vale per entrambe le facce: niente chiazze nere sul retro
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', `
        {float b=pow(max(dot(normalize(vWp-cameraPosition),uSunW),0.),3.);totalEmissiveRadiance+=diffuseColor.rgb*uTrans*(.10+b*1.2);}`);
  };
  material.customProgramCacheKey = () => 'udigi-foliage';
  return material;
}

/** Istanzia `count` elementi; `place(dummy, i)` restituisce false per saltare, o un colore. */
export function scatter(geometry, material, count, place, { shadow = true, receive = true } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();
  let n = 0;
  for (let i = 0; i < count; i++) {
    dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    const result = place(dummy, i);
    if (result === false) continue;
    dummy.updateMatrix();
    mesh.setMatrixAt(n, dummy.matrix);
    if (result?.isColor) mesh.setColorAt(n, result);
    n++;
  }
  mesh.count = n;
  mesh.castShadow = shadow;
  mesh.receiveShadow = receive;
  mesh.computeBoundingSphere();
  return mesh;
}

// ---------------------------------------------------------------- minerali ---

/** Grappolo di prismi esagonali con punta irregolare. */
export function crystalCluster(random, count = 7, spread = 0.55) {
  const parts = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const big = i === 0, h = big ? 1 : 0.32 + random() * 0.5, r = (big ? 0.17 : 0.075 + random() * 0.07);
    const tip = 0.72 + random() * 0.14, ox = (random() - 0.5) * r, oz = (random() - 0.5) * r;
    const position = [], P = (a, y, s) => [Math.cos(a) * r * s, y, Math.sin(a) * r * s];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU, b = ((k + 1) / 6) * TAU, ka = tip + Math.sin(k * 2.1 + i) * 0.045, kb = tip + Math.sin(((k + 1) % 6) * 2.1 + i) * 0.045;
      const A = P(a, 0, 0.8), B = P(b, 0, 0.8), C = P(a, ka, 1), D = P(b, kb, 1), T = [ox, 1, oz];
      position.push(...A, ...C, ...B, ...B, ...C, ...D, ...C, ...T, ...D);
    }
    const c = new THREE.BufferGeometry();
    c.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    const a = random() * TAU, tilt = big ? 0.06 : 0.25 + random() * 0.55;
    e.set(Math.sin(a) * tilt, random() * TAU, -Math.cos(a) * tilt);
    m.compose(new THREE.Vector3(big ? 0 : Math.cos(a) * spread * random() * 0.6, -0.06, big ? 0 : Math.sin(a) * spread * random() * 0.6), q.setFromEuler(e), new THREE.Vector3(1, h, 1));
    c.applyMatrix4(m);
    c.computeVertexNormals();
    parts.push(c);
  }
  return mergeGeometries(parts);
}

/** Ghiaccio/cristallo: standard con bagliore interno, bordo di Fresnel e facce scintillanti. */
export function crystalMaterial({ color, deep, glow, power = 0.6, roughness = 0.12, height = 1 }) {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05, envMapIntensity: 1.8 });
  const uniforms = { ...shared, uDeep: { value: new THREE.Color(deep) }, uGlowC: { value: new THREE.Color(glow).multiplyScalar(power) }, uHeight: { value: height } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;varying vec3 vWp;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vLp=position;{vec4 q=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        q=instanceMatrix*q;
        #endif
        vWp=(modelMatrix*q).xyz;}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vLp;varying vec3 vWp;uniform vec3 uDeep,uGlowC;uniform float uTime,uHeight,uShockPower;uniform vec4 uShock;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float inner=n31(vWp*1.3)*.6+n31(vWp*3.7)*.4;float up=clamp(vLp.y/uHeight,0.,1.);
        diffuseColor.rgb=mix(uDeep,diffuseColor.rgb,smoothstep(.1,.9,up*.65+inner*.5));`)
      .replace('#include <emissivemap_fragment>', `
        {float fr=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.4);
        float vein=smoothstep(.10,.0,abs(n31(vWp*.9+3.)-.5))*.55;
        totalEmissiveRadiance+=uGlowC*(fr*.9+vein+pow(1.-up,2.)*.7)*(.8+.2*sin(uTime*.9+vWp.x*.5))+uGlowC*shockRing(vWp,uShock)*uShockPower*3.;}`);
  };
  material.customProgramCacheKey = () => 'udigi-crystal';
  return material;
}

/** Colonna basaltica: prisma con spigolo smussato, altezza unitaria. */
export function columnGeometry(sides = 6) {
  const g = new THREE.LatheGeometry([[0, 1], [0.86, 1], [1, 0.985], [1, 0]].map(([x, y]) => new THREE.Vector2(x, y)), sides);
  return toCreasedNormals(g, 0.3);
}

/** Ghiaccioli lungo un bordo. */
export function icicleGeometry() {
  return sculpt(new THREE.ConeGeometry(0.11, 1, 7, 6), (p) => {
    p.y -= 0.5;
    const t = -p.y;
    p.x += Math.sin(t * 5) * 0.012; p.z += Math.cos(t * 6) * 0.012;
  }, 0).rotateX(Math.PI).translate(0, -1, 0);
}

// ---------------------------------------------------------------- terreno ---

/** Terreno a griglia piu' fitta vicino al ring; `height(x, z)` decide il profilo. */
export function terrainGeometry(size, segments, height) {
  const g = new THREE.PlaneGeometry(2, 2, segments, segments);
  g.rotateX(-Math.PI / 2);
  g.deleteAttribute('uv');
  const position = g.attributes.position;
  const warp = (t) => Math.sign(t) * (Math.abs(t) * 0.42 + Math.pow(Math.abs(t), 2.6) * 0.58) * size * 0.5;
  for (let i = 0; i < position.count; i++) {
    const x = warp(position.getX(i)), z = warp(position.getZ(i));
    position.setXYZ(i, x, height(x, z), z);
  }
  g.computeVertexNormals();
  return g;
}

/** Cavo, corda o festone con la sua catenaria. */
export function cableGeometry(from, to, sag, radius = 0.03, segments = 18) {
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    points.push(new THREE.Vector3(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t), from[2] + (to[2] - from[2]) * t));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 5);
}

/** Bandierine triangolari appese a un cavo; ondeggiano con foliageMaterial. */
export function buntingGeometry(from, to, sag, colors, count = 16) {
  const position = [], normal = [], color = [], sway = [], c = new THREE.Color();
  const dir = new THREE.Vector3(to[0] - from[0], 0, to[2] - from[2]).normalize(), n = new THREE.Vector3(-dir.z, 0, dir.x);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t), z = from[2] + (to[2] - from[2]) * t;
    c.set(colors[i % colors.length]);
    for (const [s, d, w] of [[-0.24, 0, 0], [0, 0.62, 0.55], [0.24, 0, 0]]) {
      position.push(x + dir.x * s, y - d, z + dir.z * s);
      normal.push(n.x, n.y, n.z); color.push(c.r, c.g, c.b); sway.push(w);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1));
  return g;
}

/** Ruota dentata colossale. */
export function gearGeometry(radius, teeth, depth) {
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU, s = TAU / teeth;
    for (const [k, r] of [[0, 0.86], [0.18, 0.88], [0.27, 1], [0.55, 1], [0.64, 0.88], [0.98, 0.86]]) {
      const x = Math.cos(a + s * k) * radius * r, y = Math.sin(a + s * k) * radius * r;
      if (i === 0 && k === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
  }
  for (let i = 0; i < 6; i++) {
    const hole = new THREE.Path(), a = (i / 6) * TAU;
    const p = (r, o) => [Math.cos(a + o) * radius * r, Math.sin(a + o) * radius * r];
    hole.moveTo(...p(0.3, 0.2)); hole.lineTo(...p(0.68, 0.1)); hole.lineTo(...p(0.72, 0.5)); hole.lineTo(...p(0.68, 0.92)); hole.lineTo(...p(0.3, 0.82));
    shape.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: radius * 0.012, bevelThickness: radius * 0.012, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -depth / 2);
}

/**
 * Fonde le mesh statiche che condividono il materiale: centinaia di pezzi
 * diventano una manciata di draw call. I materiali sono triplanari, quindi
 * bastano posizione e normale (piu' il colore, se il materiale lo usa).
 */
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert(), buckets = new Map(), done = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.dynamic || o.userData.platformOccluder || Array.isArray(o.material) || !o.material.isMeshStandardMaterial) return;
    for (let p = o.parent; p && p !== group; p = p.parent) if (p.userData.dynamic) return;
    const key = `${o.material.uuid}:${o.castShadow}:${o.receiveShadow}`;
    if (!buckets.has(key)) buckets.set(key, { sample: o, parts: [] });
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const keep = o.material.vertexColors ? ['position', 'normal', 'color', 'aSway'] : ['position', 'normal'];
    for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
    g.applyMatrix4(o.matrixWorld.clone().premultiply(inverse));
    buckets.get(key).parts.push(g);
    done.push(o);
  });
  for (const o of done) { o.removeFromParent(); o.geometry.dispose(); }
  for (const { sample, parts } of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), sample.material);
    mesh.castShadow = sample.castShadow;
    mesh.receiveShadow = sample.receiveShadow;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    for (const g of parts) g.dispose();
  }
}

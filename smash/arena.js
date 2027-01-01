// Base comune delle arene: luci, cielo, riflessi, aria e onda d'urto. Ogni luogo sta in arene/<id>.js e porta
// il proprio aspetto (LOOK) e la propria scenografia (costruisci). Il combattimento sta sul piano z = 0; le quote
// calpestabili vengono da PALCO (regole.js) e sono uguali ovunque.
import * as THREE from '../vendor/three180.js';
import { RoundedBoxGeometry } from '../vendor/three180.js';
import { luceLottatori } from './lottatore.js';
import { disposeSurfaces, initSurfaceBaker, surfaceMaterial } from './motore/surface-textures.js';
import { shared, skyMaterial } from './motore/arena-shaders.js';
import { mergeStatic, seeded } from './motore/arena-props.js';
import { VOLUME_LIGHTS } from './motore/render-pipeline.js';
import { colore } from './arene/pezzi.js';

export const ARENE = {
  tempio: { nome: 'Stone Temple Tao', cinese: '石廟', dove: 'La terrazza del tempio al tramonto' },
  lancenigo: { nome: 'La palestra', cinese: '武館', dove: 'La sede di Lancenigo, Vicolo Cavour' },
  chenjiagou: { nome: 'Piazza del Taiji', cinese: '陳家溝', dove: 'Chenjiagou, il villaggio dei Chen' },
  parco: { nome: 'Parco inglese', cinese: '雨園', dove: 'Il parco sotto la pioggia' },
};

export async function creaArena({ scene, renderer, pipeline, leggera = false, id = 'tempio' }) {
  const { LOOK, costruisci } = await import(`./arene/${id}.js`);
  const random = seeded('stone-' + id), rnd = (a, b) => a + (b - a) * random();
  const gruppo = new THREE.Group(), fermi = new THREE.Group(), animati = [], luci = [];
  gruppo.add(fermi); scene.add(gruppo);
  initSurfaceBaker(renderer);

  // ---- luci
  const hemi = new THREE.HemisphereLight(LOOK.hemi[0], LOOK.hemi[1], LOOK.hemi[2]), fill = new THREE.DirectionalLight(LOOK.fill[0], LOOK.fill[1]);
  fill.position.set(7, 7, 16); gruppo.add(hemi, fill);
  const sole = pipeline.sole; sole.color.setHex(LOOK.sun[0]); sole.intensity = LOOK.sun[1];
  sole.target.position.set(0, 1, -5); sole.position.set(...LOOK.sunDir).normalize().multiplyScalar(60).add(sole.target.position);
  Object.assign(sole.shadow.camera, { left: -24, right: 24, top: 20, bottom: -16, near: 1, far: 130 }); sole.shadow.camera.updateProjectionMatrix();
  sole.castShadow = true; sole.shadow.bias = -0.0002; sole.shadow.normalBias = 0.025; gruppo.add(sole, sole.target);
  const lampo = new THREE.PointLight(0xffffff, 0, 13, 2); gruppo.add(lampo);
  renderer.toneMappingExposure = LOOK.esposizione; scene.environmentIntensity = LOOK.env;
  luceLottatori.uRim.value.setHex(LOOK.bordo[0]).multiplyScalar(LOOK.bordo[1]); luceLottatori.uRimDir.value.set(...(LOOK.verso ?? [-0.5, 0.4, -0.75])).normalize();
  luceLottatori.uFill.value.setHex(LOOK.eroe[0]).multiplyScalar(LOOK.eroe[1]);
  { const u = pipeline.volume.uniforms, a = LOOK.air;
    u.uSunDir.value.set(...LOOK.sunDir).normalize(); u.uGlowDir.value.set(...LOOK.skySun).normalize();
    u.uSunColor.value.setHex(a.sun[0]).multiplyScalar(a.sun[1]); u.uAmbient.value.setHex(a.ambient); u.uAmbientLow.value.setHex(a.low);
    for (const c of u.uLightColor.value) c.setScalar(0); // via le lampade del luogo di prima
    u.uDensity.value.set(a.density, a.falloff, a.base, a.patchy); u.uMist.value.set(a.mist, a.thick, 9, 9); u.uFlat.value = 1; u.uShaft.value.set(a.shaft, a.scale); u.uWind.value.set(...a.wind);
    const g = pipeline.grade.uniforms; g.uTone.value.set(LOOK.grade.saturation, LOOK.grade.contrast, LOOK.grade.vignette, 0); g.uShadowTint.value.setRGB(...LOOK.grade.shadow); g.uLightTint.value.setRGB(...LOOK.grade.light); }

  // ---- riflessi: l'ambiente è il cielo stesso
  const env = new THREE.Scene(); env.add(new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), skyMaterial(LOOK)));
  for (const [c, k, p, s] of [[LOOK.sun[0], 7, new THREE.Vector3(...LOOK.skySun).normalize().multiplyScalar(45).toArray(), 10], [LOOK.hemi[0], 0.9, [0, 48, 0], 50], [LOOK.hemi[1], 0.45, [0, -30, 0], 90], [0xcfd6ff, 0.8, [20, 14, 40], 26]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.scale.setScalar(s); m.lookAt(0, 0, 0); env.add(m); }
  const pmrem = new THREE.PMREMGenerator(renderer), ambiente = pmrem.fromScene(env, 0.03); pmrem.dispose(); scene.environment = ambiente.texture;
  env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(165, 64, 40), skyMaterial(LOOK)); cielo.renderOrder = -100; cielo.frustumCulled = false; gruppo.add(cielo);

  // ---- attrezzi per chi costruisce la scena
  const scuro = surfaceMaterial('plank', [0x2a1a12, 0x553420, 0x6a4c30], { tile: 2, normal: 0.9, macro: 0.4, seed: 2 });
  const oro = colore(0xc89040, { metalness: 0.9, roughness: 0.32 }), carta = new THREE.MeshStandardMaterial({ color: 0xd8301a, emissive: 0xff4a1c, emissiveIntensity: 1.15, roughness: 0.7 });
  const metti = (g, m, p = [0, 0, 0], r = [0, 0, 0], s = 1, dove = fermi) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); o.castShadow = o.receiveShadow = true; dove.add(o); return o; };
  const cubo = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, leggera ? 1 : 2, Math.min(r, w / 3, h / 3, d / 3)), cil = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, leggera ? Math.ceil(n * 0.6) : n);

  const lanterna = (x, y, z, s = 1, luce = null) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.userData.dynamic = true; const a = (geo, m, h, sc) => metti(geo, m, [0, h, 0], [0, 0, 0], sc, g);
    a(new THREE.SphereGeometry(0.24, 20, 14), carta, -0.45, [1, 0.86, 1]).castShadow = false; a(cil(0.13, 0.13, 0.06), oro, -0.24); a(cil(0.13, 0.13, 0.06), oro, -0.66); a(cil(0.008, 0.008, 0.24, 5), scuro, -0.1); a(cil(0.03, 0.01, 0.34, 8), carta, -0.86).castShadow = false;
    gruppo.add(g); const fase = random() * 9; animati.push((t) => { g.rotation.z = Math.sin(t * 1.3 + fase) * 0.09 + Math.sin(t * 2.9 + fase) * 0.03; g.rotation.x = Math.sin(t * 1.1 + fase * 2) * 0.05; });
    if (luce) luci.push({ p: [x, y - 0.45, z + 0.2], c: 0xff7a30, i: luce, r: 8, v: 0.5, f: 0.18, fase });
  };
  await costruisci({ gruppo, fermi, animati, luci, random, rnd, metti, cubo, cil, lanterna, oro, carta, scuro, leggera });

  mergeStatic(fermi);
  luci.length = Math.min(luci.length, VOLUME_LIGHTS);
  if (leggera) luci.sort((a, b) => b.i - a.i); // sul telefono fanno luce vera solo le due lampade piu' forti, le altre restano nell'aria
  for (const l of luci) { l.tinta = new THREE.Color(l.c); l.lampada = new THREE.PointLight(l.c, l.i, l.r, 2); l.lampada.position.set(...l.p); if (!leggera || luci.indexOf(l) < 2) gruppo.add(l.lampada); }

  return {
    gruppo, sole, bloom: LOOK.bloom, polvere: LOOK.polvere,
    /** Onda d'urto e lampo nel punto del colpo. */
    impatto(x, y, tinta, forza = 1) { shared.uShock.value.set(x, y, 0, 0); shared.uShockPower.value = forza; shared.uShockColor.value.set(tinta); lampo.position.set(x, y + 0.4, 1); lampo.color.set(tinta); lampo.intensity = 38 * forza; },
    aggiorna(dt, t) {
      shared.uTime.value = t; shared.uShock.value.w += dt; lampo.intensity = THREE.MathUtils.damp(lampo.intensity, 0, 11, dt);
      for (const a of animati) a(t);
      const u = pipeline.volume.uniforms;
      luci.forEach((l, i) => { const f = 1 - l.f * (0.5 + 0.3 * Math.sin(t * 11 + l.fase) + 0.2 * Math.sin(t * 23.7 + l.fase * 3)); l.lampada.intensity = l.i * f; u.uLightPos.value[i].set(...l.p, l.r); u.uLightColor.value[i].copy(l.tinta).multiplyScalar(l.v * f); });
    },
    libera() {
      gruppo.removeFromParent(); scene.environment = null; ambiente.dispose();
      const visti = new Set();
      gruppo.traverse((o) => { for (const r of [o.geometry, ...[o.material ?? []].flat()]) if (r && !visti.has(r)) { visti.add(r); r.map?.dispose(); r.dispose(); } if (o.isInstancedMesh || o.isLight) o.dispose(); });
      disposeSurfaces();
    },
  };
}

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  createPaintedMaterial,
  createSignTexture,
  addHeroOutline,
} from '../materials/painted.js';
import { mulberry32 } from '../prng.js';

function makeRoundedBox(w, h, d, r, mat, cast = true, recv = true) {
  const geo = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) * 0.4));
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = recv;
  return m;
}

function createAnimatedFlame(scale = 1.0) {
  const g = new THREE.Group();
  const outerMat = new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0xff4400, emissiveIntensity: 1.35, roughness: 0.3 });
  const midMat = new THREE.MeshStandardMaterial({ color: 0xffb703, emissive: 0xffaa00, emissiveIntensity: 1.5, roughness: 0.25 });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.6, roughness: 0.2 });

  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.36 * scale, 1.05 * scale, 14), outerMat);
  outer.position.y = 0.52 * scale;
  addHeroOutline(outer, 1.07);

  const mid = new THREE.Mesh(new THREE.ConeGeometry(0.24 * scale, 0.72 * scale, 12), midMat);
  mid.position.set(0, 0.40 * scale, 0.08 * scale);

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.16 * scale, 12, 12), coreMat);
  core.position.set(0, 0.16 * scale, 0.12 * scale);

  g.add(outer, mid, core);
  return {
    group: g,
    update(t, intensity = 1.0) {
      g.visible = intensity > 0.05;
      const flick = 1 + Math.sin(t * 17) * 0.08 + Math.cos(t * 29) * 0.05;
      outer.scale.set(intensity, intensity * flick, intensity);
      mid.scale.set(intensity, intensity * (1 + Math.cos(t * 21) * 0.10), intensity);
      outer.rotation.z = Math.sin(t * 11) * 0.09;
      mid.rotation.z = -Math.sin(t * 15) * 0.07;
    },
  };
}

/**
 * SET 1: Starlit Night Campfire Clearing (glowing stone firepit, stacked logs, flickering flames, rising embers)
 */
export function buildCampfireNight() {
  const root = new THREE.Group();
  const groundMat = createPaintedMaterial({ key: 'fire-ground', baseColor: '#25382c', pattern: 'panels', inkLines: false, repeat: [4, 4], roughness: 0.9 });
  const barkMat = createPaintedMaterial({ key: 'fire-bark', baseColor: '#5c3a21', pattern: 'cinder', roughness: 0.88 });
  const stoneMat = createPaintedMaterial({ key: 'fire-stone', baseColor: '#66707a', pattern: 'cinder', roughness: 0.8 });
  const pineMat = createPaintedMaterial({ key: 'fire-pine', baseColor: '#1a3829', pattern: 'panels', inkLines: false, roughness: 0.85 });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // Night stars
  const rng = mulberry32(2026);
  const sPos = [];
  for (let i = 0; i < 180; i++) sPos.push((rng() - 0.5) * 20, 2.2 + rng() * 8, -5 - rng() * 6);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  root.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xfff5d6, size: 0.07 })));

  // Background pine trees
  for (const [tx, tz, sc] of [[-2.3, -2.6, 1.1], [-1.1, -3.4, 1.3], [1.4, -3.2, 1.2], [2.4, -2.4, 1.0]]) {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.4, 8), barkMat);
    tr.position.set(tx, 0.7, tz);
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.85 * sc, 2.2 * sc, 10), pineMat);
    c1.position.set(tx, 2.1 * sc, tz);
    root.add(tr, c1);
  }

  // Stone ring + crossed wooden logs
  const cx = 0.35, cz = -0.35;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const st = makeRoundedBox(0.26, 0.18, 0.22, 0.06, stoneMat);
    st.position.set(cx + Math.cos(a) * 0.62, 0.09, cz + Math.sin(a) * 0.52);
    st.rotation.y = a;
    root.add(st);
  }
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.95, 10), barkMat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = (i * Math.PI) / 3;
    log.position.set(cx, 0.14, cz);
    addHeroOutline(log, 1.07);
    root.add(log);
  }

  // Flickering hero campfire flame + warm point light
  const flame = createAnimatedFlame(1.15);
  flame.group.position.set(cx, 0.18, cz);
  const fireLight = new THREE.PointLight(0xff8c2b, 18, 9);
  fireLight.position.set(cx, 0.85, cz + 0.2);
  root.add(flame.group, fireLight);

  // Rising glowing embers
  const embers = [];
  const embGeo = new THREE.SphereGeometry(0.035, 6, 6);
  const embMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(embGeo, embMat);
    root.add(m);
    embers.push({ m, x0: cx + (rng() - 0.5) * 0.65, z0: cz + (rng() - 0.5) * 0.5, ph: rng() * 6.28, sp: 0.7 + rng() * 0.8 });
  }

  // Readable Arabic Sign: "ما هي النار؟"
  const signTex = createSignTexture({ title: 'سؤال علمي', subtitle: 'ما هي النار؟', bg: '#261815', accent: '#ffb703', fg: '#fff8eb' });
  const sign = makeRoundedBox(1.45, 0.68, 0.08, 0.03, new THREE.MeshStandardMaterial({
    map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.35,
  }));
  sign.position.set(0.35, 2.65, -1.65);
  addHeroOutline(sign, 1.03);
  root.add(sign);

  return {
    root,
    update(t) {
      flame.update(t, 1.0);
      fireLight.intensity = 16 + Math.sin(t * 19) * 3.5;
      for (const e of embers) {
        const y = 0.4 + ((t * e.sp + e.ph) % 2.8);
        e.m.position.set(e.x0 + Math.sin(t * 3 + e.ph) * 0.16, y, e.z0);
      }
    },
  };
}

/**
 * SET 2: Fire Triangle Lab (wax candle + descending glass jar choking oxygen + Arabic Fire Triangle sign)
 */
export function buildLabCandle() {
  const root = new THREE.Group();
  const wallMat = createPaintedMaterial({ key: 'flab-wall', baseColor: '#43586b', pattern: 'panels', repeat: [3, 2], roughness: 0.7 });
  const tableMat = createPaintedMaterial({ key: 'flab-table', baseColor: '#9c6e44', pattern: 'panels', roughness: 0.75 });
  const floorMat = createPaintedMaterial({ key: 'flab-floor', baseColor: '#dce3ea', pattern: 'checker', patternColor: '#25313d', repeat: [5, 5], roughness: 0.4 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const backWall = makeRoundedBox(8.5, 5.5, 0.3, 0.04, wallMat, false, true);
  backWall.position.set(0, 2.75, -1.8);
  root.add(backWall);

  // Lab Table
  const table = makeRoundedBox(2.4, 0.92, 1.1, 0.06, tableMat);
  table.position.set(0.35, 0.46, -0.55);
  root.add(table);

  // Chunky Wax Candle
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.20, 0.72, 16),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 })
  );
  candle.position.set(0.35, 1.28, -0.55);
  candle.castShadow = true;
  addHeroOutline(candle, 1.06);
  root.add(candle);

  const flame = createAnimatedFlame(0.68);
  flame.group.position.set(0.35, 1.65, -0.55);
  root.add(flame.group);

  // Glass Bell Jar that descends over the candle to cut off Oxygen!
  const jar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 1.45, 22, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xb8eeff, transparent: true, opacity: 0.28, roughness: 0.1, side: THREE.DoubleSide })
  );
  jar.position.set(0.35, 3.2, -0.55);
  const jarTop = new THREE.Mesh(
    new THREE.CircleGeometry(0.52, 22),
    new THREE.MeshStandardMaterial({ color: 0xb8eeff, transparent: true, opacity: 0.32, side: THREE.DoubleSide })
  );
  jarTop.rotation.x = -Math.PI / 2;
  jarTop.position.y = 0.72;
  jar.add(jarTop);
  root.add(jar);

  // Arabic Sign: "مثلث النار / حرارة · وقود · أكسجين"
  const signTex = createSignTexture({ title: 'مثلث النار', subtitle: 'حرارة · وقود · أكسجين', bg: '#1b2b3d', accent: '#ffb703', fg: '#ffffff' });
  const sign = makeRoundedBox(1.85, 0.72, 0.08, 0.03, new THREE.MeshStandardMaterial({
    map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.35,
  }));
  sign.position.set(0.35, 3.25, -1.55);
  addHeroOutline(sign, 1.03);
  root.add(sign);

  return {
    root,
    update(t, opts = {}) {
      if (opts.coverJar) {
        const dt = Math.max(0, t - (opts.coverAt ?? 18.0));
        const p = Math.min(1, dt / 1.2);
        jar.position.y = 3.2 - p * 1.55; // descends onto table!
        const oxy = Math.max(0, 1 - Math.max(0, dt - 1.1) / 1.6);
        flame.update(t, oxy);
      } else {
        jar.position.y = 3.2;
        flame.update(t, 1.0);
      }
    },
  };
}

/**
 * SET 3: Molecular Combustion Macro (fuel carbon spheres + blue O2 colliding into glowing energy bursts!)
 */
export function buildMoleculeMacro() {
  const root = new THREE.Group();
  const rng = mulberry32(5150);

  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.45 });
  const oxyMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85, roughness: 0.3 });
  const sparkMat = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 1.8 });

  const fuels = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), carbonMat);
    addHeroOutline(m, 1.08);
    root.add(m);
    fuels.push({ m, x0: -1.1 + (i % 3) * 0.45, y0: 0.8 + Math.floor(i / 3) * 0.8, ph: i * 1.1 });
  }

  const oxys = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), oxyMat); s1.position.x = -0.14;
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), oxyMat); s2.position.x = 0.14;
    g.add(s1, s2);
    root.add(g);
    oxys.push({ g, y0: 0.6 + i * 0.38, ph: i * 0.9 });
  }

  const bursts = [];
  for (let i = 0; i < 12; i++) {
    const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), sparkMat);
    root.add(b);
    bursts.push({ b, a: (i / 12) * Math.PI * 2, sp: 1.2 + rng() * 0.8 });
  }

  const signTex = createSignTexture({ title: 'تفاعل كيميائي', subtitle: 'وقود + أكسجين = طاقة', bg: '#161b2e', accent: '#38bdf8', fg: '#ffffff' });
  const sign = makeRoundedBox(1.85, 0.65, 0.08, 0.03, new THREE.MeshStandardMaterial({
    map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.35,
  }));
  sign.position.set(0, 3.05, -2.0);
  root.add(sign);

  return {
    root,
    update(t) {
      for (const f of fuels) {
        f.m.position.set(f.x0 + Math.sin(t * 3 + f.ph) * 0.25, f.y0 + Math.cos(t * 2.5 + f.ph) * 0.18, 0);
      }
      for (const o of oxys) {
        const x = 1.6 - ((t * 1.4 + o.ph) % 2.1);
        o.g.position.set(x, o.y0 + Math.sin(t * 4 + o.ph) * 0.12, 0.2);
        o.g.rotation.z = t * 2 + o.ph;
      }
      for (const b of bursts) {
        const r = ((t * b.sp) % 1.4);
        b.b.position.set(Math.cos(b.a) * r, 1.4 + Math.sin(b.a) * r, 0.35);
        b.b.scale.setScalar(Math.max(0.05, 1.2 - r));
        b.b.rotation.z = t * 6;
      }
    },
  };
}

/**
 * SET 4: Giant Cut-Away Flame Color Zones (Blue 1400°C base + Bright Yellow 1000°C soot glow + Orange tip)
 */
export function buildFlameZones() {
  const root = new THREE.Group();
  const darkMat = createPaintedMaterial({ key: 'fz-bg', baseColor: '#171926', pattern: 'panels', inkLines: false, roughness: 0.9 });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), darkMat);
  bg.position.set(0, 2, -2.5);
  root.add(bg);

  // Giant stylized layered 3D flame
  const bigFlame = createAnimatedFlame(2.15);
  bigFlame.group.position.set(0, 0.35, -0.3);
  root.add(bigFlame.group);

  // Arabic Zone Signs beside the flame
  const sBlueTex = createSignTexture({ title: 'القاعدة الزرقاء', subtitle: '1400°C احتراق كامل', bg: '#0b2545', accent: '#38bdf8', fg: '#ffffff' });
  const sBlue = makeRoundedBox(1.55, 0.56, 0.06, 0.02, new THREE.MeshStandardMaterial({
    map: sBlueTex, emissiveMap: sBlueTex, emissive: 0xffffff, emissiveIntensity: 0.35,
  }));
  sBlue.position.set(-0.75, 0.72, 0.45);
  addHeroOutline(sBlue, 1.03);

  const sYelTex = createSignTexture({ title: 'الوهج الأصفر', subtitle: 'جزيئات كربون متوهجة', bg: '#3b2006', accent: '#ffd166', fg: '#ffffff' });
  const sYel = makeRoundedBox(1.55, 0.56, 0.06, 0.02, new THREE.MeshStandardMaterial({
    map: sYelTex, emissiveMap: sYelTex, emissive: 0xffffff, emissiveIntensity: 0.35,
  }));
  sYel.position.set(0.65, 2.25, 0.45);
  addHeroOutline(sYel, 1.03);
  root.add(sBlue, sYel);

  return {
    root,
    update(t) {
      bigFlame.update(t, 1.0);
    },
  };
}

/**
 * SET 5: Zero-Gravity Space Flame (perfect glowing blue spherical flame floating in space station!)
 */
export function buildSpaceFlame() {
  const root = new THREE.Group();
  const rng = mulberry32(8888);
  const sPos = [];
  for (let i = 0; i < 220; i++) sPos.push((rng() - 0.5) * 20, (rng() - 0.5) * 18 + 2, -5 - rng() * 8);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  root.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07 })));

  // Perfect glowing blue spherical flame (zero-gravity combustion!)
  const sphereOuter = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 24, 24),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.5, transparent: true, opacity: 0.82 })
  );
  sphereOuter.position.set(0, 1.55, -0.5);
  addHeroOutline(sphereOuter, 1.05);

  const sphereCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 18, 18),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  sphereCore.position.copy(sphereOuter.position);
  root.add(sphereOuter, sphereCore);

  // Subtle floating candle wick base
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 10), new THREE.MeshStandardMaterial({ color: 0xfef3c7 }));
  wick.position.set(0, 1.15, -0.5);
  root.add(wick);

  const signTex = createSignTexture({ title: 'في الفضاء', subtitle: 'لهب كروي أزرق!', bg: '#0c1f3a', accent: '#38bdf8', fg: '#ffffff' });
  const sign = makeRoundedBox(1.75, 0.64, 0.08, 0.03, new THREE.MeshStandardMaterial({
    map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.35,
  }));
  sign.position.set(0, 2.95, -1.5);
  root.add(sign);

  return {
    root,
    update(t) {
      const pulse = 1 + Math.sin(t * 5.5) * 0.06;
      sphereOuter.scale.setScalar(pulse);
      sphereOuter.position.y = 1.55 + Math.sin(t * 2.1) * 0.08;
      sphereCore.position.y = sphereOuter.position.y;
    },
  };
}

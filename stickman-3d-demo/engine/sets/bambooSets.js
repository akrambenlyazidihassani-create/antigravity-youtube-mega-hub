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

function createGodRay(color = 0xfff0b8, opacity = 0.16, height = 8, topR = 0.45, botR = 2.0) {
  const geo = new THREE.CylinderGeometry(topR, botR, height, 20, 1, true);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}

function createBambooStalk(height = 6, radius = 0.14, mat, outline = false) {
  const g = new THREE.Group();
  const segs = Math.max(3, Math.floor(height / 0.75));
  const segH = height / segs;
  const nodeMat = new THREE.MeshStandardMaterial({ color: 0x3b6e28, roughness: 0.65 });
  for (let i = 0; i < segs; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.94, radius, segH * 0.95, 14), mat);
    seg.position.y = i * segH + segH * 0.5;
    seg.castShadow = true;
    seg.receiveShadow = true;
    if (outline) addHeroOutline(seg, 1.06);
    g.add(seg);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.03, radius * 0.14, 8, 16), nodeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = (i + 1) * segH;
    g.add(ring);
  }
  return g;
}

/**
 * SET 1: Sunny Backyard Garden Plot (empty dirt patch, wooden fence, watering can, sign, erupting sprout)
 */
export function buildGardenPlot() {
  const root = new THREE.Group();
  const grassMat = createPaintedMaterial({ key: 'grass', baseColor: '#5fa34b', pattern: 'panels', dabs: 700, inkLines: false, repeat: [4, 4], roughness: 0.85 });
  const dirtMat = createPaintedMaterial({ key: 'dirt', baseColor: '#6b472b', pattern: 'cinder', dabs: 650, inkLines: true, roughness: 0.9 });
  const woodMat = createPaintedMaterial({ key: 'wood-fence', baseColor: '#9e6b43', pattern: 'panels', dabs: 500, roughness: 0.78 });
  const stoneMat = createPaintedMaterial({ key: 'stone', baseColor: '#8d969e', pattern: 'cinder', roughness: 0.8 });
  const skyMat = createPaintedMaterial({ key: 'sky-day', baseColor: '#7ec4f2', pattern: 'panels', dabs: 500, inkLines: false, roughness: 1.0 });
  const bambooMat = createPaintedMaterial({ key: 'bamboo-green', baseColor: '#4db848', pattern: 'panels', dabs: 400, roughness: 0.52 });

  // Ground + sky backdrop
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), grassMat);
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  root.add(grass);

  const sky = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), skyMat);
  sky.position.set(0, 6, -5.5);
  root.add(sky);

  // Soft painted clouds
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });
  for (const [cx, cy, cz, sc] of [[-2.0, 4.4, -4.5, 1.0], [1.6, 5.0, -4.8, 1.2], [0.1, 3.8, -4.6, 0.8]]) {
    const cg = new THREE.Group();
    for (const [ox, oy, r] of [[-0.5, 0, 0.42], [0, 0.16, 0.55], [0.55, 0, 0.40]]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), cloudMat);
      puff.position.set(ox, oy, 0);
      cg.add(puff);
    }
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(sc);
    root.add(cg);
  }

  // Raised dirt patch (hero focal point!)
  const dirtMound = makeRoundedBox(1.8, 0.24, 1.4, 0.10, dirtMat);
  dirtMound.position.set(0.35, 0.08, -0.35);
  addHeroOutline(dirtMound, 1.03);
  root.add(dirtMound);

  // Border stones around dirt patch
  const rng = mulberry32(42);
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const st = makeRoundedBox(0.22 + rng() * 0.08, 0.16, 0.20, 0.06, stoneMat);
    st.position.set(0.35 + Math.cos(ang) * 0.96, 0.08, -0.35 + Math.sin(ang) * 0.74);
    st.rotation.y = rng() * 3.14;
    root.add(st);
  }

  // Wooden fence behind garden (chunky beveled slats)
  for (let i = -6; i <= 6; i++) {
    const picket = makeRoundedBox(0.36, 1.75, 0.10, 0.03, woodMat);
    picket.position.set(i * 0.42, 0.88, -1.65);
    root.add(picket);
  }
  for (const ry of [0.55, 1.35]) {
    const rail = makeRoundedBox(5.8, 0.14, 0.14, 0.03, woodMat);
    rail.position.set(0, ry, -1.56);
    root.add(rail);
  }

  // Readable 3D Wooden Yard Sign: "YEAR 4 / 0 INCHES"
  const signPost = makeRoundedBox(0.10, 1.35, 0.10, 0.02, woodMat);
  signPost.position.set(1.25, 0.68, -0.95);
  const signTex = createSignTexture({ title: 'YEAR 4', subtitle: '0 INCHES', bg: '#7a4d2b', accent: '#ffd84a', fg: '#fff8eb' });
  const signBoard = makeRoundedBox(1.18, 0.62, 0.08, 0.03, new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.22,
    roughness: 0.65,
  }));
  signBoard.position.set(1.25, 1.48, -0.92);
  addHeroOutline(signBoard, 1.035);
  root.add(signPost, signBoard);

  // Hero Prop: Red/Blue Watering Can on ground
  const canGroup = new THREE.Group();
  canGroup.position.set(-0.62, 0.24, 0.18);
  const canMat = new THREE.MeshStandardMaterial({ color: 0x2f7dd0, roughness: 0.45, metalness: 0.2 });
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.36, 16), canMat);
  canBody.castShadow = true;
  addHeroOutline(canBody, 1.06);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.36, 10), canMat);
  spout.rotation.z = -0.95;
  spout.position.set(0.24, 0.08, 0);
  canGroup.add(canBody, spout);
  root.add(canGroup);

  // Background bushes & crates (set dressing)
  const bushMat = createPaintedMaterial({ key: 'bush', baseColor: '#3a7a34', pattern: 'panels', inkLines: false, roughness: 0.85 });
  for (const [bx, bz, r] of [[-2.0, -1.2, 0.55], [2.1, -1.1, 0.62], [-1.5, -2.3, 0.8], [1.8, -2.4, 0.85]]) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), bushMat);
    b.position.set(bx, r * 0.72, bz);
    b.castShadow = true;
    root.add(b);
  }
  const crate = makeRoundedBox(0.55, 0.45, 0.45, 0.04, woodMat);
  crate.position.set(-1.55, 0.22, -0.85);
  root.add(crate);

  // Erupting Hero Bamboo Shoot (hidden until shot 4!) + flying dirt debris chunks
  const sproutGroup = new THREE.Group();
  sproutGroup.position.set(0.35, 0.15, -0.35);
  const heroStalk = createBambooStalk(5.5, 0.18, bambooMat, true);
  sproutGroup.add(heroStalk);
  sproutGroup.visible = false;
  root.add(sproutGroup);

  const debris = [];
  for (let i = 0; i < 14; i++) {
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09 + (i % 3) * 0.03, 0), dirtMat);
    addHeroOutline(chunk, 1.1);
    chunk.visible = false;
    root.add(chunk);
    const a = (i / 14) * Math.PI * 2;
    debris.push({ m: chunk, vx: Math.cos(a) * (0.9 + (i % 3) * 0.3), vz: Math.sin(a) * 0.8, vy: 2.6 + (i % 4) * 0.5 });
  }

  // Sunbeam god-rays
  const ray1 = createGodRay(0xfff0b0, 0.14, 9, 0.5, 2.2);
  ray1.position.set(-0.6, 3.6, -0.8);
  ray1.rotation.z = -0.28;
  root.add(ray1);

  return {
    root,
    update(t, shotOpts = {}) {
      if (shotOpts.erupt) {
        const local = Math.max(0, t - (shotOpts.eruptAt ?? 7.8));
        sproutGroup.visible = true;
        const grow = Math.min(1, local / 1.1);
        const ease = 1 - Math.pow(1 - grow, 3);
        sproutGroup.scale.set(0.5 + 0.5 * ease, Math.max(0.05, ease * 1.4), 0.5 + 0.5 * ease);
        for (const d of debris) {
          d.m.visible = local < 1.8;
          d.m.position.set(
            0.35 + d.vx * local,
            Math.max(0.12, 0.22 + d.vy * local - 4.2 * local * local),
            -0.35 + d.vz * local
          );
          d.m.rotation.x = local * 6;
          d.m.rotation.z = local * 5;
        }
      } else {
        sproutGroup.visible = false;
        for (const d of debris) d.m.visible = false;
      }
      // Subtle watering can tilt
      canGroup.rotation.z = shotOpts.tiltedCan ? -0.35 + Math.sin(t * 5) * 0.08 : 0;
    },
  };
}

/**
 * SET 2: Stormy Twilight Garden (moody blue rain + warm glowing porch lantern + calendar sign)
 */
export function buildGardenStorm() {
  const root = new THREE.Group();
  const grassMat = createPaintedMaterial({ key: 'storm-grass', baseColor: '#253d34', pattern: 'panels', inkLines: false, repeat: [4, 4], roughness: 0.7 });
  const dirtMat = createPaintedMaterial({ key: 'storm-dirt', baseColor: '#3d281a', pattern: 'cinder', roughness: 0.65 });
  const woodMat = createPaintedMaterial({ key: 'storm-wood', baseColor: '#4e392a', pattern: 'panels', roughness: 0.8 });

  const grass = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), grassMat);
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  root.add(grass);

  const dirtMound = makeRoundedBox(1.8, 0.24, 1.4, 0.10, dirtMat);
  dirtMound.position.set(0.35, 0.08, -0.35);
  addHeroOutline(dirtMound, 1.03);
  root.add(dirtMound);

  for (let i = -6; i <= 6; i++) {
    const picket = makeRoundedBox(0.36, 1.75, 0.10, 0.03, woodMat);
    picket.position.set(i * 0.42, 0.88, -1.65);
    root.add(picket);
  }

  // Warm glowing lantern on wooden post (gives gorgeous orange rim contrast against blue rain!)
  const post = makeRoundedBox(0.14, 2.2, 0.14, 0.03, woodMat);
  post.position.set(-1.35, 1.1, -0.75);
  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.12, 0.30, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd27d, emissive: 0xff9d2e, emissiveIntensity: 2.2 })
  );
  lanternGlass.position.set(-1.15, 2.0, -0.75);
  const lanternLight = new THREE.PointLight(0xffa63d, 14, 8);
  lanternLight.position.set(-1.15, 1.9, -0.65);
  root.add(post, lanternGlass, lanternLight);

  // Sign: "YEAR 1 -> YEAR 3 / STILL NOTHING"
  const signTex = createSignTexture({ title: 'YEAR 1 → 3', subtitle: 'STILL NOTHING', bg: '#1e2c44', accent: '#ffd84a', fg: '#ffffff' });
  const signBoard = makeRoundedBox(1.35, 0.68, 0.08, 0.03, new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.35,
    roughness: 0.6,
  }));
  signBoard.position.set(0.95, 1.65, -1.25);
  addHeroOutline(signBoard, 1.03);
  root.add(signBoard);

  // Slanted deterministic rain streaks
  const rng = mulberry32(909);
  const rainGroup = new THREE.Group();
  const rainGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6);
  const rainMat = new THREE.MeshBasicMaterial({ color: 0x9ed4ff, transparent: true, opacity: 0.55 });
  const drops = [];
  for (let i = 0; i < 85; i++) {
    const m = new THREE.Mesh(rainGeo, rainMat);
    m.rotation.z = 0.18;
    const x0 = -3.2 + rng() * 6.4;
    const y0 = rng() * 5.2;
    const z0 = -1.6 + rng() * 3.8;
    m.position.set(x0, y0, z0);
    rainGroup.add(m);
    drops.push({ m, x0, y0, z0, sp: 4.5 + rng() * 2.5 });
  }
  root.add(rainGroup);

  return {
    root,
    update(t) {
      for (const d of drops) {
        const y = ((d.y0 - t * d.sp) % 5.2 + 5.2) % 5.2;
        d.m.position.set(d.x0 - (5.2 - y) * 0.15, y, d.z0);
      }
      lanternLight.intensity = 12 + Math.sin(t * 7) * 1.5;
    },
  };
}

/**
 * SET 3: Underground Root Cross-Section Diorama (painted soil strata + glowing golden 3D root network!)
 */
export function buildUndergroundRoots() {
  const root = new THREE.Group();
  const skyMat = createPaintedMaterial({ key: 'ug-sky', baseColor: '#7ec4f2', pattern: 'panels', inkLines: false });
  const grassStripMat = createPaintedMaterial({ key: 'ug-grass', baseColor: '#56a642', pattern: 'panels', inkLines: false });
  const topSoilMat = createPaintedMaterial({ key: 'soil-1', baseColor: '#6e4728', pattern: 'cinder', dabs: 700 });
  const deepSoilMat = createPaintedMaterial({ key: 'soil-2', baseColor: '#452b1b', pattern: 'cinder', dabs: 700 });
  const bedrockMat = createPaintedMaterial({ key: 'soil-3', baseColor: '#291c18', pattern: 'cinder', dabs: 600 });

  // Sky above ground line (y > 2.95)
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), skyMat);
  sky.position.set(0, 4.9, -1.2);
  root.add(sky);

  // Grass surface strip
  const grassTop = makeRoundedBox(8.5, 0.28, 1.4, 0.05, grassStripMat);
  grassTop.position.set(0, 3.05, -0.4);
  root.add(grassTop);

  // 3 Painted soil strata slices
  const s1 = makeRoundedBox(8.5, 1.15, 1.3, 0.04, topSoilMat);
  s1.position.set(0, 2.35, -0.45);
  const s2 = makeRoundedBox(8.5, 1.35, 1.3, 0.04, deepSoilMat);
  s2.position.set(0, 1.12, -0.45);
  const s3 = makeRoundedBox(8.5, 1.15, 1.3, 0.04, bedrockMat);
  s3.position.set(0, -0.10, -0.45);
  root.add(s1, s2, s3);

  // Tiny green sprout peeking above soil at center
  const sproutMat = createPaintedMaterial({ key: 'tiny-sprout', baseColor: '#56cc4e', pattern: 'panels' });
  const tinySprout = createBambooStalk(0.75, 0.08, sproutMat, true);
  tinySprout.position.set(0, 3.16, 0.0);
  root.add(tinySprout);

  // MASSIVE Glowing Golden-Amber 3D Root Network spanning the underground!
  const rootMat = new THREE.MeshStandardMaterial({
    color: 0xffc64b,
    emissive: 0xd97706,
    emissiveIntensity: 0.95,
    roughness: 0.42,
  });

  const branches = [
    [[0, 3.1, 0.26], [-0.25, 2.4, 0.28], [-0.95, 1.75, 0.30], [-1.75, 1.25, 0.32]],
    [[0, 3.1, 0.26], [0.25, 2.45, 0.28], [1.05, 1.80, 0.30], [1.80, 1.30, 0.32]],
    [[0, 3.1, 0.26], [-0.08, 2.1, 0.30], [0.12, 1.2, 0.32], [-0.15, 0.25, 0.34]],
    [[-0.95, 1.75, 0.30], [-1.25, 1.05, 0.32], [-1.55, 0.35, 0.34]],
    [[1.05, 1.80, 0.30], [1.30, 1.05, 0.32], [1.65, 0.30, 0.34]],
    [[-0.08, 2.1, 0.30], [-0.65, 1.35, 0.32], [-0.85, 0.55, 0.34]],
    [[0.12, 1.2, 0.32], [0.70, 0.85, 0.34], [1.10, 0.25, 0.35]],
  ];

  const curves = [];
  for (let i = 0; i < branches.length; i++) {
    const pts = branches[i].map((p) => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(pts);
    curves.push(curve);
    const rad = i < 3 ? 0.085 : 0.055;
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, rad, 10, false), rootMat);
    addHeroOutline(tube, 1.15);
    root.add(tube);
  }

  // Sparkling golden energy pulses traveling through the roots
  const sparks = [];
  const sparkGeo = new THREE.OctahedronGeometry(0.095, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfff3a8 });
  for (let i = 0; i < curves.length * 2; i++) {
    const s = new THREE.Mesh(sparkGeo, sparkMat);
    root.add(s);
    sparks.push({ m: s, ci: i % curves.length, phase: (i * 0.37) % 1 });
  }

  // Pebbles & underground fossils/rocks
  const pebbleMat = createPaintedMaterial({ key: 'pebble', baseColor: '#7a756f', pattern: 'panels', inkLines: false });
  const rng = mulberry32(808);
  for (let i = 0; i < 24; i++) {
    const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08 + rng() * 0.09, 0), pebbleMat);
    p.position.set(-2.3 + rng() * 4.6, 0.1 + rng() * 2.6, 0.24);
    root.add(p);
  }

  // Readable in-world diorama label
  const lblTex = createSignTexture({ title: '4 INVISIBLE YEARS', subtitle: 'DEEP ROOTS', bg: '#3b2416', accent: '#ffd84a', fg: '#fff8eb' });
  const lbl = makeRoundedBox(1.65, 0.56, 0.06, 0.02, new THREE.MeshStandardMaterial({
    map: lblTex,
    emissiveMap: lblTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.35,
  }));
  lbl.position.set(0, 0.32, 0.42);
  addHeroOutline(lbl, 1.03);
  root.add(lbl);

  return {
    root,
    update(t) {
      rootMat.emissiveIntensity = 0.85 + Math.sin(t * 4.5) * 0.20;
      for (const sp of sparks) {
        const u = (1 - ((t * 0.45 + sp.phase) % 1)); // pulse travels up toward surface!
        const pt = curves[sp.ci].getPoint(u);
        sp.m.position.copy(pt);
        sp.m.position.z += 0.06;
        sp.m.rotation.z = t * 5;
      }
    },
  };
}

/**
 * SET 4: Towering Sunlit Bamboo Forest (golden sunrise god-rays, fluttering leaves, soaring stalks)
 */
export function buildBambooForest() {
  const root = new THREE.Group();
  const grassMat = createPaintedMaterial({ key: 'forest-floor', baseColor: '#4c8f3e', pattern: 'panels', dabs: 700, inkLines: false, repeat: [5, 5], roughness: 0.85 });
  const skyMat = createPaintedMaterial({ key: 'sky-sunrise', baseColor: '#f5b867', pattern: 'panels', dabs: 600, inkLines: false, roughness: 1.0 });
  const bambooMain = createPaintedMaterial({ key: 'bamboo-hero', baseColor: '#4ec244', pattern: 'panels', dabs: 400, roughness: 0.50 });
  const bambooBg = createPaintedMaterial({ key: 'bamboo-bg', baseColor: '#368a3c', pattern: 'panels', dabs: 350, roughness: 0.65 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), grassMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const sky = new THREE.Mesh(new THREE.PlaneGeometry(36, 26), skyMat);
  sky.position.set(0, 8, -9.5);
  root.add(sky);

  // Glowing golden sun disc in background sky
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(1.65, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff4c2 })
  );
  sun.position.set(0.4, 5.2, -8.5);
  root.add(sun);

  // Hero towering bamboo stalk at center-right + grove of 18 surrounding stalks
  const hero = createBambooStalk(11.0, 0.24, bambooMain, true);
  hero.position.set(0.65, 0, -0.55);
  root.add(hero);

  const rng = mulberry32(555);
  for (let i = 0; i < 18; i++) {
    const x = -4.2 + rng() * 8.4;
    const z = -1.2 - rng() * 5.8;
    if (Math.abs(x - 0.65) < 0.7 && z > -1.5) continue;
    const r = 0.13 + rng() * 0.11;
    const st = createBambooStalk(10.5, r, i % 3 === 0 ? bambooMain : bambooBg, false);
    st.position.set(x, 0, z);
    st.rotation.z = (rng() - 0.5) * 0.08;
    root.add(st);
  }

  // Golden sunrise volumetric god-rays
  for (let i = 0; i < 4; i++) {
    const ray = createGodRay(0xffe99c, 0.16, 13, 0.55, 2.2);
    ray.position.set(-2.2 + i * 1.5, 4.5, -2.5);
    ray.rotation.z = -0.22;
    root.add(ray);
  }

  // Fluttering green bamboo leaves drifting in the breeze
  const leaves = [];
  const leafGeo = new THREE.PlaneGeometry(0.28, 0.10);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x6ce055, side: THREE.DoubleSide, roughness: 0.55 });
  for (let i = 0; i < 40; i++) {
    const l = new THREE.Mesh(leafGeo, leafMat);
    const x0 = -3.2 + rng() * 6.4;
    const y0 = 0.5 + rng() * 6.5;
    const z0 = -2.5 + rng() * 4.5;
    l.position.set(x0, y0, z0);
    root.add(l);
    leaves.push({ m: l, x0, y0, z0, sp: 0.45 + rng() * 0.45, ph: rng() * 6.28 });
  }

  return {
    root,
    update(t) {
      for (const lf of leaves) {
        const y = ((lf.y0 - t * lf.sp) % 6.5 + 6.5) % 6.5 + 0.2;
        lf.m.position.set(lf.x0 + Math.sin(t * 2.1 + lf.ph) * 0.35, y, lf.z0);
        lf.m.rotation.set(t * 2.4 + lf.ph, t * 1.7, Math.sin(t * 3 + lf.ph) * 0.6);
      }
    },
  };
}

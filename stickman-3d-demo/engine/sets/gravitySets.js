import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  createPaintedMaterial,
  createSignTexture,
  addHeroOutline,
} from '../materials/painted.js';
import { mulberry32, clamp } from '../prng.js';

function makeRoundedBox(w, h, d, r, mat, cast = true, recv = true) {
  const geo = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) * 0.4));
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = recv;
  return m;
}

/**
 * SET 1: Sunlit Painted 3D Apple Orchard (tree, falling hero apple, chalkboard "GRAVITY = 9.8 m/s²", fence)
 */
export function buildAppleOrchard() {
  const root = new THREE.Group();
  const grassMat = createPaintedMaterial({ key: 'grav-grass', baseColor: '#5da647', pattern: 'panels', inkLines: false, repeat: [4, 4], roughness: 0.85 });
  const barkMat = createPaintedMaterial({ key: 'grav-bark', baseColor: '#6e472b', pattern: 'cinder', roughness: 0.88 });
  const leafMat = createPaintedMaterial({ key: 'grav-leaf', baseColor: '#3c8c36', pattern: 'panels', inkLines: false, roughness: 0.8 });
  const woodMat = createPaintedMaterial({ key: 'grav-wood', baseColor: '#9c6b42', pattern: 'panels', roughness: 0.78 });
  const skyMat = createPaintedMaterial({ key: 'grav-sky', baseColor: '#82c8f5', pattern: 'panels', inkLines: false, roughness: 1.0 });

  const grass = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), grassMat);
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  root.add(grass);

  const sky = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), skyMat);
  sky.position.set(0, 6, -5.5);
  root.add(sky);

  // Soft clouds
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });
  for (const [cx, cy, cz, sc] of [[-2.1, 4.5, -4.6, 1.0], [1.7, 5.1, -4.8, 1.2]]) {
    const cg = new THREE.Group();
    for (const [ox, oy, r] of [[-0.5, 0, 0.42], [0, 0.16, 0.55], [0.55, 0, 0.40]]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 10), cloudMat);
      puff.position.set(ox, oy, 0);
      cg.add(puff);
    }
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(sc);
    root.add(cg);
  }

  // Wooden fence behind
  for (let i = -6; i <= 6; i++) {
    const p = makeRoundedBox(0.35, 1.5, 0.10, 0.03, woodMat);
    p.position.set(i * 0.44, 0.75, -1.9);
    root.add(p);
  }

  // Stylized Apple Tree on right
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.7, 12), barkMat);
  trunk.position.set(0.95, 1.35, -0.75);
  trunk.castShadow = true;
  root.add(trunk);

  for (const [lx, ly, lz, r] of [[0.95, 3.0, -0.75, 1.05], [0.25, 2.75, -0.55, 0.78], [1.55, 2.7, -0.65, 0.75]]) {
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
    crown.position.set(lx, ly, lz);
    crown.castShadow = true;
    root.add(crown);
  }

  // Hero Falling Apple (outlined!)
  const appleGroup = new THREE.Group();
  const appleMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), new THREE.MeshStandardMaterial({ color: 0xe02828, roughness: 0.38 }));
  appleMesh.castShadow = true;
  addHeroOutline(appleMesh, 1.09);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), barkMat);
  stem.position.y = 0.20;
  appleGroup.add(appleMesh, stem);
  appleGroup.position.set(0.22, 2.35, -0.25);
  root.add(appleGroup);

  // Chalkboard Sign: "GRAVITY / 9.8 m/s²"
  const signTex = createSignTexture({ title: 'GRAVITY', subtitle: '9.8 M/S²', bg: '#1e382b', accent: '#ffd84a', fg: '#ffffff' });
  const board = makeRoundedBox(1.32, 0.72, 0.08, 0.03, new THREE.MeshStandardMaterial({
    map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.22, roughness: 0.65,
  }));
  board.position.set(-1.15, 1.48, -1.15);
  addHeroOutline(board, 1.03);
  const legL = makeRoundedBox(0.08, 1.4, 0.08, 0.02, woodMat); legL.position.set(-1.55, 0.7, -1.18);
  const legR = makeRoundedBox(0.08, 1.4, 0.08, 0.02, woodMat); legR.position.set(-0.75, 0.7, -1.18);
  root.add(board, legL, legR);

  // Optional glowing "invisible rope" visual for shot 3-4
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xffd84a, emissive: 0xffa629, emissiveIntensity: 0.9 });
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 8), ropeMat);
  rope.position.set(0.22, 1.15, -0.25);
  rope.visible = false;
  root.add(rope);

  return {
    root,
    update(t, opts = {}) {
      rope.visible = !!opts.showRope;
      if (opts.dropApple) {
        const dt = Math.max(0, t - (opts.dropAt ?? 0.5));
        const y = Math.max(0.18, 2.35 - 4.9 * dt * dt);
        appleGroup.position.y = y;
        const hit = y <= 0.19;
        appleGroup.scale.set(hit ? 1.18 : 1, hit ? 0.82 : 1, hit ? 1.18 : 1);
      } else {
        appleGroup.position.y = 2.35 + Math.sin(t * 3) * 0.04;
        appleGroup.scale.set(1, 1, 1);
      }
    },
  };
}

/**
 * SET 2: Vacuum Drop Tower Lab (glass chamber, bowling ball + feather falling side-by-side at SAME speed!)
 */
export function buildDropTower() {
  const root = new THREE.Group();
  const wallMat = createPaintedMaterial({ key: 'lab-wall', baseColor: '#4c6073', pattern: 'panels', repeat: [3, 2], roughness: 0.7 });
  const floorMat = createPaintedMaterial({ key: 'lab-floor', baseColor: '#dce3ea', pattern: 'checker', patternColor: '#25313d', repeat: [5, 5], roughness: 0.4 });
  const darkMetal = createPaintedMaterial({ key: 'lab-metal', baseColor: '#2a3542', pattern: 'panels', roughness: 0.55 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const backWall = makeRoundedBox(8.5, 5.5, 0.3, 0.04, wallMat, false, true);
  backWall.position.set(0, 2.75, -1.8);
  root.add(backWall);

  // Giant Glass Vacuum Chamber Cylinder (center-right)
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.22, 24), darkMetal);
  basePlate.position.set(0.45, 0.11, -0.55);
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.24, 24), darkMetal);
  topCap.position.set(0.45, 3.15, -0.55);
  const glassCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.86, 2.9, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xa8e6ff, transparent: true, opacity: 0.22, roughness: 0.12, side: THREE.DoubleSide })
  );
  glassCyl.position.set(0.45, 1.65, -0.55);
  root.add(basePlate, topCap, glassCyl);

  // Hero Bowling Ball (dark glossy blue-black, outlined!)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), new THREE.MeshStandardMaterial({ color: 0x1c2541, roughness: 0.25, metalness: 0.2 }));
  ball.castShadow = true;
  addHeroOutline(ball, 1.08);
  ball.position.set(0.15, 2.65, -0.55);
  root.add(ball);

  // Hero Bright White/Gold Feather (outlined!)
  const featherGroup = new THREE.Group();
  const vane = makeRoundedBox(0.18, 0.44, 0.04, 0.02, new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xffe4a0, emissiveIntensity: 0.25 }));
  addHeroOutline(vane, 1.10);
  featherGroup.add(vane);
  featherGroup.rotation.z = 0.25;
  featherGroup.position.set(0.75, 2.65, -0.55);
  root.add(featherGroup);

  // Readable 3D Lab Sign: "VACUUM CHAMBER / AIR: 0%"
  const signTex = createSignTexture({ title: 'VACUUM CHAMBER', subtitle: 'AIR: 0%', bg: '#153a54', accent: '#38d96b', fg: '#ffffff' });
  const sign = makeRoundedBox(1.55, 0.68, 0.08, 0.03, new THREE.MeshStandardMaterial({
    map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.32,
  }));
  sign.position.set(0.45, 3.72, -1.55);
  addHeroOutline(sign, 1.03);
  root.add(sign);

  // Vacuum Pump & Hose on left
  const pump = makeRoundedBox(0.75, 0.65, 0.55, 0.06, createPaintedMaterial({ key: 'pump-red', baseColor: '#c9382b', pattern: 'panels' }));
  pump.position.set(-1.65, 0.33, -0.85);
  addHeroOutline(pump, 1.04);
  root.add(pump);

  return {
    root,
    update(t, opts = {}) {
      if (opts.dropPhase) {
        const dt = Math.max(0, t - (opts.dropAt ?? 18.0));
        const y = Math.max(0.45, 2.65 - 1.45 * dt * dt);
        ball.position.y = y;
        featherGroup.position.y = y; // EXACT SAME SPEED IN VACUUM!
        if (y <= 0.46) {
          ball.scale.set(1.14, 0.86, 1.14);
        } else {
          ball.scale.set(1, 1, 1);
        }
      } else {
        ball.position.y = 2.65;
        featherGroup.position.y = 2.65;
        ball.scale.set(1, 1, 1);
      }
    },
  };
}

/**
 * SET 3: Curved Spacetime Trampoline Grid (actual vertex-displaced 3D gravity well + glowing Sun + orbiting Earth!)
 */
export function buildTrampolineSpacetime() {
  const root = new THREE.Group();

  // Starfield backdrop
  const rng = mulberry32(4242);
  const starPos = [];
  for (let i = 0; i < 240; i++) {
    starPos.push((rng() - 0.5) * 24, (rng() - 0.5) * 20 + 2, -6 - rng() * 10);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  root.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08 })));

  // Curved Spacetime Rubber Sheet (deformed PlaneGeometry with glowing cyan wireframe grid!)
  const gridGeo = new THREE.PlaneGeometry(7.2, 7.2, 32, 32);
  gridGeo.rotateX(-Math.PI / 2);
  const pos = gridGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const dip = -1.65 / (1 + r * r * 0.72); // real 3D gravity well funnel!
    pos.setY(i, dip + 1.45);
  }
  gridGeo.computeVertexNormals();

  const sheetMat = new THREE.MeshStandardMaterial({
    color: 0x0b2545,
    emissive: 0x0a2e52,
    emissiveIntensity: 0.5,
    roughness: 0.6,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.75,
  });
  const sheet = new THREE.Mesh(gridGeo, sheetMat);
  const wire = new THREE.Mesh(
    gridGeo,
    new THREE.MeshBasicMaterial({ color: 0x38d8ff, wireframe: true, transparent: true, opacity: 0.65 })
  );
  wire.position.y = 0.015;
  root.add(sheet, wire);

  // Heavy Glowing Golden Sun sitting inside the gravity well!
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 20, 20),
    new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xff9f1c, emissiveIntensity: 1.4, roughness: 0.3 })
  );
  sun.position.set(0, 0.72, 0);
  addHeroOutline(sun, 1.05);
  root.add(sun);

  // Painted 3D Earth rolling around the curved fabric!
  const earthMat = createPaintedMaterial({ key: 'st-earth', baseColor: '#2a7de1', pattern: 'cinder', patternColor: '#3cb371', roughness: 0.5 });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), earthMat);
  addHeroOutline(earth, 1.08);
  root.add(earth);

  // Readable 3D sign floating in cosmos: "CURVED SPACETIME"
  const signTex = createSignTexture({ title: 'EINSTEIN', subtitle: 'CURVED SPACE', bg: '#0c1d36', accent: '#38d8ff', fg: '#ffffff' });
  const sign = makeRoundedBox(1.65, 0.62, 0.08, 0.03, new THREE.MeshStandardMaterial({
    map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.35,
  }));
  sign.position.set(0, 3.05, -2.2);
  root.add(sign);

  return {
    root,
    update(t) {
      const a = t * 1.45;
      const r = 1.95;
      const dip = -1.65 / (1 + r * r * 0.72);
      earth.position.set(Math.cos(a) * r, dip + 1.45 + 0.28, Math.sin(a) * r);
      earth.rotation.y = t * 2.2;
      sun.rotation.y = t * 0.5;
    },
  };
}

/**
 * SET 4: Orbit Space Exterior (painted Earth + atmosphere glow + orbiting space station + orbital curve)
 */
export function buildOrbitSpace() {
  const root = new THREE.Group();
  const rng = mulberry32(9901);
  const starPos = [];
  for (let i = 0; i < 260; i++) {
    starPos.push((rng() - 0.5) * 26, (rng() - 0.5) * 22 + 1, -7 - rng() * 10);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  root.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08 })));

  // Painted Earth
  const earthMat = createPaintedMaterial({ key: 'orb-earth', baseColor: '#2474d6', pattern: 'cinder', patternColor: '#43b55c', dabs: 700, roughness: 0.55 });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1.45, 24, 24), earthMat);
  earth.position.set(0, 0.35, -1.2);
  addHeroOutline(earth, 1.025);
  root.add(earth);

  // Glowing cyan orbital path ring around Earth
  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.025, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.75 })
  );
  orbitRing.position.copy(earth.position);
  orbitRing.rotation.x = 1.18;
  root.add(orbitRing);

  // Stylized Space Station orbiting around the ring!
  const station = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.55, 10), new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.4 }));
  body.rotation.z = Math.PI / 2;
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x1e40af, emissiveIntensity: 0.5, roughness: 0.3 });
  const pL = makeRoundedBox(0.18, 0.75, 0.03, 0.01, panelMat); pL.position.x = -0.32;
  const pR = makeRoundedBox(0.18, 0.75, 0.03, 0.01, panelMat); pR.position.x = 0.32;
  station.add(body, pL, pR);
  root.add(station);

  // Sign: "90% EARTH GRAVITY / FALLING SIDEWAYS"
  const signTex = createSignTexture({ title: '90% GRAVITY', subtitle: 'FALLING SIDEWAYS', bg: '#0c2340', accent: '#ffd84a', fg: '#ffffff' });
  const sign = makeRoundedBox(1.85, 0.65, 0.08, 0.03, new THREE.MeshStandardMaterial({
    map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.32,
  }));
  sign.position.set(0, 3.0, -2.5);
  root.add(sign);

  return {
    root,
    update(t) {
      earth.rotation.y = t * 0.25;
      const a = t * 1.15;
      const r = 2.05;
      station.position.set(
        earth.position.x + Math.cos(a) * r,
        earth.position.y + Math.sin(a) * r * Math.cos(1.18),
        earth.position.z + Math.sin(a) * r * Math.sin(1.18)
      );
      station.rotation.z = a;
    },
  };
}

/**
 * SET 5: Black Hole Time Dilation (swirling golden accretion disk + slowing clock face!)
 */
export function buildBlackHoleEdge() {
  const root = new THREE.Group();
  const rng = mulberry32(7777);
  const starPos = [];
  for (let i = 0; i < 250; i++) {
    starPos.push((rng() - 0.5) * 24, (rng() - 0.5) * 20 + 2, -6 - rng() * 10);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  root.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffe4b5, size: 0.08 })));

  // Event Horizon Sphere (pure black)
  const bh = new THREE.Mesh(new THREE.SphereGeometry(0.82, 24, 24), new THREE.MeshBasicMaterial({ color: 0x030305 }));
  bh.position.set(0, 1.55, -1.2);
  root.add(bh);

  // Swirling Golden Accretion Disk Rings
  const disk = new THREE.Group();
  disk.position.copy(bh.position);
  disk.rotation.x = 1.25;
  disk.rotation.y = -0.2;
  for (const [r, tube, col] of [[1.28, 0.14, 0xffb703], [1.62, 0.10, 0xfb8500], [1.95, 0.06, 0xffd166]]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, tube, 10, 42),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.15, roughness: 0.3 })
    );
    disk.add(ring);
  }
  root.add(disk);

  // Glowing Halos behind black hole
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.05, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xffd166 })
  );
  halo.position.copy(bh.position);
  root.add(halo);

  // Slowing 3D Clock Prop floating in foreground-right
  const clockGroup = new THREE.Group();
  clockGroup.position.set(0.85, 2.55, 0.15);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.10, 20), new THREE.MeshStandardMaterial({ color: 0xe3a83c, roughness: 0.35, metalness: 0.6 }));
  rim.rotation.x = Math.PI / 2;
  addHeroOutline(rim, 1.06);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.39, 20), new THREE.MeshBasicMaterial({ color: 0xfbfbf9 }));
  face.position.z = 0.06;
  const handPivot = new THREE.Group();
  handPivot.position.z = 0.08;
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.30, 0.02), new THREE.MeshBasicMaterial({ color: 0x231a17 }));
  hand.position.y = 0.12;
  handPivot.add(hand);
  clockGroup.add(rim, face, handPivot);
  root.add(clockGroup);

  // Sign: "1 HOUR = 7 YEARS"
  const signTex = createSignTexture({ title: 'TIME WARP', subtitle: '1 HOUR = 7 YEARS', bg: '#1c1026', accent: '#ffb703', fg: '#ffffff' });
  const sign = makeRoundedBox(1.75, 0.62, 0.08, 0.03, new THREE.MeshStandardMaterial({
    map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.35,
  }));
  sign.position.set(-0.2, 3.25, -1.8);
  root.add(sign);

  return {
    root,
    update(t) {
      disk.rotation.z = t * 1.8;
      // Clock hand noticeably ticks slowly!
      handPivot.rotation.z = -t * 0.45;
    },
  };
}

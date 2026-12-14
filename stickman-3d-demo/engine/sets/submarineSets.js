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

function makeAnimatedMonitorCanvas(mode = 'depth') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return {
    canvas: c,
    ctx: c.getContext('2d'),
    tex,
    update(t, alarm = false) {
      const ctx = this.ctx;
      ctx.fillStyle = alarm ? '#24090d' : '#081b2a';
      ctx.fillRect(0, 0, 512, 320);

      // Grid
      ctx.strokeStyle = alarm ? 'rgba(255,70,70,0.22)' : 'rgba(60,210,255,0.18)';
      ctx.lineWidth = 2;
      for (let x = 0; x < 512; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 320); ctx.stroke();
      }
      for (let y = 0; y < 320; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
      }

      if (mode === 'depth') {
        // Pressure waveform
        ctx.strokeStyle = alarm ? '#ff4444' : '#3ce8ff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let x = 0; x < 512; x += 8) {
          const y = 175 + Math.sin(x * 0.035 + t * 5) * (alarm ? 55 : 22) + Math.cos(x * 0.09 - t * 3) * 14;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Header banner
        ctx.fillStyle = alarm ? '#e02424' : '#125a7a';
        ctx.fillRect(18, 16, 476, 56);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 34px "Poppins", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(alarm ? 'HULL PRESSURE: 30 BAR!' : 'DEPTH: 300M  SEALED', 256, 55);

        // Big readout
        ctx.fillStyle = alarm ? '#ffd84a' : '#7ef9ff';
        ctx.font = '800 56px "Poppins", Arial, sans-serif';
        const val = alarm ? (28.5 + Math.sin(t * 14) * 1.8).toFixed(1) : '30.0';
        ctx.fillText(`${val} BAR`, 256, 282);
      } else {
        // Sonar sweep
        const cx = 256, cy = 160, r = 120;
        ctx.strokeStyle = '#3ce8ff';
        ctx.lineWidth = 3;
        for (const rr of [40, 80, 120]) {
          ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
        }
        const ang = (t * 2.4) % (Math.PI * 2);
        ctx.strokeStyle = '#7ef9ff';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        ctx.stroke();
      }
      this.tex.needsUpdate = true;
    },
  };
}

function createGodRayMesh({ color = 0x8ae8ff, opacity = 0.16, height = 7, topR = 0.4, botR = 1.9 } = {}) {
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

function createBubbleField(count = 70, bounds = { x: [-4, 4], y: [0, 5], z: [-4, 2] }, seed = 101) {
  const rng = mulberry32(seed);
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.055, 10, 10);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xbff4ff,
    emissive: 0x3898c0,
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.72,
  });
  const items = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    const s = 0.4 + rng() * 1.4;
    m.scale.setScalar(s);
    const x0 = bounds.x[0] + rng() * (bounds.x[1] - bounds.x[0]);
    const y0 = bounds.y[0] + rng() * (bounds.y[1] - bounds.y[0]);
    const z0 = bounds.z[0] + rng() * (bounds.z[1] - bounds.z[0]);
    m.position.set(x0, y0, z0);
    group.add(m);
    items.push({ m, x0, y0, z0, speed: 0.35 + rng() * 0.65, phase: rng() * 6.28 });
  }
  return {
    group,
    update(t) {
      const span = bounds.y[1] - bounds.y[0];
      for (const it of items) {
        it.m.position.y = bounds.y[0] + ((it.y0 - bounds.y[0] + t * it.speed) % span);
        it.m.position.x = it.x0 + Math.sin(t * 2.2 + it.phase) * 0.08;
      }
    },
  };
}

/**
 * SET 1: Submarine Bulkhead Corridor (richly dressed with 30+ props, hero outlined hatch & wheel)
 */
export function buildBulkheadCorridor() {
  const root = new THREE.Group();
  const wallMat = createPaintedMaterial({ key: 'sub-wall', baseColor: '#4e6478', pattern: 'panels', repeat: [3, 2], roughness: 0.68 });
  const floorMat = createPaintedMaterial({ key: 'sub-floor', baseColor: '#dce3ea', pattern: 'checker', patternColor: '#26323e', repeat: [5, 5], roughness: 0.35, metalness: 0.25 });
  const darkMetal = createPaintedMaterial({ key: 'dark-metal', baseColor: '#2b3844', pattern: 'panels', roughness: 0.55, metalness: 0.35 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe3a83c, roughness: 0.35, metalness: 0.65 });
  const hazardMat = createPaintedMaterial({ key: 'hazard', baseColor: '#f5c518', pattern: 'hazard', patternColor: '#231a17', repeat: [4, 1], roughness: 0.65 });
  const pipeMat = createPaintedMaterial({ key: 'pipe-orange', baseColor: '#d96b27', pattern: 'panels', roughness: 0.55 });
  const tealPipeMat = createPaintedMaterial({ key: 'pipe-teal', baseColor: '#2a8f85', pattern: 'panels', roughness: 0.55 });

  // Floor, ceiling, back wall, side walls
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const backWall = makeRoundedBox(8, 5, 0.3, 0.04, wallMat, false, true);
  backWall.position.set(0, 2.5, -1.6);
  root.add(backWall);

  const leftWall = makeRoundedBox(0.3, 5, 8, 0.04, wallMat, false, true);
  leftWall.position.set(-2.9, 2.5, 1.5);
  root.add(leftWall);

  const rightWall = makeRoundedBox(0.3, 5, 8, 0.04, wallMat, false, true);
  rightWall.position.set(2.9, 2.5, 1.5);
  root.add(rightWall);

  const ceiling = makeRoundedBox(8, 0.3, 8, 0.04, darkMetal, false, true);
  ceiling.position.set(0, 4.7, 1.5);
  root.add(ceiling);

  // Structural hull ribs (chunky beveled arches)
  for (const z of [-1.2, 0.4, 2.0]) {
    const ribL = makeRoundedBox(0.26, 4.7, 0.28, 0.05, darkMetal);
    ribL.position.set(-2.68, 2.35, z);
    const ribR = makeRoundedBox(0.26, 4.7, 0.28, 0.05, darkMetal);
    ribR.position.set(2.68, 2.35, z);
    const ribT = makeRoundedBox(5.6, 0.28, 0.28, 0.05, darkMetal);
    ribT.position.set(0, 4.5, z);
    root.add(ribL, ribR, ribT);
  }

  // Hazard baseboard trim
  const trim = makeRoundedBox(5.6, 0.22, 0.08, 0.02, hazardMat);
  trim.position.set(0, 0.12, -1.42);
  root.add(trim);

  // HERO PROP: Heavy Submarine Hatch Door (selective inverted-hull ink outline!)
  const hatchGroup = new THREE.Group();
  hatchGroup.position.set(0.55, 1.38, -1.38);
  const frame = makeRoundedBox(1.52, 2.38, 0.24, 0.14, darkMetal);
  addHeroOutline(frame, 1.03);
  hatchGroup.add(frame);

  const doorPanelMat = createPaintedMaterial({ key: 'hatch-door', baseColor: '#6f8799', pattern: 'hull', roughness: 0.55, metalness: 0.3 });
  const doorPanel = makeRoundedBox(1.22, 2.06, 0.28, 0.12, doorPanelMat);
  doorPanel.position.z = 0.05;
  addHeroOutline(doorPanel, 1.035);
  hatchGroup.add(doorPanel);

  // Brass locking wheel (hero outlined, animatable rotation)
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0, 0.02, 0.26);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 12, 24), brassMat);
  wheelRim.castShadow = true;
  addHeroOutline(wheelRim, 1.08);
  wheelGroup.add(wheelRim);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.62, 10), brassMat);
    spoke.rotation.z = (i * Math.PI) / 4;
    wheelGroup.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 14), darkMetal);
  hub.rotation.x = Math.PI / 2;
  wheelGroup.add(hub);
  hatchGroup.add(wheelGroup);

  // Small brass porthole in top of hatch
  const portRing = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.04, 10, 20), brassMat);
  portRing.position.set(0, 0.66, 0.20);
  const portGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.18, 20),
    new THREE.MeshStandardMaterial({ color: 0x105b85, emissive: 0x0b6b99, emissiveIntensity: 1.1, roughness: 0.1 })
  );
  portGlass.position.set(0, 0.66, 0.19);
  hatchGroup.add(portRing, portGlass);
  root.add(hatchGroup);

  // Readable 3D Warning Sign above/beside hatch
  const signTex = createSignTexture({ title: 'DEPTH: 300M', subtitle: 'DO NOT PULL', bg: '#b82525', accent: '#ffd84a' });
  const signMesh = makeRoundedBox(1.38, 0.68, 0.08, 0.02, new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.35,
    roughness: 0.5,
  }));
  signMesh.position.set(0.55, 2.95, -1.36);
  addHeroOutline(signMesh, 1.03);
  root.add(signMesh);

  // Status indicator lamp (switches red/green)
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x38d96b, emissive: 0x22cc55, emissiveIntensity: 1.8 });
  const statusLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), lampMat);
  statusLamp.position.set(1.48, 2.32, -1.36);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.08, 14), darkMetal);
  lampBase.rotation.x = Math.PI / 2;
  lampBase.position.set(1.48, 2.32, -1.43);
  root.add(statusLamp, lampBase);

  // Dense set dressing: Pipes along walls, valves, lockers, fire extinguisher, gauges, crates
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 5.4, 12), i === 1 ? pipeMat : tealPipeMat);
    p.rotation.z = Math.PI / 2;
    p.position.set(0, 3.65 + i * 0.24, -1.36);
    p.castShadow = true;
    root.add(p);
  }
  for (let i = 0; i < 2; i++) {
    const vp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 12), pipeMat);
    vp.position.set(-2.35 + i * 0.22, 2.2, -1.34);
    root.add(vp);
  }
  // Red hand valves on left wall
  const redValveMat = new THREE.MeshStandardMaterial({ color: 0xd9342b, roughness: 0.45 });
  for (const vy of [1.4, 2.1]) {
    const v = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 10, 16), redValveMat);
    v.position.set(-2.35, vy, -1.24);
    root.add(v);
  }

  // Crew locker & toolbox on left
  const locker = makeRoundedBox(0.85, 2.1, 0.55, 0.05, createPaintedMaterial({ key: 'locker', baseColor: '#3a556e', pattern: 'panels' }));
  locker.position.set(-1.75, 1.05, -1.12);
  root.add(locker);

  const toolbox = makeRoundedBox(0.55, 0.30, 0.32, 0.04, new THREE.MeshStandardMaterial({ color: 0xd9342b, roughness: 0.5 }));
  toolbox.position.set(-1.72, 2.25, -1.10);
  addHeroOutline(toolbox, 1.05);
  root.add(toolbox);

  // Fire extinguisher on right
  const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.58, 14), redValveMat);
  ext.position.set(2.05, 1.35, -1.32);
  ext.castShadow = true;
  root.add(ext);

  // Overhead fluorescent light fixtures
  const lightBarMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff2ff, emissiveIntensity: 2.2 });
  for (const z of [-0.5, 1.2]) {
    const housing = makeRoundedBox(1.8, 0.12, 0.28, 0.03, darkMetal);
    housing.position.set(0, 4.52, z);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.18), lightBarMat);
    bar.position.set(0, 4.44, z);
    root.add(housing, bar);
  }

  // Pressure gauge on wall
  const gaugeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 20), brassMat);
  gaugeRing.rotation.x = Math.PI / 2;
  gaugeRing.position.set(-0.68, 2.25, -1.42);
  const gaugeFace = new THREE.Mesh(new THREE.CircleGeometry(0.20, 20), new THREE.MeshBasicMaterial({ color: 0xfbfbf9 }));
  gaugeFace.position.set(-0.68, 2.25, -1.375);
  root.add(gaugeRing, gaugeFace);

  // Subtle dry interior dust motes (tiny warm flecks, NOT bubbles)
  const dustGroup = new THREE.Group();
  const dustRng = mulberry32(77);
  const dustGeo = new THREE.SphereGeometry(0.012, 6, 6);
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4, transparent: true, opacity: 0.42 });
  const dustItems = [];
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(dustGeo, dustMat);
    const x0 = -2.2 + dustRng() * 4.4;
    const y0 = 0.5 + dustRng() * 3.4;
    const z0 = -1.1 + dustRng() * 2.4;
    m.position.set(x0, y0, z0);
    dustGroup.add(m);
    dustItems.push({ m, x0, y0, phase: dustRng() * 6.28 });
  }
  root.add(dustGroup);

  return {
    root,
    update(t, shotOpts = {}) {
      if (shotOpts.wheelSpin) {
        wheelGroup.rotation.z = Math.sin(t * 16) * 0.12; // straining tug!
      } else {
        wheelGroup.rotation.z = 0;
      }
      if (shotOpts.lampColor === 'green') {
        lampMat.color.setHex(0x38d96b);
        lampMat.emissive.setHex(0x22ee66);
      } else {
        lampMat.color.setHex(0xff3b30);
        lampMat.emissive.setHex(0xff2222);
      }
      for (const it of dustItems) {
        it.m.position.y = it.y0 + Math.sin(t * 0.9 + it.phase) * 0.12;
        it.m.position.x = it.x0 + Math.cos(t * 0.7 + it.phase) * 0.08;
      }
    },
  };
}

/**
 * SET 2: Submarine Control Room (moody blue + glowing red/cyan monitors + sweeping alarm)
 */
export function buildControlRoom() {
  const root = new THREE.Group();
  const wallMat = createPaintedMaterial({ key: 'ctrl-wall', baseColor: '#1f2d42', pattern: 'panels', repeat: [3, 2], roughness: 0.72 });
  const floorMat = createPaintedMaterial({ key: 'ctrl-floor', baseColor: '#182433', pattern: 'deck-grate', patternColor: '#0e1620', repeat: [5, 5], roughness: 0.48, metalness: 0.35 });
  const consoleMat = createPaintedMaterial({ key: 'console', baseColor: '#2d3f54', pattern: 'panels', roughness: 0.6 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe3a83c, roughness: 0.35, metalness: 0.65 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const backWall = makeRoundedBox(8, 5, 0.3, 0.04, wallMat, false, true);
  backWall.position.set(0, 2.5, -1.8);
  root.add(backWall);

  // Main curved-look instrument console
  const consoleDesk = makeRoundedBox(4.4, 1.05, 0.9, 0.08, consoleMat);
  consoleDesk.position.set(0, 0.52, -0.95);
  root.add(consoleDesk);

  // Glowing buttons on console
  const btnColors = [0x3ce8ff, 0xff3b30, 0xffd84a, 0x38d96b];
  for (let i = 0; i < 12; i++) {
    const c = btnColors[i % btnColors.length];
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.06, 0.14),
      new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.5 })
    );
    b.position.set(-1.6 + i * 0.29, 1.07, -0.78);
    root.add(b);
  }

  // Hero animated Pressure Monitor (center)
  const depthMon = makeAnimatedMonitorCanvas('depth');
  const monFrame = makeRoundedBox(2.15, 1.38, 0.16, 0.06, consoleMat);
  monFrame.position.set(0, 2.45, -1.55);
  addHeroOutline(monFrame, 1.025);
  const monScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.94, 1.18),
    new THREE.MeshStandardMaterial({ map: depthMon.tex, emissiveMap: depthMon.tex, emissive: 0xffffff, emissiveIntensity: 0.78, roughness: 0.4 })
  );
  monScreen.position.set(0, 2.45, -1.46);
  root.add(monFrame, monScreen);

  // Side sonar monitor
  const sonarMon = makeAnimatedMonitorCanvas('sonar');
  const sideFrame = makeRoundedBox(1.25, 0.95, 0.14, 0.05, consoleMat);
  sideFrame.position.set(-1.85, 2.35, -1.52);
  const sideScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08, 0.78),
    new THREE.MeshStandardMaterial({ map: sonarMon.tex, emissiveMap: sonarMon.tex, emissive: 0xffffff, emissiveIntensity: 1.1 })
  );
  sideScreen.position.set(-1.85, 2.35, -1.44);
  root.add(sideFrame, sideScreen);

  // Giant analog pressure dial with animated red needle
  const dialGroup = new THREE.Group();
  dialGroup.position.set(1.62, 2.42, -1.50);
  const dialRim = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.50, 0.12, 24), brassMat);
  dialRim.rotation.x = Math.PI / 2;
  addHeroOutline(dialRim, 1.05);
  const dialFace = new THREE.Mesh(new THREE.CircleGeometry(0.44, 24), new THREE.MeshBasicMaterial({ color: 0xfbfbf9 }));
  dialFace.position.z = 0.07;
  // Red danger arc
  const dangerArc = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.42, 16, 1, -0.35, 1.1),
    new THREE.MeshBasicMaterial({ color: 0xe02424, side: THREE.DoubleSide })
  );
  dangerArc.position.z = 0.075;
  const needlePivot = new THREE.Group();
  needlePivot.position.z = 0.09;
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.36, 0.02), new THREE.MeshBasicMaterial({ color: 0x231a17 }));
  needle.position.y = 0.14;
  needlePivot.add(needle);
  dialGroup.add(dialRim, dialFace, dangerArc, needlePivot);
  root.add(dialGroup);

  // Periscope pole
  const peri = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 4.6, 16), brassMat);
  peri.position.set(1.55, 2.3, 0.35);
  root.add(peri);

  // Sweeping red alarm light
  const alarmBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.24, 14),
    new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff1111, emissiveIntensity: 3.2 })
  );
  alarmBeacon.position.set(0, 3.65, -1.4);
  const alarmSpot = new THREE.PointLight(0xff2222, 18, 9);
  alarmSpot.position.set(0, 3.4, -1.0);
  root.add(alarmBeacon, alarmSpot);

  return {
    root,
    update(t) {
      depthMon.update(t, true);
      sonarMon.update(t, false);
      // Needle slams violently into red zone
      needlePivot.rotation.z = -1.25 + Math.sin(t * 24) * 0.08;
      alarmSpot.intensity = 10 + Math.abs(Math.sin(t * 9)) * 24;
    },
  };
}

/**
 * SET 3: Cut-away Hull Cross-Section Diorama (ant-farm slice: warm interior | hull hatch | deep ocean)
 */
export function buildHullCrossSection() {
  const root = new THREE.Group();
  const hullMat = createPaintedMaterial({ key: 'hull-cut', baseColor: '#3d5163', pattern: 'hull', roughness: 0.62 });
  const interiorMat = createPaintedMaterial({ key: 'int-warm', baseColor: '#c9d6df', pattern: 'cinder', roughness: 0.72 });
  const oceanBackMat = createPaintedMaterial({ key: 'ocean-bg', baseColor: '#0c3b61', pattern: 'panels', dabs: 700, inkLines: false, roughness: 0.9 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe3a83c, roughness: 0.35, metalness: 0.65 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0xf28a2e, roughness: 0.65 });

  // Ocean backdrop
  const oceanBg = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), oceanBackMat);
  oceanBg.position.set(0, 2.2, -2.5);
  root.add(oceanBg);

  // Left side: Warm lit submarine interior slice
  const intBack = makeRoundedBox(3.2, 3.6, 0.25, 0.05, interiorMat, false, true);
  intBack.position.set(-1.6, 1.9, -1.1);
  const intFloor = makeRoundedBox(3.4, 0.32, 1.8, 0.05, hullMat);
  intFloor.position.set(-1.55, 0.16, -0.2);
  const intCeil = makeRoundedBox(3.4, 0.32, 1.8, 0.05, hullMat);
  intCeil.position.set(-1.55, 3.65, -0.2);
  root.add(intBack, intFloor, intCeil);

  // Center: Thick steel hull wall with doorway cutout (top + bottom jambs)
  const wallTop = makeRoundedBox(0.55, 1.25, 1.8, 0.06, hullMat);
  wallTop.position.set(0.15, 3.12, -0.2);
  addHeroOutline(wallTop, 1.03);
  const wallBot = makeRoundedBox(0.55, 0.85, 1.8, 0.06, hullMat);
  wallBot.position.set(0.15, 0.45, -0.2);
  addHeroOutline(wallBot, 1.03);
  root.add(wallTop, wallBot);

  // Inward-opening beveled hatch door (angled inward toward the warm interior!)
  const hatchPivot = new THREE.Group();
  hatchPivot.position.set(-0.08, 1.72, 0.3);
  const hatchSlab = makeRoundedBox(0.24, 1.68, 1.12, 0.05, createPaintedMaterial({ key: 'hatch-slab', baseColor: '#7a95a8', pattern: 'hull' }));
  addHeroOutline(hatchSlab, 1.04);
  const gasketRing = makeRoundedBox(0.10, 1.62, 1.18, 0.03, rubberMat);
  gasketRing.position.x = 0.12;
  hatchPivot.add(hatchSlab, gasketRing);
  root.add(hatchPivot);

  // Readable 3D diorama labels ("INSIDE" and "OCEAN: 30 TONS")
  const lblIn = makeRoundedBox(1.25, 0.45, 0.06, 0.02, new THREE.MeshStandardMaterial({
    map: createSignTexture({ title: 'SUBMARINE', subtitle: 'INSIDE', bg: '#2c5364', accent: '#ffd84a' }),
  }));
  lblIn.position.set(-1.6, 3.1, -0.92);
  const lblOut = makeRoundedBox(1.45, 0.52, 0.06, 0.02, new THREE.MeshStandardMaterial({
    map: createSignTexture({ title: 'DEEP OCEAN', subtitle: '30 TONS FORCE', bg: '#0c4a7a', accent: '#67e8f9' }),
  }));
  lblOut.position.set(1.45, 3.1, -0.5);
  root.add(lblIn, lblOut);

  // Glowing cyan 3D pressure arrows pushing INWARD from ocean toward hatch
  const arrows = [];
  const arrowMat = new THREE.MeshStandardMaterial({ color: 0x38d8ff, emissive: 0x1098cc, emissiveIntensity: 0.85, roughness: 0.35 });
  for (let i = 0; i < 3; i++) {
    const ag = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 12), arrowMat);
    shaft.rotation.z = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 12), arrowMat);
    head.rotation.z = Math.PI / 2;
    head.position.x = -0.52;
    ag.add(shaft, head);
    ag.position.set(1.55, 1.15 + i * 0.56, 0.1);
    root.add(ag);
    arrows.push(ag);
  }

  // Volumetric ocean god-rays on right
  for (let i = 0; i < 3; i++) {
    const ray = createGodRayMesh({ color: 0x6ce5ff, opacity: 0.15, height: 6.5, topR: 0.35, botR: 1.3 });
    ray.position.set(1.3 + i * 0.7, 2.5, -0.6);
    ray.rotation.z = -0.22;
    root.add(ray);
  }

  const bubbles = createBubbleField(60, { x: [0.5, 3.2], y: [0.1, 4.2], z: [-1.4, 1.0] }, 303);
  root.add(bubbles.group);

  return {
    root,
    update(t) {
      // Gently swing hatch inward to demonstrate inward opening, then seal tight
      const swing = Math.max(0, Math.sin(t * 2.1)) * 0.55;
      hatchPivot.rotation.y = swing;
      for (let i = 0; i < arrows.length; i++) {
        arrows[i].position.x = 1.45 - ((t * 1.4 + i * 0.33) % 0.65);
      }
      bubbles.update(t);
    },
  };
}

/**
 * SET 4: Macro Mechanism Close-Up (hatch rim + compressing orange rubber gasket + glowing pressure streams)
 */
export function buildHatchMacro() {
  const root = new THREE.Group();
  const hullMat = createPaintedMaterial({ key: 'macro-hull', baseColor: '#374c5e', pattern: 'hull', roughness: 0.52, metalness: 0.35 });
  const doorMat = createPaintedMaterial({ key: 'macro-door', baseColor: '#7591a6', pattern: 'hull', roughness: 0.48, metalness: 0.35 });
  const gasketMat = new THREE.MeshStandardMaterial({ color: 0xf28a2e, emissive: 0x8a3b08, emissiveIntensity: 0.35, roughness: 0.55 });
  const bgMat = createPaintedMaterial({ key: 'macro-ocean', baseColor: '#08253f', pattern: 'panels', inkLines: false, roughness: 0.9 });

  const bg = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), bgMat);
  bg.position.set(0, 1.5, -2.5);
  root.add(bg);

  // Heavy fixed hull lip on left
  const hullLip = makeRoundedBox(1.8, 3.6, 1.4, 0.12, hullMat);
  hullLip.position.set(-1.05, 1.5, 0);
  addHeroOutline(hullLip, 1.03);
  root.add(hullLip);

  // Thick orange rubber gasket (hero outlined, squashes under pressure!)
  const gasket = makeRoundedBox(0.32, 2.6, 1.1, 0.08, gasketMat);
  gasket.position.set(-0.02, 1.5, 0.12);
  addHeroOutline(gasket, 1.06);
  root.add(gasket);

  // Heavy beveled hatch plate pressing into the gasket from the right
  const hatchPlate = makeRoundedBox(1.5, 3.0, 1.25, 0.12, doorMat);
  hatchPlate.position.set(0.92, 1.5, 0.08);
  addHeroOutline(hatchPlate, 1.03);
  root.add(hatchPlate);

  // Glowing cyan pressure stream rings slamming into the hatch from right
  const streams = [];
  const streamMat = new THREE.MeshStandardMaterial({ color: 0x62f2ff, emissive: 0x20d4ff, emissiveIntensity: 2.2 });
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.7, 6, 12), streamMat);
    s.rotation.z = Math.PI / 2;
    s.position.set(2.1, 0.6 + i * 0.36, 0.35);
    root.add(s);
    streams.push(s);
  }

  // Sparkling compression glints along the rubber seal
  const glints = [];
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xfff3a8 });
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), glintMat);
    g.position.set(-0.02, 0.55 + i * 0.28, 0.72);
    root.add(g);
    glints.push(g);
  }

  const bubbles = createBubbleField(55, { x: [0.3, 3.0], y: [0, 3.2], z: [-1.0, 1.2] }, 404);
  root.add(bubbles.group);

  return {
    root,
    update(t) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 6.5);
      // Compress rubber gasket horizontally & bulge vertically
      gasket.scale.set(1 - pulse * 0.28, 1 + pulse * 0.07, 1 + pulse * 0.08);
      hatchPlate.position.x = 0.92 - pulse * 0.10;
      for (let i = 0; i < streams.length; i++) {
        streams[i].position.x = 2.4 - ((t * 2.6 + i * 0.27) % 1.4);
      }
      for (let i = 0; i < glints.length; i++) {
        const sc = Math.max(0.01, Math.sin(t * 10 + i * 1.1));
        glints[i].scale.setScalar(sc * 1.15);
        glints[i].rotation.z = t * 4 + i;
      }
      bubbles.update(t * 1.3);
    },
  };
}

/**
 * SET 5: Wide Deep-Sea Exterior (stylized painted 3D submarine cruising through ocean god-rays)
 */
export function buildOceanExterior() {
  const root = new THREE.Group();
  const oceanMat = createPaintedMaterial({ key: 'deep-sea', baseColor: '#0b385c', pattern: 'panels', dabs: 800, inkLines: false, roughness: 0.95 });
  const subYellow = createPaintedMaterial({ key: 'sub-yellow', baseColor: '#f2b824', pattern: 'hull', roughness: 0.45, metalness: 0.2 });
  const subNavy = createPaintedMaterial({ key: 'sub-navy', baseColor: '#1f3b5c', pattern: 'hull', roughness: 0.52, metalness: 0.25 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe3a83c, roughness: 0.3, metalness: 0.7 });

  // Deep ocean backdrop sphere/plane
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(30, 26), oceanMat);
  bg.position.set(0, 1, -7.5);
  root.add(bg);

  // Stylized Submarine Group
  const sub = new THREE.Group();
  sub.position.set(0, 1.45, 0);

  // Hull (capsule)
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.78, 2.35, 14, 24), subNavy);
  hull.rotation.z = Math.PI / 2;
  hull.castShadow = true;
  addHeroOutline(hull, 1.03);
  sub.add(hull);

  // Yellow racing stripe band
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.80, 0.80, 0.55, 24), subYellow);
  band.rotation.z = Math.PI / 2;
  band.position.x = 0.2;
  sub.add(band);

  // Conning tower (sail)
  const tower = makeRoundedBox(0.95, 0.85, 0.55, 0.12, subYellow);
  tower.position.set(0.15, 0.92, 0);
  addHeroOutline(tower, 1.04);
  sub.add(tower);

  // Periscope
  const peri = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 10), brassMat);
  peri.position.set(0.25, 1.55, 0);
  sub.add(peri);

  // Glowing warm portholes along hull
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xffe89e, emissive: 0xffc44d, emissiveIntensity: 2.2 });
  for (const px of [-0.65, 0.15, 0.95]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.045, 10, 18), brassMat);
    ring.position.set(px, 0.08, 0.78);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.18, 18), glowMat);
    glass.position.set(px, 0.08, 0.77);
    sub.add(ring, glass);
  }

  // Spinning rear propeller
  const propGroup = new THREE.Group();
  propGroup.position.set(-2.05, 0, 0);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.16), brassMat);
    blade.rotation.x = (i * Math.PI) / 2;
    propGroup.add(blade);
  }
  sub.add(propGroup);

  // Front headlight cone
  const beam = createGodRayMesh({ color: 0xfff0a8, opacity: 0.22, height: 4.0, topR: 0.15, botR: 1.25 });
  beam.rotation.z = Math.PI / 2;
  beam.position.set(3.8, -0.05, 0);
  sub.add(beam);

  root.add(sub);

  // Dramatic volumetric ocean god-rays from surface above
  for (let i = 0; i < 4; i++) {
    const ray = createGodRayMesh({ color: 0x72e8ff, opacity: 0.14, height: 11, topR: 0.5, botR: 1.9 });
    ray.position.set(-2.4 + i * 1.6, 3.0, -2.5);
    ray.rotation.z = -0.18;
    root.add(ray);
  }

  const bubbles = createBubbleField(90, { x: [-4.5, 4.5], y: [-1.5, 5.5], z: [-3.5, 2.2] }, 505);
  root.add(bubbles.group);

  return {
    root,
    update(t) {
      sub.position.y = 1.45 + Math.sin(t * 2.2) * 0.09;
      sub.rotation.z = Math.sin(t * 1.5) * 0.03;
      propGroup.rotation.x = t * 14;
      bubbles.update(t * 1.1);
    },
  };
}

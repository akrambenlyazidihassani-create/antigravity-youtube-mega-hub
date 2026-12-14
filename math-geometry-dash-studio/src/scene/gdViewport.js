import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { getWobbleRate, PRESETS } from '../math/blueprint.js';

const SPEED = 11.0;

export class GeometryDashViewport {
  constructor(canvas, blueprint = PRESETS[0], width = 940, height = 250) {
    this.canvas = canvas;
    this.width = width;
    this.height = height;
    this.blueprint = blueprint;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040508);
    this.scene.fog = new THREE.FogExp2(0x040508, 0.022);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 160);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.72,
      0.38,
      0.22
    );
    this.composer.addPass(this.bloomPass);

    const ambient = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(ambient);

    this.playerLight = new THREE.PointLight(0x60a5fa, 18, 22, 1.5);
    this.scene.add(this.playerLight);

    this.levelRoot = new THREE.Group();
    this.scene.add(this.levelRoot);

    this.buildPlayer();
    this.buildTrail();
    this.setBlueprint(blueprint);
  }

  setBlueprint(blueprint) {
    this.blueprint = blueprint;
    // Dispose GPU geometries & materials cleanly before rebuilding
    this.levelRoot.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m?.dispose());
      else if (obj.material) obj.material.dispose();
    });
    while (this.levelRoot.children.length > 0) {
      const child = this.levelRoot.children.pop();
      this.levelRoot.remove(child);
    }
    this.buildLevel();
  }

  makeWireBlock(w, h, d, colorHex) {
    const group = new THREE.Group();
    const geom = new THREE.BoxGeometry(w, h, d);
    const fillMat = new THREE.MeshStandardMaterial({
      color: 0x05070c,
      roughness: 0.35,
      metalness: 0.6,
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: 0.08,
    });
    group.add(new THREE.Mesh(geom, fillMat));

    const edges = new THREE.EdgesGeometry(geom);
    const lineMat = new THREE.LineBasicMaterial({ color: colorHex });
    group.add(new THREE.LineSegments(edges, lineMat));

    const innerGeom = new THREE.EdgesGeometry(new THREE.PlaneGeometry(w * 0.48, h * 0.48));
    const innerLine = new THREE.LineSegments(innerGeom, lineMat);
    innerLine.position.z = d * 0.505;
    group.add(innerLine);

    return group;
  }

  makeSpike(size, colorHex, inverted = false) {
    const group = new THREE.Group();
    const geom = new THREE.ConeGeometry(size * 0.48, size, 4);
    geom.rotateY(Math.PI / 4);
    if (inverted) geom.rotateZ(Math.PI);

    group.add(new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ color: 0x05070c })));
    group.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(geom),
        new THREE.LineBasicMaterial({ color: colorHex })
      )
    );
    return group;
  }

  makePortal(colorHex) {
    const group = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.09, 10, 32),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    outer.scale.set(0.55, 1.25, 1);
    outer.rotation.y = Math.PI / 2;
    group.add(outer);

    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.05, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    inner.scale.set(0.55, 1.25, 1);
    inner.rotation.y = Math.PI / 2;
    group.add(inner);

    return group;
  }

  makeOrb(colorHex) {
    const group = new THREE.Group();
    group.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 14, 14),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      )
    );
    group.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.05, 8, 24),
        new THREE.MeshBasicMaterial({ color: colorHex })
      )
    );
    return group;
  }

  buildLevel() {
    this.orbs = [];
    const { beatSec, sectionSec, musicDuration, sections, melodyDigits, dropDigits } = this.blueprint;
    const levelLength = musicDuration * SPEED;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(levelLength + 80, 26),
      new THREE.MeshStandardMaterial({
        color: 0x04060b,
        roughness: 0.18,
        metalness: 0.85,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(levelLength / 2, 0, 2);
    this.levelRoot.add(floor);

    for (const sec of sections) {
      const startX = sec.startTime * SPEED;
      const zoneLen = sectionSec * SPEED;
      const colorHex = sec.hex;

      const gridMat = new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.36,
      });
      const gridPts = [];
      for (let x = startX; x <= startX + zoneLen; x += 2.0) {
        gridPts.push(x, 0.015, -4, x, 0.015, 10);
      }
      for (let z = -4; z <= 10; z += 2.0) {
        gridPts.push(startX, 0.015, z, startX + zoneLen, 0.015, z);
      }
      const gridGeom = new THREE.BufferGeometry();
      gridGeom.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
      this.levelRoot.add(new THREE.LineSegments(gridGeom, gridMat));

      if (sec.index > 0) {
        const portal = this.makePortal(colorHex);
        portal.position.set(startX, 2.3, 0);
        this.levelRoot.add(portal);
      }

      if (sec.mode === 'wave') {
        const segW = 2.6;
        const count = Math.floor(zoneLen / segW);
        for (let i = 0; i < count; i++) {
          const x = startX + i * segW + segW * 0.5;
          const upSpike = this.makeSpike(2.1, colorHex, false);
          upSpike.scale.set(1.3, 1.0, 1.3);
          upSpike.position.set(x, 1.05, 0);
          this.levelRoot.add(upSpike);

          const downSpike = this.makeSpike(2.1, colorHex, true);
          downSpike.scale.set(1.3, 1.0, 1.3);
          downSpike.position.set(x, 4.7, 0);
          this.levelRoot.add(downSpike);

          const bgCol = this.makeWireBlock(1.4, 5.2, 1.4, colorHex);
          bgCol.position.set(x, 2.6, -2.8);
          this.levelRoot.add(bgCol);
        }
      } else {
        const step = beatSec * SPEED * 0.5;
        const numSteps = Math.floor(zoneLen / step);

        for (let i = 0; i < numSteps; i++) {
          const x = startX + i * step + 0.8;
          const ceilH = sec.mode === 'ufo' ? 1.5 + (i % 3) * 0.35 : 1.3 + ((i * 7) % 3) * 0.35;
          const ceilBlock = this.makeWireBlock(step * 0.92, ceilH, 1.5, colorHex);
          ceilBlock.position.set(x, 5.6 - ceilH * 0.5, 0);
          this.levelRoot.add(ceilBlock);

          if (i % 2 === 0) {
            const cSpike = this.makeSpike(0.75, colorHex, true);
            cSpike.position.set(x, 5.6 - ceilH - 0.36, 0);
            this.levelRoot.add(cSpike);
          }

          if (sec.mode === 'ball') {
            if (i % 2 === 1) {
              const sp = this.makeSpike(0.85, colorHex, false);
              sp.position.set(x, 0.42, 0);
              this.levelRoot.add(sp);
            } else {
              const plat = this.makeWireBlock(step * 0.88, 0.7, 1.5, colorHex);
              plat.position.set(x, 0.35, 0);
              this.levelRoot.add(plat);
            }
          } else if (sec.mode === 'ufo') {
            const h = 0.6 + ((i % 4) === 0 ? 0.85 : 0.35);
            const plat = this.makeWireBlock(step * 0.82, h, 1.5, colorHex);
            plat.position.set(x, h * 0.5, 0);
            this.levelRoot.add(plat);
            if (i % 3 === 1) {
              const sp = this.makeSpike(0.75, colorHex, false);
              sp.position.set(x, h + 0.38, 0);
              this.levelRoot.add(sp);
            }
          } else {
            const digit =
              sec.index === 7
                ? dropDigits[i % dropDigits.length]
                : melodyDigits[i % melodyDigits.length];
            const blockH = 0.65 + (Math.abs(digit) % 4) * 0.42;

            if (i % 3 === 1) {
              const sp = this.makeSpike(0.85, colorHex, false);
              sp.position.set(x, 0.42, 0);
              this.levelRoot.add(sp);

              if (sec.index === 0 || sec.index === 5 || sec.index === 7) {
                const orb = this.makeOrb(colorHex);
                orb.position.set(x, 2.25 + (Math.abs(digit) % 2) * 0.5, 0);
                this.levelRoot.add(orb);
                this.orbs.push(orb);
              }
            } else {
              const plat = this.makeWireBlock(step * 0.88, blockH, 1.5, colorHex);
              plat.position.set(x, blockH * 0.5, 0);
              this.levelRoot.add(plat);
            }
          }

          if (i % 2 === 0) {
            const bgH = 2.0 + ((i * 5) % 4) * 0.7;
            const bgBlock = this.makeWireBlock(1.4, bgH, 1.4, colorHex);
            bgBlock.position.set(x, bgH * 0.5, -2.5);
            this.levelRoot.add(bgBlock);
          }
        }
      }
    }
  }

  buildPlayer() {
    this.playerGroup = new THREE.Group();

    const cubeGeom = new THREE.BoxGeometry(0.92, 0.92, 0.92);
    this.cubeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x60a5fa,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    this.cubeMesh = new THREE.Mesh(cubeGeom, this.cubeMat);
    this.cubeMesh.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(cubeGeom),
        new THREE.LineBasicMaterial({ color: 0xffffff })
      )
    );
    this.playerGroup.add(this.cubeMesh);

    const ballGeom = new THREE.IcosahedronGeometry(0.52, 1);
    this.ballMesh = new THREE.Mesh(ballGeom, this.cubeMat);
    this.ballMesh.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(ballGeom),
        new THREE.LineBasicMaterial({ color: 0xffffff })
      )
    );
    this.ballMesh.visible = false;
    this.playerGroup.add(this.ballMesh);

    this.ufoMesh = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      this.cubeMat
    );
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.55, 0.2, 18), this.cubeMat);
    this.ufoMesh.add(dome, saucer);
    this.ufoMesh.visible = false;
    this.playerGroup.add(this.ufoMesh);

    const waveGeom = new THREE.ConeGeometry(0.42, 1.15, 4);
    waveGeom.rotateZ(-Math.PI / 2);
    this.waveMesh = new THREE.Mesh(waveGeom, this.cubeMat);
    this.waveMesh.visible = false;
    this.playerGroup.add(this.waveMesh);

    this.scene.add(this.playerGroup);
  }

  buildTrail() {
    this.trailCount = 46;
    const positions = new Float32Array(this.trailCount * 3);
    this.trailGeom = new THREE.BufferGeometry();
    this.trailGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.trailMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
    });
    this.trailLine = new THREE.Line(this.trailGeom, this.trailMat);
    this.scene.add(this.trailLine);
  }

  getPlayerState(t) {
    const { beatSec, sectionSec, musicDuration, sections } = this.blueprint;
    const clampedT = Math.max(0, Math.min(musicDuration, t));
    const secIdx = Math.min(7, Math.floor(clampedT / sectionSec));
    const sec = sections[secIdx];
    const x = clampedT * SPEED;
    const beat = clampedT / beatSec;
    const beatFrac = beat - Math.floor(beat);
    let y = 1.15;
    let rotZ = 0;

    if (sec.mode === 'ball') {
      const parity = Math.floor(beat) % 2;
      const flip = Math.min(1, beatFrac * 2.8);
      const ease = flip * flip * (3 - 2 * flip);
      y = parity === 0 ? 1.1 + ease * 2.35 : 3.45 - ease * 2.35;
      rotZ = -clampedT * 8.0;
    } else if (sec.mode === 'ufo') {
      const sub16 = beat * 4;
      const deg = 3 - Math.abs((sub16 % 6) - 3);
      y = 1.65 + deg * 0.55;
      rotZ = Math.sin(beat * Math.PI * 2) * 0.18;
    } else if (sec.mode === 'wave') {
      const localBeat = (clampedT - 6 * sectionSec) / beatSec;
      const r = getWobbleRate(localBeat);
      const phase = (localBeat / r) % 1;
      const triWave = phase < 0.5 ? phase * 2 : 2 - phase * 2;
      y = 1.85 + triWave * 1.9;
      rotZ = phase < 0.5 ? 0.52 : -0.52;
    } else {
      const jump = 4 * beatFrac * (1 - beatFrac);
      const baseH = 1.1 + 0.35 * Math.sin(beat * 1.2) * Math.sin(beat * 1.2);
      y = baseH + jump * 1.65;
      rotZ = -beatFrac * Math.PI;
    }

    return { x, y, rotZ, sec };
  }

  renderAtTime(t) {
    const { beatSec } = this.blueprint;
    const state = this.getPlayerState(t);
    const { x, y, rotZ, sec } = state;

    this.cubeMesh.visible = sec.mode !== 'ball' && sec.mode !== 'ufo' && sec.mode !== 'wave';
    this.ballMesh.visible = sec.mode === 'ball';
    this.ufoMesh.visible = sec.mode === 'ufo';
    this.waveMesh.visible = sec.mode === 'wave';

    this.cubeMat.emissive.setHex(sec.hex);
    this.playerLight.color.setHex(sec.hex);
    this.trailMat.color.setHex(sec.hex);

    this.playerGroup.position.set(x, y, 0);
    this.playerGroup.rotation.z = rotZ;
    this.playerLight.position.set(x + 1.5, y + 1.2, 2.8);

    const posAttr = this.trailGeom.attributes.position;
    for (let i = 0; i < this.trailCount; i++) {
      const sampleT = Math.max(0, t - i * 0.012);
      const ps = this.getPlayerState(sampleT);
      posAttr.setXYZ(i, ps.x, ps.y, 0);
    }
    posAttr.needsUpdate = true;

    const beatPulse = 1 + 0.16 * Math.exp(-((t / beatSec) % 1) * 6);
    for (const orb of this.orbs) {
      orb.scale.setScalar(beatPulse);
    }

    const kickShake = sec.index >= 1 ? Math.exp(-((t / beatSec) % 1) * 14) * 0.08 : 0;
    this.camera.position.set(x - 3.6, 2.75 + kickShake, 7.2);
    this.camera.lookAt(x + 6.4, 2.45, -0.4);

    this.composer.render();
  }
}

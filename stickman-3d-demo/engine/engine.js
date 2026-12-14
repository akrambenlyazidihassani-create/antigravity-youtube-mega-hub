import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { StickCharacter } from './characters/Character.js';
import {
  buildBulkheadCorridor,
  buildControlRoom,
  buildHullCrossSection,
  buildHatchMacro,
  buildOceanExterior,
} from './sets/submarineSets.js';
import {
  buildGardenPlot,
  buildGardenStorm,
  buildUndergroundRoots,
  buildBambooForest,
} from './sets/bambooSets.js';
import {
  buildAppleOrchard,
  buildDropTower,
  buildTrampolineSpacetime,
  buildOrbitSpace,
  buildBlackHoleEdge,
} from './sets/gravitySets.js';
import {
  buildCampfireNight,
  buildLabCandle,
  buildMoleculeMacro,
  buildFlameZones,
  buildSpaceFlame,
} from './sets/fireSets.js';
import { createLightRig } from './lighting.js';
import { renderOverlay } from './captions.js';
import { updateInkBoil } from './materials/painted.js';
import { easeInOutSine, easeOutExpo, lerp, clamp } from './prng.js';

// Subtle colour grade + vignette + 2.5% deterministic film grain
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.30 },
    uFrame: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uFrame;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      // Slight warm highlights / contrast punch
      col.rgb = pow(max(col.rgb, 0.0), vec3(0.97));
      // Vignette
      float d = distance(vUv, vec2(0.5));
      float vig = smoothstep(0.88, 0.32, d);
      col.rgb *= mix(1.0 - uVignette, 1.0, vig);
      // Deterministic subtle film grain (2.2%)
      float g = (hash(vUv * 500.0 + uFrame * 0.17) - 0.5) * 0.022;
      col.rgb += g;
      gl_FragColor = col;
    }
  `,
};

export async function createFilmEngine(filmJsonUrl, {
  canvas3d,
  canvasOverlay,
  width = 1080,
  height = 1920,
  showDebug = false,
} = {}) {
  const res = await fetch(filmJsonUrl);
  const film = await res.json();
  const fps = film.fps || 30;
  const duration = film.duration || film.shots[film.shots.length - 1].t1;
  const totalFrames = Math.round(duration * fps);

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas3d,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);

  // Post-processing
  const composer = new EffectComposer(renderer);
  composer.setSize(width, height);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.4, 0.5, 0.85);
  composer.addPass(bloomPass);
  const gradePass = new ShaderPass(GradeShader);
  composer.addPass(gradePass);

  // Lights
  const lightRig = createLightRig(scene);

  // Build only the sets referenced by this film (fast startup!)
  const SET_BUILDERS = {
    'bulkhead-corridor': buildBulkheadCorridor,
    'control-room': buildControlRoom,
    'hull-cross-section': buildHullCrossSection,
    'hatch-macro': buildHatchMacro,
    'ocean-exterior': buildOceanExterior,
    'garden-plot': buildGardenPlot,
    'garden-storm': buildGardenStorm,
    'underground-roots': buildUndergroundRoots,
    'bamboo-forest': buildBambooForest,
    'apple-orchard': buildAppleOrchard,
    'drop-tower': buildDropTower,
    'trampoline-spacetime': buildTrampolineSpacetime,
    'orbit-space': buildOrbitSpace,
    'blackhole-edge': buildBlackHoleEdge,
    'campfire-night': buildCampfireNight,
    'lab-candle': buildLabCandle,
    'molecule-macro': buildMoleculeMacro,
    'flame-zones': buildFlameZones,
    'space-flame': buildSpaceFlame,
  };
  const neededSets = new Set((film.shots || []).map((s) => s.set));
  const sets = {};
  for (const name of neededSets) {
    if (SET_BUILDERS[name]) {
      const built = SET_BUILDERS[name]();
      built.root.visible = false;
      scene.add(built.root);
      sets[name] = built;
    }
  }

  // Build cast
  const cast = {};
  for (const [id, cfg] of Object.entries(film.cast || {})) {
    const ch = new StickCharacter(id, cfg);
    ch.group.visible = false;
    scene.add(ch.group);
    cast[id] = ch;
  }

  const overlayCtx = canvasOverlay.getContext('2d');
  canvasOverlay.width = width;
  canvasOverlay.height = height;

  function findShot(t) {
    for (const s of film.shots) {
      if (t >= s.t0 && t < s.t1) return s;
    }
    return film.shots[film.shots.length - 1];
  }

  function renderFrame(frameIndex) {
    const fi = clamp(Math.round(frameIndex), 0, totalFrames - 1);
    const time = fi / fps;
    const shot = findShot(time);
    const localT = clamp(time - shot.t0, 0, shot.t1 - shot.t0);
    const shotDur = Math.max(0.001, shot.t1 - shot.t0);
    const shotP = clamp(localT / shotDur, 0, 1);

    // Activate set
    for (const [name, s] of Object.entries(sets)) {
      s.root.visible = name === shot.set;
    }
    const activeSet = sets[shot.set];
    if (activeSet && activeSet.update) {
      activeSet.update(time, shot.setOpts || {});
    }

    // Lighting & post preset
    const lp = lightRig.apply(shot.lighting);
    bloomPass.threshold = lp.bloom.threshold;
    bloomPass.strength = lp.bloom.strength;
    bloomPass.radius = lp.bloom.radius;
    gradePass.uniforms.uVignette.value = lp.vignette;
    gradePass.uniforms.uFrame.value = fi;

    // Camera animation (never static!)
    const camCfg = shot.camera;
    const ease = camCfg.move === 'snapZoom' ? easeOutExpo(clamp(localT / 0.25, 0, 1)) : easeInOutSine(shotP);
    let cx = lerp(camCfg.from[0], camCfg.to[0], ease);
    let cy = lerp(camCfg.from[1], camCfg.to[1], ease);
    let cz = lerp(camCfg.from[2], camCfg.to[2], ease);

    if (camCfg.shake) {
      cx += Math.sin(fi * 1.9) * camCfg.shake;
      cy += Math.cos(fi * 2.3) * camCfg.shake;
    }

    // Convert 9:16 focal length (mm) to vertical FOV
    const lens = camCfg.lens || 42;
    const vFov = (2 * Math.atan(36 / (2 * lens)) * 180) / Math.PI;
    camera.fov = vFov;
    camera.position.set(cx, cy, cz);
    const look = camCfg.lookAtTo
      ? [
          lerp(camCfg.lookAt[0], camCfg.lookAtTo[0], ease),
          lerp(camCfg.lookAt[1], camCfg.lookAtTo[1], ease),
          lerp(camCfg.lookAt[2], camCfg.lookAtTo[2], ease),
        ]
      : camCfg.lookAt;
    camera.lookAt(look[0], look[1], look[2]);
    camera.updateProjectionMatrix();

    // Update cast visibility, poses, expressions, squash-and-stretch, lighting tint
    for (const ch of Object.values(cast)) ch.group.visible = false;
    for (const a of shot.actors || []) {
      const ch = cast[a.id];
      if (!ch) continue;
      ch.group.visible = true;

      // Position interpolation if moving
      const pos = a.posTo
        ? [
            lerp(a.pos[0], a.posTo[0], easeInOutSine(shotP)),
            lerp(a.pos[1], a.posTo[1], easeInOutSine(shotP)),
            lerp(a.pos[2], a.posTo[2], easeInOutSine(shotP)),
          ]
        : a.pos;
      ch.group.position.set(pos[0], pos[1], pos[2]);
      ch.faceCamera(camera);
      ch.setSceneTint(lightRig.key.position.x - pos[0], lp.charTint, lp.charRim);

      // Timed pose swaps (3-5 frame easeOutBack snap!)
      let poseName = a.pose || 'stand';
      let prevPoseName = poseName;
      let poseBlend = 1;
      if (a.poses && a.poses.length) {
        poseName = a.poses[0].pose;
        prevPoseName = poseName;
        for (let i = 1; i < a.poses.length; i++) {
          if (localT >= a.poses[i].at) {
            prevPoseName = a.poses[i - 1].pose;
            poseName = a.poses[i].pose;
            poseBlend = clamp((localT - a.poses[i].at) / (4 / fps), 0, 1);
          }
        }
      }

      // Timed expression swaps
      let face = { eyes: 'dot', brows: 'flat', mouth: 'smirk', extras: [] };
      if (a.faces && a.faces.length) {
        face = a.faces[0];
        for (const f of a.faces) {
          if (localT >= f.at) face = f;
        }
      }

      // Optional landing squash-and-stretch
      let squash = 1;
      if (a.landAt !== undefined && localT >= a.landAt) {
        const dt = (localT - a.landAt) * fps;
        if (dt < 2) squash = 0.80;
        else if (dt < 5) squash = 1.08;
      }

      ch.updatePose({
        poseName,
        prevPoseName,
        poseBlend,
        time,
        seedOffset: a.id.length * 0.7,
        squash,
        face,
        flipX: !!a.flipX,
      });
    }

    // 1-of-1 Ink boil on hero prop outlines every 3 frames
    if (activeSet) updateInkBoil(activeSet.root, fi);

    // Render 3D scene + post-processing
    composer.render();

    // Flash cut transition (2-frame flash)
    let flashAlpha = 0;
    let flashColor = '#ffffff';
    if (shot.transitionIn === 'flashCut' && localT < 3 / fps) {
      flashAlpha = 1 - localT / (3 / fps);
      flashColor = shot.flashColor || '#ff3b30';
    }

    // Render crisp un-graded captions + end-frame ink iris
    renderOverlay(overlayCtx, width, height, {
      time,
      fps,
      totalFrames,
      frameIndex: fi,
      words: film.words || [],
      flashAlpha,
      flashColor,
      shotLabel: showDebug ? `${shot.id} | ${shot.set} | f${fi}/${totalFrames} (${time.toFixed(2)}s)` : null,
    });
  }

  return { film, fps, totalFrames, duration, renderFrame };
}

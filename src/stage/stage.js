import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { poolShader, skyShader, particleShader, shadowShader } from './shaders.js';
import { readProfile, buildPhotoLathe } from './productMesh.js';
import { loadGlbModels } from '../modelLoader.js';

// World layout (units): pedestal at origin, serum pool at y = 0.
export const IMPACT = new THREE.Vector3(-1.45, 0, 0.35);
const PED_TOP = 0.32;
const PED_R = 0.95;
const BOTTLE_H = 2.4;
const CAP_SPLIT = 0.5455; // where the dropper cap meets the bottle shoulder in the photo
const TUBE_LEN = 1.25;
const BEAD_R = 0.085;

// Camera beats. `ad` / `am` = where the target sits on screen (desktop / portrait), 0..1 from top-left.
// keep in sync with the story breakpoint in style.css
export const PORTRAIT_QUERY = '(max-width: 820px), (max-aspect-ratio: 41/50)';

const KEYS = [
  { pos: [0.35, 2.3, 7.4], tgt: [0, 1.55, 0], fov: 30, ad: [0.68, 0.52], am: [0.5, 0.27], fm: 1.62 },
  { pos: [1.9, 3.3, 8.7], tgt: [-0.15, 2.15, 0], fov: 30, ad: [0.68, 0.52], am: [0.5, 0.3] },
  { pos: [-2.75, 3.25, 4.75], tgt: [-1.3, 0.3, 0.35], fov: 37, ad: [0.5, 0.6], am: [0.36, 0.3], fm: 1.85 },
  { pos: [-1.45, 1.12, 0.6], tgt: [IMPACT.x, 0, IMPACT.z], fov: 30, ad: [0.68, 0.5], am: [0.5, 0.3] },
  { pos: [-1.45, 1.85, 1.15], tgt: [IMPACT.x, 0, IMPACT.z], fov: 30, ad: [0.64, 0.5], am: [0.5, 0.3] },
];

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const lerp = (a, b, t) => a + (b - a) * t;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image failed: ' + src));
    img.src = src;
  });
}

export async function createStage({ canvas, heroSrc, isTouch }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor('#ffffff', 1);
  // refraction behind glass does not need full resolution; halves the cost of the transmission pass
  if ('transmissionResolutionScale' in renderer) renderer.transmissionResolutionScale = 0.6;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 90);
  camera.layers.enable(1);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
  scene.environment = envMap;
  pmrem.dispose();

  // studio sweep
  const SKY_TOP = new THREE.Color('#ffffff');
  const SKY_HORIZON = new THREE.Color('#f5f4f1');
  const SKY_GLOW = new THREE.Color('#f6ecd5');
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyShader.uniforms(),
    vertexShader: skyShader.vertexShader,
    fragmentShader: skyShader.fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
  });
  skyMat.uniforms.uTop.value = SKY_TOP;
  skyMat.uniforms.uHorizon.value = SKY_HORIZON;
  skyMat.uniforms.uGlow.value = SKY_GLOW;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(45, 48, 24), skyMat);
  scene.add(sky);

  // serum pool with real reflections; the Reflector carries our GLSL
  let dpr = Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 1.6);
  const reflScale = isTouch ? 0.32 : 0.42;
  const pool = new Reflector(new THREE.PlaneGeometry(70, 70), {
    shader: poolShader,
    clipBias: 0.003,
    textureWidth: Math.round(window.innerWidth * dpr * reflScale),
    textureHeight: Math.round(window.innerHeight * dpr * reflScale),
    multisample: 0,
  });
  pool.rotation.x = -Math.PI / 2;
  const pu = pool.material.uniforms;
  pu.uImpact.value = new THREE.Vector2(IMPACT.x, IMPACT.z);
  pu.uPedR.value = PED_R * 1.02;
  pu.uLiquid.value = new THREE.Color('#fbf7ee');
  pu.uLiquidDeep.value = new THREE.Color('#f0e2bf');
  pu.uTop.value = SKY_TOP;
  pu.uHorizon.value = SKY_HORIZON;
  pu.uGlow.value = SKY_GLOW;
  pu.uSkinTone.value = new THREE.Color('#d9ad92');
  pu.uSkinWarm.value = new THREE.Color('#cf9a82');
  pu.uSkinLight.value = new THREE.Color('#e5c2a9');
  pu.uSpotTone.value = new THREE.Color('#a8735a');
  pu.uGold.value = new THREE.Color('#e8cc8e');
  scene.add(pool);

  let frameId = 0;
  let reflectOn = true;
  let lastReflFrame = -1;
  const origBefore = pool.onBeforeRender;
  pool.onBeforeRender = function (r, s, c) {
    if (!reflectOn || c !== camera || lastReflFrame === frameId) return;
    lastReflFrame = frameId;
    origBefore.call(this, r, s, c);
  };

  // pedestal + champagne gold rim (PBR metal under the PMREM studio)
  const stoneMat = new THREE.MeshPhysicalMaterial({
    color: '#f7f5f1', roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.22, envMapIntensity: 0.95,
  });
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(PED_R, PED_R * 1.015, 0.64, 128, 1), stoneMat);
  pedestal.position.y = PED_TOP - 0.32;
  scene.add(pedestal);
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f2dfb2', metalness: 1, roughness: 0.17, envMapIntensity: 1.45 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(PED_R + 0.004, 0.017, 24, 192), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = PED_TOP;
  scene.add(rim);
  const rimLow = new THREE.Mesh(new THREE.TorusGeometry(PED_R * 1.016, 0.008, 16, 192), goldMat);
  rimLow.rotation.x = Math.PI / 2;
  rimLow.position.y = 0.07;
  scene.add(rimLow);

  const shadowMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: shadowShader.vertexShader,
    fragmentShader: shadowShader.fragmentShader,
    transparent: true,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = PED_TOP + 0.003;
  scene.add(shadow);

  // real product: photo-lathe built from the client's cutout
  const img = await loadImage(heroSrc);
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  const profile = readProfile(img);

  const bottleGroup = new THREE.Group();
  bottleGroup.position.y = PED_TOP;
  scene.add(bottleGroup);
  const body = buildPhotoLathe({ profile, height: BOTTLE_H, from: 0, to: CAP_SPLIT, texture: tex });
  bottleGroup.add(body);

  const pipetteGroup = new THREE.Group();
  scene.add(pipetteGroup);
  const cap = buildPhotoLathe({ profile, height: BOTTLE_H, from: CAP_SPLIT, to: 1, texture: tex, closeTop: true });
  cap.position.y = -CAP_SPLIT * BOTTLE_H;
  pipetteGroup.add(cap);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', transmission: 1, thickness: 0.03, roughness: 0.035, ior: 1.5, envMapIntensity: 1.35, specularIntensity: 1,
  });
  const serumMat = new THREE.MeshPhysicalMaterial({
    color: '#f6cf6b', transmission: 0.55, thickness: 0.12, roughness: 0.12, ior: 1.42,
    attenuationColor: new THREE.Color('#d8a43a'), attenuationDistance: 0.35, envMapIntensity: 1.1,
  });
  const tubePts = [];
  const tubeR = 0.068;
  tubePts.push(new THREE.Vector2(0.014, -TUBE_LEN));
  tubePts.push(new THREE.Vector2(0.024, -TUBE_LEN + 0.06));
  tubePts.push(new THREE.Vector2(tubeR * 0.82, -TUBE_LEN + 0.2));
  tubePts.push(new THREE.Vector2(tubeR, -TUBE_LEN + 0.32));
  tubePts.push(new THREE.Vector2(tubeR, 0.02));
  const tube = new THREE.Mesh(new THREE.LatheGeometry(tubePts, 48), glassMat);
  const serumPts = tubePts.map((p) => new THREE.Vector2(Math.max(0.006, p.x * 0.76), p.y + 0.012)).slice(0, 4);
  serumPts.push(new THREE.Vector2(tubeR * 0.76, -0.5));
  serumPts.push(new THREE.Vector2(0.0001, -0.5));
  const serumCol = new THREE.Mesh(new THREE.LatheGeometry(serumPts, 40), serumMat);
  [tube, serumCol].forEach((m) => { m.layers.set(1); pipetteGroup.add(m); });

  const beadMat = new THREE.MeshPhysicalMaterial({
    color: '#fff6e0', transmission: 1, thickness: 0.09, roughness: 0.02, ior: 1.42,
    attenuationColor: new THREE.Color('#e6b44c'), attenuationDistance: 0.14, clearcoat: 1, clearcoatRoughness: 0.02,
    envMapIntensity: 1.4, specularIntensity: 1,
  });
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.05, 32, 18), beadMat);
  drop.layers.set(1);
  drop.visible = false;
  scene.add(drop);
  const bead = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 28, 0, Math.PI * 2, 0, Math.PI / 2), beadMat);
  bead.position.copy(IMPACT);
  bead.layers.set(1);
  bead.visible = false;
  scene.add(bead);

  // micro light particles
  const N = isTouch ? 200 : 380;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(N * 3);
  const pSeed = new Float32Array(N);
  const pSize = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 7.5;
    pPos[i * 3 + 1] = Math.random() * 4.2;
    pPos[i * 3 + 2] = (Math.random() - 0.65) * 5;
    pSeed[i] = Math.random();
    pSize[i] = 1.2 + Math.random() * 2.8;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  const pMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uPixel: { value: dpr }, uFocus: { value: 7 }, uOpacity: { value: 1 },
      uGold: { value: new THREE.Color('#d9b66f') }, uSilver: { value: new THREE.Color('#b9bfca') },
    },
    vertexShader: particleShader.vertexShader,
    fragmentShader: particleShader.fragmentShader,
    transparent: true,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  particles.layers.set(1);
  particles.frustumCulled = false;
  scene.add(particles);

  // camera rig
  const posCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k.pos)), false, 'centripetal');
  const tgtCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k.tgt)), false, 'centripetal');
  const camPos = new THREE.Vector3();
  const camTgt = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  let W = 1;
  let H = 1;
  let portrait = false;
  const portraitMQ = window.matchMedia(PORTRAIT_QUERY);

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    portrait = portraitMQ.matches;
    dpr = Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 1.6);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    pool.getRenderTarget().setSize(Math.round(W * dpr * reflScale), Math.round(H * dpr * reflScale));
    pMat.uniforms.uPixel.value = dpr;
  }
  resize();

  // compile every program up front (parallel where the driver allows) so the first scroll never stalls
  camera.position.set(...KEYS[0].pos);
  camera.lookAt(...KEYS[0].tgt);
  drop.visible = bead.visible = true;
  try {
    // render-target variants (linear, no tone mapping) are used by the reflection and transmission passes;
    // compile them now as well, otherwise the first frame stalls on them
    renderer.setRenderTarget(pool.getRenderTarget());
    const offscreen = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await Promise.all([offscreen, renderer.compileAsync(scene, camera)]);
  } catch {
    /* falls back to compile-on-first-render */
  }
  drop.visible = bead.visible = false;
  // one warm-up frame while the static hero photo is still on screen
  renderer.render(scene, camera);

  // GLB slots (inactive unless MODEL_CONFIG.enableGlbModels)
  loadGlbModels(
    { hero: { group: bottleGroup, fallback: [body] }, pipette: { group: pipetteGroup, fallback: [cap, tube, serumCol], capFallback: [cap] } },
    { envMap },
  ).catch(() => {});

  let time = 0;
  const seat = new THREE.Vector3(0, PED_TOP + CAP_SPLIT * BOTTLE_H, 0);
  const lifted = seat.clone().add(new THREE.Vector3(0, 1.45, 0));
  const above = new THREE.Vector3(IMPACT.x, 2.25, IMPACT.z);
  const gone = new THREE.Vector3(IMPACT.x - 0.4, 6.2, IMPACT.z - 0.4);
  const tip = new THREE.Vector3();
  const v3 = new THREE.Vector3();

  function update(s, dt, ctrl) {
    frameId++;
    if (!ctrl.paused) time += dt;
    const par = ctrl.parallax; // {x,y} smoothed -1..1

    // camera
    const c = Math.min(KEYS.length - 1.0001, Math.max(0, s.cam));
    const i = Math.floor(c);
    const e = smooth(c - i);
    const u = (i + e) / (KEYS.length - 1);
    posCurve.getPoint(u, camPos);
    tgtCurve.getPoint(u, camTgt);
    const k0 = KEYS[i];
    const k1 = KEYS[Math.min(i + 1, KEYS.length - 1)];
    // portrait screens widen the lens; `fm` lets a beat pull back further where a caption card sits below
    const fov = portrait ? lerp(k0.fov * (k0.fm ?? 1.42), k1.fov * (k1.fm ?? 1.42), e) : lerp(k0.fov, k1.fov, e);
    const a0 = portrait ? k0.am : k0.ad;
    const a1 = portrait ? k1.am : k1.ad;
    const ax = lerp(a0[0], a1[0], e);
    const ay = lerp(a0[1], a1[1], e);
    camera.position.copy(camPos);
    camera.lookAt(camTgt);
    const parAmt = 1 - s.pool * 0.75;
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    camera.position.addScaledVector(right, par.x * 0.22 * parAmt).addScaledVector(up, -par.y * 0.12 * parAmt);
    camera.lookAt(camTgt);
    camera.fov = fov;
    camera.setViewOffset(W, H, (0.5 - ax) * W, (0.5 - ay) * H, W, H);
    camera.updateProjectionMatrix();

    // bottle
    const sway = ctrl.paused ? 0 : Math.sin(time * 0.35) * 0.035;
    bottleGroup.rotation.y = s.rotY + par.x * 0.16 + sway;

    // pipette path: seat -> lifted -> above impact -> out of frame
    const lift = smooth(clamp01(s.capLift));
    const mv = smooth(clamp01(s.pipMove));
    const out = smooth(clamp01(s.pipOut));
    v3.copy(seat).lerp(lifted, lift);
    if (mv > 0) {
      v3.lerp(above, mv);
      v3.y += Math.sin(mv * Math.PI) * 0.35;
    }
    if (out > 0) v3.lerp(gone, out);
    pipetteGroup.position.copy(v3);
    pipetteGroup.rotation.y = bottleGroup.rotation.y * (1 - lift);
    pipetteGroup.rotation.z = Math.sin(mv * Math.PI) * 0.14 + (ctrl.paused ? 0 : Math.sin(time * 0.8) * 0.01 * lift * (1 - out));
    pipetteGroup.visible = out < 0.999;
    // glass hidden inside the bottle costs a full transmission pass, so it only exists once lifted
    tube.visible = serumCol.visible = lift > 0.02;

    // drop: forms at the tip, then falls with gravity
    pipetteGroup.updateMatrixWorld();
    tip.set(0, -TUBE_LEN - 0.035, 0);
    pipetteGroup.localToWorld(tip);
    const d = clamp01(s.drop);
    if (d > 0 && d < 1 && s.ripple < 0.01) {
      drop.visible = true;
      if (d < 0.35) {
        const g = smooth(d / 0.35);
        drop.position.copy(tip);
        drop.position.y -= g * 0.035;
        drop.scale.set(g, g * (1 + g * 0.15), g);
      } else {
        const f = (d - 0.35) / 0.65;
        drop.position.set(lerp(tip.x, IMPACT.x, f), lerp(tip.y - 0.035, 0.04, f * f), lerp(tip.z, IMPACT.z, f));
        drop.scale.set(1 - f * 0.12, 1 + f * 0.45, 1 - f * 0.12);
      }
    } else drop.visible = false;

    // ripple + bead
    pu.uRipple.value = s.ripple;
    const clarity = clamp01(s.clarity);
    const bs = smooth(clamp01(s.ripple / 0.14));
    const film = BEAD_R * 0.98 + Math.pow(clarity, 1.3) * 1.05;
    // the bead slumps into the film in the first part of the scrub; the shader carries the spread from there
    const slump = clamp01(clarity / 0.3);
    bead.visible = s.ripple > 0.001 && slump < 0.999 && s.white < 0.95;
    const wide = BEAD_R * bs * (1 + slump * 0.9);
    bead.scale.set(wide, BEAD_R * 0.6 * bs * Math.pow(1 - slump, 1.6), wide);

    // pool -> macro skin
    const pl = clamp01(s.pool);
    pu.uSkin.value = smooth(clamp01(pl / 0.06));
    pu.uSerumSkin.value = smooth(clamp01((pl - 0.5) / 0.5));
    // the pool edge enters the close-up frame early in the tween instead of only at its end
    pu.uPool.value = pl <= 0.0001 ? 40 : BEAD_R * 0.98 + 0.7 * Math.pow(1 - pl, 1.4);
    pu.uBeadVis.value = 1 - slump;
    pu.uFilm.value = clarity > 0.001 ? film : 0;
    pu.uAmbient.value = 1 - pl;
    pu.uRefl.value = 1 - pu.uSkin.value;
    pu.uWhite.value = s.white;
    pu.uTime.value = time;
    reflectOn = pl < 0.98 && s.white < 0.98;

    skyMat.uniforms.uWhite.value = s.white;
    body.material.uniforms.uWhite.value = s.white;
    cap.material.uniforms.uWhite.value = s.white;
    const solidsVisible = pl < 0.98;
    pedestal.visible = rim.visible = rimLow.visible = shadow.visible = bottleGroup.visible = solidsVisible;

    pMat.uniforms.uTime.value = time;
    pMat.uniforms.uOpacity.value = s.particles;
    pMat.uniforms.uFocus.value = camera.position.distanceTo(camTgt);
    particles.visible = s.particles > 0.01;

    renderer.render(scene, camera);
  }

  const tmp = new THREE.Vector3();
  function project(vec) {
    tmp.copy(vec).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, behind: tmp.z > 1 };
  }

  const anchors = {
    tag: new THREE.Vector3(0.42, PED_TOP + BOTTLE_H * 0.36, 0.25),
    ring: (angle, radius) => new THREE.Vector3(IMPACT.x + Math.cos(angle) * radius, 0.02, IMPACT.z + Math.sin(angle) * radius),
  };

  return {
    renderer,
    update,
    resize,
    project,
    anchors,
    get size() { return { W, H, portrait }; },
    dispose() { renderer.setAnimationLoop(null); renderer.dispose(); },
  };
}

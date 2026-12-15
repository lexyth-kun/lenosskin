import * as THREE from 'three';

// GLB-ready slot system.
//
// The stage ships with photo-lathe meshes built from the client's real product photos.
// When proper 3D scans or modelled .glb files exist, drop them into public/assets/models/,
// set `enableGlbModels: true`, and each model replaces the fallback mesh inside the SAME
// THREE.Group that GSAP ScrollTrigger animates, so the scroll choreography stays untouched.
//
// While the flag is false nothing is requested, so the console stays free of 404s.
//
// Optional node names inside the hero .glb:
//   "cap" or "dropper"  -> moved into the pipette group, so the lift-the-dropper beat still works.

export const MODEL_CONFIG = {
  enableGlbModels: false,
  basePath: '/assets/models/',
  models: {
    hero: { file: 'radiance-glow-serum.glb', fitHeight: 2.4, envMapIntensity: 1.1 },
    pipette: { file: 'pipette.glb', fitHeight: 1.65, envMapIntensity: 1.2 },
  },
};

function fitToHeight(object, height) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  if (size.y <= 0) return;
  const s = height / size.y;
  object.scale.multiplyScalar(s);
  const box2 = new THREE.Box3().setFromObject(object);
  const center = box2.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= box2.min.y;
}

/**
 * @param {Record<string, {group: import('three').Group, fallback: import('three').Object3D[]}>} slots
 * @param {{ envMap?: import('three').Texture, pipetteSlot?: string }} opts
 * @returns {Promise<string[]>} names of slots that were replaced
 */
export async function loadGlbModels(slots, opts = {}) {
  if (!MODEL_CONFIG.enableGlbModels) return [];
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  const replaced = [];

  await Promise.all(
    Object.entries(MODEL_CONFIG.models).map(async ([slotName, cfg]) => {
      const slot = slots[slotName];
      if (!slot) return;
      try {
        const gltf = await loader.loadAsync(MODEL_CONFIG.basePath + cfg.file);
        const root = gltf.scene;
        fitToHeight(root, cfg.fitHeight);
        root.traverse((o) => {
          if (o.isMesh && o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => {
              if ('envMapIntensity' in m) m.envMapIntensity = cfg.envMapIntensity;
              if (opts.envMap && 'envMap' in m && !m.envMap) m.envMap = opts.envMap;
            });
          }
        });
        if (slotName === 'hero' && slots.pipette) {
          const cap = root.getObjectByName('cap') || root.getObjectByName('dropper');
          if (cap) {
            slots.pipette.group.attach(cap);
            (slots.pipette.capFallback || []).forEach((m) => (m.visible = false));
          }
        }
        slot.fallback.forEach((m) => (m.visible = false));
        slot.group.add(root);
        replaced.push(slotName);
      } catch (err) {
        console.warn(`[modelLoader] ${cfg.file} not loaded, keeping photo mesh.`, err);
      }
    }),
  );
  return replaced;
}

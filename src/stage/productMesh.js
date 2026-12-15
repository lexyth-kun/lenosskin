import * as THREE from 'three';
import { productVertex, productFragment } from './shaders.js';

// Reads the silhouette of a transparent product cutout row by row and returns
// radius per height (normalised to image width) plus the lathe axis.
export function readProfile(image, rows = 220) {
  const w = image.naturalWidth || image.width;
  const h = image.naturalHeight || image.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, w, h).data;
  const centers = [];
  const raw = [];
  for (let i = 0; i <= rows; i++) {
    const y = Math.min(h - 1, Math.round((1 - i / rows) * (h - 1))); // i=0 bottom
    let l = -1;
    let r = -1;
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 110) { l = x; break; }
    }
    for (let x = w - 1; x >= 0; x--) {
      if (data[(y * w + x) * 4 + 3] > 110) { r = x; break; }
    }
    if (l >= 0 && r > l) {
      raw.push((r - l) / 2 / w);
      centers.push((l + r) / 2 / w);
    } else raw.push(0);
  }
  // light smoothing keeps the lathe from stair-stepping without rounding the cap shoulders
  const radius = raw.map((v, i) => {
    const a = raw[Math.max(0, i - 1)];
    const b = raw[Math.min(raw.length - 1, i + 1)];
    return v === 0 ? 0 : v * 0.6 + (a + b) * 0.2;
  });
  centers.sort((a, b) => a - b);
  const axis = centers.length ? centers[Math.floor(centers.length / 2)] : 0.5;
  return { radius, axis, aspect: w / h };
}

// Builds one lathe segment between two height fractions of the bottle and gives it
// front-projected UVs, so seen head-on it shows exactly the client's photo.
export function buildPhotoLathe({ profile, height, from = 0, to = 1, segments = 96, texture, closeTop = false }) {
  const { radius, axis, aspect } = profile;
  const width = height * aspect;
  const rows = radius.length - 1;
  const pts = [];
  const i0 = Math.round(from * rows);
  const i1 = Math.round(to * rows);
  pts.push(new THREE.Vector2(0.0001, (i0 / rows) * height));
  for (let i = i0; i <= i1; i++) {
    pts.push(new THREE.Vector2(Math.max(0.0001, radius[i] * width * 0.985), (i / rows) * height));
  }
  if (closeTop || to < 1) pts.push(new THREE.Vector2(0.0001, (i1 / rows) * height));
  const geo = new THREE.LatheGeometry(pts, segments);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, axis + x / width, y / height);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: texture },
      uOpacity: { value: 1 },
      uGloss: { value: 1 },
      uRimAmt: { value: 0.28 },
      uRimColor: { value: new THREE.Color('#fff4dc') },
      uWhite: { value: 0 },
    },
    vertexShader: productVertex,
    fragmentShader: productFragment,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.width = width;
  return mesh;
}

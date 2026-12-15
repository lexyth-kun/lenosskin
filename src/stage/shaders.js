// GLSL for the Lenos stage. Colors arrive as linear THREE.Color uniforms;
// every fragment ends with <colorspace_fragment> so output matches the sRGB canvas.

const NOISE = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), u.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
// (F1, F2) distances plus the id hash of the nearest cell in z
vec3 voronoi(vec2 p){ vec2 n = floor(p), f = fract(p); float d1 = 8., d2 = 8., id = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j)); vec2 o = hash22(n + g); vec2 r = g + o - f; float d = dot(r, r);
    if (d < d1){ d2 = d1; d1 = d; id = hash12(n + g + 3.1); } else if (d < d2){ d2 = d; } }
  return vec3(sqrt(vec2(d1, d2)), id); }
`;

// Procedural studio: two soft boxes and a top strip, used for glossy highlights.
const STUDIO = /* glsl */ `
float studio(vec3 r){
  float top = smoothstep(.55, .95, r.y) * .55;
  float left = smoothstep(.86, .975, dot(r, normalize(vec3(-.78, .32, .55))));
  float right = smoothstep(.9, .985, dot(r, normalize(vec3(.82, .38, .42)))) * .7;
  return top + left + right;
}
`;

// Studio sweep colour for a view direction. Shared by the sky and the far pool so the horizon never shows a seam.
const SKY = /* glsl */ `
uniform vec3 uTop, uHorizon, uGlow;
vec3 skyColor(vec3 d){
  vec3 c = mix(uHorizon, uTop, smoothstep(-.02, .5, d.y));
  float glow = pow(max(dot(normalize(vec3(d.x, max(d.y, -.05), d.z)), normalize(vec3(-.05, .12, -1.))), 0.), 5.);
  return mix(c, uGlow, glow * .5);
}
`;

const skyUniforms = () => ({ uTop: { value: null }, uHorizon: { value: null }, uGlow: { value: null } });

export const poolShader = {
  name: 'LenosPool',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uImpact: { value: null },
    uRipple: { value: 0 },
    uAmbient: { value: 1 },
    uPedR: { value: 0.98 },
    uPool: { value: 40 },
    uFilm: { value: 0 },
    uSkin: { value: 0 },
    uSerumSkin: { value: 0 },
    uBeadVis: { value: 1 },
    uWhite: { value: 0 },
    uRefl: { value: 1 },
    uLiquid: { value: null },
    uLiquidDeep: { value: null },
    uSkinTone: { value: null },
    uSkinWarm: { value: null },
    uSkinLight: { value: null },
    uSpotTone: { value: null },
    uGold: { value: null },
    ...skyUniforms(),
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUvR;
    varying vec3 vWorld;
    void main(){
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vUvR = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uRipple, uAmbient, uPedR, uPool, uFilm, uSkin, uSerumSkin, uBeadVis, uWhite, uRefl;
    uniform vec2 uImpact;
    uniform vec3 uLiquid, uLiquidDeep, uSkinTone, uSkinWarm, uSkinLight, uSpotTone, uGold;
    varying vec4 vUvR;
    varying vec3 vWorld;
    ${NOISE}
    ${STUDIO}
    ${SKY}

    // Height-field gradient of the serum surface (impact rings + ambient rings off the pedestal).
    vec2 surfaceGrad(vec2 p, out float crest){
      vec2 g = vec2(0.); crest = 0.;
      vec2 dI = p - uImpact; float d = length(dI) + 1e-4;
      float R = uRipple * 3.4;
      if (uRipple > 0.001 && d < R + .12){
        float k = 24.;
        float ph = (d - R) * k + uTime * .9;
        float env = exp(-(R - d) * 1.35) * smoothstep(R + .1, R - .04, d) * (1. - smoothstep(.82, 1., uRipple));
        float amp = .028 / (.35 + R * 1.25);
        g += amp * env * k * cos(ph) * dI / d;
        crest += pow(.5 + .5 * sin(ph), 6.) * env * smoothstep(0., .3, R);
      }
      float r = length(p) + 1e-4; float rr = r - uPedR;
      if (rr > 0.){
        float k2 = 13.;
        float ph2 = rr * k2 - uTime * 1.5;
        float env2 = exp(-rr * .75) * uAmbient * .0045;
        g += env2 * k2 * cos(ph2) * p / r;
        crest += pow(.5 + .5 * sin(ph2), 8.) * exp(-rr * .9) * uAmbient * .5;
      }
      g += (vec2(vnoise(p * 1.3 + uTime * .05), vnoise(p * 1.3 - uTime * .04 + 9.)) - .5) * .02 * uAmbient;
      return g;
    }

    // light focused through the serum surface: two drifting cell networks, brightest where their edges cross
    float caustic(vec2 p){
      vec2 drift = vec2(uTime * .05, -uTime * .035);
      vec3 a = voronoi(p * 3.1 + drift);
      vec3 b = voronoi(p * 4.3 - drift * 1.3 + 4.7);
      float ea = 1. - smoothstep(0., .16, a.y - a.x);
      float eb = 1. - smoothstep(0., .2, b.y - b.x);
      return (ea * .55 + eb * .45) * (ea * eb * .6 + .4) * smoothstep(.25, .75, fbm(p * .7 + 3.));
    }

    vec3 perturb(vec3 pos, vec3 nrm, float h){
      vec3 sx = dFdx(pos), sy = dFdy(pos);
      vec3 r1 = cross(sy, nrm), r2 = cross(nrm, sx);
      float det = dot(sx, r1);
      vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
      return normalize(abs(det) * nrm - grad);
    }

    // Hyperpigmentation layout around the impact point (local units). xy = centre, z = radius.
    const vec3 SPOTS[11] = vec3[11](
      vec3(-.15, .06, .034), vec3(.12, -.1, .026), vec3(.2, .13, .018),
      vec3(-.05, -.19, .022), vec3(-.29, -.05, .04), vec3(.31, -.03, .03),
      vec3(.05, .25, .026), vec3(-.23, .23, .02), vec3(.1, .02, .012),
      vec3(.4, .19, .024), vec3(-.4, .14, .026));

    // skin plateaus: each voronoi cell is a low dome, so valleys read through shading instead of drawn lines
    float dome(vec2 p, float soft){
      vec3 v = voronoi(p);
      return smoothstep(0., soft, v.y - v.x);
    }

    vec3 skinColor(vec2 q, vec3 v, out float inside){
      float lq = length(q);
      float edgeNoise = (fbm(q * 9.) - .5) * .05;
      inside = 1. - smoothstep(uFilm - .02, uFilm + .02, lq + edgeNoise);

      // micro relief, read through light rather than drawn as lines
      vec2 w = q + (vec2(fbm(q * 14.), fbm(q * 14. + 5.2)) - .5) * .035;
      float d1 = dome(w * vec2(24., 30.), .42);
      float d2 = dome(w * vec2(64., 72.) + 7.3, .5);
      float c1 = 1. - smoothstep(0., .35, d1);
      vec3 vp = voronoi(q * 110.);
      float pore = (1. - smoothstep(.0, .2, vp.x)) * step(.45, vp.z);
      // serum film: texture reads softer, pores less open
      float h = (d1 * .6 + d2 * .25 - pore * .4) * mix(1., .55, inside) + fbm(q * 200.) * .1;
      vec3 nMicro = perturb(vWorld, vec3(0., 1., 0.), h * .0005);
      vec3 nBroad = perturb(vWorld, vec3(0., 1., 0.), fbm(q * 14.) * .002);

      // tone: warm base, soft blotches and a little redness, all evened out where the serum spread
      float blotch = fbm(q * 5. + 2.);
      float evenAmt = mix(1., .3, inside);
      vec3 base = mix(uSkinTone, uSkinWarm, smoothstep(.42, .78, blotch) * .75 * evenAmt);
      base = mix(base, uSkinLight, smoothstep(.5, .22, blotch) * .55 * evenAmt);
      base *= 1. + (fbm(q * 26.) - .5) * .07 * evenAmt;

      float spots = 0.;
      for (int i = 0; i < 11; i++){
        vec3 s = SPOTS[i];
        float dd = length((q - s.xy) * vec2(1., 1.12)) + (fbm(q * 34. + float(i) * 7.) - .5) * s.z * .7;
        float k = .62 + .3 * fract(float(i) * .37);
        spots = max(spots, smoothstep(s.z, s.z * .2, dd) * k);
      }
      // freckle dust
      vec3 fr = voronoi(q * 44. + 11.);
      spots = max(spots, (1. - smoothstep(.05, .14, fr.x)) * step(.88, fr.z) * .4);
      spots *= mix(1., .05, inside);
      base = mix(base, uSpotTone, spots);

      // slightly dull before, clearer after
      float lum = dot(base, vec3(.2126, .7152, .0722));
      base = mix(base, vec3(lum) * vec3(1.04, .99, .94), (1. - inside) * .14);
      base *= mix(.97, 1.05, inside);
      // grooves and pores darken a touch toward red, as real skin does
      base *= mix(vec3(1.), vec3(.95, .91, .9), clamp(c1 * .5 + pore * .6, 0., 1.));

      vec3 L = normalize(vec3(-.55, .62, .35));
      float dif = .7 + .3 * clamp(dot(nMicro, L) / L.y, 0., 1.4);
      vec3 col = base * dif;
      float spec = pow(max(dot(reflect(-L, nBroad), v), 0.), 36.);
      col += vec3(1., .97, .93) * spec * mix(.04, .22, inside) * (1. - c1 * .6);
      col += vec3(1., .97, .92) * studio(reflect(-v, nBroad)) * mix(.0, .06, inside);
      float rim = exp(-pow((lq + edgeNoise - uFilm) / .005, 2.)) * step(.02, uFilm) * (1. - smoothstep(.55, .7, uFilm));
      col += uGold * rim * .16;
      return col;
    }

    void main(){
      vec2 p = vWorld.xz;
      vec3 v = normalize(cameraPosition - vWorld);
      float crest;
      vec2 g = surfaceGrad(p, crest);
      vec3 n = normalize(vec3(-g.x, 1., -g.y));
      float ndv = max(dot(n, v), 0.);
      float F = .1 + .9 * pow(1. - ndv, 5.);

      vec4 uvR = vUvR;
      uvR.xy += n.xz * .22 * uvR.w;
      vec3 refl = texture2DProj(tDiffuse, uvR).rgb;

      float rp = length(p);
      vec3 base = mix(uLiquidDeep, uLiquid, smoothstep(.95, 3.5, rp));
      base += uGold * crest * .16;
      vec3 liquid = mix(base, refl, clamp(F * 1.1 + .12, 0., 1.) * uRefl);
      liquid += vec3(1., .98, .94) * studio(reflect(-v, n)) * .16;
      liquid += uGold * exp(-pow((rp - uPedR) / .035, 2.)) * .35;
      // stronger in the top-down close-up, where the surface otherwise reads flat
      float close = 1. - smoothstep(1.2, 3.2, cameraPosition.y);
      liquid += uGold * caustic((p + n.xz * .6) * mix(1., 2.4, close)) * mix(.2, .42, close) * (1. - F);

      vec3 col = liquid;
      if (uSkin > .001){
        vec2 q = p - uImpact;
        float lq = length(q);
        float inside;
        vec3 skin = skinColor(q, v, inside);
        float liquidMask = (1. - smoothstep(uPool - .012, uPool + .012, lq)) * uBeadVis;
        // under the last bead the skin shows through a thin golden film
        vec3 under = skin * vec3(1.03, .98, .88);
        vec3 pooled = mix(liquid, under, uSerumSkin);
        skin += vec3(1., .96, .9) * exp(-pow((lq - uPool) / .008, 2.)) * .12 * (1. - uSerumSkin);
        col = mix(skin, pooled, liquidMask);
        col = mix(liquid, col, uSkin);
      }

      // far pool melts into the studio sweep along the same view direction
      vec3 viewDir = normalize(vWorld - cameraPosition);
      float far = smoothstep(6., 16., length(vWorld.xz));
      col = mix(col, skyColor(viewDir), far);
      col = mix(col, vec3(1.), uWhite);
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`,
};

export const productVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main(){
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

export const productFragment = /* glsl */ `
  uniform sampler2D map;
  uniform float uOpacity, uGloss, uRimAmt, uWhite;
  uniform vec3 uRimColor;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  ${STUDIO}
  void main(){
    vec4 tex = texture2D(map, vUv);
    if (tex.a < .5) discard;
    vec3 n = normalize(vNormalW);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vWorld);
    float ndv = clamp(dot(n, v), 0., 1.);
    vec3 col = tex.rgb;
    // the photo already carries its own light; only add what rotation reveals
    col *= mix(.82, 1., smoothstep(0., .5, ndv));
    vec3 r = reflect(-v, n);
    col += vec3(1., .97, .9) * studio(r) * .14 * uGloss;
    col += uRimColor * pow(1. - ndv, 3.) * uRimAmt;
    col = mix(col, vec3(1.), uWhite);
    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>
  }`;

export const skyShader = {
  uniforms: () => ({ ...skyUniforms(), uWhite: { value: 0 } }),
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform float uWhite;
    varying vec3 vDir;
    ${SKY}
    void main(){
      vec3 c = skyColor(normalize(vDir));
      c = mix(c, vec3(1.), uWhite);
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
};

export const particleShader = {
  vertexShader: /* glsl */ `
    attribute float aSeed;
    attribute float aSize;
    uniform float uTime, uPixel, uFocus;
    varying float vAlpha;
    varying float vSeed;
    void main(){
      vec3 p = position;
      float t = uTime * (.05 + aSeed * .06);
      p.y += mod(t + aSeed * 7., 5.2) - 1.0;
      p.x += sin(uTime * .21 + aSeed * 31.) * .18;
      p.z += cos(uTime * .17 + aSeed * 17.) * .18;
      vec4 mv = modelViewMatrix * vec4(p, 1.);
      float dist = -mv.z;
      float blur = clamp(abs(dist - uFocus) * .32, 0., 2.6);
      gl_PointSize = aSize * uPixel * (1. + blur) * (6. / dist);
      vAlpha = (.95 - blur * .28) * smoothstep(-.9, -.3, p.y) * (1. - smoothstep(3.6, 4.2, p.y));
      vSeed = aSeed;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uTime, uOpacity;
    uniform vec3 uGold, uSilver;
    varying float vAlpha;
    varying float vSeed;
    void main(){
      vec2 c = gl_PointCoord - .5;
      float d = length(c);
      float disc = smoothstep(.5, .18, d);
      float core = smoothstep(.22, .0, d);
      // slow shimmer, well under 1 Hz
      float tw = .65 + .35 * sin(uTime * .6 + vSeed * 40.);
      vec3 col = mix(uGold, uSilver, step(.72, vSeed));
      col = mix(col, vec3(1.), core * .35);
      float a = disc * vAlpha * tw * uOpacity;
      if (a < .01) discard;
      gl_FragColor = vec4(col, a);
      #include <colorspace_fragment>
    }`,
};

export const shadowShader = {
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */ `
    uniform float uOpacity;
    varying vec2 vUv;
    void main(){
      vec2 c = vUv - .5;
      // tight contact core plus a longer soft fall-off toward camera-right
      float core = exp(-dot(c, c) * 40.);
      vec2 cs = (c - vec2(.06, .05)) * vec2(1., 1.5);
      float fall = exp(-dot(cs, cs) * 10.) * .4;
      float a = clamp(core * .55 + fall, 0., 1.) * uOpacity;
      gl_FragColor = vec4(vec3(.25, .21, .16), a * .55);
      #include <colorspace_fragment>
    }`,
};

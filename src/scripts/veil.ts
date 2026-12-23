import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  Mesh,
  PlaneGeometry,
  RGBAFormat,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector4,
  type IUniform,
} from "three";

const RIDGE_TOP = 0.25;
const RIDGE_SPAN = 0.25;
const RIDGE_SAMPLES = 128;
const ridge: [number, number][] = [
  [0, 0.41], [0.05, 0.408], [0.1, 0.404], [0.14, 0.412], [0.2, 0.402], [0.25, 0.375], [0.3, 0.358], [0.35, 0.34],
  [0.37, 0.325], [0.38, 0.31], [0.4, 0.303], [0.43, 0.315], [0.465, 0.338], [0.5, 0.325], [0.53, 0.303], [0.55, 0.29],
  [0.57, 0.286], [0.6, 0.298], [0.65, 0.33], [0.68, 0.346], [0.7, 0.36], [0.75, 0.395], [0.8, 0.423], [0.85, 0.437],
  [0.9, 0.456], [0.95, 0.465], [1, 0.492],
];

function buildRidgeTexture() {
  const data = new Uint8Array(RIDGE_SAMPLES * 4);
  for (let i = 0; i < RIDGE_SAMPLES; i++) {
    const x = i / (RIDGE_SAMPLES - 1);
    const next = Math.max(1, ridge.findIndex(([at]) => at >= x));
    const [x0, y0] = ridge[next - 1];
    const [x1, y1] = ridge[next];
    const y = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    data[i * 4] = Math.round(((y - RIDGE_TOP) / RIDGE_SPAN) * 255);
  }
  const texture = new DataTexture(data, RIDGE_SAMPLES, 1, RGBAFormat, UnsignedByteType);
  texture.wrapS = ClampToEdgeWrapping;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const vertexShader = `
varying vec2 vScreen;
void main() {
  vScreen = vec2(uv.x, 1.0 - uv.y);
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const fragmentShader = `
uniform sampler2D uNoise;
uniform sampler2D uRidge;
uniform vec4 uPhoto;
uniform vec2 uStage;
uniform float uTime;
uniform float uCover;
uniform float uDusk;
uniform float uPhotoLife;
varying vec2 vScreen;

float fbm(vec2 p) {
  vec2 turned = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) * 1.37 + 3.1;
  return mix(texture2D(uNoise, p * 0.125).r, texture2D(uNoise, turned * 0.125).g, 0.42);
}

float ridgeAt(float x) {
  return ${RIDGE_TOP.toFixed(2)} + texture2D(uRidge, vec2(x, 0.5)).r * ${RIDGE_SPAN.toFixed(2)};
}

void main() {
  float aspect = uStage.x / uStage.y;
  vec2 at = vec2(vScreen.x * aspect, vScreen.y);
  vec3 color = vec3(1.0);
  float alpha = 0.0;

  if (uPhotoLife > 0.0) {
    vec2 photo = (vScreen * uStage - uPhoto.xy) / uPhoto.zw;
    float lift = ridgeAt(photo.x) - photo.y;
    float sky = smoothstep(-0.002, 0.014, lift);
    vec2 far = vec2(photo.x * 1.333, photo.y);
    float high = fbm(vec2(far.x * 5.0 - uTime * 0.05, far.y * 13.0 + far.x * 3.0));
    high = smoothstep(0.5, 0.78, high) * 0.5;
    float low = fbm(vec2(far.x * 7.0 - uTime * 0.11, far.y * 12.0 + uTime * 0.015));
    low = smoothstep(0.42, 0.72, low) * smoothstep(0.17, 0.0, lift) * 0.85;
    float behind = max(high * smoothstep(0.02, 0.16, lift), low) * sky;

    float windward = photo.x - 0.012 - lift * 0.55;
    float crest = ridgeAt(windward) - photo.y;
    float exposed = smoothstep(0.36, 0.3, ridgeAt(windward));
    float streak = fbm(vec2(far.x * 16.0 - uTime * 0.95, far.y * 58.0 - far.x * 14.0));
    float gust = 0.35 + 0.65 * smoothstep(0.38, 0.66, fbm(vec2(uTime * 0.32, far.x * 2.0)));
    float plume = smoothstep(0.4, 0.74, streak) * exp(-max(crest, 0.0) * 34.0) * smoothstep(-0.012, 0.004, crest);
    plume *= exposed * gust * 0.95;

    float slope = fbm(vec2(far.x * 9.0 - uTime * 0.34, far.y * 40.0 - far.x * 10.0));
    float snowdrift = smoothstep(0.55, 0.82, slope) * smoothstep(0.0, 0.05, -lift) * smoothstep(0.42, 0.1, -lift) * 0.3;
    alpha = max(max(behind, plume), snowdrift) * uPhotoLife;
    color = mix(vec3(0.93, 0.95, 0.98), vec3(1.0, 0.98, 0.94), plume);
  }

  if (uCover > 0.001) {
    vec2 drift = vec2(uTime * 0.05, uTime * 0.02);
    vec2 warp = vec2(fbm(at * 1.7 + drift), fbm(at * 1.7 + 5.2 - drift)) - 0.5;
    float body = fbm(at * 1.9 + warp * 2.1 - drift * 1.3 + vec2(0.0, uCover * 0.5));
    float detail = fbm(at * 6.5 + warp * 3.0 - drift * 2.4);
    float mass = body * 0.74 + detail * 0.26;
    float rise = mix(0.24, -0.1, vScreen.y);
    float edge = 1.06 - uCover * 1.36 + rise * (1.0 - uCover);
    float cloud = smoothstep(edge, edge + 0.3, mass);
    float relief = clamp((mass - 0.5) * 2.4 + 0.52 - vScreen.y * 0.22, 0.0, 1.0);
    vec3 day = mix(vec3(0.55, 0.62, 0.72), vec3(0.93, 0.93, 0.92), relief);
    vec3 dusk = mix(vec3(0.09, 0.12, 0.21), vec3(0.31, 0.31, 0.43), relief);
    vec3 mist = mix(day, dusk, uDusk);
    color = mix(color, mist, cloud / max(cloud + alpha * (1.0 - cloud), 0.001));
    alpha = cloud + alpha * (1.0 - cloud);
  }
  gl_FragColor = vec4(color, alpha);
}
`;

export function createVeil(noise: IUniform) {
  const uniforms = {
    uNoise: noise,
    uRidge: { value: buildRidgeTexture() },
    uPhoto: { value: new Vector4(0, 0, 1, 1) },
    uStage: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uCover: { value: 0 },
    uDusk: { value: 0 },
    uPhotoLife: { value: 1 },
  };
  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthTest: false, depthWrite: false }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;

  const followPhoto = (stage: HTMLElement, image: HTMLImageElement) => {
    const frame = stage.getBoundingClientRect();
    const box = image.getBoundingClientRect();
    const naturalWidth = image.naturalWidth || 4;
    const naturalHeight = image.naturalHeight || 3;
    const scale = Math.max(box.width / naturalWidth, box.height / naturalHeight);
    const width = naturalWidth * scale;
    const height = naturalHeight * scale;
    const [alignX, alignY] = getComputedStyle(image).objectPosition.split(" ").map((part) => parseFloat(part) / 100);
    uniforms.uPhoto.value.set(
      box.left - frame.left + (box.width - width) * alignX,
      box.top - frame.top + (box.height - height) * alignY,
      width,
      height,
    );
    uniforms.uStage.value.set(frame.width, frame.height);
  };
  return { mesh, uniforms, followPhoto };
}

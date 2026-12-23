import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DataTexture,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  PerspectiveCamera,
  Points,
  RGBAFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  UnsignedByteType,
  TubeGeometry,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import terrain from "../data/terrain.json";
import { setWindStrength } from "./sound";
import { createSummit } from "./summit";
import { createVeil } from "./veil";
import {
  lampFragment,
  lampVertex,
  routeFragment,
  routeVertex,
  skyFragment,
  skyVertex,
  snowFragment,
  snowVertex,
  terrainFragment,
  terrainVertex,
} from "./flight-shaders";

export interface FlightHooks {
  onAltitude(metres: number, fraction: number): void;
}

interface HeightField {
  size: number;
  metres: Float32Array;
}

interface Stop {
  element: HTMLElement;
  position: Vector3;
  along: number;
  alt: number;
  shown: boolean;
}

const EXAGGERATION = terrain.exaggeration;
const SIZE = terrain.sizeKm;
const CLOUD_IN = 0.03;
const CLOUD_FULL = 0.12;
const CLOUD_PART = 0.132;
const CLOUD_OUT = 0.225;
const WORLD_START = 0.13;
const IDLE_FRAME = 1 / 32;
const APPROACH_START = 0.15;
const APPROACH_END = 0.36;
const CLIMB_START = 0.44;
const ROUTE_END = 0.81;
const FINALE_START = 0.885;
const FLAG_START = 0.865;
const HUT_STOP = terrain.route.findIndex((stop) => stop.id === "priyut");
const PARTY = 8;
const WINDOWS = 6;
const LAMPS = PARTY + 1;
const PARTY_SPACING = 0.125;
const SEA_LEVEL = 3.25;
const ROUTE_RADIUS = 0.016;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const ramp = (from: number, to: number, t: number) => smooth(clamp01((t - from) / (to - from)));

function skyAt(p: number) {
  const nightfall = ramp(0.12, 0.35, p);
  const firstLight = ramp(0.6, 0.8, p);
  const sunrise = ramp(0.8, 0.93, p);
  const sunset = 1 - ramp(0.1, 0.29, p);
  return {
    day: 0.62 * (1 - nightfall) + firstLight * 0.2 + sunrise * 0.26,
    glow: 1 - nightfall + firstLight * 0.5 + sunrise * 0.5,
    sun: sunset + sunrise,
    moon: nightfall * (1 - firstLight * 0.85),
    sunHeight: p < 0.5 ? mix(-0.05, 0.1, sunset) : mix(-0.05, 0.022, sunrise),
    lamps: nightfall * (1 - sunrise),
  };
}

async function loadBitmap(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(url);
  return createImageBitmap(await response.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
}

async function loadHeightField(): Promise<HeightField> {
  const bitmap = await loadBitmap(terrain.heightMap);
  const size = bitmap.width;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("2d");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const pixels = context.getImageData(0, 0, size, size).data;
  const metres = new Float32Array(size * size);
  const span = terrain.maxM - terrain.minM;
  for (let i = 0; i < metres.length; i++) {
    metres[i] = terrain.minM + ((pixels[i * 4] * 256 + pixels[i * 4 + 1]) / 65535) * span;
  }
  return { size, metres };
}

function sampleMetres(field: HeightField, u: number, v: number) {
  const last = field.size - 1;
  const x = clamp01(u) * last;
  const y = clamp01(v) * last;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, last);
  const y1 = Math.min(y0 + 1, last);
  const fx = x - x0;
  const fy = y - y0;
  const at = (cx: number, cy: number) => field.metres[cy * field.size + cx];
  return mix(mix(at(x0, y0), at(x1, y0), fx), mix(at(x0, y1), at(x1, y1), fx), fy);
}

const groundY = (field: HeightField, x: number, z: number) =>
  (sampleMetres(field, x / SIZE + 0.5, z / SIZE + 0.5) / 1000) * EXAGGERATION;

const worldFromUv = (field: HeightField, u: number, v: number, lift = 0) => {
  const x = (u - 0.5) * SIZE;
  const z = (v - 0.5) * SIZE;
  return new Vector3(x, groundY(field, x, z) + lift, z);
};

function buildTerrainGeometry(field: HeightField, segments: number) {
  const side = segments + 1;
  const positions = new Float32Array(side * side * 3);
  const uvs = new Float32Array(side * side * 2);
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const u = i / segments;
      const v = j / segments;
      const index = j * side + i;
      const point = worldFromUv(field, u, v);
      positions.set([point.x, point.y, point.z], index * 3);
      uvs.set([u, v], index * 2);
    }
  }
  const indices = new Uint32Array(segments * segments * 6);
  let cursor = 0;
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * side + i;
      const b = a + 1;
      const c = a + side;
      const d = c + 1;
      indices.set([a, c, b, b, c, d], cursor);
      cursor += 6;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setIndex(new BufferAttribute(indices, 1));
  return geometry;
}

function buildNoiseTexture() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let channel = 0; channel < 2; channel++) {
    const layers = [8, 16, 32, 64, 128].map((cells) => ({
      cells,
      lattice: Float32Array.from({ length: cells * cells }, () => Math.random()),
    }));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let sum = 0;
        let amplitude = 0.5;
        for (const { cells, lattice } of layers) {
          const fx = (x / size) * cells;
          const fy = (y / size) * cells;
          const x0 = Math.floor(fx);
          const y0 = Math.floor(fy);
          const tx = smooth(fx - x0);
          const ty = smooth(fy - y0);
          const at = (cx: number, cy: number) => lattice[(cy % cells) * cells + (cx % cells)];
          sum += amplitude * mix(mix(at(x0, y0), at(x0 + 1, y0), tx), mix(at(x0, y0 + 1), at(x0 + 1, y0 + 1), tx), ty);
          amplitude *= 0.5;
        }
        data[(y * size + x) * 4 + channel] = Math.round(clamp01(sum / 0.96875) * 255);
      }
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

async function loadShadingTexture() {
  const texture = new Texture(await loadBitmap(terrain.shadingMap));
  texture.colorSpace = NoColorSpace;
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function buildRoute(field: HeightField) {
  const points: Vector3[] = [];
  const marks: number[] = [];
  const perLeg = 14;
  terrain.route.forEach((stop, index) => {
    marks.push(points.length);
    const next = terrain.route[index + 1];
    if (!next) {
      points.push(worldFromUv(field, stop.u, stop.v, 0.035));
      return;
    }
    for (let step = 0; step < perLeg; step++) {
      const t = step / perLeg;
      points.push(worldFromUv(field, mix(stop.u, next.u, t), mix(stop.v, next.v, t), 0.035));
    }
  });
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = lengths[lengths.length - 1];
  const curve = new CatmullRomCurve3(points, false, "centripetal");
  curve.arcLengthDivisions = 600;
  const alongs = marks.map((mark) => lengths[mark] / total);
  return { curve, alongs, total };
}

function altitudeAlong(alongs: number[], along: number) {
  const stops = terrain.route;
  for (let i = 1; i < stops.length; i++) {
    if (along <= alongs[i]) {
      const local = (along - alongs[i - 1]) / (alongs[i] - alongs[i - 1]);
      return mix(stops[i - 1].alt, stops[i].alt, clamp01(local));
    }
  }
  return stops[stops.length - 1].alt;
}

function buildSnow(count: number) {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions.set([Math.random(), Math.random(), Math.random()], i * 3);
    sizes[i] = 0.25 + Math.random() ** 2.4 * 0.75;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new BufferAttribute(sizes, 1));
  return geometry;
}

export async function mountFlight(hero: HTMLElement, hooks: FlightHooks) {
  const stage = hero.querySelector<HTMLElement>("[data-flight-stage]");
  const canvas = hero.querySelector<HTMLCanvasElement>("[data-flight-canvas]");
  if (!stage || !canvas) throw new Error("stage");

  const compact = matchMedia("(max-width: 820px), (pointer: coarse)").matches;
  const [field, shading] = await Promise.all([loadHeightField(), loadShadingTexture()]);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !compact, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const world = new Group();
  world.visible = false;
  scene.add(world);
  const camera = new PerspectiveCamera(40, 1, 0.02, 400);

  const shared = {
    uSunDir: { value: new Vector3() },
    uDay: { value: 0 },
    uSun: { value: 1 },
    uGlow: { value: 1 },
    uMoon: { value: 0 },
    uTime: { value: 0 },
    uWindOffset: { value: new Vector2() },
    uSeaLevel: { value: SEA_LEVEL * EXAGGERATION },
    uNoise: { value: buildNoiseTexture() },
  };

  const sky = new Mesh(
    new SphereGeometry(200, 48, 24),
    new ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      uniforms: shared,
      side: BackSide,
      depthWrite: false,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  world.add(sky);
  const veil = createVeil(shared.uNoise);
  scene.add(veil.mesh);
  const photo = hero.querySelector<HTMLImageElement>("[data-parallax] img");

  const terrainUniforms = {
    ...shared,
    uShading: { value: shading },
    uExaggeration: { value: EXAGGERATION },
    uFogBase: { value: (SEA_LEVEL - 0.25) * EXAGGERATION },
    uFogDensity: { value: 0.5 },
    uWindDir: { value: new Vector2() },
    uMoonDir: { value: new Vector3(-0.8, 0.42, 0.42).normalize() },
    uLampZone: { value: new Vector4() },
    uLamps: { value: Array.from({ length: LAMPS }, () => new Vector4()) },
  };
  const land = new Mesh(
    buildTerrainGeometry(field, compact ? 224 : 400),
    new ShaderMaterial({
      vertexShader: terrainVertex,
      fragmentShader: terrainFragment,
      uniforms: terrainUniforms,
      defines: { LAMPS },
      side: DoubleSide,
    }),
  );
  land.frustumCulled = false;
  world.add(land);

  const route = buildRoute(field);
  const glow = new Color(getComputedStyle(document.documentElement).getPropertyValue("--sun").trim() || "#ffc766");
  const routeUniforms = {
    uReveal: { value: 0 },
    uOpacity: { value: 1 },
    uColor: { value: glow },
    uRadius: { value: ROUTE_RADIUS },
    uThickness: { value: 0.002 },
  };
  const trail = new Mesh(
    new TubeGeometry(route.curve, 520, ROUTE_RADIUS, 6, false),
    new ShaderMaterial({
      vertexShader: routeVertex,
      fragmentShader: routeFragment,
      uniforms: routeUniforms,
      transparent: true,
    }),
  );
  trail.frustumCulled = false;
  world.add(trail);

  const hutAlong = route.alongs[HUT_STOP];
  const hutStop = terrain.route[HUT_STOP];
  const hut = worldFromUv(field, hutStop.u, hutStop.v, 0.03);
  const lampCount = PARTY + WINDOWS;
  const lampPositions = new BufferAttribute(new Float32Array(lampCount * 3), 3);
  const lampPowers = new BufferAttribute(new Float32Array(lampCount), 1);
  const lampSizes = new BufferAttribute(
    Float32Array.from({ length: lampCount }, (_, i) => (i === 0 ? 1.25 : i < PARTY ? 0.9 : 0.75)),
    1,
  );
  for (let i = 0; i < WINDOWS; i++) {
    const x = hut.x + (i - (WINDOWS - 1) / 2) * 0.038 - 0.05;
    const z = hut.z + (i % 2) * 0.03 + 0.02;
    lampPositions.setXYZ(PARTY + i, x, groundY(field, x, z) + 0.022, z);
  }
  const lampGeometry = new BufferGeometry();
  lampGeometry.setAttribute("position", lampPositions);
  lampGeometry.setAttribute("aPower", lampPowers);
  lampGeometry.setAttribute("aSize", lampSizes);
  const lampUniforms = { uPixels: { value: 46 }, uColor: { value: glow } };
  const lamps = new Points(
    lampGeometry,
    new ShaderMaterial({
      vertexShader: lampVertex,
      fragmentShader: lampFragment,
      uniforms: lampUniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: AdditiveBlending,
    }),
  );
  lamps.frustumCulled = false;
  world.add(lamps);

  const snowUniforms = {
    uBox: { value: new Vector3(2.4, 1.7, 2.4) },
    uDrift: { value: new Vector3() },
    uScale: { value: 1 },
    uStreak: { value: new Vector2(1, 0) },
    uGust: { value: 0 },
    uTint: { value: new Color(1, 1, 1) },
  };
  const snow = new Points(
    buildSnow(compact ? 500 : 1300),
    new ShaderMaterial({
      vertexShader: snowVertex,
      fragmentShader: snowFragment,
      uniforms: snowUniforms,
      transparent: true,
      depthWrite: false,
    }),
  );
  snow.frustumCulled = false;
  scene.add(snow);

  const lastStop = terrain.route[terrain.route.length - 1];
  const summit = worldFromUv(field, lastStop.u, lastStop.v);
  const lift = (km: number) => km * EXAGGERATION;
  const introEye = new Vector3(summit.x + 1.75, lift(4.15), summit.z + 5.2);
  const introGaze = new Vector3(summit.x + 0.6, lift(4.8), summit.z);
  const forward = new Vector3(terrain.sun[0], 0, terrain.sun[2]).normalize();
  const victory = await createSummit(summit, forward, (x, z) => groundY(field, x, z));
  world.add(victory.group);
  const finaleEye = new Vector3();
  const finaleGaze = new Vector3();
  const frameFinale = (portrait: boolean) => {
    finaleEye.copy(summit).addScaledVector(forward, portrait ? -1.5 : -1.25);
    finaleEye.y += portrait ? 0.2 : 0.16;
    finaleGaze.copy(summit).addScaledVector(victory.right, portrait ? 0 : -0.3);
    finaleGaze.y += portrait ? -0.14 : -0.02;
  };
  const chaseEye = new Vector3();
  const chaseGaze = new Vector3();
  const hutView = new Vector3(0.75, 0.42, 1.9);

  const stops: Stop[] = Array.from(hero.querySelectorAll<HTMLElement>("[data-flight-stop]")).map((element, index) => {
    const stop = terrain.route[index];
    gsap.set(element, { autoAlpha: 0 });
    return {
      element,
      position: worldFromUv(field, stop.u, stop.v, 0.06),
      along: route.alongs[index],
      alt: stop.alt,
      shown: false,
    };
  });

  const content = hero.querySelector<HTMLElement>("[data-flight-intro]");
  const finale = hero.querySelector<HTMLElement>("[data-flight-finale]");
  const scrim = hero.querySelector<HTMLElement>("[data-flight-scrim]");
  if (finale) gsap.set(finale, { autoAlpha: 0, y: 40 });

  const state = { target: 0, progress: 0, velocity: 0, pointerX: 0, pointerY: 0, swayX: 0, swayY: 0, active: true, flag: 0 };
  const size = new Vector2();
  const eye = new Vector3();
  const gaze = new Vector3();
  const projected = new Vector3();
  const wind = new Vector3(0.9, -0.16, -0.38).normalize();
  const windView = new Vector3();
  const head = new Vector3();
  const walker = new Vector3();
  const sunBearing = new Vector2(terrain.sun[0], terrain.sun[2]).normalize();
  terrainUniforms.uWindDir.value.set(wind.x, wind.z).normalize();
  let finaleShown = false;
  let flagRaised = false;
  let idle = 0;
  const maxRatio = Math.min(devicePixelRatio, compact ? 1.25 : 1.5);
  let ratio = maxRatio;
  let slowFrames = 0;

  const resize = () => {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(size);
    camera.aspect = width / height;
    camera.fov = width < height ? 58 : 40;
    camera.updateProjectionMatrix();
    frameFinale(width < height);
    snowUniforms.uScale.value = size.y * 0.0105;
    routeUniforms.uThickness.value = (2.6 * renderer.getPixelRatio() * Math.tan((camera.fov * Math.PI) / 360)) / size.y;
    lampUniforms.uPixels.value = 54 * renderer.getPixelRatio();
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  ScrollTrigger.create({
    trigger: hero,
    start: "top top",
    end: "bottom bottom",
    onUpdate: (self) => {
      state.target = self.progress;
    },
  });
  ScrollTrigger.create({
    trigger: hero,
    start: "top bottom",
    end: "bottom top",
    onToggle: (self) => {
      state.active = self.isActive;
    },
  });

  if (content) {
    gsap.to(content, {
      autoAlpha: 0,
      y: -70,
      ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: () => `+=${innerHeight * 0.19}`, scrub: true },
    });
  }
  if (scrim) {
    gsap.to(scrim, {
      opacity: 0,
      ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: () => `+=${innerHeight * 0.26}`, scrub: true },
    });
  }
  gsap.fromTo(
    stage,
    { "--seam": 0 },
    {
      "--seam": 1,
      ease: "none",
      scrollTrigger: { trigger: hero, start: () => `bottom bottom+=${innerHeight * 0.9}`, end: "bottom bottom", scrub: true },
    },
  );

  if (!compact) {
    window.addEventListener(
      "pointermove",
      (event) => {
        state.pointerX = (event.clientX / innerWidth) * 2 - 1;
        state.pointerY = (event.clientY / innerHeight) * 2 - 1;
      },
      { passive: true },
    );
  }

  const placeLamps = (time: number, along: number, strength: number, windows: number) => {
    const spacing = (PARTY_SPACING / route.total) * mix(1, 0.4, ramp(0.94, 1, along));
    for (let i = 0; i < PARTY; i++) {
      const at = clamp01(along - i * spacing);
      const outside = clamp01((at - hutAlong) / (spacing * 0.8));
      const power = outside * strength * (0.9 + 0.1 * Math.sin(time * 2.1 + i * 1.7));
      route.curve.getPointAt(Math.max(at, hutAlong), walker);
      walker.x += Math.sin(i * 2.4) * 0.008;
      walker.y += 0.006 * Math.sin(time * 3.2 + i * 2.1);
      lampPositions.setXYZ(i, walker.x, walker.y, walker.z);
      lampPowers.setX(i, power);
      terrainUniforms.uLamps.value[i].set(walker.x, walker.y, walker.z, power * (i === 0 ? 0.8 : 0.5));
    }
    for (let i = 0; i < WINDOWS; i++) lampPowers.setX(PARTY + i, clamp01(windows * WINDOWS - i));
    terrainUniforms.uLamps.value[PARTY].set(hut.x - 0.05, hut.y + 0.02, hut.z + 0.05, windows * 1.5);
    const zone = terrainUniforms.uLampZone.value;
    const tail = clamp01(along - (PARTY - 1) * spacing);
    route.curve.getPointAt(Math.max((along + tail) / 2, hutAlong), walker);
    const nearHut = windows > 0 && along < hutAlong + PARTY * spacing * 2;
    if (nearHut) walker.lerp(hut, 0.5);
    zone.set(walker.x, walker.y, walker.z, strength + windows > 0 ? 0.5 + PARTY_SPACING * PARTY * (nearHut ? 1.2 : 0.55) : 0);
    lampPositions.needsUpdate = true;
    lampPowers.needsUpdate = true;
  };

  const placeStops = (along: number, finaleMix: number) => {
    const reached = stops.reduce((count, stop) => (along >= stop.along - 0.004 ? count + 1 : count), 0);
    stops.forEach((stop, index) => {
      projected.copy(stop.position).project(camera);
      const inFrame = projected.z < 1 && Math.abs(projected.x) < 0.92 && projected.y > -0.8 && projected.y < 0.86;
      const recent =
        along > hutAlong
          ? index >= HUT_STOP && index <= reached && along < Math.min(stop.along + 0.006, 0.97)
          : index <= reached && index >= reached - 2;
      const visible = recent && inFrame && finaleMix < 0.5 && along > 0;
      const x = (projected.x * 0.5 + 0.5) * stage.clientWidth;
      const y = (-projected.y * 0.5 + 0.5) * stage.clientHeight;
      const width = stop.element.offsetWidth;
      const flipped = x + width > stage.clientWidth - 12;
      stop.element.classList.toggle("is-flipped", flipped);
      stop.element.style.transform = `translate3d(${(flipped ? x - width : x).toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      if (visible !== stop.shown) {
        stop.shown = visible;
        gsap.to(stop.element, { autoAlpha: visible ? 1 : 0, duration: visible ? 0.7 : 0.35, ease: "power2.out", overwrite: true });
      }
    });
  };

  const frame = (time: number, deltaMs: number) => {
    if (!state.active || document.hidden) return;
    const delta = Math.min(deltaMs / 1000, 0.05);
    slowFrames = deltaMs > 24 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
    if (slowFrames > 24 && ratio > 0.7) {
      ratio = Math.max(0.7, ratio * 0.82);
      slowFrames = 0;
      resize();
    }
    const previous = state.progress;
    state.progress += (state.target - state.progress) * Math.min(1, delta * 5.5);
    state.velocity = mix(state.velocity, Math.abs(state.progress - previous) / Math.max(delta, 0.001), 0.12);
    const p = state.progress;
    const inPhoto = p < WORLD_START;
    if (inPhoto && Math.abs(state.target - p) < 0.0004) {
      idle += delta;
      if (idle < IDLE_FRAME) return;
      idle = 0;
    }
    world.visible = !inPhoto;
    veil.uniforms.uTime.value = time;
    veil.uniforms.uCover.value = inPhoto ? ramp(CLOUD_IN, CLOUD_FULL, p) : 1 - ramp(CLOUD_PART, CLOUD_OUT, p);
    veil.uniforms.uDusk.value = ramp(0.05, 0.16, p);
    veil.uniforms.uPhotoLife.value = inPhoto ? 1 : 0;
    veil.mesh.visible = p < CLOUD_OUT;
    if (inPhoto && photo) veil.followPhoto(stage, photo);
    const gust = clamp01(state.velocity * 6) + (Math.sin(time * 0.37) * 0.5 + 0.5) * 0.35 * (Math.sin(time * 0.11) * 0.5 + 0.5);

    const approach = clamp01((p - APPROACH_START) / (APPROACH_END - APPROACH_START));
    const climb = clamp01((p - CLIMB_START) / (ROUTE_END - CLIMB_START));
    const along = climb > 0 ? mix(hutAlong, 1, climb) : hutAlong * approach;
    const atHut = ramp(0.24, 0.4, p) * (1 - ramp(0.46, 0.62, p));
    const finaleMix = clamp01((p - 0.765) / 0.105);
    const light = skyAt(p);

    route.curve.getPointAt(along, head);
    const closeIn = smooth(along);
    chaseEye.set(head.x + mix(1.9, 1.15, closeIn), head.y + mix(1.15, 0.7, closeIn), head.z + mix(4.3, 2.5, closeIn));
    chaseEye.lerp(walker.copy(head).add(hutView), atHut);
    chaseGaze.copy(head).lerp(summit, mix(0.22, 0.1, closeIn));
    chaseGaze.y += 0.3;
    const takeOff = ramp(WORLD_START, 0.34, p);
    eye.copy(introEye).lerp(chaseEye, takeOff).lerp(finaleEye, smooth(finaleMix));
    gaze.copy(introGaze).lerp(chaseGaze, takeOff).lerp(finaleGaze, smooth(finaleMix));
    state.swayX += (state.pointerX - state.swayX) * Math.min(1, delta * 2.2);
    state.swayY += (state.pointerY - state.swayY) * Math.min(1, delta * 2.2);
    eye.x += state.swayX * 0.22 + Math.sin(time * 0.23) * 0.05;
    eye.y += -state.swayY * 0.1 + Math.sin(time * 0.31 + 1.7) * 0.03;
    eye.z += Math.cos(time * 0.19) * 0.05;
    eye.y = Math.max(eye.y, groundY(field, eye.x, eye.z) + 0.32);
    camera.position.copy(eye);
    camera.lookAt(gaze);
    camera.rotateZ(Math.sin(time * 0.27) * 0.004 + state.swayX * -0.006);
    camera.updateMatrixWorld();
    sky.position.copy(eye);

    shared.uTime.value = time;
    shared.uDay.value = light.day;
    shared.uSun.value = light.sun;
    shared.uGlow.value = light.glow;
    shared.uMoon.value = light.moon;
    shared.uSunDir.value.set(sunBearing.x, light.sunHeight, sunBearing.y).normalize();
    const push = delta * (0.16 + gust * 0.5);
    shared.uWindOffset.value.x -= wind.x * push;
    shared.uWindOffset.value.y -= wind.z * push;
    terrainUniforms.uFogDensity.value = mix(0.4, 0.46, light.day);

    const flurry = delta * (0.5 + gust * 1.6);
    snowUniforms.uDrift.value.addScaledVector(wind, flurry);
    snowUniforms.uGust.value = 0.35 + gust * 0.65;
    windView.copy(wind).transformDirection(camera.matrixWorldInverse);
    const streak = Math.hypot(windView.x, windView.y) || 1;
    snowUniforms.uStreak.value.set(windView.x / streak, -windView.y / streak);
    snowUniforms.uTint.value.setRGB(mix(0.42, 1, light.day), mix(0.5, 0.95, light.day), mix(0.68, 0.9, light.day));

    routeUniforms.uReveal.value = along;
    routeUniforms.uOpacity.value = mix(0.9, 0.22, light.lamps) * (1 - finaleMix);
    placeLamps(time, along, light.lamps, ramp(0.2, 0.36, p) * (1 - ramp(0.79, 0.89, p)));

    placeStops(along, finaleMix);
    const metres = altitudeAlong(route.alongs, along);
    hooks.onAltitude(metres, along);
    setWindStrength(0.25 + along * 0.4 + gust * 0.35);

    const raise = p > FLAG_START;
    if (raise !== flagRaised) {
      flagRaised = raise;
      gsap.to(state, { flag: raise ? 1 : 0, duration: raise ? 2.2 : 0.5, ease: raise ? "power2.inOut" : "power2.in", overwrite: "auto" });
    }
    victory.update({ time, people: ramp(0.848, 0.868, p), flag: state.flag, sun: light.sun });

    const showFinale = p > FINALE_START;
    if (finale && showFinale !== finaleShown) {
      finaleShown = showFinale;
      gsap.to(finale, {
        autoAlpha: showFinale ? 1 : 0,
        y: showFinale ? 0 : 40,
        duration: showFinale ? 1.2 : 0.4,
        ease: "expo.out",
        overwrite: true,
      });
    }

    renderer.render(scene, camera);
  };

  gsap.ticker.add(frame);
  frame(0, 16);
  gsap.to(canvas, { opacity: 1, duration: 1.6, ease: "power1.out" });
  if (photo) {
    gsap.to(photo.parentElement, {
      scale: 1.16,
      transformOrigin: "57% 34%",
      ease: "power1.in",
      scrollTrigger: { trigger: hero, start: "top top", end: () => `+=${innerHeight * WORLD_START * 2}`, scrub: true },
    });
  }
  const hint = hero.querySelector<HTMLElement>("[data-flight-hint]");
  if (hint) {
    gsap.fromTo(hint, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1, delay: 1.6 });
    gsap.fromTo(
      hint.querySelector("i"),
      { scaleY: 0, transformOrigin: "top" },
      { scaleY: 1, duration: 1.3, ease: "power2.inOut", repeat: -1, repeatDelay: 0.5, yoyo: true },
    );
  }
  ScrollTrigger.refresh();
}

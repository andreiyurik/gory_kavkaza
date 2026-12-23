import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";

type Point = [number, number];

interface Pose {
  jacket: string;
  helmet: string;
  leftHand: Point;
  rightHand: Point;
  stance: number;
  waves?: "left" | "right" | "both";
  axe?: boolean;
  pole?: boolean;
}

interface SummitLight {
  time: number;
  people: number;
  flag: number;
  sun: number;
}

const FIGURE_WIDTH = 128;
const FIGURE_HEIGHT = 192;
const PAINT_SCALE = 1.5;
const FIGURE_SIZE = 0.084;
const POLE_HEIGHT = 0.2;
const FLAG_WIDTH = 0.158;
const FLAG_HEIGHT = 0.101;
const PEOPLE_SPREAD = 0.033;

const PEOPLE_FRAME = 1 / 18;
const poses: Pose[] = [
  { jacket: "#b8382e", helmet: "#e9e4da", leftHand: [42, 100], rightHand: [92, 92], stance: 9, pole: true },
  { jacket: "#2f62ad", helmet: "#d8462f", leftHand: [34, 22], rightHand: [86, 102], stance: 11, waves: "left" },
  { jacket: "#d9822b", helmet: "#e9e4da", leftHand: [44, 102], rightHand: [92, 16], stance: 12, waves: "right", axe: true },
  { jacket: "#20364f", helmet: "#d8462f", leftHand: [40, 92], rightHand: [85, 104], stance: 8 },
  { jacket: "#b8382e", helmet: "#f0b93a", leftHand: [32, 18], rightHand: [96, 18], stance: 14, waves: "both" },
  { jacket: "#3f7f4d", helmet: "#e9e4da", leftHand: [46, 104], rightHand: [94, 90], stance: 8, pole: true },
  { jacket: "#2f62ad", helmet: "#f0b93a", leftHand: [43, 98], rightHand: [95, 24], stance: 10, waves: "right" },
  { jacket: "#6a4a9c", helmet: "#d8462f", leftHand: [33, 74], rightHand: [84, 100], stance: 9 },
];

function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2d");
  return { canvas, context };
}

function toTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  return texture;
}

function strokePath(context: CanvasRenderingContext2D, points: Point[], width: number, color: string) {
  context.beginPath();
  points.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)));
  context.lineWidth = width;
  context.strokeStyle = color;
  context.stroke();
}

function fillShape(context: CanvasRenderingContext2D, points: Point[], color: string) {
  context.beginPath();
  points.forEach(([x, y], index) => {
    const [nx, ny] = points[(index + 1) % points.length];
    const middle: Point = [(x + nx) / 2, (y + ny) / 2];
    if (!index) context.moveTo(...middle);
    else context.quadraticCurveTo(x, y, ...middle);
  });
  const [x, y] = points[0];
  const [nx, ny] = points[1];
  context.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  context.fillStyle = color;
  context.fill();
}

function drawLeg(context: CanvasRenderingContext2D, side: number, stance: number, sway: number) {
  const hip = 64 + side * 7 + sway;
  const knee = 64 + side * (7 + stance * 0.55) + sway * 0.4;
  const foot = 64 + side * (6 + stance);
  strokePath(context, [[hip, 110], [knee, 143]], 15, "#171b23");
  strokePath(context, [[knee, 143], [foot, 172]], 11.5, "#171b23");
  strokePath(context, [[foot, 164], [foot, 178]], 13, "#22262f");
  strokePath(context, [[foot - side, 182], [foot + side * 7, 183]], 8, "#0e1116");
}

function drawArm(context: CanvasRenderingContext2D, side: number, hand: Point, sway: number, color: string) {
  const shoulder: Point = [64 + side * 14 + sway, 63];
  const raised = hand[1] < 55;
  const elbow: Point = [(shoulder[0] + hand[0]) / 2 + side * (raised ? 5 : 8), (shoulder[1] + hand[1]) / 2 + (raised ? 5 : 2)];
  strokePath(context, [shoulder, elbow], 12.5, color);
  strokePath(context, [elbow, hand], 10, color);
  strokePath(context, [hand, [hand[0], hand[1] + (raised ? -3 : 3)]], 9.5, "#14171d");
}

function drawFigure(context: CanvasRenderingContext2D, pose: Pose, time: number, index: number) {
  const sway = Math.sin(time * 1.1 + index * 1.9) * 1.6;
  const wave = Math.sin(time * 4.4 + index * 2.3);
  const waving = (side: "left" | "right") => pose.waves === side || pose.waves === "both";
  const left: Point = [pose.leftHand[0] + sway + (waving("left") ? wave * 9 : 0), pose.leftHand[1] + (waving("left") ? Math.abs(wave) * 3 : 0)];
  const right: Point = [pose.rightHand[0] + sway + (waving("right") ? wave * 7 : 0), pose.rightHand[1] + (waving("right") ? Math.abs(wave) * 3 : 0)];
  if (pose.pole) strokePath(context, [[right[0] + 1, right[1] - 8], [right[0] + 9, 184]], 2.4, "#11151c");
  drawLeg(context, -1, pose.stance, sway);
  drawLeg(context, 1, pose.stance, sway);
  const s = sway;
  fillShape(context, [[44 + s, 62], [48 + s, 52], [80 + s, 52], [84 + s, 62], [85 + s, 98], [43 + s, 98]], "#272c35");
  fillShape(context, [[45 + s, 58], [56 + s, 51], [72 + s, 51], [83 + s, 58], [82 + s, 92], [84 + s, 122], [44 + s, 122], [46 + s, 92]], pose.jacket);
  strokePath(context, [[54 + s, 56], [55 + s, 92]], 3, "#1b1f27");
  strokePath(context, [[74 + s, 56], [73 + s, 92]], 3, "#1b1f27");
  strokePath(context, [[49 + s, 104], [79 + s, 104]], 4, "#1b1f27");
  drawArm(context, -1, left, s, pose.jacket);
  drawArm(context, 1, right, s, pose.jacket);
  const tilt = s * 1.3;
  strokePath(context, [[64 + s, 54], [64 + tilt, 46]], 13, "#20242c");
  context.fillStyle = "#b98a6b";
  context.beginPath();
  context.ellipse(64 + tilt, 38, 8.6, 10.4, 0, 0, Math.PI * 2);
  context.fill();
  strokePath(context, [[57.5 + tilt, 37], [70.5 + tilt, 37]], 5.5, "#11141a");
  context.fillStyle = pose.helmet;
  context.beginPath();
  context.ellipse(64 + tilt, 33.5, 11.4, 11.6, 0, Math.PI, 0);
  context.fill();
  if (pose.axe) {
    const [x, y] = right;
    strokePath(context, [[x - 5, y + 24], [x + 5, y - 10]], 3.4, "#11151c");
    strokePath(context, [[x - 8, y - 7], [x + 5, y - 11], [x + 16, y - 4]], 3.6, "#11151c");
  }
}

function createPeoplePainting() {
  const { canvas, context } = createCanvas(FIGURE_WIDTH * poses.length * PAINT_SCALE, FIGURE_HEIGHT * PAINT_SCALE);
  context.lineCap = "round";
  context.lineJoin = "round";
  const texture = toTexture(canvas);
  const paint = (time: number) => {
    context.setTransform(PAINT_SCALE, 0, 0, PAINT_SCALE, 0, 0);
    context.clearRect(0, 0, FIGURE_WIDTH * poses.length, FIGURE_HEIGHT);
    poses.forEach((pose, index) => {
      context.setTransform(PAINT_SCALE, 0, 0, PAINT_SCALE, index * FIGURE_WIDTH * PAINT_SCALE, 0);
      drawFigure(context, pose, time, index);
    });
    texture.needsUpdate = true;
  };
  paint(0);
  return { texture, paint };
}

async function drawFlag() {
  const { canvas, context } = createCanvas(1024, 654);
  const ink = "#15171c";
  await document.fonts.load('900 200px "Sofia Sans Extra Condensed"', "ГОРЫ КАВКАЗА").catch(() => []);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, 1024, 654);
  context.lineJoin = "miter";
  context.lineCap = "butt";
  strokePath(context, [[150, 292], [262, 168], [306, 222], [392, 74], [470, 190], [512, 142], [640, 300]], 24, ink);
  strokePath(context, [[262, 168], [276, 232], [246, 268]], 14, ink);
  strokePath(context, [[392, 74], [400, 160], [366, 214], [402, 262]], 16, ink);
  strokePath(context, [[512, 142], [520, 206], [500, 246]], 14, ink);
  context.fillStyle = ink;
  context.textBaseline = "alphabetic";
  context.font = '900 200px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif';
  context.fillText("ГОРЫ", 140, 446, 380);
  context.fillText("КАВКАЗА", 140, 604, 640);
  context.lineCap = "round";
  context.lineJoin = "round";
  strokePath(context, [[776, 300], [770, 390], [784, 470]], 42, ink);
  strokePath(context, [[806, 300], [846, 366], [836, 452]], 36, ink);
  strokePath(context, [[796, 200], [788, 300]], 74, ink);
  strokePath(context, [[812, 194], [868, 168], [884, 96]], 28, ink);
  strokePath(context, [[768, 206], [734, 262], [760, 306]], 26, ink);
  strokePath(context, [[872, 128], [894, 48]], 12, ink);
  strokePath(context, [[850, 62], [894, 48], [934, 70]], 13, ink);
  context.beginPath();
  context.arc(798, 132, 30, 0, Math.PI * 2);
  context.fill();
  return toTexture(canvas);
}

const peopleVertex = `
attribute vec2 aCorner;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  vec3 placed = position + right * aCorner.x + vec3(0.0, aCorner.y, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(placed, 1.0);
}
`;

const peopleFragment = `
uniform sampler2D uMap;
uniform float uOpacity;
uniform float uSun;
varying vec2 vUv;
void main() {
  vec4 texel = texture2D(uMap, vUv);
  if (texel.a < 0.02) discard;
  float above = texture2D(uMap, vUv + vec2(0.0006, 0.017)).a;
  float luma = dot(texel.rgb, vec3(0.3, 0.59, 0.11));
  vec3 jacket = mix(vec3(luma), texel.rgb, 0.72);
  vec3 shade = jacket * mix(vec3(0.12, 0.15, 0.25), vec3(0.34, 0.27, 0.32), uSun) + vec3(0.03, 0.03, 0.06);
  vec3 color = shade + vec3(0.95, 0.62, 0.36) * (1.0 - above) * uSun * 0.55;
  gl_FragColor = vec4(color, texel.a * uOpacity);
}
`;

const flagVertex = `
uniform float uTime;
uniform float uRaise;
varying vec2 vUv;
varying float vSlope;
void main() {
  vUv = uv;
  float reach = 1.0 - uv.x;
  float open = smoothstep(0.35, 1.0, uRaise);
  float phase = reach * 7.5 - uTime * 5.2 + uv.y * 1.1;
  float swell = reach * open;
  vec3 local = position;
  local.x *= mix(0.16, 0.97, open);
  local.z += (sin(phase) * 0.019 + sin(phase * 1.9 + 1.0) * 0.007) * swell;
  local.y += sin(phase * 0.8 + 0.6) * 0.006 * swell - reach * reach * mix(0.07, 0.01, open);
  vSlope = cos(phase) * swell + cos(phase * 1.9 + 1.0) * 0.5 * swell;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(local, 1.0);
}
`;

const flagFragment = `
uniform sampler2D uMap;
uniform float uOpacity;
uniform float uSun;
varying vec2 vUv;
varying float vSlope;
void main() {
  vec3 cloth = texture2D(uMap, vUv).rgb;
  float fold = 0.88 + vSlope * 0.24;
  vec3 light = mix(vec3(0.3, 0.36, 0.52), vec3(1.08, 1.0, 0.9), uSun);
  gl_FragColor = vec4(cloth * light * fold, uOpacity);
}
`;

const poleVertex = `
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const poleFragment = `
uniform float uOpacity;
void main() {
  gl_FragColor = vec4(0.13, 0.13, 0.17, uOpacity);
}
`;

function buildPeople(summit: Vector3, right: Vector3, forward: Vector3, ground: (x: number, z: number) => number) {
  const count = poses.length;
  const positions = new Float32Array(count * 12);
  const corners = new Float32Array(count * 8);
  const uvs = new Float32Array(count * 8);
  const indices: number[] = [];
  const width = (FIGURE_SIZE * FIGURE_WIDTH) / FIGURE_HEIGHT;
  for (let i = 0; i < count; i++) {
    const side = i < count / 2 ? i - count / 2 : i - count / 2 + 1;
    const across = side * PEOPLE_SPREAD + Math.sin(i * 5.1) * 0.009;
    const deep = Math.sin(i * 2.7) * 0.022;
    const x = summit.x + right.x * across + forward.x * deep;
    const z = summit.z + right.z * across + forward.z * deep;
    const y = ground(x, z) - 0.004;
    const scale = 0.92 + (Math.sin(i * 3.7) * 0.5 + 0.5) * 0.12;
    const quad: Point[] = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]];
    quad.forEach(([cx, cy], corner) => {
      const at = i * 4 + corner;
      positions.set([x, y, z], at * 3);
      corners.set([cx * width * scale, cy * FIGURE_SIZE * scale], at * 2);
      uvs.set([(i + cx + 0.5) / count, cy], at * 2);
    });
    indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("aCorner", new BufferAttribute(corners, 2));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export async function createSummit(summit: Vector3, forward: Vector3, ground: (x: number, z: number) => number) {
  const right = new Vector3(-forward.z, 0, forward.x).normalize();
  const uniforms = {
    uTime: { value: 0 },
    uRaise: { value: 0 },
    uOpacity: { value: 0 },
    uSun: { value: 0 },
  };
  const flagOpacity = { value: 0 };
  const group = new Group();
  group.visible = false;

  const painting = createPeoplePainting();
  let paintedAt = 0;
  const people = new Mesh(
    buildPeople(summit, right, forward, ground),
    new ShaderMaterial({
      vertexShader: peopleVertex,
      fragmentShader: peopleFragment,
      uniforms: { ...uniforms, uMap: { value: painting.texture } },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  people.frustumCulled = false;
  people.renderOrder = 3;

  const mast = new Group();
  mast.position.set(summit.x, ground(summit.x, summit.z), summit.z);
  mast.rotation.y = Math.atan2(-right.z, right.x);

  const pole = new Mesh(
    new PlaneGeometry(0.0042, POLE_HEIGHT).translate(0, POLE_HEIGHT / 2, 0),
    new ShaderMaterial({ vertexShader: poleVertex, fragmentShader: poleFragment, uniforms, transparent: true, side: DoubleSide }),
  );
  pole.renderOrder = 1;

  const flag = new Mesh(
    new PlaneGeometry(FLAG_WIDTH, FLAG_HEIGHT, 32, 10).translate(-FLAG_WIDTH / 2, -FLAG_HEIGHT / 2, 0),
    new ShaderMaterial({
      vertexShader: flagVertex,
      fragmentShader: flagFragment,
      uniforms: { ...uniforms, uOpacity: flagOpacity, uMap: { value: await drawFlag() } },
      transparent: true,
      side: DoubleSide,
    }),
  );
  flag.frustumCulled = false;
  flag.renderOrder = 2;
  mast.add(pole, flag);
  group.add(mast, people);

  const update = ({ time, people: presence, flag: raised, sun }: SummitLight) => {
    group.visible = presence > 0.001;
    if (!group.visible) return;
    if (Math.abs(time - paintedAt) > PEOPLE_FRAME) {
      paintedAt = time;
      painting.paint(time);
    }
    uniforms.uTime.value = time;
    uniforms.uRaise.value = raised;
    uniforms.uOpacity.value = presence;
    uniforms.uSun.value = sun;
    flagOpacity.value = presence * Math.min(1, raised * 8);
    flag.position.y = POLE_HEIGHT * (0.62 + 0.38 * raised);
  };
  return { group, right, update };
}

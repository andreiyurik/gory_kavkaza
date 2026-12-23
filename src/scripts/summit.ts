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
  axe?: boolean;
}

interface SummitLight {
  time: number;
  people: number;
  flag: number;
  sun: number;
}

const FIGURE_WIDTH = 128;
const FIGURE_HEIGHT = 192;
const FIGURE_SIZE = 0.082;
const POLE_HEIGHT = 0.2;
const FLAG_WIDTH = 0.158;
const FLAG_HEIGHT = 0.101;
const PEOPLE_SPREAD = 0.033;

const poses: Pose[] = [
  { jacket: "#c8362c", helmet: "#e9e4da", leftHand: [30, 92], rightHand: [98, 90] },
  { jacket: "#2f62ad", helmet: "#d8462f", leftHand: [26, 26], rightHand: [104, 86] },
  { jacket: "#e08a2c", helmet: "#e9e4da", leftHand: [34, 96], rightHand: [106, 22], axe: true },
  { jacket: "#20364f", helmet: "#d8462f", leftHand: [28, 88], rightHand: [92, 100] },
  { jacket: "#c8362c", helmet: "#f0b93a", leftHand: [22, 34], rightHand: [106, 32] },
  { jacket: "#3f7f4d", helmet: "#e9e4da", leftHand: [36, 98], rightHand: [104, 78] },
  { jacket: "#2f62ad", helmet: "#f0b93a", leftHand: [24, 84], rightHand: [100, 28] },
  { jacket: "#6a4a9c", helmet: "#d8462f", leftHand: [20, 40], rightHand: [96, 96] },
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

function drawFigure(context: CanvasRenderingContext2D, pose: Pose) {
  const trousers = "#161b24";
  strokePath(context, [[56, 108], [51, 146], [48, 180]], 23, trousers);
  strokePath(context, [[72, 108], [77, 146], [80, 180]], 23, trousers);
  strokePath(context, [[48, 184], [40, 185]], 13, trousers);
  strokePath(context, [[80, 184], [88, 185]], 13, trousers);
  context.fillStyle = "#2a2f38";
  context.beginPath();
  context.roundRect(40, 54, 48, 52, 12);
  context.fill();
  strokePath(context, [[64, 66], [64, 108]], 42, pose.jacket);
  const elbow = (hand: Point, side: number): Point => [64 + side * 30, (62 + hand[1]) / 2 + (hand[1] < 60 ? 6 : 0)];
  strokePath(context, [[52, 62], elbow(pose.leftHand, -1), pose.leftHand], 17, pose.jacket);
  strokePath(context, [[76, 62], elbow(pose.rightHand, 1), pose.rightHand], 17, pose.jacket);
  context.fillStyle = "#c99a78";
  context.beginPath();
  context.arc(64, 38, 12, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = pose.helmet;
  context.beginPath();
  context.arc(64, 34, 15, Math.PI, 0);
  context.fill();
  if (pose.axe) {
    const [x, y] = pose.rightHand;
    strokePath(context, [[x - 4, y + 22], [x + 6, y - 18]], 5, "#11151c");
    strokePath(context, [[x - 8, y - 12], [x + 6, y - 18], [x + 18, y - 12]], 5, "#11151c");
  }
}

function drawPeople() {
  const { canvas, context } = createCanvas(FIGURE_WIDTH * poses.length, FIGURE_HEIGHT);
  context.lineCap = "round";
  context.lineJoin = "round";
  poses.forEach((pose, index) => {
    context.save();
    context.translate(index * FIGURE_WIDTH, 0);
    drawFigure(context, pose);
    context.restore();
  });
  return toTexture(canvas);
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

  const people = new Mesh(
    buildPeople(summit, right, forward, ground),
    new ShaderMaterial({
      vertexShader: peopleVertex,
      fragmentShader: peopleFragment,
      uniforms: { ...uniforms, uMap: { value: drawPeople() } },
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
    uniforms.uTime.value = time;
    uniforms.uRaise.value = raised;
    uniforms.uOpacity.value = presence;
    uniforms.uSun.value = sun;
    flagOpacity.value = presence * Math.min(1, raised * 8);
    flag.position.y = POLE_HEIGHT * (0.62 + 0.38 * raised);
  };
  return { group, right, update };
}

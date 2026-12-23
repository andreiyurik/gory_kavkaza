const atmosphere = `
uniform vec3 uSunDir;
uniform float uDay;
uniform float uSun;
uniform float uGlow;
uniform float uMoon;
uniform float uTime;
uniform float uSeaLevel;
uniform vec2 uWindOffset;
uniform sampler2D uNoise;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float fbm(vec2 p) {
  vec2 turned = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) * 1.37 + 3.1;
  return mix(texture2D(uNoise, p * 0.125).r, texture2D(uNoise, turned * 0.125).g, 0.42);
}

vec3 skyZenith() {
  return mix(vec3(0.007, 0.012, 0.03), vec3(0.04, 0.115, 0.31), uDay);
}

vec3 skyHorizon() {
  return mix(vec3(0.034, 0.047, 0.085), vec3(0.36, 0.4, 0.53), uDay);
}

vec3 sunTint() {
  return mix(vec3(1.0, 0.34, 0.12), vec3(1.0, 0.6, 0.33), uDay);
}

vec3 moonTint() {
  return vec3(0.2, 0.25, 0.36);
}

vec3 hazeColor(vec3 dir) {
  vec2 level = normalize(dir.xz + vec2(1e-5));
  float toward = max(dot(level, normalize(uSunDir.xz)), 0.0);
  float low = 1.0 - smoothstep(0.0, 0.35, abs(dir.y));
  return skyHorizon() + sunTint() * (pow(toward, 4.0) * 0.34 + pow(toward, 28.0) * 1.15 * low) * uGlow;
}

vec3 cloudSea(vec3 origin, vec3 rd) {
  float reach = min((origin.y - uSeaLevel) / max(-rd.y, 0.02), 70.0);
  vec2 at = origin.xz + rd.xz * reach;
  vec2 flow = uWindOffset * 0.12;
  float body = fbm(at * 0.17 + flow) * 0.62 + fbm(at * 0.55 - flow * 0.6) * 0.38;
  float lit = 0.0;
  if (uSun > 0.01) {
    vec2 sunward = normalize(uSunDir.xz) * 0.9;
    float ahead = fbm((at + sunward) * 0.17 + flow) * 0.62 + fbm((at + sunward) * 0.55 - flow * 0.6) * 0.38;
    lit = clamp((body - ahead) * 4.5 + 0.42, 0.0, 1.0) * smoothstep(0.3, 0.62, body);
  }
  vec3 shade = mix(skyZenith() * 2.2, skyHorizon(), 0.55) * mix(0.55, 1.0, smoothstep(0.25, 0.7, body));
  vec3 color = shade + sunTint() * lit * mix(0.9, 1.25, uDay) * uSun;
  color += moonTint() * smoothstep(0.34, 0.68, body) * 0.8 * uMoon;
  return mix(color, hazeColor(rd), max(1.0 - exp(-reach * 0.05), smoothstep(22.0, 60.0, reach)));
}

vec3 backdrop(vec3 origin, vec3 rd) {
  float up = max(rd.y, 0.0);
  vec3 air = mix(hazeColor(rd), skyZenith(), pow(smoothstep(0.0, 0.6, up), 0.55));
  return mix(air, cloudSea(origin, rd), smoothstep(0.0, -0.035, rd.y));
}

vec3 finish(vec3 color) {
  color *= 0.6;
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = max(mix(vec3(luma), color, 1.22), 0.0);
  color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  color = mix(color, color * color * (3.0 - 2.0 * color), 0.35);
  float grain = hash21(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5;
  return color + grain * 0.028;
}
`;

export const skyVertex = `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w;
}
`;

export const skyFragment = `
${atmosphere}
varying vec3 vDir;

void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 color = backdrop(cameraPosition, d);

  float facing = max(dot(d, uSunDir), 0.0);
  float above = smoothstep(-0.03, 0.02, d.y);
  color += sunTint() * (pow(facing, 1800.0) * 16.0 + pow(facing, 140.0) * 0.7 + pow(facing, 12.0) * 0.1) * above * uSun;

  float clearNight = pow(1.0 - uDay, 3.0) * (1.0 - uGlow * 0.6) * smoothstep(0.02, 0.2, d.y);
  if (clearNight > 0.004) {
    vec3 grid = d * 290.0;
    vec3 cell = floor(grid);
    float seed = hash21(cell.xy + cell.z * 13.7);
    float star = step(0.991, seed) * smoothstep(0.4, 0.04, length(fract(grid) - 0.5));
    float brightness = 0.35 + 2.4 * pow(hash21(cell.zy + cell.x * 7.3), 5.0);
    float twinkle = 0.78 + 0.22 * sin(uTime * (1.2 + seed * 2.0) + seed * 900.0);
    float band = fbm(vec2(d.x * 2.6 + d.y * 3.4, d.z * 2.6) * 2.2) * exp(-pow((d.y - 0.34 - d.x * 0.45) * 3.6, 2.0));
    color += (vec3(0.86, 0.92, 1.0) * star * brightness * twinkle * 1.5 + vec3(0.1, 0.13, 0.22) * band) * clearNight;
  }

  vec2 dome = d.xz / (up + 0.16);
  float wisps = fbm(vec2(dome.x * 0.55, dome.y * 1.5) + uWindOffset * 0.05);
  wisps = smoothstep(0.46, 0.82, wisps) * smoothstep(0.015, 0.22, d.y);
  vec3 cloud = mix(skyHorizon() * 1.25, sunTint() * 1.7, pow(facing, 2.5) * uGlow);
  color = mix(color, cloud, wisps * mix(0.2, 0.55, clamp(uDay * 2.0, 0.0, 1.0)));

  gl_FragColor = vec4(finish(color), 1.0);
}
`;

export const terrainVertex = `
varying vec3 vWorld;
varying vec2 vUv;
void main() {
  vUv = uv;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

export const terrainFragment = `
${atmosphere}
uniform sampler2D uShading;
uniform float uExaggeration;
uniform float uFogBase;
uniform float uFogDensity;
uniform vec2 uWindDir;
uniform vec3 uMoonDir;
uniform vec4 uLamps[LAMPS];
uniform vec4 uLampZone;
varying vec3 vWorld;
varying vec2 vUv;

void main() {
  vec4 shading = texture2D(uShading, vUv);
  vec2 tilt = shading.rg * 2.0 - 1.0;
  vec3 trueNormal = vec3(tilt.x, sqrt(max(1.0 - dot(tilt, tilt), 0.0)), tilt.y);
  float occlusion = shading.b;

  float coarse = fbm(vWorld.xz * 1.4);
  float fine = fbm(vWorld.xz * 14.0);
  float altitude = vWorld.y / uExaggeration;
  float steepness = 1.0 - trueNormal.y;

  vec3 normal = normalize(vec3(trueNormal.x * uExaggeration, trueNormal.y, trueNormal.z * uExaggeration));
  float snowLine = 3.35 + (coarse - 0.5) * 0.9;
  float snow = smoothstep(snowLine - 0.12, snowLine + 0.3, altitude);
  snow *= 1.0 - smoothstep(0.3, 0.52, steepness + (fine - 0.5) * 0.16);
  snow = max(snow, smoothstep(4.3, 4.9, altitude) * (1.0 - smoothstep(0.62, 0.85, steepness)));
  float drifts = fbm(vWorld.xz * 4.2) - 0.5;
  float grit = fbm(vWorld.xz * 46.0) - 0.5;
  float rib = 1.0 - abs(fbm(vWorld.xz * vec2(5.2, 2.6) + drifts * 0.7) * 2.0 - 1.0);
  float belt = smoothstep(0.5, 0.68, coarse + steepness * 0.35);
  float crag = (rib - 0.86) * 1.5 + grit * 1.15 + (fine - 0.5) * 0.7 + steepness * 0.3;
  float outcrop = smoothstep(0.06, 0.3, crag) * belt * (1.0 - smoothstep(5.0, 5.4, altitude));
  snow *= 1.0 - outcrop * 0.8;

  vec3 rock = mix(vec3(0.075, 0.07, 0.07), vec3(0.24, 0.2, 0.17), fine * 0.7 + coarse * 0.3);
  vec3 meadow = mix(vec3(0.06, 0.085, 0.045), vec3(0.13, 0.15, 0.07), fine);
  float green = (1.0 - smoothstep(2.5, 3.15, altitude + (coarse - 0.5) * 0.5)) * (1.0 - smoothstep(0.18, 0.4, steepness));
  vec3 albedo = mix(rock, meadow, green);
  albedo = mix(albedo, vec3(0.86, 0.9, 0.96) * (0.92 + fine * 0.16), snow);
  vec2 crossWind = vec2(-uWindDir.y, uWindDir.x);
  vec2 grain = vec2(dot(vWorld.xz, uWindDir) * 5.0, dot(vWorld.xz, crossWind) * 34.0);
  float sastrugi = snow > 0.0 ? fbm(grain) - 0.5 : 0.0;
  float fineLit = fine - fbm((vWorld.xz + vec2(0.0, 0.016)) * 14.0);
  vec3 relief = vec3(fine - 0.5, 0.0, coarse - 0.5) * 0.9 * (1.0 - snow);
  relief += vec3(0.35, 0.0, 1.0) * fineLit * mix(3.2, 0.9, snow);
  relief += vec3(crossWind.x, 0.0, crossWind.y) * (sastrugi * 0.16 + drifts * 0.12) * snow;
  normal = normalize(normal + relief);
  albedo *= mix(1.0, 0.9 + drifts * 0.24, snow);

  float facingSun = dot(normal, uSunDir);
  float direct = smoothstep(-0.04, 0.5, facingSun) * max(facingSun, 0.0) * 1.6 * shading.a;
  vec3 ambient = mix(skyZenith(), skyHorizon(), 0.4) * (0.4 + 0.8 * occlusion) * 1.05;
  vec3 sun = sunTint() * mix(1.9, 2.3, uDay);
  vec3 color = albedo * (ambient + sun * direct * uSun);
  float moonlit = max(dot(normal, uMoonDir), 0.0) * (0.35 + 0.65 * occlusion);
  color += albedo * moonTint() * pow(moonlit, 1.6) * 1.25 * uMoon;
  float lamplight = 0.0;
  float zone = 1.0 - smoothstep(0.7, 1.0, distance(vWorld, uLampZone.xyz) / max(uLampZone.w, 0.001));
  if (zone > 0.0) {
    for (int i = 0; i < LAMPS; i++) {
      vec3 away = vWorld - uLamps[i].xyz;
      lamplight += uLamps[i].w / (1.0 + dot(away, away) * 620.0);
    }
    lamplight = max(lamplight - 0.02, 0.0) * zone;
  }
  color += albedo * vec3(1.0, 0.62, 0.28) * lamplight * (0.8 + drifts * 1.2) * 1.45;
  vec3 toEye = normalize(cameraPosition - vWorld);
  float rim = pow(1.0 - max(dot(normal, toEye), 0.0), 3.0) * max(dot(-toEye, uSunDir), 0.0);
  color += snow * sunTint() * rim * 0.9 * uSun;

  vec3 ray = vWorld - cameraPosition;
  float dist = length(ray);
  vec3 rd = ray / dist;
  const float falloff = 1.7;
  float drop = falloff * ray.y;
  float column = abs(drop) < 0.001 ? 1.0 : (1.0 - exp(-drop)) / drop;
  float depth = uFogDensity * exp(-clamp(cameraPosition.y - uFogBase, -1.2, 8.0) * falloff) * dist * column;
  vec2 drift = (cameraPosition.xz + ray.xz * 0.72) * 0.3 + uWindOffset * 0.22;
  float billow = fbm(drift) * 0.65 + fbm(drift * 2.7 - uWindOffset * 0.1) * 0.35;
  depth *= mix(0.15, 2.1, smoothstep(0.28, 0.72, billow));
  float haze = 1.0 - exp(-dist * 0.008 - depth);

  float border = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  haze = max(haze, 1.0 - smoothstep(0.0, 0.1, border));

  vec3 mist = hazeColor(rd);
  float dissolve = smoothstep(0.55, 1.0, haze);
  if (dissolve > 0.0) mist = mix(mist, backdrop(cameraPosition, rd), dissolve);
  gl_FragColor = vec4(finish(mix(color, mist, haze)), 1.0);
}
`;

export const snowVertex = `
uniform vec3 uBox;
uniform vec3 uDrift;
uniform float uScale;
attribute float aSize;
varying float vFade;
varying float vSeed;
void main() {
  vec3 local = mod(position * uBox + uDrift - cameraPosition, uBox) - uBox * 0.5;
  vec4 mv = viewMatrix * vec4(local + cameraPosition, 1.0);
  float dist = max(-mv.z, 0.001);
  vec3 edge = 1.0 - smoothstep(vec3(0.34), vec3(0.5), abs(local) / uBox);
  vFade = edge.x * edge.y * edge.z * smoothstep(0.03, 0.16, dist);
  vSeed = aSize;
  gl_PointSize = clamp(uScale * aSize / dist, 1.5, 64.0);
  gl_Position = projectionMatrix * mv;
}
`;

export const snowFragment = `
uniform vec2 uStreak;
uniform float uGust;
uniform vec3 uTint;
varying float vFade;
varying float vSeed;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float along = dot(p, uStreak);
  float across = dot(p, vec2(-uStreak.y, uStreak.x));
  float stretch = mix(22.0, 4.0, clamp(uGust, 0.0, 1.0));
  float flake = exp(-(along * along * stretch + across * across * 170.0)) * smoothstep(0.5, 0.28, abs(along));
  float alpha = flake * vFade * (0.35 + 0.55 * vSeed);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(uTint, alpha);
}
`;

export const routeVertex = `
uniform float uRadius;
uniform float uThickness;
varying float vAlong;
void main() {
  vAlong = uv.x;
  vec3 centre = position - normal * uRadius;
  float reach = distance(centre, cameraPosition);
  vec3 placed = centre + normal * clamp(reach * uThickness, 0.004, 0.06);
  gl_Position = projectionMatrix * viewMatrix * vec4(placed, 1.0);
}
`;

export const routeFragment = `
uniform float uReveal;
uniform float uOpacity;
uniform vec3 uColor;
varying float vAlong;
void main() {
  if (vAlong > uReveal) discard;
  float head = smoothstep(0.06, 0.0, uReveal - vAlong);
  float tail = smoothstep(uReveal - 0.5, uReveal - 0.12, vAlong);
  gl_FragColor = vec4(uColor * (1.0 + head * 1.4), 0.92 * tail * uOpacity);
}
`;

export const lampVertex = `
uniform float uPixels;
attribute float aPower;
attribute float aSize;
varying float vPower;
void main() {
  vec4 mv = viewMatrix * vec4(position, 1.0);
  vPower = aPower;
  gl_PointSize = uPixels * aSize * clamp(2.6 / max(-mv.z, 0.001), 0.4, 1.7);
  gl_Position = projectionMatrix * mv;
}
`;

export const lampFragment = `
uniform vec3 uColor;
varying float vPower;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float core = smoothstep(0.075, 0.03, d);
  float halo = exp(-d * d * 60.0) * 0.5 + exp(-d * d * 16.0) * 0.16 * smoothstep(0.5, 0.3, d);
  float light = (core + halo) * vPower;
  if (light < 0.004) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.95, 0.84), core), light);
}
`;

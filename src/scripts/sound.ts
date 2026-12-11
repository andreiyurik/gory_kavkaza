export type Scene = "wind" | "fire" | "rain";

interface Running {
  output: GainNode;
  sources: AudioScheduledSourceNode[];
  tick(now: number): void;
}

let context: AudioContext | null = null;
let master: GainNode | null = null;
let white: AudioBuffer | null = null;
let brown: AudioBuffer | null = null;
let running: Running | null = null;
let strength = 0.35;

const random = (low: number, high: number) => low + Math.random() * (high - low);

function makeNoise(audio: AudioContext, smooth: boolean) {
  const length = audio.sampleRate * 5;
  const buffer = audio.createBuffer(2, length, audio.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const sample = Math.random() * 2 - 1;
      last = smooth ? (last + 0.02 * sample) / 1.02 : sample;
      data[i] = smooth ? last * 3.5 : sample;
    }
  }
  return buffer;
}

function loop(audio: AudioContext, buffer: AudioBuffer) {
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start(0, Math.random() * 4);
  return source;
}

function filter(audio: AudioContext, type: BiquadFilterType, frequency: number, q = 0.7) {
  const node = audio.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}

function gain(audio: AudioContext, value: number) {
  const node = audio.createGain();
  node.gain.value = value;
  return node;
}

function burst(audio: AudioContext, output: AudioNode, buffer: AudioBuffer, seconds: number, level: number, highpass: number) {
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const shape = gain(audio, 0);
  const now = audio.currentTime;
  shape.gain.setValueAtTime(level, now);
  shape.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  const pan = audio.createStereoPanner();
  pan.pan.value = random(-0.7, 0.7);
  source.connect(filter(audio, "highpass", highpass)).connect(shape).connect(pan).connect(output);
  source.start(now, Math.random() * 4, seconds + 0.02);
}

function wind(audio: AudioContext, output: GainNode): Running {
  const low = loop(audio, brown!);
  const air = loop(audio, white!);
  const body = filter(audio, "lowpass", 420, 0.9);
  const bodyGain = gain(audio, 0.5);
  const hiss = filter(audio, "bandpass", 700, 0.8);
  const hissGain = gain(audio, 0.02);
  const howl = filter(audio, "bandpass", 520, 9);
  const howlGain = gain(audio, 0);
  low.connect(body).connect(bodyGain).connect(output);
  air.connect(hiss).connect(hissGain).connect(output);
  low.connect(howl).connect(howlGain).connect(output);
  let gustUntil = 0;
  let gustLevel = 0.4;
  return {
    output,
    sources: [low, air],
    tick(now) {
      if (now > gustUntil) {
        gustUntil = now + random(1.6, 4.5);
        gustLevel = Math.min(1, Math.max(0.08, strength + random(-0.3, 0.35)));
      }
      body.frequency.setTargetAtTime(180 + gustLevel * 620, now, 1.3);
      bodyGain.gain.setTargetAtTime(0.22 + gustLevel * 0.85, now, 1.1);
      hiss.frequency.setTargetAtTime(500 + gustLevel * 900, now, 1.5);
      hissGain.gain.setTargetAtTime(0.008 + gustLevel * 0.04, now, 1.2);
      howl.frequency.setTargetAtTime(380 + gustLevel * 420, now, 2);
      howlGain.gain.setTargetAtTime(Math.max(0, gustLevel - 0.55) * 0.5, now, 1.6);
    },
  };
}

function fire(audio: AudioContext, output: GainNode): Running {
  const low = loop(audio, brown!);
  const air = loop(audio, white!);
  const roar = filter(audio, "lowpass", 260, 0.6);
  const roarGain = gain(audio, 0.8);
  const hiss = filter(audio, "bandpass", 2600, 0.6);
  const hissGain = gain(audio, 0.012);
  low.connect(roar).connect(roarGain).connect(output);
  air.connect(hiss).connect(hissGain).connect(output);
  return {
    output,
    sources: [low, air],
    tick(now) {
      roarGain.gain.setTargetAtTime(random(0.6, 1), now, 0.12);
      roar.frequency.setTargetAtTime(random(180, 340), now, 0.3);
      if (Math.random() < 0.55) burst(audio, output, white!, random(0.004, 0.02), random(0.05, 0.3), random(1400, 4200));
      if (Math.random() < 0.06) burst(audio, output, white!, random(0.03, 0.08), random(0.35, 0.7), 700);
    },
  };
}

function rain(audio: AudioContext, output: GainNode): Running {
  const air = loop(audio, white!);
  const low = loop(audio, brown!);
  const sheet = filter(audio, "highpass", 1100, 0.5);
  const soften = filter(audio, "lowpass", 8500, 0.5);
  const sheetGain = gain(audio, 0.085);
  const body = filter(audio, "bandpass", 420, 0.5);
  const bodyGain = gain(audio, 0.3);
  air.connect(sheet).connect(soften).connect(sheetGain).connect(output);
  low.connect(body).connect(bodyGain).connect(output);
  return {
    output,
    sources: [air, low],
    tick(now) {
      sheetGain.gain.setTargetAtTime(random(0.07, 0.1), now, 0.8);
      for (let i = 0; i < 2; i++) {
        if (Math.random() < 0.7) burst(audio, output, white!, random(0.006, 0.016), random(0.04, 0.16), random(2200, 6000));
      }
    },
  };
}

const builders = { wind, fire, rain };

function ensure() {
  if (context && master) return { audio: context, bus: master };
  const audio = new AudioContext();
  const bus = gain(audio, 0.7);
  bus.connect(audio.destination);
  white = makeNoise(audio, false);
  brown = makeNoise(audio, true);
  context = audio;
  master = bus;
  setInterval(() => running?.tick(audio.currentTime), 110);
  return { audio, bus };
}

export function setWindStrength(value: number) {
  strength = value;
}

export function playScene(scene: Scene | null) {
  if (!scene && !context) return;
  const { audio, bus } = ensure();
  const now = audio.currentTime;
  if (running) {
    const ending = running;
    ending.output.gain.setTargetAtTime(0, now, 0.25);
    setTimeout(() => {
      ending.sources.forEach((source) => source.stop());
      ending.output.disconnect();
    }, 1500);
    running = null;
  }
  if (!scene) return;
  void audio.resume();
  const output = gain(audio, 0);
  output.connect(bus);
  output.gain.setTargetAtTime(1, now, 0.7);
  running = builders[scene](audio, output);
}

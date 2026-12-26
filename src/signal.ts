import { rateUnits, type Prefix } from "./rates";
import FFT from "fft.js";
import { noiseSamples, type NoiseFrame } from "./noise";

export const SPS = 32,
  COUNT = 512;
export const sequence = (n: number, f: (i: number) => number) =>
  Array.from({ length: n }, (_, i) => f(i));
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
export const power = (x: number[]) =>
  x.reduce((s, v) => s + v * v, 0) / x.length;
export const binary = (n: number, bits: number) =>
  n.toString(2).padStart(bits, "0");
export const at = (x: number[], i: number) =>
  x[((i % x.length) + x.length) % x.length];
export function random(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return (state + 0.5) / 4294967296;
  };
}

export type Pulse = "sinc" | "rc" | "rect" | "rz";
export type Config = {
  prefix: Prefix; // Applies to symbol rate, bandwidth, PCM frequencies and capacity.
  m: number; // Levels per real dimension
  qam?: boolean;
  frame?: NoiseFrame;
  gray: boolean;
  pulse: Pulse;
  alpha: number;
  rate: number;
  band: number;
  noise: "gauss" | "uniform" | "off" | "white";
  snr: number;
  limit: number;
  echo: number;
  phase: number;
  bias: number;
  pattern: string;
  seed: number;
};
export const initial: Config = {
  prefix: "k",
  m: 2,
  gray: true,
  pulse: "sinc",
  alpha: 0.35,
  rate: 4,
  band: 4,
  noise: "gauss",
  snr: 12,
  limit: 0.4,
  echo: 0,
  phase: 0,
  bias: 0,
  pattern: "",
  seed: 763,
};

const length = COUNT * SPS;
const fft = new FFT(length);
function forward(x: number[]) {
  const out = fft.createComplexArray();
  fft.realTransform(out, x);
  fft.completeSpectrum(out);
  return out as number[];
}
function inverse(x: number[]) {
  const out = fft.createComplexArray();
  fft.inverseTransform(out, x);
  return sequence(length, (i) => out[2 * i]);
}
// Frequency is expressed in cycles per symbol. Half-weight at both
// Nyquist edges preserves the alternating sequence in a periodic block.
export function response(f: number, c: Config) {
  const x = Math.abs(f);
  const a = c.pulse === "rc" ? c.alpha : 0;
  if (c.pulse === "rect" || c.pulse === "rz") {
    const d = c.pulse === "rz" ? 0.5 : 1;
    return x === 0 ? d : Math.sin(Math.PI * x * d) / (Math.PI * x);
  }
  if (!a) return x === 0.5 ? 0.5 : x < 0.5 ? 1 : 0;
  if (x <= (1 - a) / 2) return 1;
  if (x >= (1 + a) / 2) return 0;
  return (1 + Math.cos((Math.PI * (x - (1 - a) / 2)) / a)) / 2;
}
function filter(x: number[], gain: (f: number) => number) {
  const spec = forward(x);
  for (let i = 0; i < length; i++) {
    const g = gain(Math.min(i, length - i) / COUNT);
    spec[2 * i] *= g;
    spec[2 * i + 1] *= g;
  }
  return inverse(spec);
}
function propagate(tx: number[], c: Config) {
  const cut = Math.min(c.band / c.rate, SPS / 2);
  const mask = (f: number) => +(f <= cut);
  return addEcho(filter(tx, mask), c.echo);
}
export function addEcho(clean: number[], echo: number) {
  return clean.map((v, i) => v + echo * at(clean, i - SPS));
}
export function channel(tx: number[], c: Config) {
  return addNoise(propagate(tx, c), c);
}
function addNoise(
  useful: number[],
  c: Config,
  reference = power(useful),
  axis: 0 | 1 = 0,
) {
  const cut = Math.min(c.band / c.rate, SPS / 2);
  const mask = (f: number) => +(f <= cut);
  const rng = random(c.seed + 71829);
  const S = power(useful);
  // Fixed SNR uses the measured useful power. Fixed density uses V²/kHz.
  const bandwidthKHz = c.band * (rateUnits(c.prefix).perSecond / 1000);
  const N =
    c.noise === "off"
      ? 0
      : c.noise === "uniform"
        ? c.limit ** 2 / 3
        : (c.noise === "white" ? bandwidthKHz : reference) *
          10 ** (-c.snr / 10);
  const bounded = c.noise === "uniform";
  const lowpass = (white: number[]) => filter(white, mask);
  // The UI supplies a live frame. Without one the numerical API can replay a seeded trial.
  const draws =
    N === 0
      ? Array<number>(length).fill(0)
      : c.frame
        ? noiseSamples(c.frame, axis, bounded, lowpass)
        : bounded
          ? sequence(length, () => 2 * rng() - 1)
          : lowpass(
              sequence(
                length,
                () =>
                  Math.sqrt(-2 * Math.log(rng())) *
                  Math.cos(2 * Math.PI * rng()),
              ),
            );
  const scale = bounded
    ? c.limit
    : Math.sqrt(
        (N * length) / Math.min(length, 2 * Math.floor(cut * COUNT) + 1),
      );
  const noise = draws.map((v) => v * scale);
  const rx = useful.map((v, i) => v + noise[i]);
  const ratio = N === 0 ? (S < 1e-20 ? NaN : Infinity) : S / N;
  return {
    rx,
    useful,
    noise,
    S,
    N,
    ratio,
    capacity: c.band * Math.log2(1 + ratio),
  };
}
// Apply the same pulse to the whole sequence and to isolated symbol contributions.
export function shape(levels: number[], c: Config) {
  const rectangular = c.pulse === "rect" || c.pulse === "rz";
  return rectangular
    ? sequence(length, (i) => {
        const k = Math.round(i / SPS);
        const delta = i - k * SPS;
        return c.pulse === "rect" || (delta >= -SPS / 4 && delta < SPS / 4)
          ? at(levels, k)
          : 0;
      })
    : filter(
        sequence(length, (i) => (i % SPS === 0 ? levels[i / SPS] * SPS : 0)),
        (f) => response(f, c),
      );
}

export function unitPulse(c: Config) {
  return shape(
    sequence(COUNT, (i) => Number(i === 0)),
    c,
  );
}

function encode(c: Config, source?: number[]) {
  const bits = Math.log2(c.m),
    rng = random(c.seed);
  const labels = sequence(c.m, (i) => (c.gray ? i ^ (i >> 1) : i));
  // Regroup the same bit stream when changing the size of the PAM alphabet.
  const words = sequence(COUNT, (i) => {
    if (source) return source[i % source.length];
    let word = 0;
    for (let j = 0; j < bits; j++) {
      const bit = c.pattern
        ? Number(c.pattern[(i * bits + j) % c.pattern.length])
        : Math.floor(rng() * 2);
      word = (word << 1) | bit;
    }
    return word;
  });
  const spacing = 2 / (c.m - 1);
  const levels = words.map((w) => spacing * labels.indexOf(w) - 1);
  const tx = shape(levels, c);
  return { levels, words, tx, labels, bits, spacing };
}
export function transmit(c: Config, source?: number[]) {
  const sent = encode(c, source);
  return detect(c, sent, channel(sent.tx, c));
}
function detect(
  c: Config,
  sent: ReturnType<typeof encode>,
  path: ReturnType<typeof channel>,
) {
  const { levels, words, tx, labels, bits, spacing } = sent;
  const samples = sequence(COUNT, (i) => at(path.rx, i * SPS + c.phase));
  const received = samples.map(
    (v) => labels[clamp(Math.round((v - c.bias + 1) / spacing), 0, c.m - 1)],
  );
  const errors = words.reduce(
    (n, w, i) => n + ((w ^ received[i]).toString(2).match(/1/g)?.length ?? 0),
    0,
  );
  const thresholds = sequence(
    c.m - 1,
    (i) => -1 + (i + 0.5) * spacing + c.bias,
  );
  return {
    ...path,
    tx,
    words,
    levels,
    spacing,
    bits,
    samples,
    received,
    errors,
    ber: errors / (COUNT * bits),
    thresholds,
    labels,
  };
}
export type Signal = ReturnType<typeof transmit>;

// Ranges depend on the deterministic channel response and nominal noise
// power, so a different noise realization does not rescale the instruments.
export function voltageRange(z: Signal, c: Config, sampled = false) {
  const clean = sampled
    ? sequence(COUNT, (j) => at(z.useful, j * SPS + c.phase))
    : z.useful;
  const peak = Math.max(...clean.map(Math.abs));
  const margin = c.noise === "uniform" ? c.limit : 3.5 * Math.sqrt(z.N);
  return (
    Math.ceil(
      2 *
        Math.max(
          1.5,
          peak + margin,
          sampled ? 0 : Math.max(...z.tx.map(Math.abs)),
        ),
    ) / 2
  );
}

// I occupies the high bits, Q the low bits. Both dimensions share a clock,
// one-sided baseband cutoff B and noise density. The RF bandwidth is 2B.
export function quadrature(c: Config) {
  const rng = random(c.seed);
  const bits = Math.log2(c.m);
  const data = sequence(COUNT * 2, (i) => {
    let word = 0;
    for (let j = 0; j < bits; j++) {
      const bit = c.pattern
        ? Number(c.pattern[(i * bits + j) % c.pattern.length])
        : Math.floor(rng() * 2);
      word = word * 2 + bit;
    }
    return word;
  });
  const send = (axis: number) =>
    encode(
      c,
      sequence(COUNT, (i) => data[2 * i + axis]),
    );
  const a = send(0),
    b = send(1);
  const iClean = propagate(a.tx, c),
    qClean = propagate(b.tx, c);
  const S = power(iClean) + power(qClean);
  const i = detect(c, a, addNoise(iClean, c, S / 2));
  const q = detect(
    c,
    b,
    addNoise(qClean, { ...c, seed: c.seed + 1934393 }, S / 2, 1),
  );
  const N = i.N + q.N;
  const ratio = N === 0 ? (S < 1e-20 ? NaN : Infinity) : S / N;
  const errors = i.errors + q.errors;
  const combine = (x: number[], y: number[]) => x.map((v, k) => v * c.m + y[k]);
  const words = combine(i.words, q.words),
    received = combine(i.received, q.received);
  return {
    i,
    q,
    S,
    N,
    ratio,
    bits: 2 * bits,
    capacity: 2 * c.band * Math.log2(1 + ratio),
    errors,
    ber: errors / (2 * bits * COUNT),
    words,
    received,
    spacing: i.spacing,
  };
}
export type IQ = ReturnType<typeof quadrature>;
export type Stats = Pick<
  Signal,
  | "bits"
  | "S"
  | "N"
  | "ratio"
  | "capacity"
  | "errors"
  | "ber"
  | "words"
  | "spacing"
>;

// Two-sided FFT with a common, fixed reference of 1 V per complex tone.
// The Hann window follows the visible samples. Zero padding only interpolates bins.
export type TimeWindow = { start: number; symbols: number };
const liveSize = 4096;
const liveFft = new FFT(liveSize);
export function spectrum(
  tx: number[],
  rx: number[],
  q?: Pick<Signal, "tx" | "rx">,
  view?: TimeWindow,
) {
  const transform = view ? liveFft : fft;
  const size = view ? liveSize : length;
  const samples = view ? view.symbols * SPS : length;
  const weights = view
    ? sequence(
        samples,
        (i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / samples),
      )
    : null;
  const gain = weights ? samples / 2 : samples;
  function bins(x: number[], imag?: number[]) {
    const input = new Float64Array(2 * size);
    for (let j = 0; j < samples; j++) {
      const i = ((view?.start ?? 0) + j + length) % length;
      const weight = weights?.[j] ?? 1;
      input[2 * j] = x[i] * weight;
      if (imag) input[2 * j + 1] = imag[i] * weight;
    }
    const out = transform.createComplexArray();
    transform.transform(out, input);
    return sequence(
      size,
      (i) =>
        10 *
        Math.log10(
          Math.max(1e-12, (out[2 * i] ** 2 + out[2 * i + 1] ** 2) / gain ** 2),
        ),
    );
  }
  return {
    sent: bins(tx, q?.tx),
    received: bins(rx, q?.rx),
    binsPerSymbol: size / SPS,
  };
}

export const codes = [
  "NRZ-L",
  "NRZ-I",
  "Unipolar NRZ",
  "Polar RZ",
  "AMI",
  "Manchester",
  "Differential Manchester",
  "Miller",
] as const;
export type Code = (typeof codes)[number];
export function splitPhase(code?: Code) {
  return (
    code === "Differential Manchester" ||
    code === "Manchester" ||
    code === "Miller"
  );
}
export function lineSignal(c: Config, code: Code): Signal {
  const rng = random(c.seed);
  const words = sequence(COUNT, (i) =>
    c.pattern ? Number(c.pattern[i % c.pattern.length]) : Math.floor(rng() * 2),
  );
  let last = -1,
    mark = -1;
  const halves = words.flatMap((bit, i) => {
    const sign = 2 * bit - 1;
    let a = sign,
      b = sign;
    switch (code) {
      case "Unipolar NRZ":
        a = b = bit;
        break;
      case "Polar RZ":
        b = 0;
        break;
      case "AMI":
        if (bit) mark *= -1;
        a = b = mark * bit;
        break;
      case "NRZ-I":
        a = b = bit ? -last : last;
        break;
      case "Manchester":
        a = -sign;
        break;
      case "Differential Manchester":
        a = bit ? last : -last;
        b = -a;
        break;
      case "Miller":
        a = !bit && i > 0 && !words[i - 1] ? -last : last;
        b = bit ? -a : a;
        break;
    }
    last = b;
    return [a, b];
  });
  const tx = sequence(length, (i) =>
    at(halves, Math.floor((i + SPS / 2) / (SPS / 2))),
  );
  const path = channel(tx, c);
  const sample = (i: number) => at(path.rx, i * SPS + c.phase);
  const split = splitPhase(code) || code === "Polar RZ";
  const samples = sequence(COUNT, (i) => sample(i - (split ? 0.25 : 0)));
  const received = samples.map((v, i) => {
    const a = v > c.bias,
      b = sample(i + 0.25) > c.bias;
    const previous = i > 0 && sample(i - 0.75) > c.bias;
    switch (code) {
      case "Unipolar NRZ":
        return +(v > 0.5 + c.bias);
      case "AMI":
        return +(Math.abs(v) > 0.5 + c.bias);
      case "NRZ-I":
        return +(a !== (i > 0 && samples[i - 1] > c.bias));
      case "Manchester":
        return +(sample(i + 0.25) > v + 2 * c.bias);
      case "Differential Manchester":
        return +(a === previous);
      case "Miller":
        return +(a !== b);
      default:
        return +a;
    }
  });
  const errors = words.filter((w, i) => w !== received[i]).length;
  const thresholds =
    code === "AMI"
      ? [-0.5 - c.bias, 0.5 + c.bias]
      : [code === "Unipolar NRZ" ? 0.5 + c.bias : c.bias];
  return {
    ...path,
    tx,
    words,
    levels: words,
    spacing: 1,
    bits: 1,
    samples,
    received,
    errors,
    ber: errors / COUNT,
    thresholds,
    labels: [0, 1],
  };
}

export type PCM = {
  frequency: number;
  fs: number;
  depth: number;
  law: "linear" | "mu" | "a";
  amp: number;
};
export const pcmDefaults: PCM = {
  frequency: 1,
  fs: 8,
  depth: 4,
  law: "linear",
  amp: 0.85,
};
export function compand(x: number, law: PCM["law"], invert = false) {
  const u = Math.abs(x),
    A = 87.6,
    k = 1 + Math.log(A);
  if (law === "linear") return x;
  const y =
    law === "mu"
      ? invert
        ? Math.expm1(u * Math.log(256)) / 255
        : Math.log1p(255 * u) / Math.log(256)
      : invert
        ? (u < 1 / k ? u * k : Math.exp(u * k - 1)) / A
        : (u < 1 / A ? A * u : 1 + Math.log(A * u)) / k;
  return Math.sign(x) * y;
}
export function pcm(p: PCM, c: Config) {
  const L = 2 ** p.depth,
    bits = Math.log2(c.m);
  const tone = (t: number) =>
    p.amp * Math.sin((2 * Math.PI * p.frequency * t) / p.fs + Math.PI / 7);
  const input = sequence(Math.floor((COUNT * bits) / p.depth), tone);
  const indices = input.map((x) =>
    Math.min(
      L - 1,
      Math.floor(((compand(clamp(x, -1, 1), p.law) + 1) * L) / 2),
    ),
  );
  const decode = (i: number) => compand(((i + 0.5) * 2) / L - 1, p.law, true);
  const encoded = indices.map((v) => binary(v, p.depth)).join("");
  const data = sequence(COUNT, (i) =>
    parseInt(encoded.slice(i * bits, (i + 1) * bits).padEnd(bits, "0"), 2),
  );
  const link = transmit({ ...c, rate: (p.fs * p.depth) / bits }, data);
  const decoded = link.received.map((w) => binary(w, bits)).join("");
  const recovered = indices.map((_, i) =>
    parseInt(decoded.slice(i * p.depth, (i + 1) * p.depth), 2),
  );
  const output = recovered.map(decode);
  const quantized = indices.map(decode);
  const error = input.map((x, i) => quantized[i] - x);
  const inputPower = power(input),
    errorPower = power(error);
  return {
    input,
    indices,
    recovered,
    output,
    quantized,
    error,
    tone,
    link,
    inputPower,
    errorPower,
    sqnr: 10 * Math.log10(inputPower / errorPower),
    alias: Math.abs(p.frequency - Math.round(p.frequency / p.fs) * p.fs),
  };
}

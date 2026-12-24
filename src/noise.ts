// Each tile contains independent uniform variates for both I and Q.
// Keep the samples immutable so receiver changes replay the same observation.
type Tile = Uint32Array;
export type NoiseFrame = { center: number; prev: Tile; main: Tile; next: Tile };
function tile(length: number) {
  const result = new Uint32Array(4 * length);
  for (let i = 0; i < result.length; i += 16384)
    crypto.getRandomValues(result.subarray(i, i + 16384));
  return result;
}
export function freshNoise(length: number, center = 0): NoiseFrame {
  return { center, prev: tile(length), main: tile(length), next: tile(length) };
}
export function advanceNoise(f: NoiseFrame): NoiseFrame {
  const length = f.main.length / 4;
  return {
    center: f.center === 0 ? length / 2 : 0,
    prev: f.main,
    main: f.next,
    next: tile(length),
  };
}
function uniform(v: number) {
  return (v + 0.5) / 4294967296;
}
export function noiseSamples(
  f: NoiseFrame,
  axis: 0 | 1,
  bounded: boolean,
  lowpass: (x: number[]) => number[],
) {
  const length = f.main.length / 4;
  const half = length / 2;
  const base = axis * 2 * length;
  const relative = (n: number) =>
    ((n - f.center + length + half) % length) - half;
  if (bounded)
    return Array.from(
      { length },
      (_, i) => 2 * uniform((relative(i) < 0 ? f.prev : f.main)[base + i]) - 1,
    );
  function filtered(buffer: Tile) {
    return lowpass(
      Array.from({ length }, (_, i) => {
        const u = uniform(buffer[base + 2 * i]),
          v = uniform(buffer[base + 2 * i + 1]);
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
      }),
    );
  }
  const a = filtered(f.prev),
    b = filtered(f.main),
    d = filtered(f.next);
  // Equal-power overlap keeps the active half invariant when advancing.
  // Each independent Gaussian realization fades in and out over one period.
  return Array.from({ length }, (_, i) => {
    const offset = relative(i);
    const phase = ((offset < 0 ? offset + half : offset) * Math.PI) / length;
    const left = offset < 0 ? a : b,
      right = offset < 0 ? b : d;
    return left[i] * Math.cos(phase) + right[i] * Math.sin(phase);
  });
}

// The three rates share an SI prefix. Frequency ratios and the normalized
// filter response are independent of it. Time and power density are not.
export type Prefix = "k" | "M";
export function rateUnits(prefix: Prefix) {
  const mega = prefix === "M";
  return {
    baud: prefix + "Bd",
    hz: prefix + "Hz",
    bps: prefix + "bit/s",
    perSecond: mega ? 1e6 : 1e3,
    time: mega ? "µs" : "ms",
    shortTime: mega ? "ns" : "µs",
  };
}

// Keep half-unit increments for low rates and use preferred values above 12.
const preferred = [
  ...Array.from({ length: 24 }, (_, i) => (i + 1) / 2),
  12.5,
  15,
  16,
  20,
  24,
  25,
  30,
  32,
  40,
  48,
  50,
  64,
  75,
  80,
  96,
  100,
  125,
  128,
  150,
  192,
  200,
  250,
  256,
  300,
  400,
  480,
  500,
  512,
  600,
  750,
  800,
  960,
  1000,
];
const baudRates = preferred.filter((n) => n >= 1);
export function bandwidths(max: number, current: number, rate: number) {
  // Offer the exact Nyquist boundary even for rates such as 100/6 MBd.
  const values = [...preferred, current, max, rate / 2].filter((v) => v <= max);
  return [...new Set(values)].sort((a, b) => a - b);
}

// Each row describes the same clock in two ways. Include common bit rates
// such as 100 Mbit/s even when their symbol rate is fractional.
export function clocks(bits: number, current: number, pcmDepth?: number) {
  const rates = pcmDepth
    ? Array.from({ length: 15 }, (_, i) => (i + 2) * pcmDepth)
    : [
        ...new Set([
          ...baudRates.map((n) => n * bits),
          ...preferred.filter((n) => n >= bits),
          Number((current * bits).toPrecision(12)),
        ]),
      ].sort((a, b) => a - b);
  return rates.map((bitRate) => ({ bitRate, rate: bitRate / bits }));
}

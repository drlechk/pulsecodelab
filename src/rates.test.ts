import { describe, it, expect } from "vitest";
import { bandwidths, clocks, rateUnits } from "./rates";
import { initial, transmit, quadrature, pcm, pcmDefaults } from "./signal";

describe("Kilo and Mega scales", () => {
  it("scales physical time and data rate by reciprocal factors", () => {
    const k = rateUnits("k"),
      m = rateUnits("M");
    expect(m.perSecond / k.perSecond).toBe(1000);
    expect(1e9 / (4 * m.perSecond)).toBe(250);
    const low = transmit(initial),
      high = transmit({ ...initial, prefix: "M" });
    expect(high.samples).toEqual(low.samples);
    expect(high.capacity * m.perSecond).toBeCloseTo(
      low.capacity * k.perSecond * 1000,
    );
  });
  it("integrates white noise density in V²/kHz across the actual bandwidth", () => {
    const c = { ...initial, noise: "white" as const, snr: 40 };
    const low = transmit(c),
      high = transmit({ ...c, prefix: "M" });
    expect(high.N).toBeCloseTo(0.4);
    expect(high.N / low.N).toBeCloseTo(1000);
    expect(high.capacity).toBeCloseTo(4 * Math.log2(1 + high.S / 0.4));
    const iq = quadrature({ ...c, m: 4, prefix: "M", rate: 25, band: 12.5 });
    expect(iq.N).toBeCloseTo(2.5);
    expect(iq.bits * 25).toBe(100);
  });
  it("links selectable bit rates to valid PAM and QAM clocks", () => {
    for (const bits of [1, 2, 3, 4, 6]) {
      const list = clocks(bits, 4);
      expect(list.find((row) => row.bitRate === 100)?.rate).toBeCloseTo(
        100 / bits,
      );
      for (const { rate, bitRate } of list) {
        expect(rate * bits).toBeCloseTo(bitRate);
        expect(rate).toBeGreaterThanOrEqual(1);
      }
    }
    expect(bandwidths(1000, 4, 100 / 6)).toContain(100 / 12);
    expect(bandwidths(16, 4, 1).at(-1)).toBe(16);
    expect(bandwidths(1000, 4, 1000)).toContain(500);
  });
  it("limits PCM clocks to whole sample rates and respects the coding depth", () => {
    for (const { rate, bitRate } of clocks(3, 8, 4)) {
      expect(Number.isInteger(bitRate / 4)).toBe(true);
      expect(rate * 3).toBeCloseTo(bitRate);
    }
    const z = pcm(
      { ...pcmDefaults, fs: 16 },
      { ...initial, prefix: "M", m: 4, noise: "off", band: 16 },
    );
    expect(z.output).toEqual(z.quantized);
  });
});

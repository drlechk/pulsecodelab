import { describe, it, expect } from "vitest";
import {
  initial as c,
  transmit,
  COUNT,
  SPS,
  pcm,
  pcmDefaults,
  lineSignal,
  codes,
  compand,
  channel,
  sequence,
  response,
  power,
  spectrum,
  quadrature,
  unitPulse,
  at,
} from "./signal";
const perfect = { ...c, noise: "off" as const };
describe("Nyquist pulses", () => {
  for (const pulse of ["sinc", "rc"] as const)
    for (const m of [2, 4, 8, 16]) {
      it(pulse + " " + m + " levels at the required bandwidth", () => {
        const s = transmit({
          ...perfect,
          pulse,
          m,
          band: pulse === "rc" ? 2.7 : 2,
        });
        expect(s.errors).toBe(0);
        expect(
          Math.max(...s.levels.map((v, i) => Math.abs(v - s.samples[i]))),
        ).toBeLessThan(1e-10);
      });
    }
  it("suppresses an alternating signal below half the rate", () => {
    const s = transmit({ ...perfect, pattern: "01", band: 1.9 });
    expect(power(s.rx)).toBeLessThan(1e-15);
    expect(s.ber).toBe(0.5);
    expect(s.capacity).toBeNaN();
    const z = spectrum(s.tx, s.rx);
    expect(z.sent[COUNT / 2]).toBeCloseTo(20 * Math.log10(0.5));
    expect(z.sent[0]).toBeLessThan(-80);
  });
  it("sums overlapping raised cosine replicas to unity", () => {
    const config = { ...c, pulse: "rc" as const };
    for (let i = 0; i < 100; i++)
      expect(
        response(i / 100, config) + response(i / 100 - 1, config),
      ).toBeCloseTo(1);
  });
  it("adds an echo at T", () => {
    const z = transmit({ ...perfect, pattern: "01", echo: 0.5 });
    expect(z.samples[1]).toBeCloseTo(0.5);
  });
});
describe("Channel", () => {
  it("uses Gray or straight binary labels", () => {
    expect(transmit({ ...c, m: 4 }).labels).toEqual([0, 1, 3, 2]);
    expect(transmit({ ...c, m: 4, gray: false }).labels).toEqual([0, 1, 2, 3]);
  });
  it("bounded noise respects half spacing", () => {
    const params = { ...c, noise: "uniform" as const, m: 4, limit: 1 / 3 };
    expect(transmit(params).errors).toBe(0);
    expect(transmit({ ...params, limit: 0.55 }).errors).toBeGreaterThan(0);
  });
  it("models Shannon capacity and in-band noise", () => {
    const z = channel(
      sequence(COUNT * SPS, () => 1),
      { ...c, snr: 10 },
    );
    expect(z.capacity).toBeCloseTo(c.band * Math.log2(11));
    expect(power(z.rx.map((v) => v - 1))).toBeCloseTo(0.1, 1);
    expect(channel(z.useful, { ...c, noise: "white", snr: 10 }).N).toBeCloseTo(
      0.4,
    );
  });
  it("detects mistiming and threshold offset", () => {
    expect(transmit({ ...perfect, phase: 15 }).errors).toBeGreaterThan(0);
    expect(transmit({ ...perfect, m: 4, bias: 0.4 }).errors).toBeGreaterThan(0);
  });
});
describe("PCM and line codes", () => {
  for (const code of codes)
    it(code + " noiseless decoding", () => {
      expect(lineSignal({ ...perfect, band: 12, rate: 2 }, code).errors).toBe(
        0,
      );
    });
  for (const law of ["linear", "mu", "a"] as const)
    it(law + " quantization and transfer", () => {
      for (const x of [-1, -0.01, 0, 0.5, 1])
        expect(compand(compand(x, law), law, true)).toBeCloseTo(x);
      const z = pcm(
        { ...pcmDefaults, law, frequency: 5 },
        { ...perfect, band: 8, m: 4 },
      );
      expect(z.alias).toBe(3);
      expect(z.output).toEqual(z.quantized);
    });
  it("finer resolution reduces granular error", () => {
    expect(pcm({ ...pcmDefaults, depth: 8 }, c).sqnr).toBeGreaterThan(
      pcm(pcmDefaults, c).sqnr + 18,
    );
  });
});
describe("Block and sampling checks", () => {
  it("serializes PCM at the correct bit rate and decodes arbitrary word boundaries", () => {
    for (const depth of [3, 5, 7]) {
      const result = pcm(
        { ...pcmDefaults, depth },
        { ...perfect, band: 16, m: 8 },
      );
      expect(result.output).toEqual(result.quantized);
    }
  });
  it("replays the same block when only receiver timing changes", () => {
    const first = transmit(c),
      second = transmit({ ...c, phase: 5 });
    expect(first.rx).toEqual(second.rx);
    expect(second.samples[3]).toBe(first.rx[3 * SPS + 5]);
  });
  it("represents half duty RZ pulses", () => {
    const wave = transmit({ ...perfect, pulse: "rz" });
    expect(power(wave.tx)).toBeCloseTo(0.5);
  });
  it("demonstrates the cost of more levels at fixed peak noise", () => {
    const params = { ...c, noise: "uniform" as const, limit: 0.4 };
    expect(transmit(params).errors).toBe(0);
    expect(transmit({ ...params, m: 4 }).errors).toBeGreaterThan(0);
  });
});
it("regroups a stable bit sequence across PAM orders", () => {
  const bits = transmit(c).words.join("");
  for (const m of [4, 8, 16]) {
    const words = transmit({ ...c, m })
      .words.map((v) => v.toString(2).padStart(Math.log2(m), "0"))
      .join("");
    expect(words.slice(0, COUNT)).toBe(bits);
  }
  expect(transmit({ ...c, pattern: "1001", m: 4 }).levels.slice(0, 2)).toEqual([
    1,
    2 / 3 - 1,
  ]);
});
describe("Waveform and receiver", () => {
  it("distinguishes pulse distortion from noise with the same bits at r=2B", () => {
    const setup = { ...perfect, m: 8, seed: 7, band: 2 };
    const raw = transmit({ ...setup, pulse: "rect" });
    const shaped = transmit(setup);
    expect(raw.words).toEqual(shaped.words);
    expect(raw.errors).toBe(106);
    expect(shaped.errors).toBe(0);
    expect(raw.rx).toEqual(raw.useful);
  });
  for (const pulse of ["rect", "sinc", "rc", "rz"] as const)
    it("sums isolated " + pulse + " pulses into TX", () => {
      const setup = { ...c, pulse, m: 4 };
      const z = transmit(setup),
        unit = unitPulse(setup);
      for (const n of [0, 5, 16, 24, 61, 512, 1025]) {
        const sum = z.levels.reduce(
          (x, a, k) => x + a * at(unit, n - k * SPS),
          0,
        );
        expect(sum).toBeCloseTo(z.tx[n], 10);
      }
    });
  it("limits the AWGN spectrum and samples the actual noisy RX waveform", () => {
    const setup = { ...c, band: 1.5, phase: -4 };
    const z = transmit(setup);
    const clean = transmit({ ...setup, noise: "off" });
    expect(z.useful).toEqual(clean.rx);
    expect(z.samples[0]).toBe(at(z.rx, -4));
    expect(z.samples[0]).not.toBe(clean.samples[0]);
    expect(
      Math.max(...spectrum(z.tx, z.rx).received.slice(193, -192)),
    ).toBeLessThan(-80);
  });
  it("reassembles received PCM words after bit errors", () => {
    const p = { ...pcmDefaults, depth: 5 };
    const z = pcm(p, { ...c, m: 8, snr: 2 });
    const rx = z.link.received
      .map((w) => w.toString(2).padStart(3, "0"))
      .join("");
    expect(z.recovered).not.toEqual(z.indices);
    z.recovered.forEach((v, j) =>
      expect(v).toBe(parseInt(rx.slice(j * 5, j * 5 + 5), 2)),
    );
  });
});
describe("Quadrature link", () => {
  for (const m of [2, 4, 8])
    it(m * m + "-QAM has the correct alphabet and decodes at Nyquist", () => {
      const pattern = sequence(m * m, (j) => j)
        .map((j) => j.toString(2).padStart(Math.log2(m * m), "0"))
        .join("");
      const z = quadrature({ ...perfect, band: 2, m, pattern });
      expect(z.bits).toBe(Math.log2(m * m));
      expect(z.errors).toBe(0);
      expect(z.received).toEqual(z.words);
      expect(new Set(z.words).size).toBe(m * m);
    });
  it("maps the first half to I and the second to Q with independent Gray decisions", () => {
    const z = quadrature({ ...perfect, m: 4, pattern: "1001" });
    expect(z.i.levels[0]).toBe(1);
    expect(z.q.levels[0]).toBeCloseTo(-1 / 3);
    expect(z.words[0]).toBe(9);
  });
  it("measures joint errors and adds independent noise with equal expected powers", () => {
    const z = quadrature({ ...c, m: 8, snr: 10 });
    expect(z.capacity).toBeCloseTo(2 * c.band * Math.log2(11));
    expect(z.i.N).toBe(z.q.N);
    expect(z.errors).toBeGreaterThan(0);
    expect(z.ber).toBeCloseTo((z.i.ber + z.q.ber) / 2);
    expect(z.i.rx[0] - z.i.useful[0]).not.toEqual(z.q.rx[0] - z.q.useful[0]);
  });
  it("retains the sign of frequency in the complex spectrum", () => {
    const z = quadrature({ ...perfect, m: 2, pattern: "11010010" });
    const bins = spectrum(z.i.tx, z.i.rx, z.q).sent;
    expect(bins[COUNT / 4]).toBeCloseTo(10 * Math.log10(2));
    expect(at(bins, -COUNT / 4)).toBeLessThan(-80);
  });
});

import { freshNoise, advanceNoise } from "./noise";
describe("Continuous receiver noise and live FFT", () => {
  for (const noise of ["gauss", "uniform"] as const)
    it(
      noise +
        " refreshes behind the display while preserving the active samples",
      () => {
        const length = COUNT * SPS;
        const frame = freshNoise(length);
        const next = advanceNoise(frame);
        const setup = { ...c, noise, frame };
        const first = transmit(setup);
        const second = transmit({ ...setup, frame: next });
        const third = transmit({ ...setup, frame: advanceNoise(next) });
        expect(first.tx).toEqual(third.tx);
        expect(first.rx.slice(0, length / 2)).toEqual(
          second.rx.slice(0, length / 2),
        );
        expect(second.rx.slice(length / 2)).toEqual(third.rx.slice(length / 2));
        expect(first.noise.slice(0, length / 2)).not.toEqual(
          third.noise.slice(0, length / 2),
        );
        for (const j of [0, 5, 129, 500]) {
          expect(first.samples[j]).toBe(
            first.useful[j * SPS] + first.noise[j * SPS],
          );
        }
        expect(power(first.noise) / first.N).toBeGreaterThan(0.6);
        expect(power(first.noise) / first.N).toBeLessThan(1.4);
      },
    );
  it("tracks a visible interval, including wraparound, and ignores samples outside it", () => {
    const data = sequence(COUNT * SPS, (i) => (i < 16 * SPS ? 1 : 0));
    const first = spectrum(data, data, undefined, { start: 0, symbols: 16 });
    const last = spectrum(data, data, undefined, {
      start: 32 * SPS,
      symbols: 16,
    });
    const wrapped = spectrum(data, data, undefined, {
      start: -16 * SPS,
      symbols: 32,
    });
    expect(first.sent[0]).toBeCloseTo(0);
    expect(last.sent[0]).toBeLessThan(-80);
    expect(wrapped.received[0]).toBeCloseTo(-6, 1);
  });
  it("shows the corresponding gain change in live RX rather than normalizing it away", () => {
    const tx = sequence(COUNT * SPS, (i) =>
      Math.cos((2 * Math.PI * 0.25 * i) / SPS),
    );
    const live = spectrum(
      tx,
      tx.map((v) => 0.5 * v),
      undefined,
      { start: 6, symbols: 16 },
    );
    const k = live.binsPerSymbol / 4;
    expect(live.received[k] - live.sent[k]).toBeCloseTo(-6.0206, 3);
  });
});

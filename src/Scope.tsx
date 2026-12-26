import { SignalFlow } from "./SignalFlow";
import { Calculation, num } from "./Calculation";
import { rateUnits } from "./rates";
import { useMemo, useState, memo } from "react";
import {
  ChartNoAxesColumn,
  Pause,
  Play,
  Eye,
  ScanLine,
  Radio,
  AudioWaveform,
} from "lucide-react";
import {
  COUNT,
  type Signal,
  type Config,
  type Code,
  sequence,
  binary,
  SPS,
  at,
  splitPhase,
  spectrum,
  clamp,
  response,
  unitPulse,
  channel,
  addEcho,
  voltageRange,
} from "./signal";
import { Legend, Panel, useText, Button } from "./ui";
import { Plot, Trace, ticks, teal, violet, amber, path } from "./plot";

const tex = String.raw;

type Props = { z: Signal; c: Config; code?: Code };
export const Spectrum = memo(function Spectrum({
  z,
  c,
  q,
  startSample,
  symbols,
  playing,
  run,
}: Props & {
  q?: Signal;
  startSample: number;
  symbols: number;
  playing: boolean;
  run: (v: boolean) => void;
}) {
  const [live, setLive] = useState(true);
  const { t, fmt } = useText();
  const u = rateUnits(c.prefix);
  const windowSize = live ? symbols : COUNT;
  const duration = windowSize / c.rate;
  const offset = live ? startSample : 0;
  const spec = useMemo(
    () =>
      spectrum(z.tx, z.rx, q, live ? { start: offset, symbols } : undefined),
    [z, q, offset, live, symbols],
  );
  const resolution = spec.binsPerSymbol;
  const extent = Math.max(c.rate * 1.5, Math.min(c.rate * 16, c.band * 1.2));
  const width = Math.ceil((extent / c.rate) * resolution);
  const step = Math.ceil(width / 450);
  const slice = (a: number[]) =>
    sequence(Math.floor(width / step) * 2 + 1, (i) => {
      const k = (i - Math.floor(width / step)) * step;
      let v = -100;
      for (let j = -Math.floor(step / 2); j < Math.ceil(step / 2); j++)
        v = Math.max(v, at(a, k + j));
      return clamp(v, -80, 10);
    });
  const start = (-Math.floor(width / step) * step * c.rate) / resolution;
  return (
    <Panel
      icon={ChartNoAxesColumn}
      title={t("Power spectrum", "Leistungsspektrum")}
      extra={
        <Button
          label={
            playing
              ? t("Freeze spectrum", "Spektrum anhalten")
              : t("Play spectrum", "Spektrum starten")
          }
          action={() => run(!playing)}
          icon={playing ? Pause : Play}
        />
      }
      help={t(
        "Live computes a Hann-windowed FFT of the visible TX and RX samples. A short window spreads energy around each frequency, even beyond a sharp cutoff. Block uses all 512 symbols. Each spectrum shows two-sided Fourier amplitudes in dB relative to 1 V. The dashed lines mark ±B.",
        "Live berechnet die FFT der sichtbaren TX- und RX-Werte mit Hann-Fenster. Kurze Fenster verbreitern Spektrallinien, auch über eine scharfe Bandgrenze hinaus. Block nutzt alle 512 Symbole. Die zweiseitigen Fourier-Amplituden sind in dB relativ zu 1 V dargestellt. Gestrichelte Linien markieren ±B.",
      )}
    >
      <div className="fftControls">
        <button aria-pressed={live} onClick={() => setLive(true)}>
          Live · {symbols} T
        </button>
        <button aria-pressed={!live} onClick={() => setLive(false)}>
          Block · 512 T
        </button>
        <span>
          {q ? "I + jQ · " : ""}
          {live ? "Hann · " : ""}
          {duration < 1
            ? fmt(duration * 1000, 3) + " " + u.shortTime
            : fmt(duration, 3) + " " + u.time}
        </span>
      </div>
      <Legend
        items={[
          [violet, "TX"],
          [teal, "RX"],
          [amber, t("Bandwidth", "Bandbreite")],
        ]}
      />
      <Plot
        xRange={[-extent, extent]}
        yRange={[-80, 10]}
        xticks={ticks(-extent, extent, 6)}
        yticks={[-80, -60, -40, -20, 0]}
        xlabel={t("Frequency", "Frequenz") + " (" + u.hz + ")"}
        ylabel="dB"
        label="FFT"
        probe={(v) =>
          fmt(v) +
          " " +
          u.hz +
          " · RX " +
          fmt(at(spec.received, Math.round((v * resolution) / c.rate)), 1) +
          " dB"
        }
      >
        {(s) => (
          <>
            <rect
              x={s.x(-c.band)}
              y={s.top}
              width={s.x(c.band) - s.x(-c.band)}
              height={s.h}
              fill={violet}
              opacity=".035"
            />
            {[spec.sent, spec.received].map((a, i) => (
              <Trace
                s={s}
                key={i}
                start={start}
                step={(step * c.rate) / resolution}
                data={slice(a)}
                color={i ? teal : violet}
                weight={i ? 1.2 : 1.55}
                fill={-80}
                opacity={i ? 0.83 : 1}
              />
            ))}
            {[-c.band, c.band].map((f) => (
              <line
                key={f}
                x1={s.x(f)}
                x2={s.x(f)}
                y1={s.top}
                y2={s.top + s.h}
                stroke={amber}
                strokeWidth={1.65}
                strokeDasharray="5 4"
              />
            ))}
          </>
        )}
      </Plot>
      <Calculation
        formula={tex`T_{\mathrm{FFT}}=n/r`}
        substitution={tex`${windowSize}/(${num(c.rate)}\,\mathrm{${u.baud}})`}
        value={duration < 1 ? duration * 1000 : duration}
        unit={duration < 1 ? u.shortTime : u.time}
      />
      <Calculation
        formula={tex`\Delta f_{\mathrm{FFT}}=F/K`}
        substitution={tex`${SPS}\cdot ${num(c.rate)}/${spec.sent.length}`}
        value={c.rate / resolution}
        decimals={6}
        unit={u.hz}
      />
    </Panel>
  );
});

export function EyeDiagram({
  z,
  c,
  code,
  pick,
  axis,
}: Props & { axis?: string; pick: (phase: number) => void }) {
  const { t, fmt } = useText();
  const first = splitPhase(code) || code === "Polar RZ" ? -0.25 : 0;
  const offset = c.phase / SPS + first;
  const selected = (x: number) =>
    clamp(Math.round((x - first) * SPS), -SPS / 2, SPS / 2);
  const range = voltageRange(z, c);
  return (
    <Panel
      icon={Eye}
      title={t("Eye diagram", "Augendiagramm") + (axis ? " · " + axis : "")}
      help={t(
        "Click inside the eye to set the sampling time. Each trace spans two symbol periods. A wide opening gives timing tolerance. A tall opening leaves room for noise. Check the separation at the orange sampling line relative to the horizontal decision thresholds.",
        "Ein Klick ins Auge setzt den Abtastzeitpunkt. Jede Kurve umfasst zwei Symbolperioden. Breite Öffnungen geben zeitlichen Spielraum, hohe Öffnungen mehr Rauschreserve. Prüfe an der orangen Abtastlinie den Abstand zu den horizontalen Entscheidungsschwellen.",
      )}
    >
      <Legend
        items={[
          [teal, t("128 traces", "128 Verläufe")],
          [amber, t("Sampling time", "Abtastzeit")],
        ]}
      />
      <Plot
        label={t("Eye", "Auge")}
        xRange={[-1, 1]}
        yRange={[-range, range]}
        xticks={ticks(-1, 1, 4)}
        yticks={ticks(-range, range, 4)}
        xlabel={t("Time (T)", "Zeit (T)")}
        ylabel="V"
        pick={(v) => pick(selected(v))}
        probe={(v) =>
          t("Set offset", "Versatz setzen") +
          " · " +
          fmt(selected(v) / SPS, 3) +
          " T"
        }
      >
        {(s) => (
          <>
            {z.thresholds.map((v, i) => (
              <line
                key={i}
                x1={s.left}
                x2={s.left + s.w}
                y1={s.y(v)}
                y2={s.y(v)}
                stroke="var(--muted)"
                strokeDasharray="4 4"
              />
            ))}
            {sequence(128, (i) => i).map((k) => (
              <path
                key={k}
                d={path(
                  sequence(2 * SPS + 1, (i) => at(z.rx, (k - 1) * SPS + i)),
                  s,
                  -1,
                  1 / SPS,
                )}
                fill="none"
                stroke={teal}
                opacity={0.21}
                strokeWidth={1.2}
              />
            ))}
            {splitPhase(code) && (
              <line
                x1={s.x(offset + 0.5)}
                x2={s.x(offset + 0.5)}
                y1={s.top}
                y2={s.top + s.h}
                stroke={amber}
                strokeWidth={2}
                strokeDasharray="5 4"
              />
            )}
            <line
              x1={s.x(offset)}
              x2={s.x(offset)}
              y1={s.top}
              y2={s.top + s.h}
              stroke={amber}
              strokeWidth={2}
              strokeDasharray="5 4"
            />
          </>
        )}
      </Plot>
      <Calculation
        formula={first ? tex`\tau/T=p/${SPS}-1/4` : tex`\tau/T=p/${SPS}`}
        substitution={tex`${c.phase}/${SPS}${first ? "-1/4" : ""}`}
        value={offset}
        decimals={5}
      />
      {splitPhase(code) && (
        <Calculation
          formula={tex`\tau_2/T=\tau/T+1/2`}
          substitution={tex`${num(offset)}+1/2`}
          value={offset + 0.5}
          decimals={5}
        />
      )}
    </Panel>
  );
}

export function Decisions({ z, c, axis }: Props & { axis?: string }) {
  const { t, fmt } = useText();
  const bound = c.noise === "uniform";
  const range = voltageRange(z, c, true);
  const levels = z.labels.map((_, i) => -1 + i * z.spacing);
  const bins = 96;
  const counts = levels.map(() => Array(bins).fill(0));
  z.samples.forEach(
    (v, i) =>
      counts[z.labels.indexOf(z.words[i])][
        clamp(Math.floor(((v + range) * bins) / (2 * range)), 0, bins - 1)
      ]++,
  );
  const max = Math.max(2, ...counts.flat());
  return (
    <Panel
      title={
        t("Level decisions", "Pegelentscheidung") + (axis ? " · " + axis : "")
      }
      icon={ScanLine}
      help={t(
        "Samples are grouped by their transmitted level. Moving the decision thresholds changes the decoded words. The limited-noise interval assumes undistorted symbols.",
        "Die Abtastwerte sind nach Sendepegel gruppiert. Verschiebe die Schwellen und beobachte die Empfangswörter. Die Intervalle für begrenztes Rauschen setzen unverzerrte Symbole voraus.",
      )}
    >
      <Legend
        items={[
          [violet, t("Sample counts", "Häufigkeit")],
          [amber, t("Thresholds", "Schwellen")],
        ]}
      />
      <Plot
        label={t("Decision histogram", "Entscheidungshistogramm")}
        xRange={[-range, range]}
        yRange={[0, max * 1.2]}
        xticks={ticks(-range, range, 4)}
        yticks={[0, Math.ceil(max / 2), max]}
        xlabel={t("Sample voltage (V)", "Abtastwert (V)")}
        ylabel="n"
      >
        {(s) => (
          <>
            {levels.map((level, k) => (
              <g key={k} fill={k % 2 ? teal : violet}>
                {bound && (
                  <rect
                    x={s.x(level - c.limit)}
                    width={s.x(c.limit * 2) - s.x(0)}
                    y={s.top}
                    height={s.h}
                    opacity=".12"
                  />
                )}
                {z.bits < 4 && s.w / z.labels.length > 36 && (
                  <text
                    x={s.x(level)}
                    y={s.top + 13}
                    textAnchor="middle"
                    className="bit"
                  >
                    {binary(z.labels[k], z.bits)}
                  </text>
                )}
                {counts[k].map((v, i) =>
                  v > 0 ? (
                    <rect
                      key={i}
                      x={s.x(-range + (i * 2 * range) / bins)}
                      y={s.y(v)}
                      width={s.w / bins}
                      height={s.y(0) - s.y(v)}
                      opacity=".72"
                    />
                  ) : null,
                )}
              </g>
            ))}
            {z.thresholds.map((v, i) => (
              <line
                key={i}
                x1={s.x(v)}
                x2={s.x(v)}
                y1={s.top}
                y2={s.top + s.h}
                stroke={amber}
                strokeDasharray="4 3"
                strokeWidth="1.7"
              />
            ))}
          </>
        )}
      </Plot>
      <Calculation
        formula={c.qam ? "a=2/(L-1)" : "a=2/(M-1)"}
        substitution={tex`2/(${c.m}-1)`}
        value={z.spacing}
        unit="V"
      />
      <Calculation
        formula={tex`a/2`}
        substitution={tex`${num(z.spacing)}/2`}
        value={z.spacing / 2}
        unit="V"
      />
      <Calculation
        formula={tex`\theta_0=-1+a/2+\delta`}
        substitution={tex`-1+${num(z.spacing)}/2+(${num(c.bias)})`}
        value={z.thresholds[0]}
        unit="V"
      />
      {bound && <p>ϑₘₐₓ = {fmt(c.limit)} V</p>}
    </Panel>
  );
}

export function Pulses({ c }: { c: Config }) {
  const { t, fmt } = useText();
  const u = rateUnits(c.prefix);
  const pulse = useMemo(() => unitPulse(c), [c]);
  const filtered = useMemo(
    () => channel(pulse, { ...c, noise: "off", echo: 0 }).useful,
    [c, pulse],
  );
  const unit = useMemo(() => addEcho(filtered, c.echo), [filtered, c.echo]);
  const q = (i: number) => at(unit, i);
  const a = sequence(7 * SPS + 1, (i) => -q(i - 3 * SPS));
  const b = sequence(a.length, (i) => q(i - 4 * SPS));
  const sum = a.map((v, i) => v + b[i]);
  const r = ticks(-2, 2, 800);
  const spectrum = (x: number) =>
    Math.abs(x * c.rate) <= c.band ? response(x, c) : 0;
  const folded = r.map((x) =>
    ticks(-18, 18, 36).reduce((v, k) => v + spectrum(x - k), 0),
  );
  return (
    <>
      <SignalFlow c={c} pulse={pulse} />
      <Panel
        icon={AudioWaveform}
        wide
        title={t("Two received pulses", "Zwei Empfangsimpulse")}
        help={t(
          "Two isolated weights −1 and +1, separated by T. At Nyquist timing the other pulse contributes zero. The ideal low-pass filter and the delayed echo act on both pulses. Here q₀ is the filtered pulse without echo.",
          "Zwei isolierte Gewichte −1 und +1 im Abstand T. Bei Nyquist-Abtastung trägt der andere Impuls null bei. Tiefpass und Echo wirken auf beide Impulse. q₀ ist der gefilterte Puls ohne Echo.",
        )}
      >
        <Legend
          items={[
            [violet, "−q(t)"],
            [amber, "q(t − T)"],
            [teal, t("Sum", "Summe")],
          ]}
        />
        <Plot
          label="q(t)"
          kind="pulse"
          xRange={[-3, 4]}
          yRange={[-2, 2]}
          xticks={ticks(-3, 4, 7)}
          yticks={ticks(-2, 2, 4)}
          xlabel={t("Time (T)", "Zeit (T)")}
          ylabel="V"
          probe={(v) =>
            fmt(v) + " T · " + fmt(sum[Math.round((v + 3) * SPS)], 3) + " V"
          }
        >
          {(s) => (
            <>
              {[a, b, sum].map((data, i) => (
                <Trace
                  key={i}
                  s={s}
                  data={data}
                  start={-3}
                  step={1 / SPS}
                  color={[violet, amber, teal][i]}
                  weight={i === 2 ? 3 : 1.7}
                />
              ))}
              {ticks(-3, 4, 7).map((i) => (
                <circle
                  key={i}
                  cx={s.x(i)}
                  cy={s.y(sum[(i + 3) * SPS])}
                  r={4}
                  fill={teal}
                />
              ))}
            </>
          )}
        </Plot>
        {c.pulse === "sinc" && c.band >= c.rate / 2 && !c.echo && (
          <p>q(t) = si(πt/T) = sin(πt/T) / (πt/T)</p>
        )}
        <Calculation
          formula={tex`q(T)=q_0(T)+\varepsilon q_0(0)`}
          substitution={tex`${num(filtered[SPS])}+(${num(c.echo)})\cdot ${num(filtered[0])}`}
          value={q(SPS)}
          unit="V"
        />
        <Calculation
          formula="y(T)=-q(T)+q(0)"
          substitution={tex`-(${num(q(SPS))})+(${num(q(0))})`}
          value={sum[4 * SPS]}
          unit="V"
        />
      </Panel>
      <Panel
        wide
        icon={Radio}
        title={t("Adjacent spectra", "Benachbarte Spektren")}
        help={t(
          "Copies of the normalized pulse spectrum repeat every symbol rate. A flat sum of one means zero ISI at ideal timing. Overlap is allowed if the slopes complement each other. Echo is excluded.",
          "Kopien des normierten Impulsspektrums wiederholen sich im Symboltakt. Eine konstante Summe eins bedeutet bei idealem Takt keine Symbolinterferenz. Überlappende Flanken dürfen sich ergänzen. Ohne Echo.",
        )}
      >
        <Legend
          items={[
            [violet, "Q(f) / T"],
            [amber, t("Replicas", "Kopien")],
            [teal, t("Periodic sum", "Periodische Summe")],
          ]}
        />
        <Plot
          label="Q(f)"
          xRange={[-2 * c.rate, 2 * c.rate]}
          yRange={[-0.4, Math.max(1.5, ...folded)]}
          xticks={ticks(-2 * c.rate, 2 * c.rate, 8)}
          yticks={[0, 0.5, 1, 1.5]}
          xlabel={t("Frequency", "Frequenz") + " (" + u.hz + ")"}
          ylabel="Q/T"
        >
          {(s) => (
            <>
              {[-2, -1, 0, 1, 2].map((k) => (
                <Trace
                  key={k}
                  s={s}
                  data={r.map((x) => spectrum(x - k))}
                  start={-2 * c.rate}
                  step={c.rate / 200}
                  color={k ? amber : violet}
                  fill={0}
                  weight={2.5}
                />
              ))}
              <Trace
                data={folded}
                s={s}
                start={-2 * c.rate}
                step={c.rate / 200}
                color={teal}
                dash="6 4"
                weight={2.7}
              />
            </>
          )}
        </Plot>
        <p>
          {t(
            "For sinc, B ≥ r/2 preserves the rectangular spectrum. A raised cosine needs B ≥ (1 + α) r/2. Overlap is harmless when the periodic sum stays flat at one.",
            "Für sinc erhält B ≥ r/2 das Rechteckspektrum. Ein Kosinus-Rolloff benötigt B ≥ (1 + α) r/2. Eine Überlappung ist unkritisch, wenn die periodische Summe konstant eins bleibt.",
          )}
        </p>
        {c.pulse === "rc" && (
          <Calculation
            formula={tex`B_{\mathrm{RC}}=(1+\alpha)r/2`}
            substitution={tex`(1+${num(c.alpha)})\cdot ${num(c.rate)}/2`}
            value={((1 + c.alpha) * c.rate) / 2}
            unit={u.hz}
          />
        )}
      </Panel>
    </>
  );
}

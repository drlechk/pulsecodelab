import { SignalFlow } from "./SignalFlow";
import { Calculation, num } from "./Calculation";
import { rateUnits } from "./rates";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  useRef,
  useMemo,
  useId,
} from "react";
import {
  Activity,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  SkipForward,
  Layers,
  Rows2,
} from "lucide-react";
import {
  COUNT,
  SPS,
  at,
  sequence,
  voltageRange,
  binary,
  clamp,
  splitPhase,
  unitPulse,
  type Signal,
  type Config,
  type PCM,
  type Code,
  type Pulse,
} from "./signal";
import { Button, Panel, Zoom, useText } from "./ui";
import { Spectrum } from "./Scope";
import type { IQ } from "./signal";
import { violet, teal, amber, red } from "./plot";

type Props = {
  redrawNoise: (advance?: boolean) => void;
  iq: IQ | null;
  onPick?: (v: number) => void;
  z: Signal;
  c: Config;
  source?: PCM;
  code?: Code;
  playing: boolean;
  run: (v: boolean) => void;
  speed: number;
  setSpeed: (v: number) => void;
  swap: (v: Pulse) => void;
  axis?: string;
  target?: { index: number };
  onInspect?: (v: number) => void;
};
const wrap = (k: number) => ((k % COUNT) + COUNT) % COUNT;

// Only move the SVG group between buffer updates. The simulation block and
// receiver decisions are independent of the display's refresh rate.
function usePlayback(playing: boolean, speed: number) {
  const [position, setPosition] = useState(0);
  useEffect(() => {
    if (!playing) {
      setPosition((p) => wrap(Math.round(p)));
      return;
    }
    let last = performance.now(),
      id = 0;
    function frame(now: number) {
      const dt = Math.max(0, now - last);
      last = now;
      setPosition((p) => wrap(p + (dt * speed) / 1000));
      id = requestAnimationFrame(frame);
    }
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [playing, speed]);
  return { position, setPosition };
}

export function Wave({
  z,
  c,
  source,
  code,
  playing,
  run,
  speed,
  setSpeed,
  swap,
  axis,
  target,
  onInspect,
  redrawNoise,
  iq,
  onPick,
}: Props) {
  const { t, fmt } = useText();
  const [n, setN] = useState(() => (window.innerWidth < 740 ? 8 : 16));
  const [reference, setReference] = useState(true);
  const [showNoise, toggleNoise] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [cursor, select] = useState(() =>
    c.pulse === "rect" || c.qam || c.rate > 12 ? 0 : Math.floor(n / 2),
  );
  const { position, setPosition } = usePlayback(playing, speed);
  const secondHalf = position >= COUNT / 4 && position < (3 * COUNT) / 4;
  const needsNoise = !!c.frame && Boolean(c.frame.center) !== secondHalf;
  useEffect(() => {
    if (playing && needsNoise && c.noise !== "off") redrawNoise(true);
  }, [playing, needsNoise, c.noise, redrawNoise]);
  const start = wrap(Math.round(position));
  const column = Math.min(n - 1, cursor);
  const current = wrap(start + column);
  // Keep the inspected symbol fixed during playback. A parameter change
  // refreshes its reading, while a new noise frame alone leaves it pinned.
  const pinned = useRef(current);
  useLayoutEffect(() => {
    if (!playing) pinned.current = current;
  }, [playing, current]);
  const k = playing ? pinned.current : current;
  const reading = useMemo(() => z, [playing, c, code, axis, source]);
  const measurement = playing ? reading : z;
  const volt = (v: number) =>
    (v < 0 ? "−" : "+") + Math.abs(v).toFixed(3).replace(".", t(".", ","));

  useLayoutEffect(() => {
    if (target) {
      setPosition(target.index);
      select(0);
    }
  }, [target, setPosition]);
  useEffect(() => {
    onInspect?.(k);
  }, [playing, k, onInspect]);
  const err = measurement.words[k] !== measurement.received[k];
  const pulse = useMemo(() => (code ? null : unitPulse(c)), [code, c]);
  const step = useCallback(
    (to: number) => {
      run(false);
      onPick?.(wrap(to));
      const shift = to - start;
      if (shift >= 0 && shift < n) select(shift);
      else setPosition(wrap(to - column));
    },
    [run, onPick, start, n, column, setPosition],
  );
  const nextError = () => {
    for (let j = 1; j <= COUNT; j++) {
      const target = wrap(k + j);
      if (z.words[target] !== z.received[target]) {
        step(target);
        return;
      }
    }
  };
  const toggle = t("Overlay TX and RX", "TX und RX überlagern");
  const control = t("Playback speed", "Wiedergabetempo");
  const u = rateUnits(c.prefix);
  const locale = t("en-US", "de-DE");
  const slowMotion = useMemo(
    () =>
      ((c.rate * u.perSecond) / speed).toLocaleString(locale, {
        maximumFractionDigits: 1,
      }),
    [c.rate, u.perSecond, speed, locale],
  );
  const micro = n / c.rate < 1;
  const firstTx =
    code && (splitPhase(code) || code === "Polar RZ") ? -SPS / 4 : 0;
  const level = at(measurement.tx, k * SPS + firstTx);
  const clean = at(measurement.useful, k * SPS + firstTx + c.phase);
  const noise = measurement.samples[k] - clean;
  return (
    <>
      <Panel
        title={
          t("Signal waveform", "Signalverlauf") + (axis ? " · " + axis : "")
        }
        icon={Activity}
        wide
        extra={
          <>
            <Button
              label={
                overlay ? t("Separate TX and RX", "TX und RX trennen") : toggle
              }
              action={() => setOverlay(!overlay)}
              icon={overlay ? Rows2 : Layers}
            />
            <Zoom count={n} set={setN} />
          </>
        }
        help={t(
          "Read from top to bottom. Select a column to pause and inspect a symbol. The dashed blue pulse is its contribution to the transmitted waveform. Toggle Noise n(t) to see the added voltage alone on the RX axis. Orange dots mark actual receiver samples. Red words differ from the input. The readout holds its value until you pause. Playback repeats the 512 input symbols with fresh noise. The time axis measures elapsed signal time from the left edge.",
          "Von oben nach unten lesen. Ein Klick auf eine Spalte pausiert und wählt das Symbol aus. Der blau gestrichelte Puls ist sein Beitrag zum Sendesignal. „Rauschen n(t)“ blendet die addierte Störspannung auf der RX-Achse ein. Orange Punkte zeigen die Abtastwerte am Empfänger. Rote Wörter weichen vom Eingang ab. Die Messzeile hält den Wert bis zur Pause fest. Die Wiedergabe wiederholt die 512 Sendesymbole mit neuem Rauschen. Die Zeitachse misst die Signalzeit ab dem linken Fensterrand.",
        )}
      >
        <div className="scopeBar">
          <span>
            <b>
              {fmt(c.rate, 3)} {u.baud}
            </b>{" "}
            · T = {fmt(1000 / c.rate, 3)} {u.shortTime} · {n}{" "}
            {t("symbols", "Symbole")}
          </span>
          <div className="playControl">
            <label>
              {t("Playback", "Wiedergabe")}
              <select
                aria-label={control}
                value={speed}
                onChange={(e) => setSpeed(+e.target.value)}
              >
                {[1, 2, 4, 8, 16, 32, 64, 128].map((v) => (
                  <option key={v} value={v}>
                    {v} {t("symbols/s", "Symbole/s")}
                  </option>
                ))}
              </select>
            </label>
            <span title={t("Slow motion", "Zeitlupe")}>1∶{slowMotion}</span>
            <Button
              label={
                playing
                  ? t("Pause waveform", "Signal pausieren")
                  : t("Play waveform", "Signal abspielen")
              }
              action={() => run(!playing)}
              icon={playing ? Pause : Play}
            />
          </div>
        </div>
        <div className="scopeKey">
          {!code && (
            <span style={{ opacity: playing ? 0.42 : 1 }}>
              <i className="dashed" style={{ color: "var(--blue)" }} />
              {t("Selected pulse", "Einzelpuls")}
            </span>
          )}
          {z.N > 0 && (
            <button
              aria-label={t("RX before noise", "RX ohne Rauschen")}
              aria-pressed={reference}
              onClick={() => setReference(!reference)}
            >
              <i className="dashed" />
              {t("RX before noise", "RX ohne Rauschen")}
            </button>
          )}
          <span>
            <i style={{ background: teal }} />
            {z.N > 0
              ? t("Noisy RX", "Verrauschtes RX")
              : t("RX without noise", "RX rauschfrei")}
          </span>
          {c.noise !== "off" && (
            <button className="noiseRefresh" onClick={() => redrawNoise()}>
              {t("New noise", "Neues Rauschen")}
            </button>
          )}
          {z.N > 0 && (
            <button
              aria-label={t("Noise n(t)", "Rauschen n(t)")}
              aria-pressed={showNoise}
              onClick={() => toggleNoise(!showNoise)}
            >
              <i style={{ background: "var(--noise)" }} />
              {t("Noise n(t)", "Rauschen n(t)")}
            </button>
          )}
          <span>
            <i className="mark" />
            {t("Samples", "Abtastwerte")}
          </span>
        </div>
        <Tracks
          {...{
            z,
            c,
            n,
            overlay,
            code,
            playing,
            pulse,
            micro,
            position,
            column,
            reference,
            showNoise,
          }}
          pick={(i) => {
            run(false);
            select(i);
            onPick?.(wrap(start + i));
          }}
        />
        <div className="symbolReadout">
          <div className="navBits">
            <Button
              label={t("Previous symbol", "Vorheriges Symbol")}
              icon={ChevronLeft}
              action={() => step(k - 1)}
            />
            <b>#{k + 1}</b>
            <Button
              label={t("Next symbol", "Nächstes Symbol")}
              icon={ChevronRight}
              action={() => step(k + 1)}
            />
          </div>
          <div className="bitFlow">
            <strong>{binary(measurement.words[k], measurement.bits)}</strong>
            <ArrowRight size={13} />
            <span>
              TX {volt(level)} V
              {splitPhase(code) &&
                " / " + volt(at(measurement.tx, k * SPS + SPS / 4)) + " V"}
            </span>
            <ArrowRight size={13} />
            <span>
              RX {volt(measurement.samples[k])} V
              {splitPhase(code) &&
                " / " +
                  volt(at(measurement.rx, k * SPS + c.phase + SPS / 4)) +
                  " V"}
            </span>
            <ArrowRight size={13} />
            <strong className={err ? "wrong" : ""}>
              {binary(measurement.received[k], measurement.bits)}
            </strong>
            {measurement.N > 0 && !splitPhase(code) && (
              <span className="noiseValue">
                {t("Noise", "Rauschen")} {volt(noise)} V
              </span>
            )}
          </div>
          <button className="jump" disabled={!z.errors} onClick={nextError}>
            <SkipForward size={14} />
            {t("Next error", "Nächster Fehler")}
          </button>
        </div>
        <Calculation
          formula="T=1/r"
          substitution={String.raw`1/(${num(c.rate)}\,\mathrm{${u.baud}})`}
          value={1000 / c.rate}
          unit={u.shortTime}
        />
        <Calculation
          formula={String.raw`y_k=s_k+n_k`}
          substitution={String.raw`${num(clean)}+(${num(noise)})`}
          value={measurement.samples[k]}
          unit="V"
        />
        {!code && (c.pulse === "rect" || c.pulse === "sinc") && (
          <div className="shapeCompare">
            <button onClick={() => swap(c.pulse === "rect" ? "sinc" : "rect")}>
              {c.pulse === "rect"
                ? t("Compare with sinc", "Mit sinc vergleichen")
                : t("Try unshaped pulses", "Ungeformte Pulse testen")}{" "}
              <ArrowRight size={14} />
            </button>
            {c.pulse === "rect"
              ? t(
                  "The low-pass channel cuts off the rectangle’s high frequencies. Check where samples cross a threshold.",
                  "Der Tiefpass entfernt hohe Frequenzen des Rechtecks. Prüfe, wo Abtastwerte eine Schwelle überschreiten.",
                )
              : t(
                  "Select a symbol to trace its pulse.",
                  "Wähle ein Symbol, um seinen Puls zu verfolgen.",
                )}
          </div>
        )}
      </Panel>
      <SignalFlow c={c} z={z} axis={axis} code={code} k={k} step={step} />
      <Spectrum
        z={iq?.i ?? z}
        q={iq?.q}
        c={c}
        startSample={Math.round((position - 0.5) * SPS)}
        symbols={n}
        playing={playing}
        run={run}
      />
    </>
  );
}

type TrackProps = Pick<Props, "z" | "c" | "code" | "playing"> & {
  n: number;
  overlay: boolean;
  pulse: number[] | null;
  position: number;
  column: number;
  reference: boolean;
  showNoise: boolean;
  micro: boolean;
  pick: (i: number) => void;
};

function Tracks({
  z,
  c,
  code,
  n,
  overlay,
  pulse,
  position,
  column,
  micro,
  playing,
  pick,
  reference,
  showNoise,
}: TrackProps) {
  const { t, fmt } = useText();
  const el = useRef<HTMLDivElement>(null);
  const id = useId();
  const [[width, height], resize] = useState([800, 330]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) =>
      resize([e.contentRect.width, e.contentRect.height]),
    );
    observer.observe(el.current!);
    return () => observer.disconnect();
  }, []);
  const u = rateUnits(c.prefix);
  const slim = width < 570;
  const left = slim ? 76 : 137;
  const w = Math.max(1, width - left - 18);
  const dx = w / n;
  const bottom = height - 46;
  const y0 = 32;
  const unit = (bottom - y0 - 6) / (overlay ? 1.64 : 2.64);
  const stemY = y0 + unit * 0.32;
  const txY = y0 + unit * 1.14,
    rxY = txY + (overlay ? 0 : unit);
  const peak = useMemo(() => voltageRange(z, c), [z, c]);
  const gain = (unit * 0.49) / peak;
  const stemGain = unit * 0.25;
  const anchor = playing ? Math.floor(position / 8) * 8 : Math.round(position);
  const extent = n + (playing ? 8 : 0);
  const xShift = playing ? (position - anchor) * dx : 0;
  const second = splitPhase(code);
  const offset = (second || code === "Polar RZ" ? -0.25 : 0) + c.phase / SPS;
  const drawing = useMemo(() => {
    const indices = sequence(extent, (i) => i);
    function line(
      values: number[],
      center: number,
      step: boolean,
      weight = 1,
      origin = anchor,
    ) {
      let d = "";
      for (let i = 0; i <= extent * SPS; i++) {
        const v = at(values, i - SPS / 2 + origin * SPS) * weight;
        const x = ((dx * i) / SPS).toFixed(2),
          y = (center - v * gain).toFixed(2);
        d += i === 0 ? "M0 " + y : step ? "H" + x + "V" + y : "L" + x + " " + y;
      }
      return d;
    }
    const selected = wrap(anchor + column);
    const single = !playing && pulse;
    const rectangular = !!code || c.pulse === "rect" || c.pulse === "rz";
    return (
      <>
        {indices.map((i) => {
          const k = wrap(anchor + i),
            x = (i + 0.5) * dx;
          const v = z.levels[k],
            bad = z.words[k] !== z.received[k];
          const sy = stemY - v * stemGain;
          return (
            <g key={i}>
              {!playing && i === column && (
                <rect
                  x={i * dx}
                  y={0}
                  width={dx}
                  height={bottom + 24}
                  rx={4}
                  fill={violet}
                  opacity=".065"
                />
              )}
              <line
                x1={i * dx}
                x2={i * dx}
                y1={y0}
                y2={bottom - 5}
                stroke="var(--grid)"
              />
              <line
                x1={x}
                x2={x}
                y1={stemY}
                y2={sy}
                stroke={violet}
                strokeWidth={2}
              />
              <circle cx={x} cy={sy} r={3.4} fill={violet} />
              {[z.words[k], z.received[k]].map((word, r) => (
                <g key={r} fill={!r ? violet : bad ? red : teal}>
                  <rect
                    x={i * dx + 1.5}
                    width={Math.max(1, dx - 3)}
                    y={r ? bottom : 1}
                    height={22}
                    opacity={r && bad ? 0.22 : 0.1}
                    rx={4}
                  />
                  <text
                    className="bit"
                    x={x}
                    y={r ? bottom + 15 : 16}
                    textAnchor="middle"
                    style={{
                      fontSize: Math.min(12, ((dx - 3) * 1.5) / z.bits),
                    }}
                  >
                    {binary(word, z.bits)}
                  </text>
                </g>
              ))}
            </g>
          );
        })}
        <path
          d={line(z.tx, txY, rectangular)}
          stroke={violet}
          strokeWidth={2.25}
          fill="none"
          strokeLinejoin="round"
        />
        {single && (
          <path
            className="contribution"
            d={line(single, txY, rectangular, z.levels[selected], -column)}
            stroke="var(--blue)"
            strokeDasharray="5 3"
            strokeWidth="2"
            fill="none"
          />
        )}
        {reference && z.N > 0 && (
          <path
            className="cleanRx"
            d={line(z.useful, rxY, false)}
            stroke="var(--sub)"
            strokeWidth={1.65}
            strokeDasharray="5 4"
            opacity=".8"
            fill="none"
          />
        )}
        {showNoise && z.N > 0 && (
          <path
            className="noiseTrace"
            d={line(z.noise, rxY, false)}
            stroke="var(--noise)"
            strokeWidth={1.5}
            fill="none"
          />
        )}
        <path
          className="measuredRx"
          d={line(z.rx, rxY, false)}
          stroke={teal}
          strokeWidth={1.9}
          fill="none"
          strokeLinejoin="round"
        />
        {indices.map((i) => {
          const k = wrap(anchor + i);
          const x = dx * (i + 0.5 + offset),
            bad = z.words[k] !== z.received[k];
          return (
            <g
              key={i}
              fill={bad ? red : amber}
              stroke="var(--panel)"
              strokeWidth={1.25}
            >
              <circle cx={x} cy={rxY - z.samples[k] * gain} r={4.25} />
              {second && (
                <circle
                  cx={x + dx / 2}
                  cy={rxY - at(z.rx, k * SPS + c.phase + SPS / 4) * gain}
                  r={4}
                />
              )}
            </g>
          );
        })}
      </>
    );
  }, [
    anchor,
    extent,
    dx,
    z,
    bottom,
    stemGain,
    stemY,
    gain,
    txY,
    rxY,
    offset,
    pulse,
    column,
    code,
    second,
    c.pulse,
    c.phase,
    playing,
    reference,
    showNoise,
  ]);
  const tickV = peak > 3 ? Math.floor(peak / 2) : 1;
  const labels = [
    [
      stemY,
      code ? t("Input bits", "Datenbits") : t("Symbol pulses", "Symbolimpulse"),
      code ? "0 / 1" : "aₖ",
      violet,
    ],
    [
      txY,
      overlay ? "TX / RX" : t("TX signal", "Sendesignal"),
      overlay ? "x(t) / y(t)" : t("Channel input (V)", "Kanaleingang (V)"),
      violet,
    ],
    ...(overlay
      ? []
      : [
          [
            rxY,
            t("RX signal", "Empfangssignal"),
            t("Channel output (V)", "Kanalausgang (V)"),
            teal,
          ],
        ]),
  ] as [number, string, string, string][];
  const divisions = Math.min(n, w < 360 ? 4 : 8);
  return (
    <div
      ref={el}
      className={"wave " + (overlay ? "overlay" : "")}
      tabIndex={0}
      onKeyDown={(e) => {
        if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
          e.preventDefault();
          pick(clamp(column + (e.key === "ArrowRight" ? 1 : -1), 0, n - 1));
        }
      }}
      onClick={(e) => {
        const px =
          e.clientX - e.currentTarget.getBoundingClientRect().left - left;
        if (px >= 0 && px < w)
          pick(
            clamp(
              Math.floor(px / dx + position - Math.round(position)),
              0,
              n - 1,
            ),
          );
      }}
    >
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={t(
          "Input bits, impulses, transmitted and received voltages, output bits",
          "Eingangsbits, Impulse, Sende- und Empfangsspannung, Ausgangsbits",
        )}
      >
        <defs>
          <clipPath id={id}>
            <rect width={w} height={height} />
          </clipPath>
        </defs>
        <g className="scopeLabels">
          <text y={16} fill={violet}>
            {t("Input bits", "Eingangsbits")}
          </text>
          <text y={bottom + 15} fill={teal}>
            {t("Output bits", "Ausgangsbits")}
          </text>
          {labels.map(([y, title, sub, color], index) => (
            <g key={index}>
              <text y={y - 3} fill={color}>
                {slim && index
                  ? index === 1
                    ? overlay
                      ? "TX / RX"
                      : "TX"
                    : "RX"
                  : slim
                    ? t("Pulses", "Impulse")
                    : title}
              </text>
              <text y={y + 13} fill="var(--muted)" className="scopeSub">
                {slim && index ? (index === 1 ? "x(t)" : "y(t)") : sub}
              </text>
              {[1, 0, -1].map((v) => {
                const value = index ? v * tickV : v;
                const yy = y - value * (index ? gain : stemGain);
                return (
                  <g key={v}>
                    <line
                      x1={left}
                      x2={left + w}
                      y1={yy}
                      y2={yy}
                      stroke={v ? "var(--grid)" : "var(--track)"}
                    />
                    {(!v || (index ? gain * tickV : stemGain) > 10) && (
                      <text
                        x={left - 7}
                        y={yy + 3}
                        textAnchor="end"
                        className="axisN"
                        fill="var(--muted)"
                      >
                        {value}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          ))}
        </g>
        {z.thresholds.map((v, i) => (
          <line
            key={i}
            x1={left}
            x2={left + w}
            y1={rxY - v * gain}
            y2={rxY - v * gain}
            stroke="var(--muted)"
            strokeDasharray="4 5"
            opacity=".52"
          />
        ))}
        <g
          transform={"translate(" + left + " 0)"}
          clipPath={"url(#" + id + ")"}
        >
          <g transform={"translate(" + -xShift + " 0)"}>{drawing}</g>
        </g>
        <g className="grid">
          <text x={0} y={height - 4}>
            {t("Time", "Zeit")} ({micro ? u.shortTime : u.time})
          </text>
          {sequence(divisions + 1, (i) => i).map((i) => (
            <text
              x={left + (i * w) / divisions}
              textAnchor={i === divisions ? "end" : "middle"}
              y={height - 4}
              key={i}
            >
              {fmt(((i * n) / c.rate / divisions) * (micro ? 1000 : 1), 3)}
            </text>
          ))}
        </g>
      </svg>
    </div>
  );
}

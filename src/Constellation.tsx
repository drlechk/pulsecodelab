import { Calculation, num } from "./Calculation";
import { rateUnits } from "./rates";
import { useId, useMemo } from "react";
import {
  Crosshair,
  ChevronLeft,
  ChevronRight,
  SkipForward,
} from "lucide-react";
import { COUNT, binary, voltageRange, type IQ, type Config } from "./signal";
import { Panel, Legend, Button, useText } from "./ui";
import { teal, violet, red, amber, ticks } from "./plot";

export function Constellation({
  iq,
  c,
  axis,
  setAxis,
  k,
  seek,
  selection,
}: {
  selection?: { index: number };
  iq: IQ;
  c: Config;
  axis: string;
  setAxis: (a: string) => void;
  k: number;
  seek: (n: number) => void;
}) {
  const { t, fmt } = useText();
  const u = rateUnits(c.prefix);
  const id = useId();
  const volt = (v: number) =>
    (v < 0 ? "−" : "+") + Math.abs(v).toFixed(3).replace(".", t(".", ","));
  const { i, q } = iq;
  const range = Math.max(voltageRange(i, c, true), voltageRange(q, c, true));
  const x = (v: number) => 200 + (168 * v) / range;
  const y = (v: number) => 200 - (168 * v) / range;
  const err = (j: number) => iq.words[j] !== iq.received[j];
  const levels = i.labels.map((_, j) => -1 + j * iq.spacing);
  // Hold the chosen observation while live noise advances in the background.
  const pinned = useMemo(() => iq, [c, k, selection]);
  const series = [pinned.i, pinned.q];
  function nextError() {
    for (let n = 1; n <= COUNT; n++)
      if (err((k + n) % COUNT)) {
        seek((k + n) % COUNT);
        break;
      }
  }
  return (
    <Panel
      wide
      title={
        t("I/Q constellation", "I/Q-Konstellation") + " · " + c.m ** 2 + "-QAM"
      }
      icon={Crosshair}
      help={t(
        "Each symbol carries two independent amplitudes. The first half of each word selects I and the second selects Q. Each axis is sliced separately at the dashed thresholds. Select a dot to inspect the nearest received sample. B is the one-sided cutoff per branch. The corresponding passband width is 2B.",
        "Jedes Symbol hat zwei Amplituden. Die erste Worthälfte bestimmt I, die zweite Q. Die gestrichelten Schwellen trennen die Pegel beider Achsen. Klicke ins Diagramm, um den nächsten Empfangspunkt zu untersuchen. B ist die einseitige Grenzfrequenz je Zweig. Das zugehörige Bandpassband ist 2B breit.",
      )}
    >
      <div className="iqGrid">
        <svg
          className="iq"
          viewBox="0 0 400 400"
          role="img"
          aria-label={t("QAM scatter plot", "QAM-Streudiagramm")}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - rect.left) * 400) / rect.width,
              py = ((e.clientY - rect.top) * 400) / rect.height;
            let best = Infinity,
              index = 0;
            i.samples.forEach((v, j) => {
              const d = (px - x(v)) ** 2 + (py - y(q.samples[j])) ** 2;
              if (d < best) {
                best = d;
                index = j;
              }
            });
            seek(index);
          }}
        >
          <defs>
            <clipPath id={id}>
              <rect x="29" y="29" width="342" height="342" />
            </clipPath>
          </defs>
          <g className="grid">
            {ticks(-range, range, 6).map((v, j) => (
              <g key={j}>
                <line x1="32" x2="368" y1={y(v)} y2={y(v)} />
                <line y1="32" y2="368" x1={x(v)} x2={x(v)} />
                <text x="25" y={y(v) + 4} textAnchor="end">
                  {fmt(v, 1)}
                </text>
                <text x={x(v)} y="385" textAnchor="middle">
                  {fmt(v, 1)}
                </text>
              </g>
            ))}
          </g>
          <path
            d="M32 200H377l-6 -4m6 4l-6 4M200 368V23l-4 6m4 -6l4 6"
            fill="none"
            stroke="var(--muted)"
            strokeWidth="1.5"
          />
          <g fill="var(--text)" fontSize="13" fontWeight="650">
            <text x="386" y="204">
              I
            </text>
            <text x="194" y="15">
              Q
            </text>
          </g>
          <g clipPath={"url(#" + id + ")"}>
            {i.thresholds.map((v, j) => (
              <path
                key={j}
                d={"M32 " + y(v) + "H368M" + x(v) + " 32V368"}
                stroke={amber}
                strokeWidth="1.1"
                strokeDasharray="4 4"
                opacity=".8"
              />
            ))}
            {i.samples.map((v, j) => (
              <circle
                key={j}
                cx={x(v)}
                cy={y(q.samples[j])}
                r={err(j) ? 2.7 : 2.2}
                fill={err(j) ? red : teal}
                opacity={err(j) ? 0.85 : 0.55}
              />
            ))}
            {levels.flatMap((u, a) =>
              levels.map((v, b) => (
                <g key={a + "," + b}>
                  <rect
                    x={x(u) - 4}
                    y={y(v) - 4}
                    width={8}
                    height={8}
                    fill="var(--panel)"
                    stroke={violet}
                    strokeWidth={2}
                  />
                  {c.m <= 4 && range <= 2 && (
                    <text
                      x={x(u)}
                      y={y(v) - 10}
                      fontFamily="Mono"
                      fontSize="10"
                      textAnchor="middle"
                      fill={violet}
                      stroke="var(--panel)"
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      {binary(i.labels[a] * c.m + q.labels[b], iq.bits)}
                    </text>
                  )}
                </g>
              )),
            )}
            <line
              x1={x(i.levels[k])}
              y1={y(q.levels[k])}
              x2={x(pinned.i.samples[k])}
              y2={y(pinned.q.samples[k])}
              stroke="var(--text)"
              strokeWidth={1.6}
            />
            <circle
              cx={x(pinned.i.samples[k])}
              cy={y(pinned.q.samples[k])}
              r={6}
              stroke="var(--text)"
              strokeWidth={1.8}
              fill={pinned.words[k] !== pinned.received[k] ? red : teal}
            />
          </g>
        </svg>
        <div className="iqInfo">
          <Legend
            items={[
              [violet, t("Ideal TX", "Sollpunkt")],
              [teal, t("Received", "Empfangen"), true],
              [red, t("Error", "Fehler"), true],
              [amber, t("Thresholds", "Schwellen")],
            ]}
          />
          <p>
            {t(
              "Select a point to pin its values during playback.",
              "Wähle einen Punkt, um seine Werte während der Wiedergabe festzuhalten.",
            )}
          </p>
          <div className="row">
            <Button
              label={t("Previous point", "Vorheriger Punkt")}
              icon={ChevronLeft}
              action={() => seek((k + COUNT - 1) % COUNT)}
            />
            <b>
              {t("Pinned", "Fixiert")} #{k + 1}
            </b>
            <Button
              label={t("Next point", "Nächster Punkt")}
              icon={ChevronRight}
              action={() => seek((k + 1) % COUNT)}
            />
            {
              <button
                className="jump"
                disabled={!iq.errors}
                onClick={nextError}
              >
                <SkipForward size={14} />
                {t("Next symbol error", "Nächster Symbolfehler")}
              </button>
            }
          </div>
          <table>
            <thead>
              <tr>
                <th></th>
                <th>{t("Input", "Eingang")}</th>
                <th>{t("Received", "Empfang")}</th>
                <th>{t("Output", "Ausgang")}</th>
              </tr>
            </thead>
            <tbody>
              {series.map((s, j) => (
                <tr key={j}>
                  <th>{j ? "Q" : "I"}</th>
                  <td>{volt(s.levels[k])} V</td>
                  <td>{volt(s.samples[k])} V</td>
                  <td className={s.words[k] !== s.received[k] ? "wrong" : ""}>
                    {binary(s.received[k], s.bits)}
                  </td>
                </tr>
              ))}
              <tr>
                <th>Bit</th>
                <td>{binary(iq.words[k], iq.bits)}</td>
                <td>→</td>
                <td
                  className={
                    pinned.words[k] !== pinned.received[k] ? "wrong" : ""
                  }
                >
                  {binary(pinned.received[k], iq.bits)}
                </td>
              </tr>
            </tbody>
          </table>
          <Calculation
            formula="M=L^2"
            substitution={String.raw`${c.m}^2`}
            value={c.m ** 2}
            unit={t("points", "Punkte")}
          />
          <Calculation
            formula={String.raw`b=\log_2 M`}
            substitution={String.raw`\log_2 ${c.m ** 2}`}
            value={iq.bits}
            unit={t("bit/symbol", "Bit/Symbol")}
          />
          <Calculation
            formula={String.raw`B_{\mathrm{RF}}=2B`}
            substitution={String.raw`2\cdot ${num(c.band)}`}
            value={2 * c.band}
            unit={u.hz}
          />
          <div className="axisPicker">
            {t("Waveform and eye", "Signalverlauf und Auge")}
            {["I", "Q"].map((a) => (
              <button
                aria-pressed={a === axis}
                key={a}
                onClick={() => setAxis(a)}
              >
                {a}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Panel>
  );
}

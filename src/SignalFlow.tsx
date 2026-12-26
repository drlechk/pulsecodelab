import { memo, type ReactNode } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Workflow } from "lucide-react";
import { Calculation, MathText } from "./Calculation";
import { Button, Panel, useText } from "./ui";
import {
  at,
  binary,
  sequence,
  SPS,
  type Code,
  type Config,
  type Signal,
} from "./signal";
import { rateUnits } from "./rates";

const slots = 6,
  selected = 2,
  dx = 44;
const tex = String.raw;
type Props = {
  c: Config;
  code?: Code;
  axis?: string;
  k?: number;
  step?: (to: number) => void;
} & ({ z: Signal; pulse?: never } | { z?: never; pulse: number[] });

// All three traces use the same symbol boundaries. With no data block, use
// the isolated −1 and +1 pair from the pulse-shaping experiment.
export const SignalFlow = memo(function SignalFlow({
  c,
  pulse,
  axis,
  code,
  z,
  k = 0,
  step,
}: Props) {
  const { t, fmt } = useText();
  const u = rateUnits(c.prefix);
  const index = (i: number) => k + i - selected;
  const words = Array.from({ length: slots }, (_, i) => {
    const j = index(i);
    if (!z) return j === 0 || j === 1 ? String(j) : "";
    return binary(at(z.words, j), z.bits);
  });
  const weights = words.map((word, i) => {
    if (!word) return [];
    const j = index(i);
    if (z && code) return [-1, 1].map((s) => at(z.tx, j * SPS + (s * SPS) / 4));
    return [z ? at(z.levels, j) : 2 * j - 1];
  });
  const output = sequence(slots * SPS + 1, (i) => {
    const n = i - (selected + 0.5) * SPS;
    return z ? at(z.tx, k * SPS + n) : at(pulse, n - SPS) - at(pulse, n);
  });
  const peak = Math.max(1, ...output.map(Math.abs));
  const rect = code || c.pulse === "rect" || c.pulse === "rz";
  const path = output
    .map((v, i) => {
      const x = ((i * dx) / SPS).toFixed(2),
        y = (57 - (29 * v) / peak).toFixed(2);
      return i === 0 ? "M0 " + y : rect ? "H" + x + "V" + y : "L" + x + " " + y;
    })
    .join("");
  const shape = code
    ? t("Rectangle · T/2", "Rechteck · T/2")
    : {
        sinc: "Sinc",
        rc: "RC · α = " + fmt(c.alpha),
        rect: t("Rectangle · T", "Rechteck · T"),
        rz: t("Rectangle · T/2", "Rechteck · T/2"),
      }[c.pulse];
  const stage = (
    label: string,
    operation: string,
    content: ReactNode,
    caption: ReactNode,
  ) => (
    <div className="flowStage">
      <div className="flowTitle">
        <b>{label}</b>
        <span>{operation}</span>
      </div>
      <svg viewBox="0 0 264 100" role="img" aria-label={label}>
        <rect
          x={selected * dx}
          width={dx}
          height="98"
          rx="4"
          fill="var(--accent)"
          opacity=".11"
        />
        {words.map((_, i) => (
          <line
            key={i}
            x1={i * dx}
            x2={i * dx}
            y1="21"
            y2="94"
            stroke="var(--line)"
          />
        ))}
        {content}
      </svg>
      <div>{caption}</div>
    </div>
  );
  const weight = weights[selected][0];
  const levelIndex = z ? z.labels.indexOf(z.words[k]) : 0;
  return (
    <Panel
      wide
      title={
        t("Signal flow graph", "Signalflussgraph") + (axis ? " · " + axis : "")
      }
      icon={Workflow}
      help={t(
        "Read from left to right. Each column spans T. The highlighted word is the selected symbol. Arrows represent impulse weights, not finite pulse heights. The last trace is the actual waveform before the channel.",
        "Jede Spalte dauert T. Das markierte Wort gehört zum gewählten Symbol. Die Pfeile zeigen die Gewichte idealer Impulse. Die letzte Kurve zeigt das tatsächliche Sendesignal vor dem Kanal.",
      )}
      extra={
        step && (
          <div className="navBits">
            <Button
              label={t("Previous codeword", "Vorheriges Codewort")}
              icon={ChevronLeft}
              action={() => step(k - 1)}
            />
            <b>#{k + 1}</b>
            <Button
              label={t("Next codeword", "Nächstes Codewort")}
              icon={ChevronRight}
              action={() => step(k + 1)}
            />
          </div>
        )
      }
    >
      <div className="flowStages">
        {stage(
          t("Bit stream", "Codezug"),
          (z?.bits ?? 1) + " " + t("bit/word", "Bit/Wort"),
          <>
            {words.map((word, i) =>
              !word ? null : (
                <g key={i} transform={`translate(${i * dx} 0)`}>
                  <text x={dx / 2} y="14">
                    {word}
                  </text>
                  <path
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2"
                    d={
                      "M0 " +
                      ((words[i - 1]?.at(-1) ?? word[0]) === "1" ? 30 : 83) +
                      [...word]
                        .map(
                          (bit, j) =>
                            "V" +
                            (bit === "1" ? 30 : 83) +
                            "H" +
                            ((j + 1) * dx) / word.length,
                        )
                        .join("")
                    }
                  />
                </g>
              ),
            )}
          </>,
          t("Word", "Wort") +
            " " +
            words[selected] +
            " · T = " +
            fmt(1000 / c.rate, 3) +
            " " +
            u.shortTime,
        )}
        <ArrowRight />
        {stage(
          t("Impulse train", "Impulszug"),
          code ??
            (c.m > 2 && c.gray ? "Gray" : t("Binary", "Binär")) +
              " · " +
              c.m +
              "-PAM",
          <>
            <path d="M0 57H264" stroke="var(--muted)" />
            {weights.map((row, i) => (
              <g key={i}>
                <text x={(i + 0.5) * dx} y="14">
                  {row.map((v) => fmt(v, 2)).join("/")}
                </text>
                {row.map((v, j) => {
                  const x = (i + (j + 0.5) / row.length) * dx,
                    y = 57 - 31 * v;
                  return (
                    <g
                      key={j}
                      stroke="var(--teal)"
                      fill="var(--teal)"
                      strokeWidth="2"
                    >
                      <path d={`M${x} 57V${y}`} />
                      {v === 0 ? (
                        <circle cx={x} cy={y} r="1.5" />
                      ) : (
                        <path
                          fill="none"
                          d={`M${x - 3} ${y + Math.sign(v) * 4}L${x} ${y}l3 ${Math.sign(v) * 4}`}
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            ))}
          </>,
          <MathText
            tex={
              code
                ? tex`d(t)=\sum_j a_j\,\delta(t-t_j)`
                : tex`d(t)=\sum_k a_k\,\delta(t-kT)`
            }
          />,
        )}
        <ArrowRight />
        {stage(
          t("TX waveform", "Sendeimpulszug"),
          shape,
          <>
            <path d="M0 57H264" stroke="var(--muted)" />
            <text x="132" y="14">
              ±{fmt(peak, 2)} V
            </text>
            <path
              d={path}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </>,
          <MathText
            tex={
              code
                ? tex`x(t)=\sum_j a_j\,p(t-t_j)`
                : tex`x(t)=\sum_k a_k\,p(t-kT)`
            }
          />,
        )}
      </div>
      {code ? (
        <p>
          {t(
            "Apply the line code to each bit. Place an impulse at the center of each half-bit, then hold each weight for T/2.",
            "Wende den Leitungscode auf jedes Bit an. Setze in die Mitte jeder Bithälfte einen Impuls und halte dessen Gewicht für T/2.",
          )}{" "}
          {words[selected]} → ({weights[selected].join(", ")}) V
        </p>
      ) : (
        <>
          <p>
            {t(
              "Look up the word’s level index i, starting at 0. At each clock tick kT, weight one impulse by the level. The pulse shaper replaces each impulse with a scaled copy of p(t) and sums the copies.",
              "Bestimme den Pegelindex i des Wortes, beginnend bei 0. Gewichte zu jedem Taktzeitpunkt kT einen Impuls mit diesem Pegel. Der Pulsformer ersetzt jeden Impuls durch eine entsprechend skalierte Kopie von p(t) und addiert die Kopien.",
            )}{" "}
            {words[selected]} → i = {levelIndex}
          </p>
          <Calculation
            formula={axis ? "a_k=-1+2i/(L-1)" : "a_k=-1+2i/(M-1)"}
            substitution={tex`-1+2\cdot ${levelIndex}/(${c.m}-1)`}
            value={weight}
            unit="V"
          />
        </>
      )}
    </Panel>
  );
});

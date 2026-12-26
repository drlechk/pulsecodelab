import { Calculation, num } from "./Calculation";
import { capacityCalculation, sqnrCalculation } from "./Metrics";
import { rateUnits, type Prefix } from "./rates";
import { Capture } from "./Capture";
import {
  Activity,
  ChartSpline,
  AudioLines,
  ChartNoAxesColumn,
  TriangleAlert,
  CircleCheck,
  Info,
} from "lucide-react";
import {
  SPS,
  sequence,
  clamp,
  type pcm,
  type Config,
  type Stats,
  type PCM,
  type Code,
  binary,
} from "./signal";
import { Plot, Trace, ticks, violet, teal, amber, red } from "./plot";
import { Legend, Panel, useText } from "./ui";

const tex = String.raw;

export function Capacity({
  z,
  c,
  line,
}: {
  z: Stats;
  c: Config;
  line: boolean;
}) {
  const { t, fmt } = useText();
  const u = rateUnits(c.prefix);
  const bandwidth = c.qam ? 2 * c.band : c.band;
  const db = 10 * Math.log10(z.ratio);
  const xmin = Number.isFinite(db)
    ? Math.min(-10, 10 * Math.floor(db / 10))
    : -10;
  const xmax = Number.isFinite(db) ? Math.max(40, 10 * Math.ceil(db / 10)) : 40;
  const rate = c.rate * z.bits;
  const ymax =
    Math.ceil(
      Math.max(bandwidth * Math.ceil(Math.log2(1 + 10 ** (xmax / 10))), rate) /
        10,
    ) * 10;
  const idealPower = ((c.m ** 2 - 1) * z.spacing ** 2) / 12;
  const maxLevels = Math.floor(Math.sqrt(1 + idealPower / z.N) + 1e-10);
  return (
    <Panel
      title={t("Channel capacity", "Kanalkapazität")}
      icon={ChartSpline}
      help={t(
        "Shannon’s bound for an ideal AWGN channel at the same in-band power ratio. It applies to long coded messages. Limited noise has a separate level-spacing criterion.",
        "Shannon-Grenze für einen idealen AWGN-Kanal bei gleichem Leistungsverhältnis im Band. Sie gilt für lange codierte Nachrichten. Für begrenztes Rauschen gilt ein eigenes Kriterium für den Pegelabstand.",
      )}
    >
      <Legend
        items={[
          [violet, c.qam ? "C = 2B log₂(1 + S/N)" : "C = B log₂(1 + S/N)"],
          [amber, t("Bit rate", "Bitrate")],
        ]}
      />
      <Plot
        label="Shannon"
        xRange={[xmin, xmax]}
        yRange={[0, ymax]}
        xticks={ticks(xmin, xmax, 5)}
        yticks={ticks(0, ymax, 4)}
        xlabel="S/N (dB)"
        ylabel={u.bps}
        probe={(v) =>
          fmt(v) +
          " dB · " +
          fmt(bandwidth * Math.log2(1 + 10 ** (v / 10))) +
          " " +
          u.bps
        }
      >
        {(s) => (
          <>
            <Trace
              data={ticks(xmin, xmax, 100).map(
                (v) => bandwidth * Math.log2(1 + 10 ** (v / 10)),
              )}
              color={violet}
              s={s}
              start={xmin}
              step={(xmax - xmin) / 100}
              fill={0}
              weight={2.5}
            />
            <line
              x1={s.left}
              x2={s.left + s.w}
              y1={s.y(rate)}
              y2={s.y(rate)}
              stroke={amber}
              strokeWidth={2}
              strokeDasharray="5 4"
            />
            {Number.isFinite(db) && (
              <circle
                cx={s.x(db)}
                cy={s.y(z.capacity)}
                r={5}
                fill={violet}
                stroke="var(--panel)"
                strokeWidth={2}
              />
            )}
          </>
        )}
      </Plot>
      <p>
        {t("AWGN reference", "AWGN-Referenz")} ·{" "}
        {c.qam
          ? t("total I/Q powers", "Gesamtleistungen von I und Q")
          : t("in-band powers", "Leistungen im Band")}
      </p>
      <Calculation
        formula={
          c.qam
            ? tex`S=\tfrac{\sum (I_n^2+Q_n^2)}{K}`
            : tex`S=\tfrac{\sum s_n^2}{K}`
        }
        substitution={tex`\dfrac{${num(z.S * z.words.length * SPS)}}{${z.words.length * SPS}}`}
        value={z.S}
        decimals={5}
        unit="V²"
      />
      {c.noise === "gauss" && (
        <Calculation
          formula={tex`N=S\cdot 10^{-\mathrm{SNR}_{\mathrm{dB}}/10}`}
          substitution={tex`${num(z.S)}\cdot 10^{${-c.snr}/10}`}
          value={z.N}
          decimals={6}
          unit="V²"
        />
      )}
      {c.noise === "uniform" && (
        <Calculation
          formula={tex`N=${c.qam ? "2" : ""}\vartheta_{\max}^2/3`}
          substitution={tex`${c.qam ? "2\\cdot " : ""}${num(c.limit)}^2/3`}
          value={z.N}
          decimals={6}
          unit="V²"
        />
      )}
      {c.noise === "white" && (
        <Calculation
          formula={tex`N=${c.qam ? "2" : ""}B_{\mathrm{kHz}}\cdot 10^{D_{\mathrm{dB}}/10}`}
          substitution={tex`${c.qam ? "2\\cdot " : ""}${num(c.band)}${c.prefix === "M" ? "\\cdot 1000" : ""}\cdot 10^{${-c.snr}/10}`}
          value={z.N}
          decimals={6}
          unit="V²"
        />
      )}
      {c.noise === "off" && <p>{t("No noise", "Rauschfrei")} · N = 0 V²</p>}
      {z.N > 0 ? (
        <Calculation
          formula="S/N"
          substitution={tex`\dfrac{${num(z.S)}}{${num(z.N)}}`}
          value={z.ratio}
          decimals={4}
        />
      ) : (
        <p>
          {Number.isNaN(z.ratio)
            ? t(
                "No signal or noise power remains. S/N and C are indeterminate.",
                "Nutz- und Rauschleistung sind null. S/N und C sind unbestimmt.",
              )
            : t(
                "For S > 0 and N → 0, S/N → ∞. The ideal AWGN bound has no finite limit.",
                "Für S > 0 und N → 0 gilt S/N → ∞. Die ideale AWGN-Grenze wächst unbegrenzt.",
              )}
        </p>
      )}
      <Calculation {...capacityCalculation(c, z)} />
      {!c.qam && !line && c.noise === "uniform" && (
        <>
          <p>
            {t(
              "Ideal equiprobable levels",
              "Ideale gleichwahrscheinliche Pegel",
            )}
          </p>
          <Calculation
            formula="S_0=(M^2-1)a^2/12"
            substitution={tex`(${c.m}^2-1)\cdot ${num(z.spacing)}^2/12`}
            value={idealPower}
            unit="V²"
          />
          <Calculation
            formula={tex`M_{\max}=\lfloor\sqrt{1+S_0/N}\rfloor`}
            substitution={
              z.N
                ? tex`\lfloor\sqrt{1+\dfrac{${num(idealPower)}}{${num(z.N)}}}\rfloor`
                : tex`\infty`
            }
            value={maxLevels}
          />
        </>
      )}
    </Panel>
  );
}

export function Status({ z, c, code }: { z: Stats; c: Config; code?: Code }) {
  const { t, de } = useText();
  const limited = c.rate > 2 * c.band;
  const over = c.noise !== "uniform" && c.rate * z.bits > z.capacity;
  const noisy = !code && c.noise === "uniform" && c.limit > z.spacing / 2;
  const clipped =
    !code && c.pulse === "rc" && c.rate * (1 + c.alpha) > 2 * c.band;
  const warn = limited || over || noisy || clipped || z.errors > 0;
  const msg = limited
    ? t(
        "Symbol rate exceeds 2B. The channel cannot preserve every sequence.",
        "Die Symbolrate übersteigt 2B. Der Kanal kann nicht jede Folge erhalten.",
      )
    : over
      ? t(
          "The bit rate exceeds the AWGN capacity.",
          "Die Bitrate übersteigt die AWGN-Kapazität.",
        )
      : noisy
        ? t(
            "Noise exceeds half the level spacing. Decision regions overlap.",
            "Das Rauschen überschreitet den halben Pegelabstand. Empfangsbereiche überlappen sich.",
          )
        : clipped
          ? t(
              "The channel cuts the raised cosine spectrum.",
              "Der Kanal beschneidet das Kosinus-Rolloff-Spektrum.",
            )
          : z.errors
            ? t(
                "Decision errors in this block",
                "Entscheidungsfehler in diesem Block",
              )
            : t("Error-free block", "Fehlerfreier Block");
  return (
    <div className={"status " + (warn ? "warning" : "")}>
      {warn ? <TriangleAlert size={17} /> : <CircleCheck size={17} />}
      <b>{msg}</b>
      <span>
        {z.errors} / {z.words.length * z.bits} {t("bit errors", "Bitfehler")}
      </span>
      <Capture title={t("Channel status", "Kanalstatus")} de={de} />
    </div>
  );
}

export function PcmPlots({
  prefix,
  p,
  z,
  point,
}: {
  prefix: Prefix;
  point: number;
  p: PCM;
  z: ReturnType<typeof pcm>;
}) {
  const { fmt, t } = useText();
  const u = rateUnits(prefix);
  const n = 20;
  const sample = Math.min(
    z.input.length - 1,
    Math.floor((point * z.link.bits) / p.depth),
  );
  const first = Math.min(z.input.length - n - 1, Math.floor(sample / n) * n);
  const wordStart = Math.min(z.input.length - 8, Math.floor(sample / 8) * 8);
  const end = first + n;
  const alias = p.frequency >= p.fs / 2;
  const xmax = 2 * p.fs + p.frequency;
  const idx = sequence(n + 1, (i) => i + first);
  return (
    <>
      <Panel
        icon={Activity}
        title={t("PCM input and output", "PCM-Eingang und -Ausgang")}
        wide
        help={t(
          "The sinusoid is clipped at ±1 V, compressed and quantized. Its binary words pass through the PAM link. The receiver expands each decoded word and holds it for one sampling interval.",
          "Der Sinus wird auf ±1 V begrenzt, komprimiert und quantisiert. Die Binärwörter durchlaufen die PAM-Strecke. Der Empfänger expandiert jedes decodierte Wort und hält es ein Abtastintervall lang.",
        )}
      >
        <Legend
          items={[
            [violet, t("Analog input", "Analoger Eingang")],
            [teal, t("Decoded output", "Decodierter Ausgang")],
            [amber, t("Quantized", "Quantisiert"), true],
          ]}
        />
        <Plot
          label="PCM"
          kind="pulse"
          xRange={[first / p.fs, end / p.fs]}
          yRange={[-1.6, 1.6]}
          xticks={ticks(first / p.fs, end / p.fs, 10)}
          yticks={ticks(-1.5, 1.5, 6)}
          xlabel={t("Time", "Zeit") + " (" + u.time + ")"}
          ylabel="V"
          probe={(v) => {
            const i = Math.round(v * p.fs);
            return (
              binary(z.indices[i], p.depth) +
              " · " +
              fmt(z.quantized[i], 3) +
              " V"
            );
          }}
        >
          {(s) => (
            <>
              <line
                x1={s.x(sample / p.fs)}
                x2={s.x(sample / p.fs)}
                y1={s.top}
                y2={s.top + s.h}
                stroke={amber}
                strokeDasharray="4 4"
              />
              <Trace
                s={s}
                data={ticks(first, end, 1280).map(z.tone)}
                start={first / p.fs}
                step={n / 1280 / p.fs}
                color={violet}
                weight={2.5}
              />
              <path
                d={
                  "M" +
                  s.x(first / p.fs) +
                  " " +
                  s.y(z.output[first]) +
                  idx
                    .map(
                      (i) => "V" + s.y(z.output[i]) + "H" + s.x((i + 1) / p.fs),
                    )
                    .join("")
                }
                fill="none"
                stroke={teal}
                strokeWidth="2"
              />
              {idx.map((i) => (
                <circle
                  key={i}
                  cx={s.x(i / p.fs)}
                  cy={s.y(z.quantized[i])}
                  r={4}
                  fill={z.output[i] === z.quantized[i] ? amber : red}
                />
              ))}
            </>
          )}
        </Plot>
        <div className="pcmWords">
          {[z.indices, z.recovered].map((row, r) => (
            <div key={r}>
              <b>
                {r ? t("RX words", "RX-Wörter") : t("TX words", "TX-Wörter")}
              </b>
              {row.slice(wordStart, wordStart + 8).map((w, j) => (
                <span
                  key={j}
                  data-active={j + wordStart === sample}
                  className={w !== z.indices[j + wordStart] ? "wrong" : ""}
                >
                  {binary(w, p.depth)}
                </span>
              ))}
            </div>
          ))}
        </div>
        <Calculation
          formula={tex`T_s=1/f_s`}
          substitution={tex`1/(${p.fs}\,\mathrm{${u.hz}})`}
          value={1000 / p.fs}
          unit={u.shortTime}
        />
        <Calculation
          formula={tex`B_{\min}=r/2`}
          substitution={tex`${num((p.fs * p.depth) / z.link.bits)}/2`}
          value={(p.fs * p.depth) / z.link.bits / 2}
          unit={u.hz}
        />
      </Panel>
      <Panel
        title={t("Quantization error", "Quantisierungsfehler")}
        icon={AudioLines}
        help={t(
          "Quantized value minus source value, before transmission. SQNR uses the mean square of this error, including clipping.",
          "Quantisierter Wert minus Eingangswert vor der Übertragung. Der SQNR verwendet das mittlere Fehlerquadrat inklusive Übersteuerung.",
        )}
      >
        <ErrorPlot data={z.error.slice(0, 48)} />
        <Calculation
          formula="L=2^b"
          substitution={tex`2^{${p.depth}}`}
          value={2 ** p.depth}
          unit={t("levels", "Stufen")}
        />
        <Calculation
          formula={tex`\Delta=2/L`}
          substitution={tex`2/${2 ** p.depth}`}
          value={2 / 2 ** p.depth}
          decimals={7}
          unit={p.law === "linear" ? "V" : t("(compressed)", "(komprimiert)")}
        />
        <Calculation
          formula={tex`e[${sample}]=\hat x[${sample}]-x[${sample}]`}
          substitution={tex`${num(z.quantized[sample])}-(${num(z.input[sample])})`}
          value={z.error[sample]}
          decimals={5}
          unit="V"
        />
        <Calculation {...sqnrCalculation(z)} />
      </Panel>
      <Panel
        title={t("Sampling spectrum", "Abtastspektrum")}
        icon={ChartNoAxesColumn}
        help={t(
          "Ideal line locations of a sampled sinusoid, before quantization. Images lie at k fₛ ± f₀. Below twice the source frequency, a replica folds into the baseband.",
          "Ideale Spektrallinien eines abgetasteten Sinus vor der Quantisierung. Kopien liegen bei k fₛ ± f₀. Unterhalb der doppelten Quellfrequenz fällt eine Kopie ins Basisband.",
        )}
      >
        <Plot
          label="fₛ"
          xRange={[-xmax, xmax]}
          yRange={[0, 1.2]}
          xticks={ticks(-2 * p.fs, 2 * p.fs, 4)}
          yticks={[0, 1]}
          xlabel={t("Frequency", "Frequenz") + " (" + u.hz + ")"}
          ylabel="rel."
        >
          {(s) => (
            <>
              <rect
                x={s.x(-p.fs / 2)}
                y={s.top}
                width={s.x(p.fs / 2) - s.x(-p.fs / 2)}
                height={s.h}
                fill={teal}
                opacity=".12"
              />
              {ticks(-6, 6, 12).flatMap((k) =>
                [-1, 1].map((j) => {
                  const f = k * p.fs + j * p.frequency,
                    color =
                      k === 0 ? violet : Math.abs(f) <= p.fs / 2 ? red : amber;
                  return (
                    <g key={k + "," + j}>
                      <line
                        stroke={color}
                        strokeWidth={2}
                        x1={s.x(f)}
                        x2={s.x(f)}
                        y1={s.y(0)}
                        y2={s.y(1)}
                      />
                      <circle cx={s.x(f)} cy={s.y(1)} r={4} fill={color} />
                    </g>
                  );
                }),
              )}
            </>
          )}
        </Plot>
        <p>
          {alias
            ? t("Aliasing or Nyquist boundary", "Aliasing oder Nyquist-Grenze")
            : t("Baseband", "Basisband")}
        </p>
        <Calculation
          formula={tex`f_{\mathrm{N}}=f_s/2`}
          substitution={tex`${p.fs}/2`}
          value={p.fs / 2}
          unit={u.hz}
        />
        <Calculation
          formula={tex`k=\mathrm{round}(f_0/f_s)`}
          substitution={tex`\mathrm{round}(${p.frequency}/${p.fs})`}
          value={Math.round(p.frequency / p.fs)}
        />
        <Calculation
          formula={tex`f_{\mathrm{alias}}=|f_0-k f_s|`}
          substitution={tex`|${p.frequency}-${Math.round(p.frequency / p.fs)}\cdot ${p.fs}|`}
          value={z.alias}
          unit={u.hz}
        />
      </Panel>
    </>
  );
}
function ErrorPlot({ data }: { data: number[] }) {
  const range = Math.max(
    0.001,
    Math.ceil(Math.max(...data.map(Math.abs)) * 1000) / 1000,
  );
  return (
    <Plot
      label="e[n]"
      xRange={[0, data.length]}
      yRange={[-range, range]}
      xticks={ticks(0, data.length, 6)}
      yticks={[-range, 0, range]}
      xlabel="n"
      ylabel="V"
    >
      {(s) => (
        <>
          {data.map((v, i) => (
            <line
              key={i}
              x1={s.x(i)}
              x2={s.x(i)}
              y1={s.y(0)}
              y2={s.y(clamp(v, -range, range))}
              stroke={violet}
              strokeWidth={3}
            />
          ))}
        </>
      )}
    </Plot>
  );
}
export function CodeNote({ code }: { code: Code }) {
  const { t, de } = useText();
  const descriptions = {
    "NRZ-L": t(
      "0 is −1 V and 1 is +1 V for the whole bit.",
      "0 entspricht −1 V und 1 entspricht +1 V für die gesamte Bitdauer.",
    ),
    "NRZ-I": t(
      "A one flips the level at the start of the bit. A zero holds it.",
      "Bei einer Eins wechselt der Pegel am Bitanfang. Bei einer Null bleibt er gleich.",
    ),
    "Unipolar NRZ": t(
      "Use 0 V for zero and +1 V for one. The threshold is 0.5 V.",
      "Eine Null wird mit 0 V und eine Eins mit +1 V gesendet. Die Schwelle liegt bei 0,5 V.",
    ),
    "Polar RZ": t(
      "A bipolar pulse returns to zero halfway through each bit. Sample the first half.",
      "Der polare Impuls kehrt in der Bitmitte zu null zurück. Abgetastet wird die erste Hälfte.",
    ),
    AMI: t(
      "Ones alternate polarity. Zero has zero voltage. The receiver checks the magnitude.",
      "Einsen wechseln das Vorzeichen. Nullen bleiben bei 0 V. Der Empfänger prüft den Betrag.",
    ),
    Manchester: t(
      "One rises at mid-bit, zero falls. The receiver compares both halves.",
      "Eins steigt in der Bitmitte an, Null fällt ab. Der Empfänger vergleicht beide Hälften.",
    ),
    "Differential Manchester": t(
      "Always change at mid-bit. A transition at the beginning means zero.",
      "In der Bitmitte wechselt der Pegel immer. Ein Wechsel zu Beginn bedeutet Null.",
    ),
    Miller: t(
      "Ones toggle at mid-bit. Consecutive zeros toggle at their boundary.",
      "Bei Einsen wechselt der Pegel in der Bitmitte, bei zwei Nullen an ihrer Grenze.",
    ),
  };
  return (
    <div className="status note">
      <Info size={17} />
      {descriptions[code]}
      <Capture title={code} de={de} />
    </div>
  );
}

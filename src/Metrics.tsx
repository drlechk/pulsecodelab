import {
  Activity,
  Binary,
  ChartNoAxesColumn,
  ChartNoAxesCombined,
  ChartSpline,
  Orbit,
  ScanLine,
} from "lucide-react";
import { Calculation, num, type CalculationProps } from "./Calculation";
import { Capture } from "./Capture";
import { rateUnits } from "./rates";
import type { Config, PCM, pcm, Stats } from "./signal";
import { useText, type Icon } from "./ui";

const tex = String.raw;

export function capacityCalculation(c: Config, z: Stats): CalculationProps {
  const B = c.qam ? tex`2\cdot ${num(c.band)}` : num(c.band);
  const ratio = c.noise === "gauss" ? tex`10^{${c.snr}/10}` : num(z.ratio);
  return {
    formula: tex`C=${c.qam ? "2" : ""}B\log_2(1+S/N)`,
    substitution: Number.isNaN(z.ratio)
      ? tex`${B}\log_2(1+0/0)`
      : tex`${B}\log_2(1+${ratio})`,
    value: z.capacity,
    unit: rateUnits(c.prefix).bps,
    decimals: 2,
  };
}

export function sqnrCalculation(
  data: ReturnType<typeof pcm>,
): CalculationProps {
  return {
    formula: tex`\mathrm{SQNR}_{\mathrm{dB}}=10\log_{10}\tfrac{P_x}{P_e}`,
    substitution: tex`10\log_{10}\dfrac{${num(data.inputPower)}}{${num(data.errorPower)}}`,
    value: data.sqnr,
    unit: "dB",
    decimals: 2,
  };
}

type Metric = CalculationProps & { icon: Icon; label: string; warn?: boolean };

export function Metrics({
  c,
  z,
  pulse,
  line,
  source,
  pcmData,
}: {
  c: Config;
  z: Stats;
  pulse: boolean;
  line: boolean;
  source: PCM;
  pcmData: ReturnType<typeof pcm> | null;
}) {
  const { t, de } = useText();
  const u = rateUnits(c.prefix);
  const rate = c.rate * z.bits;
  const nyquist: Metric = {
    icon: Activity,
    label: t("Nyquist rate", "Nyquist-Rate"),
    formula: tex`r_{\max}=2B`,
    substitution: tex`2\cdot ${num(c.band)}`,
    value: 2 * c.band,
    unit: u.baud,
    warn: c.rate > 2 * c.band,
  };
  const bitRate: Metric = {
    icon: Binary,
    label: t("Bit rate", "Bitrate"),
    formula: pcmData
      ? "R_b=b f_s"
      : line
        ? tex`R_b=r\cdot 1`
        : tex`R_b=r\log_2 M`,
    substitution: pcmData
      ? tex`${source.depth}\cdot ${source.fs}`
      : line
        ? tex`${num(c.rate)}\cdot 1`
        : tex`${num(c.rate)}\cdot\log_2 ${c.qam ? c.m ** 2 : c.m}`,
    value: rate,
    unit: u.bps,
  };
  const ber: Metric = {
    icon: ScanLine,
    label: t("Bit error rate", "Bitfehlerrate"),
    formula: tex`\mathrm{BER}=N_{\mathrm{err}}/N_{\mathrm{bit}}`,
    substitution: tex`\dfrac{${z.errors}}{${z.words.length}\cdot ${z.bits}}\cdot 100\,\%`,
    value: 100 * z.ber,
    unit: "%",
    decimals: 2,
    percent: true,
    warn: z.errors > 0,
  };
  let items: Metric[];
  if (pulse) {
    items = [
      {
        icon: Activity,
        label: t("Pulse rate", "Impulsrate"),
        formula: "r=1/T",
        substitution: tex`1/(${num(1000 / c.rate)}\,\mathrm{${c.prefix === "k" ? "\\mu s" : "ns"}})`,
        value: c.rate,
        unit: u.baud,
      },
      {
        icon: Orbit,
        label: t("Period T", "Periode T"),
        formula: "T=1/r",
        substitution: tex`1/(${num(c.rate)}\,\mathrm{${u.baud}})`,
        value: 1000 / c.rate,
        unit: u.shortTime,
      },
      nyquist,
      {
        icon: ChartSpline,
        label: t("Minimum B", "Minimales B"),
        formula: tex`B_{\min}=r/2`,
        substitution: tex`${num(c.rate)}/2`,
        value: c.rate / 2,
        unit: u.hz,
      },
    ];
  } else if (pcmData) {
    items = [
      bitRate,
      {
        icon: Activity,
        label: t("Symbol rate", "Symbolrate"),
        formula: tex`r=R_b/\log_2 M`,
        substitution: tex`${num(rate)}/\log_2 ${c.m}`,
        value: c.rate,
        unit: u.baud,
      },
      {
        icon: ChartNoAxesColumn,
        label: t("Quantization SQNR", "Quantisierungs-SQNR"),
        ...sqnrCalculation(pcmData),
      },
      ber,
    ];
  } else {
    items = [
      bitRate,
      nyquist,
      {
        icon: ChartNoAxesCombined,
        label:
          c.noise === "uniform"
            ? t("AWGN capacity", "AWGN-Kapazität")
            : t("Channel capacity", "Kanalkapazität"),
        ...capacityCalculation(c, z),
        warn: rate > z.capacity && c.noise !== "uniform",
      },
      ber,
    ];
  }
  return (
    <div className="card metrics">
      {items.map(({ icon: Icon, label, warn, ...calculation }) => (
        <div key={label} className={warn ? "warn" : ""}>
          <div className="metricName">
            <Icon size={16} />
            {label}
          </div>
          <Calculation {...calculation} />
        </div>
      ))}
      <Capture de={de} title={t("Metrics", "Messwerte")} />
    </div>
  );
}

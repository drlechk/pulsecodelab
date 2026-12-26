import { Calculation, num } from "./Calculation";
import { ChevronDown } from "lucide-react";
import { useText } from "./ui";
import { bandwidths, clocks, rateUnits, type Prefix } from "./rates";
import type { Config } from "./signal";

function RateField({
  label,
  values,
  value,
  unit,
  change,
  slider = false,
  nyquist,
}: {
  label: string;
  values: number[];
  value: number;
  unit: string;
  change: (n: number, i: number) => void;
  slider?: boolean;
  nyquist?: number;
}) {
  const { t, fmt } = useText();
  const index = values.findIndex((v) => Math.abs(value - v) < 1e-8);
  const text = (n: number) => fmt(n, 3) + " " + unit;
  return (
    <div className="rateField">
      <label>
        <span>{label}</span>
        <span className="rateChoice">
          <span aria-hidden>{text(value)}</span>
          <select
            aria-label={label}
            value={values[index]}
            onChange={(e) =>
              change(Number(e.target.value), e.target.selectedIndex)
            }
          >
            {values.map((n) => (
              <option key={n} value={n}>
                {text(n)}
                {n === nyquist ? " · Nyquist" : ""}
              </option>
            ))}
          </select>
          <ChevronDown size={14} />
        </span>
      </label>
      {slider && (
        <input
          type="range"
          min={0}
          max={values.length - 1}
          value={index}
          aria-label={label + t(" slider", " einstellen")}
          aria-valuetext={text(value)}
          style={
            {
              "--fill": (index / (values.length - 1)) * 100 + "%",
            } as React.CSSProperties
          }
          onChange={(e) => change(values[+e.target.value], +e.target.value)}
        />
      )}
    </div>
  );
}

export function RateControls({
  c,
  bits,
  pcmDepth,
  bandLimit,
  requestedBand,
  setPrefix,
  setBitRate,
  setBand,
}: {
  c: Config;
  bits: number;
  pcmDepth?: number;
  bandLimit: number;
  requestedBand: number;
  setPrefix: (p: Prefix) => void;
  setBitRate: (n: number) => void;
  setBand: (n: number) => void;
}) {
  const { t, fmt } = useText();
  const u = rateUnits(c.prefix);
  const rows = clocks(bits, c.rate, pcmDepth);
  const bands = bandwidths(bandLimit, c.band, c.rate);
  return (
    <section
      className="rates"
      aria-label={t("Rates and bandwidth", "Raten und Bandbreite")}
    >
      <div
        className="rangeSwitch"
        role="group"
        aria-label={t("Rate scale", "Ratenbereich")}
      >
        {(["k", "M"] as const).map((prefix) => (
          <button
            type="button"
            key={prefix}
            aria-label={prefix === "k" ? "Kilo" : "Mega"}
            aria-pressed={prefix === c.prefix}
            onClick={() => setPrefix(prefix)}
          >
            {prefix === "k" ? "Kilo" : "Mega"}{" "}
            <span>{prefix === "k" ? "10³" : "10⁶"}</span>
          </button>
        ))}
      </div>
      <RateField
        label={t("Symbol rate", "Symbolrate")}
        values={rows.map((row) => row.rate)}
        value={c.rate}
        unit={u.baud}
        change={(_, i) => setBitRate(rows[i].bitRate)}
        slider
      />
      <RateField
        label={t("Bit rate", "Bitrate")}
        values={rows.map((row) => row.bitRate)}
        value={c.rate * bits}
        unit={u.bps}
        change={setBitRate}
      />
      <div className="rateRelation">
        <Calculation
          formula={String.raw`r=R_b/b_{\mathrm{sym}}`}
          substitution={String.raw`${num(c.rate * bits)}/${bits}`}
          value={c.rate}
          unit={u.baud}
        />
      </div>
      <RateField
        label={
          c.qam
            ? t("Bandwidth per axis", "Bandbreite je Achse")
            : t("Bandwidth", "Bandbreite")
        }
        values={bands}
        value={c.band}
        nyquist={c.rate / 2}
        unit={u.hz}
        change={setBand}
        slider
      />
      {requestedBand > bandLimit && (
        <div className="rateLimit">
          {t("Simulation limit", "Simulationsgrenze")} · B ≤ 16 × r = 16 ×{" "}
          {fmt(c.rate, 3)} = {fmt(bandLimit, 3)} {u.hz}
        </div>
      )}
    </section>
  );
}

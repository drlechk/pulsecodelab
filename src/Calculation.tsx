import { memo } from "react";
import { typeset } from "./theory";
import { useText } from "./ui";

// Round only display operands. Keep small powers visible even at high SNR.
export function num(value: number, precision = 5) {
  if (Number.isNaN(value)) return String.raw`\text{—}`;
  if (!Number.isFinite(value)) return value < 0 ? "-\\infty" : "\\infty";
  const n = Number(value.toPrecision(precision));
  if (n === 0 || (Math.abs(n) >= 0.001 && Math.abs(n) < 1e6)) return String(n);
  const [base, exponent] = n.toExponential().split("e");
  return String.raw`${base}\cdot 10^{${Number(exponent)}}`;
}

export const MathText = memo(function MathText({ tex }: { tex: string }) {
  const { de } = useText();
  const localized = de ? tex.replace(/(\d)\.(?=\d)/g, "$1{,}") : tex;
  return <span dangerouslySetInnerHTML={{ __html: typeset(localized) }} />;
});

export type CalculationProps = {
  formula: string;
  substitution: string;
  value: number;
  unit?: string;
  decimals?: number;
  percent?: boolean;
};

export function Calculation({
  formula,
  substitution,
  value,
  unit,
  decimals = 3,
  percent = false,
}: CalculationProps) {
  const { fmt, t } = useText();
  const tiny = value !== 0 && Math.abs(value) < 0.5 * 10 ** -decimals;
  const approximate =
    Number.isFinite(value) &&
    (tiny || Math.abs(Number(value.toFixed(decimals)) - value) > 1e-10);
  return (
    <div className="calculation">
      <div className="rule">
        <MathText tex={formula} />
      </div>
      <div className="substitution">
        <MathText tex={"{}=" + substitution} />
      </div>
      <div className="answer">
        {approximate ? "≈" : "="}
        <strong>
          {tiny ? (
            <MathText tex={num(value, 3)} />
          ) : percent ? (
            value.toFixed(2).replace(".", t(".", ","))
          ) : (
            fmt(value, decimals)
          )}
          {unit && !Number.isNaN(value) && (
            <>
              {" "}
              <small>{unit}</small>
            </>
          )}
        </strong>
      </div>
    </div>
  );
}

export function SnrConversion({ db }: { db: number }) {
  return (
    <Calculation
      formula={String.raw`S/N=10^{\mathrm{SNR}_{\mathrm{dB}}/10}`}
      substitution={String.raw`10^{${db}/10}`}
      value={10 ** (db / 10)}
      decimals={4}
    />
  );
}

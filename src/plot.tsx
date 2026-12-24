import {
  useId,
  useState,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { useText } from "./ui";
import { sequence } from "./signal";
export const violet = "var(--accent)",
  teal = "var(--teal)",
  amber = "var(--amber)",
  red = "var(--bad)";
export type Scale = {
  x: (n: number) => number;
  y: (n: number) => number;
  w: number;
  h: number;
  left: number;
  top: number;
};
export const ticks = (a: number, b: number, n: number) =>
  sequence(n + 1, (i) => a + ((b - a) * i) / n);
export function path(points: number[], s: Scale, start: number, step: number) {
  return points
    .map(
      (v, i) =>
        (i ? "L" : "M") +
        s.x(start + i * step).toFixed(2) +
        " " +
        s.y(v).toFixed(2),
    )
    .join("");
}
export function Trace({
  data,
  s,
  start,
  step,
  color,
  weight = 2,
  opacity = 1,
  fill,
  dash,
}: {
  data: number[];
  s: Scale;
  start: number;
  step: number;
  color: string;
  weight?: number;
  opacity?: number;
  fill?: number;
  dash?: string;
}) {
  const d = path(data, s, start, step);
  const id = useId();
  return (
    <g opacity={opacity}>
      {fill !== undefined && (
        <>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor={color} stopOpacity=".33" />
            <stop offset="1" stopColor={color} stopOpacity=".04" />
          </linearGradient>
          <path
            d={d + "V" + s.y(fill) + "H" + s.x(start) + "Z"}
            fill={"url(#" + id + ")"}
          />
        </>
      )}
      <path
        d={d}
        stroke={color}
        strokeWidth={weight}
        strokeDasharray={dash}
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}
export function Plot({
  xRange,
  yRange,
  xticks,
  yticks,
  children,
  xlabel,
  ylabel,
  probe,
  label,
  kind = "",
  pick,
}: {
  xRange: [number, number];
  yRange: [number, number];
  xticks: number[];
  yticks: number[];
  children: (s: Scale) => ReactNode;
  xlabel: string;
  ylabel: string;
  label: string;
  probe?: (x: number) => string;
  pick?: (x: number) => void;
  kind?: string;
}) {
  const el = useRef<HTMLDivElement>(null),
    id = useId();
  const [size, setSize] = useState([510, 240]);
  const [cursor, setCursor] = useState<number>();
  const { fmt } = useText();
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) =>
      setSize([e.contentRect.width, e.contentRect.height]),
    );
    observer.observe(el.current!);
    return () => observer.disconnect();
  }, []);
  const [width, height] = size;
  const left = 48,
    top = 21,
    w = Math.max(1, width - left - 19),
    h = Math.max(1, height - top - 46);
  const x = (v: number) =>
    left + (w * (v - xRange[0])) / (xRange[1] - xRange[0]);
  const y = (v: number) =>
    top + (h * (yRange[1] - v)) / (yRange[1] - yRange[0]);
  const s = { x, y, w, h, top, left };
  const pos =
    cursor === undefined
      ? undefined
      : xRange[0] + ((cursor - left) / w) * (xRange[1] - xRange[0]);
  return (
    <div
      className={"plot " + kind}
      ref={el}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = e.clientX - rect.left - left,
          py = e.clientY - rect.top - top;
        if (px >= 0 && px <= w && py >= 0 && py <= h)
          pick?.(xRange[0] + (px / w) * (xRange[1] - xRange[0]));
      }}
      onPointerMove={(e) => {
        const p = e.clientX - e.currentTarget.getBoundingClientRect().left;
        setCursor(p >= left && p <= left + w ? p : undefined);
      }}
      onPointerLeave={() => setCursor(undefined)}
    >
      <svg width={width} height={height} role="img" aria-label={label}>
        <defs>
          <clipPath id={id}>
            <rect x={left} y={top} width={w} height={h} />
          </clipPath>
        </defs>
        <g className="grid">
          {xticks.map((v, i) => (
            <g key={i}>
              <line x1={x(v)} x2={x(v)} y1={top} y2={top + h} />
              {i % Math.max(1, Math.ceil((xticks.length * 37) / w)) === 0 && (
                <text x={x(v)} y={top + h + 18} textAnchor="middle">
                  {fmt(v, 3)}
                </text>
              )}
            </g>
          ))}
          {yticks.map((v, i) => (
            <g key={i}>
              <line
                className={v === 0 ? "base" : ""}
                x1={left}
                x2={left + w}
                y1={y(v)}
                y2={y(v)}
              />
              <text x={left - 9} y={y(v) + 4} textAnchor="end">
                {fmt(v, 3)}
              </text>
            </g>
          ))}
          <text
            className="axis"
            x={left + w / 2}
            y={height - 4}
            textAnchor="middle"
          >
            {xlabel}
          </text>
          <text className="axis" x={left - 9} y={top - 11} textAnchor="end">
            {ylabel}
          </text>
        </g>
        <g clipPath={"url(#" + id + ")"}>{children(s)}</g>
        {probe && cursor && (
          <line
            x1={cursor}
            x2={cursor}
            y1={top}
            y2={top + h}
            stroke="var(--muted)"
            strokeDasharray="3 3"
          />
        )}
      </svg>
      {probe && pos !== undefined && (
        <span
          className="readout"
          style={{
            left: Math.max(0, Math.min(width - 182, (cursor ?? 0) + 9)),
            top: top + 4,
          }}
        >
          {probe(pos)}
        </span>
      )}
    </div>
  );
}

import { Capture } from "./Capture";
import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  type ReactNode,
  type CSSProperties,
  type ComponentType,
} from "react";
import { ChevronDown, Info, Maximize2, X, Minus, Plus } from "lucide-react";
export const Language = createContext(false);
export function useText() {
  const de = useContext(Language);
  return {
    de,
    t: (en: string, ger: string) => (de ? ger : en),
    fmt: (n: number, d = 2) =>
      Number.isNaN(n)
        ? "—"
        : Number.isFinite(n)
          ? Number(n.toFixed(d))
              .toString()
              .replace(".", de ? "," : ".")
          : "∞",
  };
}
export type Icon = ComponentType<{ size?: number; className?: string }>;
export function Select({
  label,
  value,
  choices,
  onChange,
  icon: Icon,
  className = "",
}: {
  label: string;
  value: string;
  choices: (string | [string, string])[];
  onChange: (s: string) => void;
  icon?: Icon;
  className?: string;
}) {
  return (
    <label className={"select " + className}>
      {!Icon && <span>{label}</span>}
      <div className="selectbox">
        {Icon && <Icon size={17} />}
        <select
          value={value}
          aria-label={label}
          onChange={(e) => onChange(e.target.value)}
        >
          {choices.map((o) =>
            typeof o === "string" ? (
              <option key={o}>{o}</option>
            ) : (
              <option key={o[0]} value={o[0]}>
                {o[1]}
              </option>
            ),
          )}
        </select>
        <ChevronDown size={15} />
      </div>
    </label>
  );
}
export function Slider({
  label,
  value,
  min = 0,
  max,
  step = 1,
  unit = "",
  set,
  show,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  step?: number;
  unit?: string;
  set: (v: number) => void;
  show?: string;
}) {
  const { fmt } = useText();
  return (
    <label className="slider">
      <span>
        {label}
        <output>
          {show ?? fmt(value, 3)}
          {unit && " " + unit}
        </output>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={
          {
            "--fill": ((value - min) / (max - min)) * 100 + "%",
          } as CSSProperties
        }
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
export function Group({
  title,
  icon: Icon,
  children,
  open = true,
}: {
  title: string;
  icon: Icon;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details className="group" open={open}>
      <summary>
        <Icon size={17} />
        {title}
        <ChevronDown size={15} />
      </summary>
      <div>{children}</div>
    </details>
  );
}
export function Button({
  label,
  icon: Icon,
  action,
  disabled = false,
}: {
  label: string;
  icon: Icon;
  action: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      className="icon"
      title={label}
      aria-label={label}
      onClick={action}
      disabled={disabled}
    >
      <Icon size={17} />
    </button>
  );
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useText();
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal">
        <div className="row">
          <h2>{title}</h2>
          <Button label={t("Close", "Schließen")} icon={X} action={close} />
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Panel({
  title,
  icon: Icon,
  children,
  help,
  extra,
  wide = false,
}: {
  title: string;
  icon: Icon;
  children: ReactNode;
  help: string;
  extra?: ReactNode;
  wide?: boolean;
}) {
  const [full, setFull] = useState(false),
    [info, setInfo] = useState(false);
  const { t, de } = useText();
  const content = (
    <>
      <div className="panelhead row">
        <h3>
          <Icon size={19} />
          {title}
        </h3>
        <Button
          label={t("Explanation", "Erklärung")}
          icon={Info}
          action={() => setInfo(!info)}
        />
        <div className="spacer" />
        {extra}
        <Capture title={title} de={de} />
        <Button
          label={full ? t("Close", "Schließen") : t("Expand", "Vergrößern")}
          icon={full ? X : Maximize2}
          action={() => setFull(!full)}
        />
      </div>
      {info && <p className="help">{help}</p>}
      {children}
    </>
  );
  return (
    <section className={"card panel " + (wide ? "wide" : "")}>
      {content}
      {full && (
        <Full close={() => setFull(false)} title={title}>
          {content}
        </Full>
      )}
    </section>
  );
}
function Full({
  children,
  close,
  title,
}: {
  children: ReactNode;
  close: () => void;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      className="full"
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel">{children}</div>
    </dialog>
  );
}
export function Zoom({
  count,
  set,
}: {
  count: number;
  set: (v: number) => void;
}) {
  const { t } = useText();
  return (
    <div className="zoom">
      <Button
        label={t("Zoom out", "Verkleinern")}
        icon={Minus}
        disabled={count >= 32}
        action={() => set(count * 2)}
      />
      <Button
        label={t("Zoom in", "Hineinzoomen")}
        icon={Plus}
        disabled={count <= 4}
        action={() => set(count / 2)}
      />
    </div>
  );
}
export function Legend({ items }: { items: [string, string, boolean?][] }) {
  return (
    <div className="legend">
      {items.map(([color, name, dot]) => (
        <span key={name}>
          <i style={{ background: color }} className={dot ? "dot" : ""} />
          {name}
        </span>
      ))}
    </div>
  );
}
export type Metric = [Icon, string, string, string, string?];
export function Metrics({ items }: { items: Metric[] }) {
  const { de, t } = useText();
  return (
    <div className="card metrics">
      {items.map(([Icon, name, value, unit, warn], i) => (
        <div key={i} className={warn ? "warn" : ""}>
          <span>
            <Icon size={16} />
            {name}
          </span>
          <strong>
            {value} <small>{unit}</small>
          </strong>
        </div>
      ))}
      <Capture de={de} title={t("Metrics", "Messwerte")} />
    </div>
  );
}

import { RateControls } from "./RateControls";
import { rateUnits, type Prefix } from "./rates";
import { Capture } from "./Capture";
import { useState, useEffect, useMemo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Crosshair,
  SlidersHorizontal,
  RadioTower,
  AudioWaveform,
  BookOpen,
  Moon,
  Sun,
  RotateCcw,
  Shuffle,
  Play,
  Pause,
  Layers,
  ChartNoAxesColumn,
  ScanLine,
  Radio,
  Waypoints,
  Binary,
  ChartSpline,
  ChartNoAxesCombined,
  Orbit,
  Globe,
  PanelLeft,
  X,
} from "lucide-react";
import {
  initial,
  COUNT,
  transmit,
  quadrature,
  type Config,
  pcm,
  pcmDefaults,
  type PCM,
  lineSignal,
  codes,
  type Code,
  SPS,
} from "./signal";
import {
  Language,
  useText,
  Select,
  Slider,
  Group,
  Button,
  Modal,
  Metrics,
  type Metric,
} from "./ui";
import { Constellation } from "./Constellation";
import { Wave } from "./Wave";
import { advanceNoise, freshNoise } from "./noise";
import { EyeDiagram, Decisions, Pulses } from "./Scope";
import { Capacity, Status, PcmPlots, CodeNote } from "./Analysis";
import { Guide } from "./Guide";
import "./style.css";

const presets: Record<string, Partial<Config>> = {
  default: {},
  clean: { noise: "off", band: 2 },

  unshaped: { m: 8, pulse: "rect", band: 2, noise: "off", seed: 7 },
  narrow: { rate: 5, band: 2, pattern: "01", noise: "off" },
  levels: { m: 4, noise: "uniform", limit: 0.4 },
  echo: { echo: 0.5, noise: "off" },
  timing: { phase: 12, snr: 20 },
  noisy: { m: 4, snr: 8 },
  cosine: { pulse: "rc", alpha: 0.5, band: 3 },
};
import { Brand, usePreferences, sections, repository } from "./shared";
function App() {
  const { de, dark, toggleLang, toggleTheme } = usePreferences();
  return (
    <Language.Provider value={de}>
      <Lab toggleLang={toggleLang} dark={dark} toggleTheme={toggleTheme} />
    </Language.Provider>
  );
}
const defaults: Config[] = [
  initial,
  { ...initial, band: 2, noise: "off" },
  { ...initial, m: 4, band: 12, snr: 26 },
  { ...initial, band: 8, snr: 24 },
  { ...initial, qam: true, m: 4, snr: 16 },
];
// Scope position changes do not cause the other FFT and eye plots to re-render.
function LinkedScope({
  children,
}: {
  children: (
    k: number,
    setPoint: (k: number) => void,
    target: { index: number } | undefined,
    seek: (k: number) => void,
  ) => ReactNode;
}) {
  const [point, setPoint] = useState(0);
  const [target, setTarget] = useState<{ index: number }>();
  return children(point, setPoint, target, (index) => {
    setTarget({ index });
    setPoint(index);
  });
}
function Lab({
  toggleLang,
  dark,
  toggleTheme,
}: {
  toggleLang: () => void;
  dark: boolean;
  toggleTheme: () => void;
}) {
  const { t, fmt, de } = useText();
  const [page, setPage] = useState(() =>
      Math.max(0, sections.indexOf(location.hash.slice(1))),
    ),
    [guide, setGuide] = useState(false),
    [playing, run] = useState(false),
    [mobile, setMobile] = useState(false);
  useEffect(() => {
    if (location.protocol !== "file:" && (page !== 0 || location.hash))
      history.replaceState(null, "", "#" + sections[page]);
  }, [page]);
  const [configs, setConfigs] = useState(() => {
    const snr = new URLSearchParams(location.search).get("snr");
    return snr !== null && Number.isInteger(+snr) && +snr >= -5 && +snr <= 40
      ? [{ ...initial, snr: +snr }, ...defaults.slice(1)]
      : defaults;
  });
  const [p, setP] = useState(pcmDefaults),
    [code, setCode] = useState<Code>("Manchester");
  const pulse = page === 1,
    isPCM = page === 2,
    line = page === 3;
  const settingsForPage = configs[page];
  const [prefix, setPrefix] = useState<Prefix>("k");
  const u = rateUnits(prefix);
  const [frames, setFrames] = useState(() =>
    defaults.map(() => freshNoise(COUNT * SPS)),
  );
  const frame = frames[page];
  const cfg = useMemo(
    () => ({ ...settingsForPage, prefix }),
    [settingsForPage, prefix],
  );
  function redrawNoise(advance = false) {
    const next = advance
      ? advanceNoise(frame)
      : freshNoise(COUNT * SPS, frame.center);
    setFrames((old) => old.map((v, i) => (i === page ? next : v)));
  }
  const pcmRate = (p.fs * p.depth) / Math.log2(cfg.m);
  const rate = isPCM ? pcmRate : cfg.rate;
  const bandLimit = Math.min(1000, (rate * SPS) / 2);
  // Keep the pinned QAM observation independent of streaming noise frames.
  const parameters = useMemo(
    () => ({ ...cfg, rate, band: Math.min(bandLimit, cfg.band) }),
    [cfg, rate, bandLimit],
  );
  const c = useMemo(() => ({ ...parameters, frame }), [parameters, frame]);
  const [speed, setSpeed] = useState(4);
  const [preset, choose] = useState(
    configs[0] === initial ? "default" : "custom",
  );
  const modify = (patch: Partial<Config>) => {
    setConfigs((old) =>
      old.map((v, i) => (i === page ? { ...v, ...patch } : v)),
    );
    if (!page && Object.keys(patch).some((k) => k !== "seed")) choose("custom");
  };
  const update = (patch: Partial<PCM>) => setP({ ...p, ...patch });
  function reset() {
    setSpeed(4);
    setPrefix("k");
    redrawNoise();
    modify(defaults[page]);
    if (c.qam) setAxis("I");
    if (isPCM) setP(pcmDefaults);
    if (line) setCode("Manchester");
    if (!page) choose("default");
    run(false);
  }
  const pcmData = useMemo(() => (isPCM ? pcm(p, c) : null), [isPCM, p, c]);
  const [axis, setAxis] = useState("I");
  const iq = useMemo(() => (c.qam ? quadrature(c) : null), [c]);
  const z = useMemo(
    () =>
      iq
        ? axis === "I"
          ? iq.i
          : iq.q
        : pcmData
          ? pcmData.link
          : line
            ? lineSignal(c, code)
            : transmit(c),
    [pcmData, c, code, line, iq, axis],
  );
  const names = [
    t("Transmission", "Übertragung"),
    t("Pulse shaping", "Impulsformung"),
    "PCM",
    t("Line codes", "Leitungscodes"),
    "QAM",
  ];
  const headings = [
    t("Transmission lab", "Übertragungslabor"),
    names[1],
    t("Pulse-code modulation", "Pulscodemodulation"),
    names[3],
    t("Quadrature amplitude modulation", "Quadraturamplitudenmodulation"),
  ];
  const stats = iq ?? z;
  const metrics: Metric[] = [
    [Binary, t("Bit rate", "Bitrate"), fmt(c.rate * stats.bits), u.bps],
    [
      Activity,
      t("Nyquist rate", "Nyquist-Rate"),
      fmt(2 * c.band),
      u.baud,
      c.rate > 2 * c.band ? "!" : "",
    ],
    [
      ChartNoAxesCombined,
      c.noise === "uniform"
        ? t("AWGN capacity", "AWGN-Kapazität")
        : t("Channel capacity", "Kanalkapazität"),
      fmt(stats.capacity),
      u.bps,
      c.rate * stats.bits > stats.capacity && c.noise !== "uniform" ? "!" : "",
    ],
    [
      ScanLine,
      t("Bit error rate", "Bitfehlerrate"),
      (stats.ber * 100).toFixed(2).replace(".", t(".", ",")),
      "%",
      stats.errors ? "!" : "",
    ],
  ];
  if (pulse)
    metrics.splice(
      0,
      4,
      [Activity, t("Pulse rate", "Impulsrate"), fmt(c.rate, 3), u.baud],
      [Orbit, t("Period T", "Periode T"), fmt(1000 / c.rate), u.shortTime],
      metrics[1],
      [ChartSpline, t("Minimum B", "Minimales B"), fmt(c.rate / 2), u.hz],
    );
  if (pcmData)
    metrics.splice(
      1,
      2,
      [Activity, t("Symbol rate", "Symbolrate"), fmt(c.rate, 3), u.baud],
      [
        ChartNoAxesColumn,
        t("Quantization SQNR", "Quantisierungs-SQNR"),
        fmt(pcmData.sqnr),
        "dB",
      ],
    );
  const pamChoices: [string, string][] = [2, 4, 8, 16].map((m) => [
    String(m),
    m + "-PAM  ·  " + m + t(" levels", " Pegel"),
  ]);
  const qamChoices: [string, string][] = [
    ["qam4", "4-QAM / QPSK"],
    ["qam16", "16-QAM"],
    ["qam64", "64-QAM"],
  ];
  const modulation = (
    <Select
      label="Modulation"
      value={isPCM ? "pcm" : c.qam ? "qam" + c.m ** 2 : String(c.m)}
      choices={
        c.qam
          ? qamChoices
          : [
              ...pamChoices,
              ["pcm", t("PCM · Pulse code", "PCM · Pulscode")],
              ...qamChoices,
            ]
      }
      onChange={(choice) => {
        run(false);
        if (choice === "pcm") {
          setPage(2);
          return;
        }
        const qam = choice.startsWith("qam");
        const destination = qam ? 4 : 0;
        const m = qam ? Math.sqrt(+choice.slice(3)) : +choice;
        setConfigs((old) =>
          old.map((v, i) => (i === destination ? { ...v, m } : v)),
        );
        if (!qam) choose("custom");
        setPage(destination);
      }}
    />
  );
  const settings = (
    <>
      <div className="row sidehead">
        <h3>
          <SlidersHorizontal size={18} />
          {t("Parameters", "Parameter")}
        </h3>
        <div className="spacer" />
        <Capture title={t("Parameters", "Parameter")} de={de} />
        <Button
          label={t("Reset parameters", "Parameter zurücksetzen")}
          icon={RotateCcw}
          action={reset}
        />
        {mobile && (
          <Button
            label={t("Close", "Schließen")}
            icon={X}
            action={() => setMobile(false)}
          />
        )}
      </div>
      <RateControls
        c={c}
        bits={stats.bits}
        pcmDepth={isPCM ? p.depth : undefined}
        requestedBand={cfg.band}
        bandLimit={bandLimit}
        setPrefix={setPrefix}
        setBitRate={(bitRate) =>
          isPCM
            ? update({ fs: bitRate / p.depth })
            : modify({ rate: bitRate / stats.bits })
        }
        setBand={(band) => modify({ band })}
      />
      {isPCM && (
        <Group
          icon={Activity}
          title={t("Source & quantizer", "Quelle und Quantisierer")}
        >
          {modulation}
          <Slider
            label={t("Tone frequency", "Sinusfrequenz")}
            min={0.25}
            max={8}
            step={0.25}
            unit={u.hz}
            value={p.frequency}
            set={(frequency) => update({ frequency })}
          />
          <Slider
            label={t("Amplitude", "Amplitude")}
            min={0.05}
            max={1.5}
            step={0.05}
            unit="V"
            value={p.amp}
            set={(amp) => update({ amp })}
          />
          <Slider
            label={t("Sampling rate", "Abtastrate")}
            min={2}
            max={16}
            unit={u.hz}
            value={p.fs}
            set={(fs) => update({ fs })}
          />
          <Slider
            label={t("Resolution", "Auflösung")}
            min={2}
            max={8}
            unit="bit"
            value={p.depth}
            set={(depth) => update({ depth })}
          />
          <Select
            label={t("Quantization", "Quantisierung")}
            choices={[
              ["linear", t("Uniform", "Gleichförmig")],
              ["mu", t("μ-law", "μ-Kennlinie")],
              ["a", t("A-law", "A-Kennlinie")],
            ]}
            value={p.law}
            onChange={(law) => update({ law: law as PCM["law"] })}
          />
        </Group>
      )}
      <Group title={t("Transmitter", "Sender")} icon={RadioTower}>
        {line && (
          <Select
            label={t("Line code", "Leitungscode")}
            choices={codes.map((k) => [
              k,
              k === "Unipolar NRZ"
                ? t(k, "Unipolarer NRZ")
                : k === "Polar RZ"
                  ? t(k, "Polar-RZ")
                  : k === "Differential Manchester"
                    ? t(k, "Differenzieller Manchester")
                    : k,
            ])}
            value={code}
            onChange={(v) => setCode(v as Code)}
          />
        )}
        {(!page || c.qam) && modulation}
        {isPCM && (
          <Select
            label={t("PAM link for PCM bits", "PAM-Strecke für PCM-Bits")}
            choices={pamChoices}
            value={String(c.m)}
            onChange={(m) => modify({ m: +m })}
          />
        )}
        {!line && !pulse && c.m > 2 && (
          <Select
            label={t("Bit mapping", "Bitzuordnung")}
            choices={["Gray", t("Binary", "Binär")]}
            value={c.gray ? "Gray" : t("Binary", "Binär")}
            onChange={(v) => modify({ gray: v === "Gray" })}
          />
        )}
        {!line && (
          <Select
            label={t("Pulse shape", "Impulsform")}
            choices={[
              ["sinc", t("Sinc (ideal)", "Sinc (ideal)")],
              ["rc", t("Raised cosine", "Kosinus-Rolloff")],
              ["rect", t("Unshaped · rectangular", "Ungeformt · Rechteck")],
              ["rz", t("Return to zero", "RZ-Rechteck")],
            ]}
            value={c.pulse}
            onChange={(pulse) => modify({ pulse: pulse as Config["pulse"] })}
          />
        )}
        {c.pulse === "rc" && (
          <Slider
            label="Roll-off α"
            max={1}
            step={0.05}
            value={c.alpha}
            set={(alpha) => modify({ alpha })}
          />
        )}
      </Group>
      <Group title={t("Channel", "Kanal")} icon={Waypoints}>
        {!pulse && (
          <>
            <Select
              label={t("Noise model", "Rauschmodell")}
              value={c.noise}
              choices={[
                ["gauss", t("Gaussian (AWGN)", "Gauß (AWGN)")],
                ["uniform", t("Uniform (bounded)", "Gleichverteilt")],
                ["white", t("Fixed noise density", "Feste Rauschdichte")],
                ["off", t("No noise", "Rauschfrei")],
              ]}
              onChange={(noise) =>
                modify({
                  noise: noise as Config["noise"],
                  snr:
                    noise === "white"
                      ? Math.max(0, c.snr)
                      : Math.min(40, c.snr),
                })
              }
            />
            {c.noise === "gauss" && (
              <Slider
                label={t("Signal-to-noise ratio", "Signal-Rausch-Abstand")}
                unit="dB"
                min={-5}
                max={40}
                value={c.snr}
                set={(snr) => modify({ snr })}
              />
            )}
            {c.noise === "white" && (
              <Slider
                label={t("Noise density", "Rauschdichte")}
                unit="dB (V²/kHz)"
                min={-70}
                max={0}
                value={-c.snr}
                set={(v) => modify({ snr: -v })}
              />
            )}
            {c.noise === "uniform" && (
              <Slider
                label={t("Peak noise", "Spitzenrauschen")}
                unit="V"
                max={1.5}
                step={0.01}
                value={c.limit}
                set={(limit) => modify({ limit })}
              />
            )}
          </>
        )}
        <Slider
          label={t("Echo at T", "Echo bei T")}
          min={-0.8}
          max={0.8}
          step={0.05}
          value={c.echo}
          set={(echo) => modify({ echo })}
        />
      </Group>
      {!pulse && (
        <Group title={t("Receiver", "Empfänger")} icon={Radio}>
          <Slider
            label={t("Sampling offset", "Abtastversatz")}
            min={-16}
            max={16}
            show={fmt(c.phase / SPS, 3) + " T"}
            value={c.phase}
            set={(phase) => modify({ phase })}
          />
          <Slider
            label={t("Threshold offset", "Schwellversatz")}
            min={-0.5}
            max={0.5}
            step={0.01}
            value={c.bias}
            unit="V"
            set={(bias) => modify({ bias })}
          />
        </Group>
      )}
      {!pulse && !isPCM && (
        <Group title={t("Bit sequence", "Bitfolge")} icon={Binary}>
          <label>
            {t("Repeating bits", "Wiederholte Bits")}
            <input
              className="bits"
              type="text"
              inputMode="numeric"
              placeholder={t("Random", "Zufällig")}
              maxLength={256}
              value={c.pattern}
              onChange={(e) =>
                modify({ pattern: e.target.value.replace(/[^01]/g, "") })
              }
            />
          </label>
        </Group>
      )}
    </>
  );
  return (
    <>
      <header>
        <div className="shell">
          <a
            className="brand"
            href={location.protocol === "file:" ? undefined : "./"}
          >
            <Brand />
          </a>
          <nav>
            {[Activity, ChartSpline, AudioWaveform, Binary, Crosshair].map(
              (Icon, i) => (
                <button
                  key={i}
                  className={page === i ? "active" : ""}
                  aria-current={page === i ? "page" : undefined}
                  onClick={() => {
                    setPage(i);
                    run(false);
                  }}
                >
                  <Icon size={17} />
                  {names[i]}
                </button>
              ),
            )}
          </nav>
          <div className="tools">
            <button
              onClick={() => setGuide(true)}
              aria-label={t("Guide", "Anleitung")}
            >
              <BookOpen size={17} />
              <span>{t("Guide", "Anleitung")}</span>
            </button>
            <i />
            <button
              onClick={toggleLang}
              aria-label={t("Switch to German", "Auf Englisch umschalten")}
            >
              <Globe size={16} />
              {t("EN", "DE")}
            </button>
            <Button
              label={
                dark
                  ? t("Light mode", "Heller Modus")
                  : t("Dark mode", "Dunkler Modus")
              }
              icon={dark ? Sun : Moon}
              action={toggleTheme}
            />
          </div>
        </div>
      </header>
      <main className="shell">
        <div className="toolbar row">
          <h1>{headings[page]}</h1>
          <div className="spacer" />
          <button
            className="mobileToggle action"
            aria-label={t("Parameters", "Parameter")}
            onClick={() => setMobile(true)}
          >
            <PanelLeft size={17} />
          </button>
          {!page && (
            <Select
              icon={Layers}
              label={t("Preset", "Beispiel")}
              value={preset}
              choices={[
                ["default", t("Default setup", "Standard")],

                ["unshaped", t("Unshaped pulses", "Ungeformte Pulse")],
                ["clean", t("Ideal channel", "Idealer Kanal")],
                ["narrow", t("Narrow channel", "Enger Kanal")],
                ["levels", t("Level overlap", "Pegelüberlappung")],
                ["echo", t("Delayed echo", "Verzögertes Echo")],
                ["timing", t("Timing error", "Taktfehler")],
                ["noisy", t("Noisy channel", "Starkes Rauschen")],
                ["cosine", t("Raised cosine", "Kosinus-Rolloff")],
                ...(preset === "custom"
                  ? [
                      ["custom", t("Custom setup", "Eigene Parameter")] as [
                        string,
                        string,
                      ],
                    ]
                  : []),
              ]}
              onChange={(key) => {
                run(false);
                choose(key);
                setConfigs((old) => [
                  { ...initial, ...presets[key] },
                  ...old.slice(1),
                ]);
              }}
            />
          )}
          {!pulse && (
            <>
              <button
                className="action"
                disabled={playing || (isPCM && c.noise === "off")}
                onClick={() => {
                  redrawNoise();
                  if (!isPCM) modify({ seed: c.seed + 6283, pattern: "" });
                }}
              >
                <Shuffle size={16} />
                {isPCM
                  ? t("New noise", "Neues Rauschen")
                  : t("New sequence", "Neue Bitfolge")}
              </button>
              <button
                className="action primary"

                onClick={() => run(!playing)}
              >
                {playing ? (
                  <Pause size={15} fill="currentColor" />
                ) : (
                  <Play size={15} fill="currentColor" />
                )}
                {playing ? t("Pause", "Pause") : t("Run", "Start")}
              </button>
            </>
          )}
        </div>
        <div className="layout">
          {mobile && <div className="shade" onClick={() => setMobile(false)} />}
          <aside className={"card " + (mobile ? "visible" : "")}>
            {settings}
          </aside>
          <div className="results">
            <Metrics items={metrics} />
            {pulse ? (
              <Pulses c={c} />
            ) : (
              <>
                {line && <CodeNote code={code} />}
                <LinkedScope key={page + "-" + c.seed}>
                  {(point, setPoint, target, seek) => (
                    <>
                      {pcmData && (
                        <PcmPlots
                          prefix={prefix}
                          p={p}
                          z={pcmData}
                          point={point}
                        />
                      )}
                      {iq && (
                        <Constellation
                          iq={iq}
                          c={parameters}
                          selection={target}
                          axis={axis}
                          setAxis={setAxis}
                          k={point}
                          seek={(index) => {
                            run(false);
                            seek(index);
                          }}
                        />
                      )}
                      <Wave
                        axis={iq ? axis : undefined}
                        target={iq ? target : undefined}
                        onInspect={pcmData ? setPoint : undefined}
                        onPick={iq ? setPoint : undefined}
                        iq={iq}
                        redrawNoise={redrawNoise}
                        z={z}
                        c={c}
                        code={line ? code : undefined}
                        playing={playing}
                        run={run}
                        speed={speed}
                        setSpeed={setSpeed}
                        swap={(pulse) => modify({ pulse })}
                      />
                    </>
                  )}
                </LinkedScope>
                <EyeDiagram
                  axis={iq ? axis : undefined}
                  pick={(phase) => modify({ phase })}
                  z={z}
                  c={c}
                  code={line ? code : undefined}
                />
                <Status z={stats} c={c} code={line ? code : undefined} />
                {!line && (
                  <Decisions axis={iq ? axis : undefined} z={z} c={c} />
                )}
                <Capacity z={stats} c={c} />
              </>
            )}
          </div>
        </div>
      </main>
      <footer className="shell">
        <a href={repository}>GitHub · drlechk/pulsecodelab ↗</a>
      </footer>
      {guide && (
        <Modal
          title={t("Lab guide", "Laboranleitung")}
          close={() => setGuide(false)}
        >
          <Guide Capture={Capture} />
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

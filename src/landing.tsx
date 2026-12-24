import { Capture } from "./Capture";
import { Language, Modal } from "./ui";
import { Guide } from "./Guide";
import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  Download,
  Globe,
  Moon,
  Sun,
  GitBranch,
  Activity,
  MonitorDown,
  RotateCcw,
} from "lucide-react";
import { usePreferences, Brand, sections, repository } from "./shared";
import { freshNoise } from "./noise";
import { initial, COUNT, transmit, at, SPS, sequence, random } from "./signal";
import "./landing.css";

type Translate = (en: string, de: string) => string;
const range = (n: number) => sequence(n, (i) => i);
function Eye({
  snr,
  setSnr,
  t,
  de,
}: {
  de: boolean;
  snr: number;
  setSnr: (n: number) => void;
  t: Translate;
}) {
  const [frame] = useState(() => freshNoise(COUNT * SPS));
  const traces = useMemo(() => {
    const { rx } = transmit({ ...initial, snr, frame });
    return range(152).map((k) =>
      range(SPS * 2 + 1)
        .map(
          (j) =>
            (j ? "L" : "M") +
            j * 8 +
            " " +
            (123 - 55 * at(rx, (k - 1) * SPS + j)).toFixed(2),
        )
        .join(""),
    );
  }, [frame, snr]);
  return (
    <figure className="instrument">
      <div className="instrumentTitle">
        <Activity size={20} />
        {t("Eye diagram", "Augendiagramm")}
        <span>2-PAM</span>
        <Capture de={de} title={t("Eye diagram", "Augendiagramm")} />
        <a
          href={"./run.html?snr=" + snr + "#transmission"}
          aria-label={t("Open this configuration", "Diese Einstellung öffnen")}
          title={t("Open this configuration", "Diese Einstellung öffnen")}
        >
          <ArrowUpRight size={19} />
        </a>
      </div>
      <svg
        viewBox="0 0 512 246"
        className="eye"
        role="img"
        aria-label={t(
          "Received 2-PAM traces over two symbol periods",
          "Empfangene 2-PAM-Signale über zwei Symbolperioden",
        )}
      >
        <defs>
          <pattern
            id="grid"
            width="32"
            height="30.75"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M32 0H0V30.75"
              stroke="#969ada"
              opacity=".26"
              fill="none"
            />
          </pattern>
          <linearGradient id="trace">
            <stop stopColor="#9568ff" />
            <stop offset=".32" stopColor="#9b9eff" />
            <stop offset=".72" stopColor="#42edea" />
            <stop offset="1" stopColor="#41eed3" />
          </linearGradient>
          <g id="data" fill="none" stroke="url(#trace)" strokeWidth="1.25">
            {traces.map((d, i) => (
              <path key={i} d={d} opacity=".34" />
            ))}
          </g>
        </defs>
        <rect width="512" height="246" fill="url(#grid)" />
        <path
          d="M0 123H512"
          stroke="#afb7e6"
          strokeOpacity=".53"
          strokeDasharray="4 5"
        />
        <use href="#data" style={{ filter: "blur(3px)" }} opacity=".8" />
        <use href="#data" />
        <path
          d="M256 0V246"
          stroke="#ffbf70"
          strokeDasharray="5 5"
          strokeWidth="1.5"
        />
        <path d="M250 0h12l-6 8zM250 246h12l-6-8z" fill="#ffbf70" />
      </svg>
      <div className="axis">
        {["−T", "−T/2", "0", "T/2", "T"].map((v) => (
          <span key={v}>{v}</span>
        ))}
      </div>
      <div className="adjust">
        <label htmlFor="snr">
          {t("Signal-to-noise ratio", "Signal-Rausch-Abstand")}
        </label>
        <input
          id="snr"
          type="range"
          min="0"
          max="36"
          value={snr}
          onChange={(e) => setSnr(+e.target.value)}
          style={{
            background:
              "linear-gradient(to right,#a089ff " +
              (snr / 36) * 100 +
              "%,#3c405d " +
              (snr / 36) * 100 +
              "%)",
          }}
        />
        <output htmlFor="snr">{snr} dB</output>
        <button
          onClick={() => setSnr(18)}
          aria-label={t("Reset noise", "Rauschen zurücksetzen")}
        >
          <RotateCcw size={15} />
        </button>
      </div>
    </figure>
  );
}

function Sketch({ index }: { index: number }) {
  const rng = random(12);
  const line = (f: (x: number) => number) =>
    range(301)
      .map((i) => (i ? "L" : "M") + i + " " + f(i).toFixed(2))
      .join("");
  const sample = (x: number) => 47 - 30 * Math.sin((x - 22) / 32);
  const pulse = (x: number) => {
    const a = ((x - 150) * Math.PI) / 41;
    return 63 - 48 * (a ? Math.sin(a) / a : 1);
  };
  const wave = (x: number) =>
    46 - 20 * Math.sin((x - 14) / 27) - 12 * Math.sin((x + 10) / 12);
  return (
    <svg viewBox="0 0 300 94" className="sketch" aria-hidden>
      <path
        d="M0 47H300"
        stroke="currentColor"
        opacity=".25"
        strokeDasharray="3 4"
      />
      {index === 0 && (
        <>
          <path
            d={line(wave)}
            stroke="currentColor"
            fill="none"
            strokeWidth={2.25}
          />
          {range(9).map((i) => (
            <g key={i} fill="currentColor">
              <path
                d={"M" + (i * 34 + 14) + " 47V" + wave(i * 34 + 14)}
                stroke="currentColor"
                opacity=".5"
              />
              <circle cx={i * 34 + 14} cy={wave(i * 34 + 14)} r="3.6" />
            </g>
          ))}
        </>
      )}
      {index === 1 && (
        <>
          {[-41, 41, 0].map((n) => (
            <path
              key={n}
              d={line((x) => pulse(x + n))}
              stroke="currentColor"
              fill="none"
              strokeWidth={n ? 1.5 : 2.5}
              opacity={n ? 0.4 : 1}
            />
          ))}
          {range(7).map((i) => (
            <circle
              key={i}
              cx={27 + 41 * i}
              cy={i === 3 ? 15 : 63}
              r="3"
              fill="currentColor"
            />
          ))}
        </>
      )}
      {index === 2 && (
        <>
          <path
            d={line(sample)}
            stroke="currentColor"
            opacity=".45"
            strokeWidth="2"
            fill="none"
          />
          <path
            d={
              "M0 " +
              sample(0) +
              range(15)
                .map((i) => "V" + sample(i * 20) + "h20")
                .join("")
            }
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
          />
          {range(15).map((i) => (
            <circle
              key={i}
              cx={i * 20}
              cy={sample(i * 20)}
              r={2.8}
              fill="currentColor"
            />
          ))}
        </>
      )}
      {index === 3 && (
        <>
          {range(12).map((i) => (
            <path
              key={i}
              d={"M" + i * 25 + " 8V86"}
              stroke="currentColor"
              opacity=".14"
            />
          ))}
          <path
            d="M0 24h25v46h50V24h50v46h25V24h25v46h50V24h25v46h25V24h25"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
        </>
      )}
      {index === 4 && (
        <>
          <path d="M150 0V94" stroke="currentColor" opacity=".5" />
          {range(16).map((i) => (
            <g
              key={i}
              transform={
                "translate(" +
                (117 + (i % 4) * 22) +
                " " +
                (14 + Math.floor(i / 4) * 22) +
                ")"
              }
            >
              {range(17).map((j) => (
                <circle
                  key={j}
                  cx={(rng() + rng() - 1) * 8}
                  cy={(rng() + rng() - 1) * 8}
                  r={1.4}
                  fill="currentColor"
                  opacity=".55"
                />
              ))}
              <circle r="2.6" fill="currentColor" />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}
function Landing() {
  const { de, dark, toggleLang, toggleTheme } = usePreferences();
  const t: Translate = (en, ger) => (de ? ger : en);
  const [snr, setSnr] = useState(18);
  const [guide, setGuide] = useState(false);
  const launch = t("Open lab", "Labor öffnen");
  const download = t("Download offline", "Offline herunterladen");
  const experiments = [
    [
      t("Transmission", "Übertragung"),
      t(
        "Send bits through a noisy channel. Compare TX and RX, then check sampling margins in the eye diagram.",
        "Sende Bits über einen verrauschten Kanal. Vergleiche TX und RX und prüfe die Abtastung im Augendiagramm.",
      ),
    ],
    [
      t("Pulse shaping", "Impulsformung"),
      t(
        "Compare rectangular, sinc and raised cosine pulses. Watch what happens when the channel cuts off part of the spectrum.",
        "Vergleiche Rechteck, sinc und Kosinus-Rolloff. Beobachte, wie der Kanal das Spektrum begrenzt.",
      ),
    ],
    [
      t("Pulse-code modulation", "Pulscodemodulation"),
      t(
        "Sample a sine wave and change the bit depth. Follow each PCM word from the quantizer to the decoded output.",
        "Taste einen Sinus ab und ändere die Bittiefe. Verfolge PCM-Wörter vom Quantisierer bis zum Ausgang.",
      ),
    ],
    [
      t("Line codes", "Leitungscodes"),
      t(
        "Try eight ways to encode the same bits, from NRZ to Manchester. Compare transitions and frequency content.",
        "Teste acht Codes von NRZ bis Manchester mit derselben Bitfolge. Vergleiche Flanken und Frequenzanteile.",
      ),
    ],
    [
      t("QAM constellations", "QAM-Konstellationen"),
      t(
        "Move from 4 to 64 points. Select a received symbol and see how noise changes the I and Q decisions.",
        "Wechsle von 4 zu 64 Punkten. Wähle ein Empfangssymbol und prüfe, wie Rauschen die I- und Q-Entscheidungen beeinflusst.",
      ),
    ],
  ];
  return (
    <Language.Provider value={de}>
      <header>
        <div className="wrap">
          <a className="brand" href="./">
            <Brand />
          </a>
          <nav>
            <button onClick={() => setGuide(true)}>
              {t("Theory", "Theorie")}
            </button>
            <a href="#experiments">{t("Experiments", "Experimente")}</a>
            <a href="#offline">Offline</a>
            <a href={repository}>
              GitHub <ArrowUpRight size={15} />
            </a>
          </nav>
          <div className="tools">
            <button
              onClick={toggleLang}
              aria-label={t("Switch to German", "Auf Englisch umschalten")}
            >
              <Globe size={17} />
              {de ? "DE" : "EN"}
            </button>
            <button
              onClick={toggleTheme}
              aria-label={t("Switch theme", "Design wechseln")}
            >
              {dark ? <Sun size={19} /> : <Moon size={18} />}
            </button>
            <a className="primary" href="./run.html">
              {launch}
              <ArrowRight size={16} />
            </a>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <svg
            className="field"
            aria-hidden
            viewBox="0 0 1440 600"
            preserveAspectRatio="none"
          >
            {range(38).map((i) => (
              <path
                key={i}
                d={
                  "M-20 " +
                  (515 + i * 3) +
                  " C340 " +
                  (650 - i * 3) +
                  " 570 " +
                  (300 + i * 12) +
                  " 845 " +
                  (395 + i * 2) +
                  " S1260 " +
                  (475 - i * 10) +
                  " 1460 " +
                  (95 + i * 7)
                }
                fill="none"
                stroke="currentColor"
                strokeWidth=".9"
              />
            ))}
          </svg>
          <div className="wrap">
            <div className="intro">
              <div className="kicker">
                <span />
                {t(
                  "Digital transmission simulator",
                  "Digitale Übertragung simulieren",
                )}
              </div>
              <h1>
                {t("From bits to", "Vom Bit zur")}
                <br />
                <em>{t("waveforms.", "Wellenform.")}</em>
              </h1>
              <p>
                {t(
                  "Shape a pulse, add noise and see what reaches the receiver. Explore digital signals in an interactive lab that runs entirely in your browser.",
                  "Forme einen Puls, füge Rauschen hinzu und sieh, was am Empfänger ankommt. Experimentiere mit digitalen Signalen direkt im Browser.",
                )}
              </p>
              <div className="buttons">
                <a className="primary" href="./run.html">
                  {launch}
                  <ArrowRight size={19} />
                </a>
                <a className="secondary" href="./run.html" download="run.html">
                  <Download size={18} />
                  {download}
                </a>
              </div>
            </div>
            <Eye {...{ snr, setSnr, t, de }} />
          </div>
        </section>
        <section className="wrap modules" id="experiments">
          <div className="sectionHeading">
            <h2>{t("Explore the lab", "Das Labor entdecken")}</h2>
            <p>
              {t(
                "Choose an experiment to get started.",
                "Wähle ein Experiment zum Einstieg.",
              )}
            </p>
          </div>
          <div className="gallery">
            {experiments.map(([title, text], i) => (
              <div className="experiment" key={i}>
                <Capture title={title} de={de} />
                <a href={"./run.html#" + sections[i]}>
                  <div className="art">
                    <Sketch index={i} />
                  </div>
                  <div className="description">
                    <h3>
                      {title}
                      <ArrowUpRight size={19} />
                    </h3>
                    <p>{text}</p>
                  </div>
                </a>
              </div>
            ))}
          </div>
        </section>
        <section className="wrap offline" id="offline">
          <Capture title="Offline" de={de} />
          <MonitorDown size={35} strokeWidth={1.6} />
          <div>
            <h2>{t("Take the lab offline", "Das Labor für unterwegs")}</h2>
            <p>
              {t(
                "Save run.html and open it in your browser. The simulator, fonts and guide are all in that one file.",
                "Speichere run.html und öffne die Datei im Browser. Sie enthält den Simulator, alle Schriften und die Anleitung.",
              )}
            </p>
          </div>
          <a className="primary" href="./run.html" download="run.html">
            <Download size={17} />
            run.html
          </a>
        </section>
      </main>
      <footer>
        <div className="wrap">
          <b>Pulse Code Lab</b>
          <a href={repository}>
            <GitBranch size={16} />
            GitHub · drlechk/pulsecodelab <ArrowUpRight size={15} />
          </a>
        </div>
      </footer>
      {guide && (
        <Modal
          title={t("Lab guide", "Laboranleitung")}
          close={() => setGuide(false)}
        >
          <Guide theory />
        </Modal>
      )}
    </Language.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<Landing />);

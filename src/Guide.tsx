import { useText } from "./ui";
import { useState, useRef, Fragment } from "react";
import { ChevronLeft, ChevronRight, FlaskConical } from "lucide-react";
import { chapters, localize, typeset } from "./theory";
import type { Capture as CardCapture } from "./Capture";
type ExportOptions = { Capture?: typeof CardCapture };
import "katex/dist/katex.css";
import "./guide.css";

function QuickGuide({ Capture }: ExportOptions) {
  const { t, de } = useText();
  const blocks = [
    [
      t("Signal path and playback", "Signalweg und Wiedergabe"),
      String.raw`x(t)=\sum_k a_k p(t-kT),\quad y(t)=(x*h)(t)+n(t)`,
      t(
        "Read down one column from input to output. A stem shows the symbol weight. The dashed blue line isolates its shaped pulse. The purple TX signal is the sum of all pulses. At the channel output the dashed trace shows filtering and echo. The solid RX trace adds noise. A dot marks the value used for the decision. Playback changes how fast the 512-symbol block scrolls. At 4 kBd, a display speed of 4 symbols/s slows time by a factor of 1000.",
        "Lies eine Spalte von oben nach unten. Der Stab zeigt das Symbolgewicht, die blaue Strichlinie seinen geformten Puls. Das violette Sendesignal ist die Summe aller Pulse. Am Kanalausgang zeigt die gestrichelte Kurve Filterung und Echo. Die durchgezogene RX-Kurve enthält zusätzlich das Rauschen. Der Punkt zeigt den Wert der Pegelentscheidung. Das Wiedergabetempo steuert, wie schnell die 512 Symbole durchlaufen. Bei 4 kBd und 4 angezeigten Symbolen pro Sekunde ist die Wiedergabe 1000-fach verlangsamt.",
      ),
    ],
    [
      t("Live spectrum and noise", "Live-Spektrum und Rauschen"),
      String.raw`y(t)=s(t)+n(t)`,
      t(
        "The browser generates random noise samples. Gaussian noise is band-limited to B. The uniform model adds bounded noise at the receiver. Select Noise n(t) to plot the difference between the two RX traces. Live uses the visible samples and a Hann window. A shorter time interval blurs spectral edges. Block uses 512 symbols for finer frequency resolution. Pause freezes both plots.",
        "Der Browser erzeugt zufällige Rauschwerte. Gaußrauschen wird auf B begrenzt. Das gleichverteilte Modell addiert begrenztes Rauschen am Empfänger. „Rauschen n(t)“ zeigt die Differenz der beiden RX-Kurven. Live nutzt die sichtbaren Abtastwerte mit einem Hann-Fenster. Kurze Zeitfenster lassen Spektralkanten breiter wirken. Block nutzt 512 Symbole für eine feinere Frequenzauflösung. Pause hält beide Diagramme an.",
      ),
    ],
    [
      t("Unshaped rectangular pulses", "Ungeformte Rechteckpulse"),
      String.raw`8\text{-PAM},\quad r=4\,\mathrm{kBd},\quad B=2\,\mathrm{kHz}`,
      t(
        "Select Unshaped pulses and use Next error to inspect a wrong word. The channel removes the high frequencies of the rectangular pulses. Their tails now contribute to neighboring samples. Compare with sinc at the same bandwidth and with the same data. The sinc zeros line up with the other sampling instants. With wider channels or fewer levels a distorted rectangle may still decode correctly.",
        "Wähle „Ungeformte Pulse“ und dann „Nächster Fehler“. Der Tiefpass entfernt die hohen Frequenzen der Rechteckpulse. Ihre Ausläufer beeinflussen nun benachbarte Abtastwerte. Vergleiche mit sinc bei gleicher Bandbreite und Bitfolge. Die Nullstellen liegen dann auf den fremden Abtastzeitpunkten. Bei breiteren Kanälen oder weniger Pegeln können auch verformte Rechtecke richtig decodiert werden.",
      ),
    ],
    [
      t("Quadrature amplitude modulation", "Quadraturamplitudenmodulation"),
      String.raw`s_k=I_k+jQ_k,\quad R_b=r\log_2 M,\quad C=2B\log_2(1+S/N)`,
      t(
        "The complex baseband model uses two orthogonal PAM branches. With 16-QAM, two bits select I and two select Q. The square marks the target and the dots show samples. Lower the SNR or shift the sampling time. Click a dot to inspect the decision on each axis. B is the one-sided bandwidth of each branch, so the equivalent radio channel spans 2B. The capacity uses the total I/Q signal and noise powers.",
        "Das komplexe Basisbandmodell hat zwei orthogonale PAM-Zweige. Bei 16-QAM wählen jeweils zwei Bit den I- und den Q-Wert. Quadrate zeigen Sollpunkte, Punkte die Empfangswerte. Verringere den Signal-Rausch-Abstand oder verschiebe die Abtastung. Klicke einen Punkt an und prüfe beide Entscheidungen. B ist die einseitige Bandbreite je Zweig, der zugehörige Bandpasskanal hat die Breite 2B. Die Kapazität bezieht sich auf die summierten I/Q-Signal- und Rauschleistungen.",
      ),
    ],
    [
      t("Kilo and Mega", "Kilo und Mega"),
      String.raw`R_b=r b,\qquad T=1/r,\qquad B_{\min}=r/2`,
      t(
        "Open a rate list to set the bit rate or the symbol rate. With 16-QAM, 100 Mbit/s requires 25 MBd and at least 12.5 MHz per axis for ideal sinc pulses. Choose the bandwidth marked Nyquist to test this limit. For PCM the rates are linked through the sampling rate and word length. Mega multiplies the physical rates, bandwidths and source frequencies across the lab by 1,000. Symbol periods become 1,000 times shorter. At fixed noise density the noise power grows with bandwidth. Playback speed stays independent.",
        "Wähle die Bitrate oder Symbolrate aus einer der Listen. Bei 16-QAM erfordern 100 Mbit/s eine Symbolrate von 25 MBd und für ideale sinc-Pulse mindestens 12,5 MHz je Achse. Wähle die mit Nyquist markierte Bandbreite, um diese Grenze zu testen. Bei PCM koppeln Abtastrate und Wortlänge die Raten. Mega erhöht die physikalischen Raten, Bandbreiten und Quellfrequenzen im gesamten Labor um den Faktor 1000. Die Symboldauer sinkt auf ein Tausendstel. Bei fester Rauschdichte steigt die Rauschleistung mit der Bandbreite. Das Wiedergabetempo bleibt unabhängig.",
      ),
    ],
    [
      t("Symbol clock and bit rate", "Symboltakt und Bitrate"),
      String.raw`T=1/r,\quad R_b=r\log_2 M,\quad r\le2B`,
      t(
        "The pulse rate r counts symbols per second. M distinct levels carry log₂ M bits per symbol for this fixed-length mapping. The Nyquist rate 2B is the maximum ideal symbol rate of a real low-pass channel with one-sided bandwidth B. Try the narrow channel preset. The alternating sequence has its lowest frequency at r/2 and disappears below that cutoff.",
        "Die Impulsrate r zählt Symbole pro Sekunde. Bei M Pegeln enthält jedes Symbol hier log₂ M Bit. Die Nyquist-Rate 2B ist die höchste ideale Symbolrate eines reellen Tiefpasses mit einseitiger Bandbreite B. Probiere das Beispiel „Enger Kanal“. Die tiefste Frequenz der Wechselfolge liegt bei r/2 und verschwindet unterhalb dieser Bandgrenze.",
      ),
    ],
    [
      t("Pulse shaping", "Impulsformung"),
      String.raw`q(t)=\operatorname{si}(\pi t/T)=\frac{\sin(\pi t/T)}{\pi t/T}`,
      t(
        "At t = 0 the limit is 1. At all other integer multiples of T the pulse is zero. Neighboring symbols can overlap in time without interfering at the sampling instants. In Pulse shaping, add an echo of 0.5 delayed by one symbol and inspect the sum at T.",
        "Bei t = 0 ist der Grenzwert 1, an allen anderen ganzzahligen Vielfachen von T ist der Impuls null. Zeitlich überlappende Symbole stören sich dann beim Abtasten nicht. Stelle unter Impulsformung ein um T verzögertes Echo der Stärke 0,5 ein und prüfe die Summe bei T.",
      ),
    ],
    [
      t("Levels and noise", "Pegel und Rauschen"),
      String.raw`a=\frac{2\,\mathrm V}{M-1},\quad N=\frac{\vartheta_\mathrm{max}^2}{3}`,
      t(
        "The receiver chooses the nearest level. With bounded uniform noise, undistorted symbols and centered thresholds, a peak below a/2 guarantees separation. At equality the intervals touch. Equiprobable levels give S = (M² − 1)a²/12. Compare 2-PAM and 4-PAM at a noise peak of 0.4 V. Gray labels differ by one bit between adjacent levels.",
        "Der Empfänger wählt den nächsten Pegel. Bei gleichverteiltem Rauschen, unverzerrten Symbolen und mittigen Schwellen ist unterhalb a/2 eine eindeutige Trennung garantiert. Bei Gleichheit berühren sich die Intervalle. Gleichwahrscheinliche Pegel ergeben S = (M² − 1)a²/12. Vergleiche 2-PAM und 4-PAM bei 0,4 V Spitzenrauschen. Benachbarte Gray-Wörter unterscheiden sich in einem Bit.",
      ),
    ],
    [
      t("Eye and bit errors", "Auge und Bitfehler"),
      String.raw`\mathrm{BER}=\frac{N_\mathrm{err}}{N_\mathrm{bit}}`,
      t(
        "The eye overlays two-symbol windows. Move the sampling instant towards a crossing or shift the thresholds. Red RX words reveal errors in the visible window. The measured BER covers 512 symbols. A clean block does not guarantee future error-free reception.",
        "Das Auge überlagert Fenster der Länge 2T. Verschiebe den Abtastzeitpunkt in Richtung einer Kreuzung oder verändere die Schwellen. Rote RX-Wörter markieren sichtbare Fehler. Die gemessene BER umfasst 512 Symbole. Ein fehlerfreier Block garantiert keine dauerhafte Fehlerfreiheit.",
      ),
    ],
    [
      t("Channel capacity", "Kanalkapazität"),
      String.raw`C=B\log_2(1+S/N),\quad S/N=10^{\mathrm{SNR_{dB}}/10}`,
      t(
        "Shannon capacity bounds reliable data rates with long codes in an ideal white Gaussian noise channel. S and N are integrated in-band powers. The simulation uses the measured clean signal power and expected noise power. Fixed noise density makes N grow with B. For bounded noise the display is an equivalent Gaussian reference.",
        "Die Shannon-Kapazität begrenzt die zuverlässige Datenrate mit langen Codes im idealen Kanal mit weißem Gaußrauschen. S und N sind die Leistungen im Band. Die Simulation nutzt die gemessene Nutzleistung und die erwartete Rauschleistung. Bei fester Rauschdichte wächst N mit B. Bei begrenztem Rauschen ist die Anzeige ein gaußscher Vergleichswert.",
      ),
    ],
    [
      "PCM",
      String.raw`R_b=f_s\,b,\quad L=2^b`,
      t(
        "A sinusoid is sampled at fₛ, quantized to L levels and serialized into b-bit words. Reduce fₛ below twice the tone frequency to see aliasing. Increase b to reduce granular error, then check whether the resulting PAM rate fits the channel. The μ and A laws use continuous companding curves.",
        "Ein Sinus wird mit fₛ abgetastet, auf L Stufen quantisiert und in b-Bit-Wörter zerlegt. Senke fₛ unter die doppelte Sinusfrequenz für Aliasing. Erhöhe b für kleinere Quantisierungsfehler und prüfe, ob die PAM-Rate zum Kanal passt. μ- und A-Kennlinie nutzen kontinuierliche Kompandierung.",
      ),
    ],
  ];
  return (
    <div className="guide">
      {blocks.map(([title, formula, text]) => (
        <article className="quickCard" key={title}>
          <h3>
            {title}
            {Capture && <Capture title={title} de={de} />}
          </h3>
          <div
            className="formula"
            dangerouslySetInnerHTML={{ __html: typeset(formula, true) }}
          />
          <p>{text}</p>
        </article>
      ))}
    </div>
  );
}

function Paragraph({ line, de }: { line: string; de: boolean }) {
  const experiment = line.startsWith("> ");
  const content = localize(line.replace(/^> /, ""), de)
    .split("$")
    .map((part, i) =>
      i % 2 ? (
        <span key={i} dangerouslySetInnerHTML={{ __html: typeset(part) }} />
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    );
  return experiment ? (
    <div className="try">
      <FlaskConical size={21} />
      <p>{content}</p>
    </div>
  ) : (
    <p>{content}</p>
  );
}

export function Guide({
  theory = false,
  Capture,
}: { theory?: boolean } & ExportOptions) {
  const { t, de } = useText();
  const [reading, read] = useState(theory);
  const [index, select] = useState(0);
  const source = chapters[index];
  const title = localize(source.title, de);
  const guide = useRef<HTMLDivElement>(null);
  function go(i: number) {
    select(i);
    guide.current?.closest("dialog")?.scrollTo(0, 0);
  }
  return (
    <div ref={guide} className="handbook">
      <div className="guideTabs">
        {[
          t("Quick start", "Schnellstart"),
          t("Theory & derivations", "Theorie & Herleitungen"),
        ].map((name, i) => (
          <button
            key={i}
            aria-pressed={reading === Boolean(i)}
            onClick={() => read(Boolean(i))}
          >
            {name}
          </button>
        ))}
      </div>
      {reading ? (
        <>
          <div className="chapterNav">
            <button
              aria-label={t("Previous chapter", "Voriges Kapitel")}
              disabled={!index}
              onClick={() => go(index - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <select
              aria-label={t("Chapter", "Kapitel")}
              value={index}
              onChange={(e) => go(+e.target.value)}
            >
              {chapters.map(({ title }, i) => (
                <option value={i} key={i}>
                  {String(i + 1).padStart(2, "0")} · {localize(title, de)}
                </option>
              ))}
            </select>
            <button
              aria-label={t("Next chapter", "Nächstes Kapitel")}
              disabled={index === chapters.length - 1}
              onClick={() => go(index + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <article className="chapter" key={index}>
            <h3>
              {title}
              {Capture && <Capture title={title} de={de} />}
            </h3>
            {source.lines.map((line, i) =>
              line.startsWith("= ") ? (
                <div
                  key={i}
                  className="formula"
                  dangerouslySetInnerHTML={{
                    __html: typeset(line.slice(2), true),
                  }}
                />
              ) : (
                <Paragraph key={i} line={line} de={de} />
              ),
            )}
          </article>
          {index + 1 < chapters.length && (
            <button className="nextChapter" onClick={() => go(index + 1)}>
              {localize(chapters[index + 1].title, de)}{" "}
              <ChevronRight size={18} />
            </button>
          )}
        </>
      ) : (
        <QuickGuide Capture={Capture} />
      )}
    </div>
  );
}

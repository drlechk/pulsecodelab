# Pulse Code Lab

[Home / Startseite](https://drlechk.github.io/pulsecodelab/) · [Open lab / Labor öffnen](https://drlechk.github.io/pulsecodelab/run.html) · [GitHub Actions](https://github.com/drlechk/pulsecodelab/actions/workflows/build.yml)

Follow a bit stream from the transmitter to the receiver. Select a symbol to compare its pulse, the transmitted waveform, the filtered and noisy signal, the decision and the recovered bits. The [home page](https://drlechk.github.io/pulsecodelab/) includes an interactive eye diagram. Adjust its signal-to-noise ratio and use the arrow to open the lab at that setting.

**Deutsch** · Verfolge eine Bitfolge vom Sender bis zum Empfänger. Wähle ein Symbol und vergleiche Einzelpuls, Sendesignal, gefiltertes und verrauschtes Empfangssignal, Pegelentscheidung und Ausgangsbits. Auf der [Startseite](https://drlechk.github.io/pulsecodelab/) lässt sich der Signal-Rausch-Abstand direkt am Augendiagramm verändern. Der Pfeil öffnet das Labor mit dieser Einstellung.

The four readings in each view show the formula, the current inputs and the result. Move a slider to follow the calculation. The **Signal flow graph** follows the selected word through the weighted impulse train to the transmitted waveform. Use its arrows to step through the same symbols as in the waveform.

**Deutsch** · Die vier Messwerte jeder Ansicht zeigen Formel, eingesetzte Werte und Ergebnis. Bewege einen Regler, um die Rechnung mitzuverfolgen. Der **Signalflussgraph** zeigt, wie aus dem ausgewählten Codewort über gewichtete Impulse das Sendesignal entsteht. Mit seinen Pfeilen wechselst du auch das markierte Symbol im Signalverlauf.

## Offline

[Download PulseCodeLab-v0.1.0.html](https://github.com/drlechk/pulsecodelab/releases/download/v0.1.0/PulseCodeLab-v0.1.0.html) · [Releases](https://github.com/drlechk/pulsecodelab/releases)

Choose **Download offline** on the home page and open **`PulseCodeLab-v0.1.0.html`** in a browser. The file includes the simulator, guide, KaTeX, fonts, SVG graphics and third-party notices. English and dark mode are the defaults. The globe switches languages and the sun or moon switches themes. Both preferences are stored locally when available. No server, npm installation or internet connection is needed to run it.

**Deutsch** · Wähle auf der Startseite **Offline herunterladen** und öffne **`PulseCodeLab-v0.1.0.html`** im Browser. Die Datei enthält Simulation, Anleitung, KaTeX, Schriften, SVG-Grafiken und Lizenzhinweise. Beim ersten Start sind Englisch und der dunkle Modus aktiv. Der Globus wechselt die Sprache, Sonne oder Mond das Design. Der Browser speichert beide Einstellungen lokal, sofern möglich. Die Datei läuft ohne Server, npm oder Internetzugang.

## Guide / Anleitung

Open **Theory** on the home page or **Guide → Theory & derivations** in the lab. Each of the 16 chapters ends with an experiment. In the lab, the camera icon at the top right of a card saves a PNG at twice the display resolution. Pause to inspect a particular sample before exporting.

**Deutsch** · Öffne **Theorie** auf der Startseite oder **Anleitung → Theorie & Herleitungen** im Labor. Jedes der 16 Kapitel endet mit einem Experiment. Im Labor speichert das Kamerasymbol oben rechts die jeweilige Karte als PNG mit doppelter Auflösung. Pausiere für einen bestimmten Abtastwert die Wiedergabe vor dem Export.

| Chapters | Topics | Themen |
| --- | --- | --- |
| 01–05 | Signal path, ideal low-pass filter, sinc, Nyquist, spectral replicas, raised cosine, rectangular pulses and echo | Signalweg, idealer Tiefpass, si-Funktion, Nyquist, Spektralkopien, Kosinus-Rolloff, Rechteckpulse und Echo |
| 06–09 | PAM, Gray labeling, bounded and Gaussian noise, symbol errors, power density and Shannon capacity | PAM, Gray-Zuordnung, begrenztes und gaußförmiges Rauschen, Symbolfehler, Leistungsdichte und Shannon-Kapazität |
| 10–12 | Sampling, aliasing, PCM, quantization noise, μ-law and A-law | Abtastung, Aliasing, PCM, Quantisierungsrauschen, μ- und A-Kennlinie |
| 13–16 | Eight line codes, eye opening, timing, live FFT and QAM | Acht Leitungscodes, Augenöffnung, Abtastzeitpunkt, Live-FFT und QAM |

## Kilo & Mega

Use the three lists in **Parameters** to set symbol rate, bit rate and channel bandwidth. Choosing **Mega** multiplies all rates and frequencies by 1,000 across all tabs. For example, 16-QAM at 100 Mbit/s carries four bits per symbol, so the symbol rate is 25 MBd and the period is 40 ns. For ideal sinc pulses choose the **Nyquist** entry at 12.5 MHz per axis. The passband width is 25 MHz. Playback still starts at four displayed symbols per second.

**Deutsch** · Unter **Parameter** stehen drei Auswahllisten für Symbolrate, Bitrate und Bandbreite. **Mega** erhöht alle Raten und Frequenzen in allen Ansichten um den Faktor 1000. Bei 16-QAM mit 100 Mbit/s trägt jedes Symbol vier Bit. Das ergibt 25 MBd und 40 ns Symboldauer. Wähle für ideale sinc-Pulse den Eintrag **Nyquist** bei 12,5 MHz je Achse. Die Bandpassbreite beträgt 25 MHz. Die Wiedergabe startet weiterhin mit vier angezeigten Symbolen pro Sekunde.

- The bandwidth list is limited to 16 times the current symbol rate by the simulation grid of 32 samples per symbol. Fixed noise density is specified per kHz in both ranges. In PCM, selecting a bit rate adjusts the sampling rate at the chosen word length.
- Bei 32 Abtastwerten pro Symbol begrenzt das Simulationsraster die Bandbreite auf die 16-fache Symbolrate. Die feste Rauschdichte bezieht sich in beiden Bereichen auf ein kHz. Bei PCM ändert die Bitratenauswahl die Abtastrate bei der gewählten Wortlänge.

## Experiments / Experimente

| View | Try this | Zum Ausprobieren |
| --- | --- | --- |
| Transmission / Übertragung | Select **Narrow channel**. Move B from 2 to 2.5 kHz and follow the first spectral line of the alternating 5 kBd sequence. | **Enger Kanal** wählen. B von 2 auf 2,5 kHz erhöhen und die erste Spektrallinie der Wechselfolge mit 5 kBd verfolgen. |
| Transmission / Übertragung | Select **Level overlap**. Switch from four to two levels at the same peak voltage. Click the eye to change the sampling time. | **Pegelüberlappung** wählen. Bei gleicher Spitzenspannung von vier auf zwei Pegel wechseln. Ein Klick ins Auge verschiebt die Abtastung. |
| Pulse shaping / Impulsformung | Set the echo to 0.5. At T the two contributions add to 0.5 V. Compare sinc with raised cosine at different bandwidths. | Das Echo auf 0,5 setzen. Bei T beträgt die Summe 0,5 V. Sinc und Kosinus-Rolloff bei verschiedenen Bandbreiten vergleichen. |
| PCM | Lower the sampling rate below twice the tone frequency. Increase the word length and compare quantization error with link errors. | Die Abtastrate unter die doppelte Sinusfrequenz senken. Die Wortlänge erhöhen und Quantisierungsfehler mit Übertragungsfehlern vergleichen. |
| Transmission / Übertragung | Select **Unshaped pulses** and **Next error**. Compare the same block with sinc. The dashed RX signal includes filtering and echo, the solid RX signal adds noise. | **Ungeformte Pulse** und **Nächster Fehler** wählen. Bei gleicher Folge mit sinc vergleichen. Gestrichelt ist RX nach Filterung und Echo, durchgezogen RX mit Rauschen. |
| QAM | Compare 4-, 16- and 64-QAM. Pick a point and switch between the I and Q waveforms. The one-sided bandwidth B per branch corresponds to a passband width of 2B. | 4-, 16- und 64-QAM vergleichen. Einen Punkt wählen und zwischen I- und Q-Verlauf wechseln. Die einseitige Bandbreite B je Zweig entspricht einer Bandpassbreite von 2B. |
| Line codes / Leitungscodes | Enter a repeating bit pattern. Compare transitions and DC content for NRZ-L, AMI and Manchester. | Eine wiederholte Bitfolge eingeben. Flanken und Gleichanteil bei NRZ-L, AMI und Manchester vergleichen. |

**Playback** · Choose 1–128 displayed symbols/s, initially 4. The waveform repeats the input with fresh noise and keeps the physical symbol rate unchanged. Select a column to pause, isolate a pulse and inspect the received voltage. Use **New sequence** for a fresh block.

**Wiedergabe** · Wähle 1–128 angezeigte Symbole pro Sekunde, anfangs 4. Die Anzeige wiederholt die Eingangsfolge mit neuem Rauschen bei unveränderter physikalischer Symbolrate. Ein Klick in eine Spalte pausiert, zeigt den Einzelpuls und die Empfangsspannung. **Neue Bitfolge** erzeugt einen neuen Block.

**Spectrum** · Live applies a Hann window to the visible TX and RX samples. Block uses all 512 symbols. The two-sided FFT uses 1 V as its coherent amplitude reference. The QAM spectrum uses the complex signal I + jQ. Pause freezes both the signal and the spectrum.

**Spektrum** · Live wendet ein Hann-Fenster auf die sichtbaren TX- und RX-Abtastwerte an. Block verwendet alle 512 Symbole. Die zweiseitige FFT bezieht die kohärente Amplitude auf 1 V. Bei QAM wird das komplexe Signal I + jQ ausgewertet. Pause hält Signal und Spektrum an.

## Model / Modell

- Random samples come from the browser’s Web Crypto API. Gaussian draws use the Box–Muller transform. The filtered noise blocks overlap with sine and cosine weights to preserve expected power and keep the active section continuous. The UI holds selected readings during playback. Use **Noise n(t)** to inspect the actual additive term.
- Die Zufallswerte stammen aus der Web-Crypto-API des Browsers. Die Box-Muller-Transformation liefert gaußverteilte Werte. Sinus- und Kosinusgewichte überblenden gefilterte Rauschblöcke bei konstanter erwarteter Leistung und stetigem Übergang. Die Messzeile hält den gewählten Wert während der Wiedergabe fest. **Rauschen n(t)** zeigt den tatsächlich addierten Anteil.

- Each periodic FFT block contains 512 symbols with 32 samples per symbol. TX and RX use the same clock, with an adjustable receiver offset. The displayed BER counts all bit errors in that block. The waveform shows an excerpt. The eye overlays 128 windows of length 2T.
- Jeder periodische FFT-Block enthält 512 Symbole mit 32 Abtastwerten pro Symbol. Sender und Empfänger nutzen einen gemeinsamen Takt mit einstellbarem Abtastversatz. Die BER erfasst alle Bitfehler des Blocks. Das Zeitsignal zeigt einen Ausschnitt. Das Auge überlagert 128 Fenster der Länge 2T.
- The ideal low-pass filter has one-sided bandwidth B. Gaussian noise is filtered to B with either fixed expected SNR or fixed one-sided density. Bounded uniform noise is added independently at the receiver after filtering. The Shannon curve gives an AWGN reference at the indicated power ratio. An echo adds a copy delayed by exactly T.
- Der ideale Tiefpass hat die einseitige Bandbreite B. Gaußrauschen wird auf B begrenzt, mit festem Soll-SNR oder konstanter einseitiger Dichte. Begrenztes Gleichverteilungsrauschen wird nach der Filterung unabhängig am Empfänger addiert. Die Shannon-Kurve liefert einen AWGN-Vergleichswert beim angezeigten Leistungsverhältnis. Das Echo addiert eine um T verzögerte Kopie.
- PCM uses a mid-rise quantizer over ±1 V with optional continuous μ-law or A-law companding. The last incomplete block is padded with zero bits. The decoder holds each output value for one sampling interval. The app models baseband signals and uses no hardware.
- PCM verwendet einen Midrise-Quantisierer über ±1 V mit optionaler kontinuierlicher μ- oder A-Kennlinie. Freie Bitpositionen am Blockende werden mit Nullen gefüllt. Der Decoder hält jeden Ausgabewert ein Abtastintervall lang. Die Anwendung simuliert Basisbandsignale ohne Hardware.

## Development / Entwicklung

Node.js 24+ and npm / Node.js ab Version 24 und npm

```sh
npm ci
npm test
npm run build
npm run test:offline
```

- `npm run dev` starts the local Vite development server. The offline test needs Chrome and opens a copy of the single HTML file in an isolated offline browser context.
- `npm run dev` startet den lokalen Vite-Entwicklungsserver. Der Offline-Test benötigt Chrome und öffnet eine Kopie der einzelnen HTML-Datei in einem isolierten Browserkontext ohne Netzwerk.

The source templates in the repository load TypeScript. Use **`dist/index.html`** and **`dist/run.html`** from the build for distribution. Both pages embed their own scripts, styles and fonts. Keep them together for the links on the home page. The lab works by itself. The build also writes an identical copy named `dist/PulseCodeLab-v<version>.html` for releases. Edit `src/theory.txt` to update the bilingual guide. Each heading begins with `#`, shared display math with `=` and an experiment with `>`. Separate translations with ` | ` and enclose inline math in `$`.

**Deutsch** · Die Vorlagen im Repository laden TypeScript. Verteile nach dem Build **`dist/index.html`** und **`dist/run.html`**. Beide Seiten enthalten ihre Skripte, Stile und Schriften. Die Links auf der Startseite setzen beide Dateien im selben Ordner voraus. Das Labor funktioniert allein. Für Releases erzeugt der Build zusätzlich die identische Datei `dist/PulseCodeLab-v<version>.html`. Die zweisprachigen Inhalte stehen in `src/theory.txt`. Überschriften beginnen mit `#`, gemeinsame Formeln mit `=` und Experimente mit `>`. Zwischen den Übersetzungen steht ` | `. Formeln im Fließtext stehen zwischen `$`-Zeichen.

## GitHub Pages

[The workflow](.github/workflows/build.yml) uses Node.js 24. Pull requests to `main` run numerical and formula tests, type checking, the production build and offline Chrome tests including PNG downloads. Actions stores the standalone lab as the **pulse-code-lab** artifact. Successful pushes and manual runs on `main` also deploy the contents of `dist/` to GitHub Pages. For a fork, select **GitHub Actions** as the deployment source under **Settings → Pages**.

**Deutsch** · [Der Workflow](.github/workflows/build.yml) verwendet Node.js 24. Pull Requests nach `main` durchlaufen Rechen- und Formeltests, Typprüfung, Build und Offline-Tests in Chrome einschließlich PNG-Downloads. Actions archiviert das Labor als **pulse-code-lab**. Erfolgreiche Pushes und manuelle Läufe auf `main` veröffentlichen den Inhalt von `dist/` auf GitHub Pages. Für einen Fork unter **Settings → Pages** die Quelle **GitHub Actions** wählen.

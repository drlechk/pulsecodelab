import { chromium } from "playwright-core";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, readFile, copyFile, unlink, rmdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const directory = await mkdtemp(join(tmpdir(), "pulse-code-"));
const version = JSON.parse(await readFile("package.json", "utf8")).version;
const fileName = "PulseCodeLab-v" + version + ".html";
const file = join(directory, fileName);
try {
  await copyFile(resolve("dist", fileName), file);
  assert.deepEqual(await readFile(file), await readFile("dist/run.html"));
  const ctx = await browser.newContext({
    offline: true,
    viewport: { width: 1440, height: 1000 },
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const home = pathToFileURL(resolve("dist/index.html")).href;
  page.on("request", (r) => {
    if (
      !/^(data:|blob:)/.test(r.url()) &&
      ![home, pathToFileURL(file).href].includes(r.url())
    )
      errors.push(r.url());
  });
  await page.goto(pathToFileURL(file).href);
  await page.waitForSelector("h1");
  async function inspect(name) {
    await page.evaluate(() => document.fonts.ready);
    if (process.env.PULSE_SCREENSHOTS)
      await page.screenshot({ path: join(tmpdir(), "pulse-" + name + ".png") });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " has horizontal overflow",
    );
    assert.ok(
      !/NaN|undefined|Infinity/.test(await page.locator("body").innerText()),
      name + " has invalid values",
    );
  }
  const control = (name) => page.getByLabel(name, { exact: true });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const tab = (name) => page.locator("nav").getByText(name, { exact: true });
  const values = () =>
    page.locator(".results .metrics strong").allTextContents();
  const inputs = () =>
    page
      .locator(".results .metrics .substitution annotation")
      .allTextContents();
  const flow = page.locator(".flowStages");
  const waveform = () =>
    flow.locator(".flowStage:last-child path").last().getAttribute("d");
  async function checkPNG(label, name) {
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 14000 }),
      button(label).click(),
    ]);
    const bytes = await readFile(await download.path());
    assert.equal(bytes.toString("ascii", 1, 4), "PNG");
    assert.ok(bytes.length > 8000);
    if (process.env.PULSE_SCREENSHOTS)
      await download.saveAs(join(tmpdir(), "pulse-" + name + ".png"));
  }
  await inspect("main");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  await checkPNG("Save PNG · Signal waveform", "export");
  await checkPNG("Save PNG · Eye diagram", "exp-eye");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.deepEqual((await values()).slice(0, 3), [
    "4 kbit/s",
    "8 kBd",
    "16.3 kbit/s",
  ]);
  assert.equal(await control("Playback speed").inputValue(), "4");
  assert.equal((await inputs()).length, 4);
  assert.match((await inputs())[2], /10\^\{12\/10\}/);
  await control("Signal-to-noise ratio").press("ArrowRight");
  assert.match((await inputs())[2], /10\^\{13\/10\}/);
  assert.equal((await values())[2], "17.56 kbit/s");
  await control("Signal-to-noise ratio").press("ArrowLeft");
  await control("Bandwidth slider").press("ArrowRight");
  assert.equal((await values())[1], "9 kBd");
  assert.match((await inputs())[2], /4\.5\\log/);
  await control("Bandwidth slider").press("ArrowLeft");
  await control("Repeating bits").fill("01");
  await flow.scrollIntoViewIfNeeded();
  await inspect("flow");
  assert.equal(await flow.locator(".flowStage").count(), 3);
  assert.deepEqual(
    await flow.locator(".flowStage:first-child text").allTextContents(),
    ["0", "1", "0", "1", "0", "1"],
  );
  assert.deepEqual(
    await flow.locator(".flowStage:nth-child(3) text").allTextContents(),
    ["-1", "1", "-1", "1", "-1", "1"],
  );
  await button("Next codeword").click();
  assert.equal(
    await page.locator(".symbolReadout .navBits b").innerText(),
    "#10",
  );
  const sinc = await waveform();
  await control("Pulse shape").selectOption("rect");
  assert.notEqual(await waveform(), sinc);
  await checkPNG("Save PNG · Signal flow graph", "exp-flow");
  await button("Reset parameters").click();
  await control("Noise model").selectOption("white");
  await control("Noise density").press("Home");
  await inspect("density");
  await control("Noise model").selectOption("uniform");
  await control("Peak noise").press("Home");
  assert.equal((await values())[2], "∞ kbit/s");
  await button("Reset parameters").click();
  await button("Mega").click();
  assert.deepEqual((await values()).slice(0, 3), [
    "4 Mbit/s",
    "8 MBd",
    "16.3 Mbit/s",
  ]);
  assert.match(await page.locator(".scopeBar").innerText(), /250 ns/);
  assert.match(await page.locator(".fftControls").innerText(), /4 µs/);
  assert.match(await page.locator("svg[aria-label=FFT]").textContent(), /MHz/);
  await control("Modulation").selectOption("4");
  await control("Bit rate").selectOption("100");
  assert.equal(await control("Symbol rate").inputValue(), "50");
  await control("Bandwidth").selectOption("25");
  assert.equal((await values())[1], "50 MBd");
  await inspect("mega");
  await control("Symbol rate").selectOption("1000");
  await control("Bandwidth").selectOption("500");
  assert.equal((await values())[0], "2000 Mbit/s");
  await inspect("fast");
  await control("Modulation").selectOption("qam64");
  await control("Bit rate").selectOption("100");
  await control("Bandwidth per axis").selectOption({
    label: "8.333 MHz · Nyquist",
  });
  assert.equal(
    Number(await control("Bandwidth per axis").inputValue()),
    100 / 12,
  );
  await control("Bandwidth per axis").selectOption("12.5");
  assert.equal((await values())[0], "100 Mbit/s");
  assert.match((await inputs())[0], /log_2 64/);
  assert.match((await inputs())[2], /2\\cdot 12\.5/);
  assert.match(await page.locator(".iqInfo").innerText(), /25 MHz/);
  await control("Modulation").selectOption("qam16");
  assert.ok(
    Math.abs(Number(await control("Symbol rate").inputValue()) - 100 / 6) <
      1e-8,
  );
  await button("Reset parameters").click();
  await tab("Transmission").click();
  await button("Reset parameters").click();
  await button("Noise n(t)").click();
  assert.equal(await page.locator(".noiseTrace").count(), 1);
  await button("Noise n(t)").click();
  const noisy = await page.locator(".measuredRx").getAttribute("d");
  const clean = await page.locator(".cleanRx").getAttribute("d");
  await button("New noise").click();
  assert.notEqual(await page.locator(".measuredRx").getAttribute("d"), noisy);
  assert.equal(await page.locator(".cleanRx").getAttribute("d"), clean);
  assert.notEqual(
    await page.locator(".cleanRx").getAttribute("d"),
    await page.locator(".measuredRx").getAttribute("d"),
  );
  await button("RX before noise").click();
  assert.equal(await page.locator(".cleanRx").count(), 0);
  await button("RX before noise").click();
  await control("Preset").selectOption("unshaped");
  await inspect("rect");
  assert.ok(parseFloat((await values())[3]) > 0);
  await button("Next error").click();
  await page.locator(".bitFlow .wrong").waitFor();
  await button("Compare with sinc").click();
  assert.equal((await values())[3], "0.00 %");
  await button("Reset parameters").click();
  await control("Modulation").selectOption("qam16");
  await inspect("iq");
  await checkPNG(
    await page.locator(".panel:has(.iq) .capture").getAttribute("aria-label"),
    "exp-iq",
  );
  await page.locator(".iq").click({ position: { x: 140, y: 175 } });
  await button("Q").click();
  const pinned = await page.locator(".iqInfo table").innerText();
  await control("Playback speed").selectOption("128");
  await button("Run").click();
  await page.waitForTimeout(1400);
  assert.equal(await page.locator(".iqInfo table").innerText(), pinned);
  await button("Pause").click();
  await page.getByText("Signal waveform · Q", { exact: true }).waitFor();
  assert.equal((await values())[0], "16 kbit/s");
  await control("Modulation").selectOption("qam64");
  await tab("Transmission").click();
  assert.equal(await control("Modulation").inputValue(), "2");
  await tab("QAM").click();
  assert.equal(await control("Modulation").inputValue(), "qam64");
  await tab("Transmission").click();
  await control("Modulation").selectOption("pcm");
  await inspect("pcm-input");
  await control("Modulation").selectOption("2");
  await button("Reset parameters").click();
  await button("Guide").click();
  await page.waitForSelector(".quickCard .katex");
  await button("Theory & derivations").click();
  assert.equal(await control("Chapter").locator("option").count(), 16);
  await button("Next chapter").click();
  await page.waitForSelector(".chapter .katex-display");
  await inspect("theory");
  await checkPNG("Save PNG · Ideal low-pass filter and sinc", "exp-guide");
  await control("Chapter").selectOption("15");
  assert.match(await page.locator(".chapter h3").innerText(), /QAM/);
  await page.keyboard.press("Escape");
  await button("Zoom in").click();
  assert.equal(await page.locator(".wave .bit").count(), 16);
  await button("Zoom out").click();
  await button("Expand").first().click();
  await page.locator("dialog").waitFor();
  await page.keyboard.press("Escape");
  const eye = page.getByRole("img", { name: "Eye" });
  await eye.click({ position: { x: 155, y: 80 } });
  assert.notEqual(await control("Sampling offset").inputValue(), "0");
  await control("Preset").selectOption("levels");
  assert.ok(parseFloat((await values())[3]) > 0);
  await control("Modulation").selectOption("2");
  assert.equal((await values())[3], "0.00 %");
  await button("Reset parameters").click();
  await control("Playback speed").selectOption("128");
  await button("Run").click();
  const bits = await page.locator(".wave").textContent();
  const reading = await page.locator(".symbolReadout").textContent();
  const fft = () =>
    page
      .locator('svg[aria-label="FFT"] path[stroke]')
      .first()
      .getAttribute("d");
  const live = await fft();
  await page.waitForTimeout(450);
  assert.notEqual(await fft(), live);
  assert.equal(await page.locator(".symbolReadout").textContent(), reading);
  await button("Block · 512 T").click();
  const block = await fft();
  await page.waitForTimeout(200);
  assert.equal(await fft(), block);
  await button("Live · 16 T").click();
  await page.waitForFunction(
    (old) => document.querySelector(".wave").textContent !== old,
    bits,
  );
  await button("Pause").click();
  await page.waitForTimeout(100);
  const frozen = await fft();
  await page.waitForTimeout(200);
  assert.equal(await fft(), frozen);
  await page.locator('svg[aria-label="FFT"]').scrollIntoViewIfNeeded();
  await inspect("fft");
  await page.evaluate(() => window.scrollTo(0, 0));
  await button("Switch to German").click();
  await button("Heller Modus").click();
  await page.setViewportSize({ width: 1280, height: 850 });
  await inspect("de");
  await control("Beispiel").selectOption("narrow");
  assert.equal((await values())[3], "50,00 %");
  assert.equal((await values())[2], "—");
  await inspect("narrow");
  await tab("Impulsformung").click();
  await button("Mega").click();
  assert.equal((await values())[1], "250 ns");
  await inspect("pulse");
  assert.deepEqual(
    await flow.locator(".flowStage:first-child text").allTextContents(),
    ["0", "1"],
  );
  await control("Impulsform").selectOption("rc");
  await control("Roll-off α").press("End");
  await tab("PCM").click();
  await control("Bitrate").selectOption("64");
  assert.equal(await control("Abtastrate").inputValue(), "16");
  assert.equal(await control("Symbolrate").inputValue(), "32");
  await control("Symbolrate").selectOption("16");
  assert.equal(await control("Abtastrate").inputValue(), "8");
  await inspect("pcm");
  assert.match((await inputs())[0], /4\\cdot 8/);
  const oldSqnr = (await inputs())[2];
  await control("Amplitude").press("ArrowLeft");
  assert.notEqual((await inputs())[2], oldSqnr);
  await control("Quantisierung").selectOption("mu");
  await control("Sinusfrequenz").press("End");
  await page.getByText(/Aliasing oder/).waitFor();
  await tab("Leitungscodes").click();
  await control("Symbolrate").selectOption("100");
  assert.equal((await values())[0], "100 Mbit/s");
  await inspect("line");
  assert.match(await flow.innerText(), /Manchester/);
  assert.match(
    await flow.locator(".flowStage:nth-child(3) text").first().textContent(),
    /^(1\/-1|-1\/1)$/,
  );
  await control("Leitungscode").selectOption("AMI");
  await tab("Übertragung").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await inspect("mobile");
  await button("Parameter").click();
  await control("Modulation").selectOption("16");
  await control("Bitrate").selectOption("100");
  await control("Bandbreite").selectOption("12.5");
  await inspect("smallRates");
  await button("Schließen").click();
  await inspect("mobile-pam");
  await tab("QAM").click();
  await inspect("mobile-iq");
  await flow.scrollIntoViewIfNeeded();
  await inspect("mobile-flow");
  await page.reload();
  await button("Auf Englisch umschalten").waitFor();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  await button("Dunkler Modus").click();
  await button("Anleitung").click();
  await button("Theorie & Herleitungen").click();
  await control("Kapitel").selectOption("3");
  await page.locator(".chapter .try").waitFor();
  await inspect("smallGuide");
  await checkPNG("PNG speichern · Spektralkopien und Roll-off", "exp-mobile");
  assert.ok(
    await page
      .locator("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => localStorage.clear());
  await page.goto(home);
  await page.waitForSelector("h1");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  await inspect("landing");
  assert.deepEqual(
    await page
      .locator("a[download]")
      .evaluateAll((nodes) => nodes.map((a) => a.download)),
    [fileName, fileName],
  );
  assert.equal(
    await page.locator("footer a").getAttribute("href"),
    "https://github.com/drlechk/pulsecodelab",
  );
  assert.equal(
    await page.locator(".buttons [download]").getAttribute("href"),
    "./run.html",
  );
  assert.equal(await page.locator(".experiment a").count(), 5);
  await control("Signal-to-noise ratio").press("End");
  assert.equal(
    await page.locator(".instrument a").getAttribute("href"),
    "./run.html?snr=36#transmission",
  );
  assert.equal(await page.locator(".capture").count(), 0);
  await button("Theory").click();
  await page.waitForSelector(".chapter .katex");
  assert.equal(await page.locator(".capture").count(), 0);
  await page.keyboard.press("Escape");
  await button("Switch to German").click();
  await button("Design wechseln").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await inspect("smallLanding");
  assert.deepEqual(errors, []);
  console.log("Standalone Chrome test passed in offline mode.");
} finally {
  await browser.close();
  await unlink(file);
  await rmdir(directory);
}

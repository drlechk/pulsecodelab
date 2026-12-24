import source from "./theory.txt?raw";
import katex from "katex";

// One bilingual paragraph per line. Display equations are common to both languages.
export const chapters = source
  .trim()
  .split(/^# /m)
  .filter(Boolean)
  .map((section) => {
    const [title, ...lines] = section.trim().split(/\r?\n/);
    return { title, lines: lines.filter(Boolean) };
  });
export const localize = (line: string, de: boolean) =>
  line.split(" | ")[Number(de)];
export const typeset = (tex: string, displayMode = false) =>
  katex.renderToString(tex, {
    displayMode,
    strict: "error",
    throwOnError: true,
  });

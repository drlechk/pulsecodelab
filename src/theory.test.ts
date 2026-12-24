import { it, expect } from "vitest";
import { chapters, typeset } from "./theory";
for (const { title, lines } of chapters) {
  it("renders both translations of " + title, () => {
    expect(lines.at(-1)).toMatch(/^> /);
    for (const line of [title, ...lines]) {
      if (line.startsWith("= ")) {
        typeset(line.slice(2), true);
        continue;
      }
      const translations = line.split(" | ");
      expect(translations, line).toHaveLength(2);
      for (const text of translations) {
        expect(text.trim()).toBeTruthy();
        const parts = text.split("$");
        expect(parts.length % 2, text).toBe(1);
        parts.forEach((tex, i) => {
          if (i % 2) typeset(tex);
        });
      }
    }
  });
}

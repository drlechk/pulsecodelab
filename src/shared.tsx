import { useLayoutEffect, useState } from "react";
function pref(key: string, fallback = false) {
  try {
    const stored = localStorage.getItem("pulse-" + key);
    return stored === null ? fallback : stored === "true";
  } catch {
    return fallback;
  }
}
export function usePreferences() {
  const [de, setDe] = useState(() => pref("de")),
    [dark, setDark] = useState(() => pref("dark", true));
  useLayoutEffect(() => {
    document.documentElement.lang = de ? "de" : "en";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#0e1120" : "#ffffff");
    try {
      localStorage.setItem("pulse-de", String(de));
      localStorage.setItem("pulse-dark", String(dark));
    } catch {
      /* optional preferences */
    }
  }, [de, dark]);
  return {
    de,
    dark,
    toggleLang: () => setDe(!de),
    toggleTheme: () => setDark(!dark),
  };
}
export function Brand() {
  return (
    <>
      {" "}
      <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden>
        <defs>
          <linearGradient id="logo" x2="1" y2="1">
            <stop stopColor="#8a6cff" />
            <stop offset="1" stopColor="#5030dd" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="11" fill="url(#logo)" />
        <path
          d="M5 22h6V11h6v18h6V15h6v7h6"
          stroke="white"
          fill="none"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      Pulse Code Lab
    </>
  );
}
export const sections = [
  "transmission",
  "pulse-shaping",
  "pcm",
  "line-codes",
  "qam",
];
export const repository = "https://github.com/drlechk/PulseCodeLab";

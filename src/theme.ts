export type ThemePref = "system" | "light" | "dark";

const META = () => document.querySelector('meta[name="color-scheme"]');

export function readThemePref(): ThemePref {
  try {
    const stored = localStorage.getItem("color-scheme");
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* ignore */
  }
  return "system";
}

export function resolvedTheme(pref: ThemePref = readThemePref()): "light" | "dark" {
  if (pref === "light" || pref === "dark") return pref;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyThemePref(pref: ThemePref) {
  const meta = META();
  if (meta) meta.setAttribute("content", pref === "system" ? "light dark" : pref);
  try {
    if (pref === "system") localStorage.removeItem("color-scheme");
    else localStorage.setItem("color-scheme", pref);
  } catch {
    /* ignore */
  }
}

export function cycleThemePref(current: ThemePref): ThemePref {
  const rendered = resolvedTheme(current);
  const target = rendered === "dark" ? "light" : "dark";
  const system = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  return target === system ? "system" : target;
}

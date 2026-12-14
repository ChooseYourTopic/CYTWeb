// Light/dark appearance (Dec 9 2026, modelled on LeadInterlink's toggle).
// The choice lives in this browser's localStorage and is painted onto <html
// data-theme> before first paint by THEME_BOOTSTRAP, so there is no flash.
// Dark is the default: nobody's view changes until they flip the switch.

export type Theme = "light" | "dark";
export const THEME_KEY = "cyt_theme";

export const THEME_BOOTSTRAP = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');document.documentElement.setAttribute('data-theme',t==='light'?'light':'dark');}catch(e){}})();`;

export function currentTheme(): Theme {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

export function applyTheme(t: Theme): void {
  document.documentElement.setAttribute("data-theme", t);
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    // Private mode etc.: the switch still works for this page view.
  }
}

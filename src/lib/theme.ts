/**
 * Light / dark theme. The choice is per device (localStorage), so each person picks what suits their screen.
 * "system" follows the device setting and updates live when it changes.
 */
export type ThemePreference = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "serviol-theme";

/** Runs in <head> before the page paints, so there is no flash of the wrong theme. Keep it dependency-free. */
export const themeBootScript = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var p=localStorage.getItem(k)||"system";var m=window.matchMedia("(prefers-color-scheme: dark)");var apply=function(){var pref=localStorage.getItem(k)||"system";document.documentElement.dataset.theme=pref==="dark"||(pref==="system"&&m.matches)?"dark":"light";};apply();m.addEventListener("change",apply);}catch(e){document.documentElement.dataset.theme="light";}})();`;

export function readThemePreference(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

export function applyThemePreference(preference: ThemePreference) {
  try {
    if (preference === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage blocked: the theme still applies for this page view.
  }
  const dark = preference === "dark" || (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

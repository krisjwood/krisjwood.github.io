"use strict";

// Runs synchronously in <head> so the saved/preferred theme is applied before first paint.
(() => {
  let theme = null;
  try {
    theme = JSON.parse(localStorage.getItem("kriswood.theme")); // stored as JSON by index.js
  } catch {
    /* storage unavailable - fall back to the OS preference */
  }
  if (theme !== "dark" && theme !== "light") {
    theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  document.documentElement.dataset.theme = theme;
})();

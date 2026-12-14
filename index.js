"use strict";

const CV_WGET_COMMAND = "wget krisjwood.github.io/kris_wood_cv.pdf";
const SNACKBAR_MS = 2000;
const COPY_FEEDBACK_MS = 2000;
const KILIMANJARO_TOTAL_NZD = 230000;

// Public, keyless, CORS-enabled price APIs (CoinGecko first, Coinbase as fallback).
const COINGECKO_URL =
  "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=nzd,usd,gbp&include_last_updated_at=true";
const COINBASE_SPOT_URL = "https://api.coinbase.com/v2/prices";
const RATES_TTL_MS = 60 * 60 * 1000; // re-use a fetched rate for an hour

const STORAGE = {
  theme: "kriswood.theme",
  palette: "kriswood.palette",
  rates: "kriswood.rates",
};

const $ = (id) => document.getElementById(id);

/* ---------- Safe localStorage helpers ---------- */

function readStored(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable - the feature just won't persist */
  }
}

function removeStored(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/* ---------- Theme (light / dark) ---------- */

function currentTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function updateThemeToggle() {
  const toggle = $("theme-toggle");
  if (!toggle) return;
  const dark = currentTheme() === "dark";
  toggle.querySelector("i").className = dark ? "fa-solid fa-sun" : "fa-solid fa-moon";
  toggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
}

function toggleTheme() {
  const next = currentTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  writeStored(STORAGE.theme, next);
  updateThemeToggle();
}

/* ---------- Background palette (saved between visits) ---------- */

// Bright but readable colours: random hue, fixed saturation and lightness.
function randomHexColor() {
  const hue = Math.random() * 360;
  const sat = 0.75;
  const light = 0.62;
  const a = sat * Math.min(light, 1 - light);
  const channel = (n) => {
    const k = (n + hue / 30) % 12;
    const value = light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

function getSections() {
  return [...document.querySelectorAll(".section")];
}

function applyPalette(colors) {
  getSections().forEach((section, i) => section.style.setProperty("--bg", colors[i]));
  $("palette-reset")?.removeAttribute("hidden");
}

function setBackgroundColor() {
  const colors = getSections().map(randomHexColor);
  applyPalette(colors);
  writeStored(STORAGE.palette, colors);
}

function resetBackgroundColors() {
  getSections().forEach((section) => section.style.setProperty("--bg", section.dataset.defaultBg));
  removeStored(STORAGE.palette);
  $("palette-reset")?.setAttribute("hidden", "");
}

function restoreSavedPalette() {
  const sections = getSections();
  sections.forEach((section) => {
    section.dataset.defaultBg = section.style.getPropertyValue("--bg");
  });
  const saved = readStored(STORAGE.palette);
  const valid =
    Array.isArray(saved) &&
    saved.length === sections.length &&
    saved.every((c) => /^#[0-9a-f]{6}$/i.test(c));
  if (valid) applyPalette(saved);
}

/* ---------- Section dots & keyboard navigation ---------- */

function setupSectionNav() {
  const sections = getSections();
  if (sections.length < 2) return;

  let current = 0;
  const dots = sections.map((section, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "section-dot";
    dot.setAttribute("aria-label", `Go to section ${i + 1} of ${sections.length}`);
    dot.addEventListener("click", () => goTo(i));
    return dot;
  });

  const nav = document.createElement("nav");
  nav.className = "section-dots";
  nav.setAttribute("aria-label", "Sections");

  const makeArrow = (icon, label, step) => {
    const arrow = document.createElement("button");
    arrow.type = "button";
    arrow.className = "section-arrow";
    arrow.setAttribute("aria-label", label);
    const glyph = document.createElement("i");
    glyph.className = `fa-solid ${icon}`;
    glyph.setAttribute("aria-hidden", "true");
    arrow.append(glyph);
    arrow.addEventListener("click", () => goTo(current + step));
    return arrow;
  };
  const upArrow = makeArrow("fa-chevron-up", "Previous section", -1);
  const downArrow = makeArrow("fa-chevron-down", "Next section", 1);

  nav.append(upArrow, ...dots, downArrow);
  document.body.append(nav);

  function goTo(index) {
    const target = sections[Math.min(Math.max(index, 0), sections.length - 1)];
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function markCurrent(index) {
    current = index;
    upArrow.disabled = index === 0;
    downArrow.disabled = index === sections.length - 1;
    dots.forEach((dot, i) => {
      if (i === index) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) markCurrent(sections.indexOf(entry.target));
      });
    },
    { rootMargin: "-50% 0px -50% 0px" }
  );
  sections.forEach((section) => observer.observe(section));
  markCurrent(0);

  // Mandatory scroll-snap makes native arrow-key scrolling fiddly, so step section by section.
  const STEP = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };
  document.addEventListener("keydown", (event) => {
    const step = STEP[event.key];
    if (!step || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.target.matches?.("input, textarea, select, button")) return;
    if ($("myModal").style.display === "block") return;
    if (document.querySelector("#egg-terminal:not([hidden])")) return;
    event.preventDefault();
    goTo(current + step);
  });
}

/* ---------- Snackbar ---------- */

let snackbarTimer;

function love() {
  const snackbar = $("snackbar");
  if (!snackbar) return;
  snackbar.classList.add("show");
  clearTimeout(snackbarTimer);
  snackbarTimer = setTimeout(() => snackbar.classList.remove("show"), SNACKBAR_MS);
}

/* ---------- CV page: copy wget command ---------- */

function setupWgetCopy() {
  const snippet = $("wget-snippet");
  if (!snippet) return;

  const originalNodes = [...snippet.childNodes].map((node) => node.cloneNode(true));
  let resetTimer;

  async function copy() {
    let message;
    try {
      await navigator.clipboard.writeText(CV_WGET_COMMAND);
      message = "Copied to clipboard!";
    } catch {
      message = "Couldn't copy - select the text instead";
    }
    snippet.textContent = message;
    clearTimeout(resetTimer);
    resetTimer = setTimeout(
      () => snippet.replaceChildren(...originalNodes.map((node) => node.cloneNode(true))),
      COPY_FEEDBACK_MS
    );
  }

  snippet.addEventListener("click", copy);
  snippet.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      copy();
    }
  });
}

/* ---------- Kilimanjaro currency converter (modal) ---------- */

// rates = { btcNzd, ethNzd, usdPerNzd, gbpPerNzd, time }
const CURRENCIES = {
  usd: {
    symbol: "US$",
    digits: 0,
    convert: (nzd, r) => nzd * r.usdPerNzd,
    unit: (r) => `NZ$1 = US$${r.usdPerNzd.toFixed(3)}`,
  },
  gbp: {
    symbol: "£",
    digits: 0,
    convert: (nzd, r) => nzd * r.gbpPerNzd,
    unit: (r) => `NZ$1 = £${r.gbpPerNzd.toFixed(3)}`,
  },
  nzd: {
    symbol: "NZ$",
    digits: 0,
    convert: (nzd) => nzd,
    unit: () => "the original amount",
  },
  btc: {
    symbol: "₿",
    digits: 2,
    convert: (nzd, r) => nzd / r.btcNzd,
    unit: (r) => `₿1 = NZ$${r.btcNzd.toLocaleString()}`,
  },
  eth: {
    symbol: "Ξ",
    digits: 2,
    convert: (nzd, r) => nzd / r.ethNzd,
    unit: (r) => `Ξ1 = NZ$${r.ethNzd.toLocaleString()}`,
  },
};

let ratesPromise = null;
let latestRates = null;

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} responded ${response.status}`);
  return response.json();
}

function assertValidRates(rates) {
  const ok = [rates.btcNzd, rates.ethNzd, rates.usdPerNzd, rates.gbpPerNzd, rates.time].every(
    (n) => Number.isFinite(n) && n > 0
  );
  if (!ok) throw new Error("Received an invalid exchange rate");
  return rates;
}

async function fetchRatesFromCoinGecko() {
  const { bitcoin, ethereum } = await getJson(COINGECKO_URL);
  return assertValidRates({
    btcNzd: bitcoin.nzd,
    ethNzd: ethereum.nzd,
    usdPerNzd: bitcoin.usd / bitcoin.nzd,
    gbpPerNzd: bitcoin.gbp / bitcoin.nzd,
    time: bitcoin.last_updated_at * 1000,
  });
}

async function fetchRatesFromCoinbase() {
  const spot = async (pair) => Number((await getJson(`${COINBASE_SPOT_URL}/${pair}/spot`)).data.amount);
  const [btcNzd, ethNzd, btcUsd, btcGbp] = await Promise.all(
    ["BTC-NZD", "ETH-NZD", "BTC-USD", "BTC-GBP"].map(spot)
  );
  return assertValidRates({
    btcNzd,
    ethNzd,
    usdPerNzd: btcUsd / btcNzd,
    gbpPerNzd: btcGbp / btcNzd,
    time: Date.now(),
  });
}

function readCachedRates() {
  const cached = readStored(STORAGE.rates);
  try {
    return cached ? { rates: assertValidRates(cached.rates), fetchedAt: cached.fetchedAt } : null;
  } catch {
    return null;
  }
}

async function loadRates() {
  const cached = readCachedRates();
  if (cached && Date.now() - cached.fetchedAt < RATES_TTL_MS) return cached.rates;

  try {
    let rates;
    try {
      rates = await fetchRatesFromCoinGecko();
    } catch {
      rates = await fetchRatesFromCoinbase();
    }
    writeStored(STORAGE.rates, { fetchedAt: Date.now(), rates });
    return rates;
  } catch (error) {
    if (cached) return cached.rates; // stale beats nothing
    throw error;
  }
}

function fetchRates() {
  if (!ratesPromise) {
    ratesPromise = loadRates().catch((error) => {
      ratesPromise = null; // allow a retry next time the modal opens
      throw error;
    });
  }
  return ratesPromise;
}

function renderConversion() {
  if (!latestRates) return;
  const currency = CURRENCIES[$("currency-select").value];
  const amount = currency
    .convert(KILIMANJARO_TOTAL_NZD, latestRates)
    .toLocaleString(undefined, { minimumFractionDigits: currency.digits, maximumFractionDigits: currency.digits });
  $("modalFX").textContent = `NZ$${KILIMANJARO_TOTAL_NZD / 1000}k = ${currency.symbol}${amount}`;
  $("modalFXtime").textContent = `${new Date(latestRates.time).toLocaleString()} (${currency.unit(latestRates)})`;
}

async function openBitcoinModal() {
  $("myModal").style.display = "block";
  $("modalFX").textContent = "Loading...";
  $("modalFXtime").textContent = "";

  try {
    latestRates = await fetchRates();
    renderConversion();
  } catch {
    $("modalFX").textContent = "Couldn't load the exchange rate";
    $("modalFXtime").textContent = "Please try again later.";
  }
}

function closeBitcoinModal() {
  $("myModal").style.display = "none";
}

/* ---------- Wiring ---------- */

document.addEventListener("DOMContentLoaded", () => {
  updateThemeToggle();
  $("theme-toggle")?.addEventListener("click", (event) => {
    event.preventDefault();
    toggleTheme();
  });

  restoreSavedPalette();
  $("palette-btn")?.addEventListener("click", (event) => {
    event.preventDefault();
    setBackgroundColor();
  });
  $("palette-reset")?.addEventListener("click", (event) => {
    event.preventDefault();
    resetBackgroundColors();
  });

  setupSectionNav();
  setupWgetCopy();
  document.querySelectorAll("[data-love]").forEach((el) => el.addEventListener("click", love));

  const modal = $("myModal");
  if (modal) {
    fetchRates().catch(() => {}); // warm the cache; errors are shown on open
    $("bitcoin-link").addEventListener("click", (event) => {
      event.preventDefault();
      openBitcoinModal();
    });
    $("currency-select").addEventListener("change", renderConversion);
    $("modal-close").addEventListener("click", closeBitcoinModal);
    modal.addEventListener("click", (event) => {
      if (event.target === modal) closeBitcoinModal();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeBitcoinModal();
    });
  }
});

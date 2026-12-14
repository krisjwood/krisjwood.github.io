"use strict";

/* Easter egg hunt: 7 hidden eggs, progress saved in localStorage. */
(() => {
  const STORAGE_KEY = "kriswood.eggs";

  const EGGS = {
    konami: {
      name: "Old school",
      hint: "A legendary sequence of keys. Gamers from the 80s know it by heart.",
    },
    thwip: {
      name: "Friendly neighbourhood",
      hint: "One of my stories involves a famous web-slinger. Give it a poke.",
    },
    flip: {
      name: "Flip it",
      hint: "Weekend breakfast is begging to be flipped.",
    },
    proof: {
      name: "Proofing",
      hint: "Good bread can't be rushed. Stay with the loaf a while.",
    },
    terminal: {
      name: "Root access",
      hint: "Real developers have a terminal. Say the magic word that makes machines obey.",
    },
    hearts: {
      name: "Love bomb",
      hint: "The little red hearts in the footer crave attention. Lots of it. Quickly.",
    },
    console: {
      name: "Under the hood",
      hint: "Peek behind the curtain. Developers read the console.",
    },
  };
  const TOTAL = Object.keys(EGGS).length;
  const KONAMI = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];

  /* ---------- State ---------- */

  function loadFound() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return new Set(Array.isArray(saved) ? saved.filter((id) => id in EGGS) : []);
    } catch {
      return new Set();
    }
  }

  function saveFound() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...found]));
    } catch {
      /* private mode etc. - progress just won't persist */
    }
  }

  const found = loadFound();

  /* First-visit intro: a small, non-blocking hint card (shown once per browser). */
  const INTRO_KEY = "kriswood.eggsIntroSeen";
  const INTRO_DELAY_MS = 3500;
  const INTRO_VISIBLE_MS = 15000;

  function introSeen() {
    try {
      return localStorage.getItem(INTRO_KEY) === "1";
    } catch {
      return true; // storage unavailable: never nag
    }
  }

  function markIntroSeen() {
    try {
      localStorage.setItem(INTRO_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  /* ---------- Helpers ---------- */

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  function rain(emojis, count = 40) {
    for (let i = 0; i < count; i++) {
      const piece = el("span", { className: "egg-fall", textContent: emojis[i % emojis.length] });
      piece.style.setProperty("--x", `${Math.random() * 100}vw`);
      piece.style.setProperty("--size", `${1 + Math.random() * 1.5}rem`);
      piece.style.setProperty("--dur", `${2 + Math.random() * 2}s`);
      piece.style.animationDelay = `${Math.random() * 0.8}s`;
      piece.addEventListener("animationend", () => piece.remove());
      document.body.append(piece);
    }
  }

  let toastTimer;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3000);
  }

  /* ---------- Badge & panel ---------- */

  const counterEl = el("span");
  const badge = el(
    "button",
    { id: "egg-badge", type: "button", title: "Easter egg hunt" },
    el("i", { className: "fa-solid fa-egg", ariaHidden: "true" }),
    counterEl
  );
  const panelList = el("ul");
  const panel = el(
    "div",
    { id: "egg-panel", hidden: true },
    el("strong", { textContent: "Easter egg hunt" }),
    el("p", { textContent: `There are ${TOTAL} eggs hidden on this site. Can you find them all?` }),
    panelList,
    el("button", {
      type: "button",
      className: "egg-reset",
      textContent: "reset progress",
      onclick: () => {
        found.clear();
        saveFound();
        render();
      },
    })
  );
  const toastEl = el("div", { id: "egg-toast", role: "status" });

  const introEl = el(
    "div",
    { id: "egg-intro", role: "status", hidden: true },
    el("button", { type: "button", className: "egg-intro-close", ariaLabel: "Dismiss", textContent: "✕", onclick: () => hideIntro() }),
    el("strong", { textContent: "🥚 Psst... easter eggs!" }),
    el("p", { textContent: `There are ${TOTAL} hidden on this site. Think you can find them all? Hints live behind the egg badge.` }),
    el(
      "div",
      { className: "egg-intro-actions" },
      el("button", {
        type: "button",
        className: "egg-intro-primary",
        textContent: "Show hints",
        onclick: () => {
          panel.hidden = false;
          hideIntro();
        },
      }),
      el("button", { type: "button", textContent: "Got it", onclick: () => hideIntro() })
    )
  );

  let introTimer;

  function showIntro() {
    if (introSeen() || found.size > 0 || !panel.hidden || !terminal.hidden) return;
    markIntroSeen(); // counts as seen as soon as it appears, so it never repeats page after page
    introEl.hidden = false;
    startIntroTimer(INTRO_VISIBLE_MS);
  }

  function startIntroTimer(ms) {
    clearTimeout(introTimer);
    introTimer = setTimeout(hideIntro, ms);
  }

  function hideIntro() {
    clearTimeout(introTimer);
    if (introEl.hidden || introEl.classList.contains("leaving")) return;
    introEl.classList.add("leaving");
    setTimeout(() => {
      introEl.hidden = true;
      introEl.classList.remove("leaving");
    }, 300);
  }

  // Pause the auto-dismiss while the visitor is reading / hovering it.
  introEl.addEventListener("mouseenter", () => clearTimeout(introTimer));
  introEl.addEventListener("mouseleave", () => startIntroTimer(4000));
  introEl.addEventListener("focusin", () => clearTimeout(introTimer));

  function render() {
    counterEl.textContent = ` ${found.size}/${TOTAL}`;
    badge.classList.toggle("complete", found.size === TOTAL);
    badge.setAttribute("aria-label", `Easter egg hunt: ${found.size} of ${TOTAL} found`);
    panelList.replaceChildren(
      ...Object.entries(EGGS).map(([id, egg]) =>
        el("li", {
          className: found.has(id) ? "found" : "",
          textContent: found.has(id) ? `✔ ${egg.name}` : `? ${egg.hint}`,
        })
      )
    );
  }

  badge.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    hideIntro();
  });

  function find(id) {
    if (found.has(id)) return;
    found.add(id);
    saveFound();
    render();
    hideIntro();
    if (found.size === TOTAL) {
      toast("🏆 All eggs found! You absolute legend.");
      rain(["🥚", "🐣", "🏆", "🎉", "🍞", "🍫", "🥞"], 80);
    } else {
      toast(`🥚 Egg found: ${EGGS[id].name} (${found.size}/${TOTAL})`);
    }
  }

  /* ---------- Egg: terminal ---------- */

  const termOutput = el("div", { className: "egg-term-output" });
  const termInput = el("input", {
    className: "egg-term-input",
    type: "text",
    autocomplete: "off",
    spellcheck: false,
    ariaLabel: "Terminal input",
  });
  const terminal = el(
    "div",
    { id: "egg-terminal", hidden: true },
    termOutput,
    el("label", { className: "egg-term-line" }, el("span", { textContent: "visitor@kriswood.dev:~$ " }), termInput)
  );

  function print(text) {
    termOutput.append(el("div", { textContent: text }));
    terminal.scrollTop = terminal.scrollHeight;
  }

  function downloadCv() {
    const link = el("a", { href: "kris_wood_cv.pdf", download: "" });
    document.body.append(link);
    link.click();
    link.remove();
  }

  const COMMANDS = {
    help: () => print("commands: whoami, ls, cat cv, wget cv, eggs, clear, exit"),
    whoami: () => print("kris - full-stack engineer, amateur baker, chocolate enthusiast"),
    ls: () => print("cv.pdf  projects/  pancakes.txt  .secret-egg-stash"),
    "cat cv": () => print("binary file. try: wget cv"),
    "wget cv": () => {
      print("--  saving kris_wood_cv.pdf ... done.");
      downloadCv();
    },
    "cat pancakes.txt": () => print("flour, eggs, milk. flip with confidence."),
    eggs: () => print(`eggs found: ${found.size}/${TOTAL}. no spoilers from me.`),
    clear: () => termOutput.replaceChildren(),
    exit: () => closeTerminal(),
  };

  function runCommand(raw) {
    const input = raw.trim().toLowerCase();
    print(`$ ${raw}`);
    if (!input) return;
    if (input.startsWith("sudo")) {
      print("visitor is not in the sudoers file. This incident will be reported.");
    } else if (COMMANDS[input]) {
      COMMANDS[input]();
    } else {
      print(`${input.split(/\s+/)[0]}: command not found (try 'help')`);
    }
  }

  function openTerminal() {
    terminal.hidden = false;
    hideIntro();
    if (!termOutput.hasChildNodes()) print("Welcome. Type 'help' to get started.");
    find("terminal");
    // Defer so the key that opened the terminal isn't typed into the input.
    setTimeout(() => termInput.focus(), 0);
  }

  function closeTerminal() {
    terminal.hidden = true;
  }

  termInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      runCommand(termInput.value);
      termInput.value = "";
    }
  });

  /* ---------- Egg: keyboard triggers (konami, terminal) ---------- */

  const recentKeys = [];

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hideIntro();
      closeTerminal();
      panel.hidden = true;
      return;
    }
    if (event.target.matches?.("input, textarea") || event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === "`") {
      event.preventDefault();
      openTerminal();
      return;
    }

    recentKeys.push(event.key.toLowerCase());
    recentKeys.splice(0, Math.max(0, recentKeys.length - KONAMI.length));

    if (recentKeys.join() === KONAMI.join()) {
      rain(["🍞", "🍫", "🥞", "🥚", "⛰️"]);
      find("konami");
    }
    if (recentKeys.slice(-4).join("") === "sudo") {
      openTerminal();
    }
  });

  /* ---------- Egg: hearts combo ---------- */

  let heartClicks = 0;
  let lastHeartClick = 0;

  function onHeartClick() {
    const now = Date.now();
    heartClicks = now - lastHeartClick > 1500 ? 1 : heartClicks + 1;
    lastHeartClick = now;
    if (heartClicks >= 10) {
      heartClicks = 0;
      rain(["❤️", "💖", "💕"], 30);
      find("hearts");
    }
  }

  /* ---------- Egg: spiderman, pancakes, bread (index page) ---------- */

  function setupThwip(target) {
    target.addEventListener("click", (event) => {
      const bubble = el("div", { className: "thwip-bubble", textContent: "THWIP!" });
      bubble.style.left = `${event.clientX}px`;
      bubble.style.top = `${event.clientY}px`;
      bubble.addEventListener("animationend", () => bubble.remove());
      document.body.append(bubble);

      const main = document.querySelector("main");
      main.classList.remove("thwip-shake");
      void main.offsetWidth; // restart the animation if clicked repeatedly
      main.classList.add("thwip-shake");
      find("thwip");
    });
  }

  function setupFlip(target) {
    target.addEventListener("click", () => {
      target.classList.remove("flipping");
      void target.offsetWidth;
      target.classList.add("flipping");
      find("flip");
    });
    target.addEventListener("animationend", () => target.classList.remove("flipping"));
  }

  function setupProof(section) {
    const loaf = section.querySelector(".fa-bread-slice");
    if (!loaf) return;
    loaf.classList.add("dough");
    let timer;
    new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        loaf.classList.toggle("proofing", entry.isIntersecting);
        if (entry.isIntersecting) timer = setTimeout(() => find("proof"), 5000);
      },
      { rootMargin: "-40% 0px -40% 0px" }
    ).observe(section);
  }

  /* ---------- Egg: console ---------- */

  function setupConsole() {
    window.hello = () => {
      find("console");
      return "Hi! Thanks for reading the source. Say hello: https://github.com/krisjwood";
    };
    console.log(
      "%c  ___ ___ ___ \n (o,o) hey, fellow developer!\n  )_(   \n%cThere's an egg hidden on this site. Type %chello()%c and press enter to claim it.",
      "color:#f17a7e;font-family:monospace;font-size:14px",
      "font-size:13px",
      "font-weight:bold;background:#eee;padding:0 4px",
      "font-size:13px"
    );
  }

  /* ---------- Init ---------- */

  document.addEventListener("DOMContentLoaded", () => {
    document.body.append(badge, panel, toastEl, introEl, terminal);
    render();

    document.querySelectorAll("[data-love]").forEach((heart) => heart.addEventListener("click", onHeartClick));
    document.querySelectorAll('[data-egg="thwip"]').forEach(setupThwip);
    document.querySelectorAll('[data-egg="flip"]').forEach(setupFlip);
    document.querySelectorAll('[data-egg="proof"]').forEach(setupProof);
    setupConsole();

    if (!introSeen() && found.size === 0) setTimeout(showIntro, INTRO_DELAY_MS);
  });
})();

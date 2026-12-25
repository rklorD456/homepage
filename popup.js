(() => {
  "use strict";

  const $ = (sel) => document.querySelector(sel);

  const DEFAULT_CONFIG = {
    focusMin: 25,
    shortMin: 5,
    longMin: 15,
    autoBreak: false,
    autoFocus: false,
    totalWorkMin: 100,
    targetSessions: 0
  };

  const MODE_LABELS = {
    focus: "Focus",
    short: "Short Break",
    long: "Long Break"
  };

  const PRAYER_KEYS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

  let state = {
    config: { ...DEFAULT_CONFIG },
    stats: { date: "", count: 0 },
    timer: { mode: "focus", remainingSec: 1500, running: false, endTimestamp: null },
    sound: true,
    zenMode: "off",
    prayerCache: null,
    adhanPlaying: false
  };

  function getModeSeconds(mode) {
    if (mode === "short") return Math.max(1, Number(state.config.shortMin) || 5) * 60;
    if (mode === "long") return Math.max(1, Number(state.config.longMin) || 15) * 60;
    return Math.max(1, Number(state.config.focusMin) || 25) * 60;
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function formatHHMMSS(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = String(Math.floor(total / 3600)).padStart(2, "0");
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  function getNextPrayer() {
    const timings = state.prayerCache?.timings;
    if (!timings) return null;
    const now = Date.now();
    for (const key of PRAYER_KEYS) {
      const raw = timings[key];
      if (!raw) continue;
      const [h, m] = String(raw).trim().split(" ")[0].split(":").map(Number);
      if (Number.isNaN(h) || Number.isNaN(m)) continue;
      const dt = new Date();
      dt.setHours(h, m, 0, 0);
      if (dt.getTime() > now) return { label: key, diffMs: dt.getTime() - now };
    }
    const fajr = timings.Fajr;
    if (fajr) {
      const [h, m] = String(fajr).trim().split(" ")[0].split(":").map(Number);
      if (!Number.isNaN(h) && !Number.isNaN(m)) {
        const dt = new Date();
        dt.setHours(h, m, 0, 0);
        return { label: "Fajr", diffMs: dt.getTime() + 86400000 - now };
      }
    }
    return null;
  }

  function showHint(text) {
    const el = $("#pomo-hint");
    if (!text) {
      el.hidden = true;
      return;
    }
    el.textContent = text;
    el.hidden = false;
  }

  function render() {
    const { timer, config, stats, sound, zenMode, adhanPlaying } = state;
    const leftSec = timer.running && Number.isFinite(timer.endTimestamp)
      ? Math.max(0, Math.ceil((timer.endTimestamp - Date.now()) / 1000))
      : timer.remainingSec;

    const isBreak = timer.mode !== "focus";
    const modeBtn = $("#pomo-mode-btn");
    modeBtn.textContent = MODE_LABELS[timer.mode] || "Focus";
    modeBtn.classList.toggle("is-break", isBreak);
    modeBtn.disabled = Boolean(timer.running);

    const target = Number(config.targetSessions) || 0;
    const goalDone = target > 0 && stats.count >= target;
    const sessEl = $("#pomo-sessions");
    sessEl.textContent = target > 0
      ? `● ${stats.count}/${target}${goalDone ? " ✓" : ""}`
      : `● ${stats.count}`;
    sessEl.classList.toggle("is-done", goalDone);

    $("#pomo-display").textContent = formatMMSS(leftSec);
    const total = getModeSeconds(timer.mode);
    const pct = Math.min(100, Math.max(0, ((total - leftSec) / total) * 100));
    const fill = $("#pomo-progress-fill");
    fill.style.width = `${pct.toFixed(1)}%`;
    fill.classList.toggle("is-break", isBreak);

    const playBtn = $("#pomo-play-btn");
    playBtn.textContent = timer.running ? "Pause" : "Start";
    playBtn.classList.toggle("is-running", Boolean(timer.running));

    $("#pomo-sound-icon").innerHTML = sound
      ? `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>`
      : `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>`;

    $("#zen-minimal-btn").classList.toggle("is-active", zenMode === "minimal");
    const fullBtn = $("#zen-full-btn");
    fullBtn.classList.add("is-full");
    fullBtn.classList.toggle("is-active", zenMode === "full");

    const next = getNextPrayer();
    if (next) {
      $("#prayer-name").textContent = next.label;
      $("#prayer-countdown").textContent = `in ${formatHHMMSS(next.diffMs)}`;
    } else {
      $("#prayer-name").textContent = "Prayer";
      $("#prayer-countdown").textContent = "Open tab to set city";
    }

    $("#stop-adhan-btn").hidden = !adhanPlaying;

    if (goalDone && !timer.running && timer.mode === "focus") {
      showHint(`Daily goal (${target}/${target}) reached!`);
    } else {
      showHint("");
    }
  }

  async function loadState() {
    const data = await chrome.storage.local.get([
      "daymark_pomo_config",
      "daymark_pomo_timer",
      "daymark_pomo_stats",
      "daymark_pomo_sound",
      "daymark_zen_mode",
      "daymark_prayer_cache",
      "daymark_adhan_playing"
    ]);
    state.config = { ...DEFAULT_CONFIG, ...(data.daymark_pomo_config || {}) };
    if (data.daymark_pomo_stats) state.stats = data.daymark_pomo_stats;
    if (data.daymark_pomo_timer) state.timer = data.daymark_pomo_timer;
    else state.timer.remainingSec = getModeSeconds("focus");
    state.sound = data.daymark_pomo_sound !== false;
    state.zenMode = data.daymark_zen_mode || "off";
    state.prayerCache = data.daymark_prayer_cache || null;
    state.adhanPlaying = Boolean(data.daymark_adhan_playing);
    render();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.daymark_pomo_config) state.config = { ...DEFAULT_CONFIG, ...(changes.daymark_pomo_config.newValue || {}) };
    if (changes.daymark_pomo_stats) state.stats = changes.daymark_pomo_stats.newValue || state.stats;
    if (changes.daymark_pomo_timer) state.timer = changes.daymark_pomo_timer.newValue || state.timer;
    if (changes.daymark_pomo_sound) state.sound = changes.daymark_pomo_sound.newValue !== false;
    if (changes.daymark_zen_mode) state.zenMode = changes.daymark_zen_mode.newValue || "off";
    if (changes.daymark_prayer_cache) state.prayerCache = changes.daymark_prayer_cache.newValue || null;
    if (changes.daymark_adhan_playing) state.adhanPlaying = Boolean(changes.daymark_adhan_playing.newValue);
    render();
  });

  $("#open-dashboard-btn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "OPEN_DASHBOARD" });
  });

  $("#pomo-play-btn").addEventListener("click", async () => {
    if (state.timer.running) {
      await chrome.runtime.sendMessage({ type: "POMO_PAUSE" });
    } else {
      const res = await chrome.runtime.sendMessage({ type: "POMO_START" });
      if (res && !res.ok && res.reason === "GOAL_REACHED") {
        showHint("Goal reached — reset count in dashboard ⚙");
      }
    }
  });

  $("#pomo-reset-btn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "POMO_RESET" });
  });

  $("#pomo-mode-btn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "POMO_CYCLE_MODE" });
  });

  $("#pomo-sound-btn").addEventListener("click", async () => {
    const next = !state.sound;
    state.sound = next;
    await chrome.storage.local.set({ daymark_pomo_sound: next });
    render();
  });

  async function triggerZen(mode) {
    const next = state.zenMode === mode ? "off" : mode;
    await chrome.storage.local.set({ daymark_zen_mode: next });
    state.zenMode = next;
    render();
    if (next !== "off") {
      await chrome.runtime.sendMessage({ type: "OPEN_DASHBOARD" });
    }
  }

  $("#zen-minimal-btn").addEventListener("click", () => triggerZen("minimal"));
  $("#zen-full-btn").addEventListener("click", () => triggerZen("full"));

  $("#stop-adhan-btn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "STOP_ADHAN" });
  });

  $("#dua-now-btn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "SHOW_DUA_NOTIFICATION" });
  });

  loadState();
  setInterval(render, 250);
})();

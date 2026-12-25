"use strict";

importScripts("shared-data.js");

const { COUNTABLE_PRAYERS, getDuasForCategory, getAdhanUrls } = self.DAYMARK_SHARED;
const PRAYER_LIST = COUNTABLE_PRAYERS.filter((p) => p.countable);

const redirectedTabs = new Set();
const dashboardUrl = chrome.runtime.getURL("index.html");
const OFFSCREEN_URL = chrome.runtime.getURL("offscreen.html");

const ALARM_PRAYER = "daymark-prayer-check";
const ALARM_DUA = "daymark-dua-reminder";
const ALARM_POMO_END = "daymark-pomo-end";

const DEFAULT_POMO_CONFIG = {
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  autoBreak: false,
  autoFocus: false,
  totalWorkMin: 100,
  targetSessions: 0
};

const DEFAULT_PRAYER_PREFS = {
  adhanPreset: "makkah1",
  adhanCustomUrl: "",
  adhanVolume: 0.9,
  preAdhanMin: 0,
  duaCategory: "all",
  duaIntervalMin: 30,
  duaDurationSec: 60
};

let offscreenCreating = null;

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parsePrayerTimeToday(rawTime) {
  if (!rawTime) return null;
  const clean = String(rawTime).trim().split(" ")[0];
  const parts = clean.split(":").map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
  const d = new Date();
  d.setHours(parts[0], parts[1], 0, 0);
  return d;
}

function getModeSeconds(mode, config = DEFAULT_POMO_CONFIG) {
  if (mode === "short") return Math.max(1, Number(config.shortMin) || 5) * 60;
  if (mode === "long") return Math.max(1, Number(config.longMin) || 15) * 60;
  return Math.max(1, Number(config.focusMin) || 25) * 60;
}

/* ============================================================
   NEW TAB REDIRECT (NO BRAVE FOOTER BAR)
   ============================================================ */
function isBrowserNewTab(url) {
  if (!url) return false;
  try {
    const parsedUrl = new URL(url);
    return (
      (parsedUrl.protocol === "brave:" || parsedUrl.protocol === "chrome:") &&
      parsedUrl.hostname === "newtab" &&
      parsedUrl.pathname === "/"
    );
  } catch (error) {
    console.error("Unable to parse new tab URL:", error);
    return false;
  }
}

function redirectNewTab(tabId, url) {
  if (!isBrowserNewTab(url) || redirectedTabs.has(tabId)) return;
  redirectedTabs.add(tabId);
  chrome.tabs.update(tabId, { url: dashboardUrl }, () => {
    const error = chrome.runtime.lastError;
    if (error) {
      redirectedTabs.delete(tabId);
      console.error(`Unable to redirect tab ${tabId}:`, error.message);
    }
  });
}

async function openOrFocusDashboard() {
  const tabs = await chrome.tabs.query({ url: `${dashboardUrl}*` });
  if (tabs.length > 0 && tabs[0].id !== undefined) {
    await chrome.tabs.update(tabs[0].id, { active: true });
    if (tabs[0].windowId !== undefined) {
      await chrome.windows.update(tabs[0].windowId, { focused: true }).catch(() => {});
    }
    return;
  }
  await chrome.tabs.create({ url: dashboardUrl });
}

chrome.tabs.onCreated.addListener((tab) => {
  if (tab.id === undefined) return;
  const url = tab.pendingUrl || tab.url;
  if (url) {
    redirectNewTab(tab.id, url);
    return;
  }
  chrome.tabs.get(tab.id, (currentTab) => {
    const error = chrome.runtime.lastError;
    if (error) return;
    redirectNewTab(tab.id, currentTab.pendingUrl || currentTab.url);
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url) redirectNewTab(tabId, changeInfo.url);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  redirectedTabs.delete(tabId);
});

/* ============================================================
   OFFSCREEN AUDIO PLAYER (ADHAN + POMODORO CHIME)
   ============================================================ */
async function ensureOffscreenDocument() {
  if (await chrome.offscreen.hasDocument()) return;
  if (offscreenCreating) {
    await offscreenCreating;
    return;
  }
  offscreenCreating = chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: ["AUDIO_PLAYBACK"],
    justification: "Play Adhan and Pomodoro completion audio while browsing."
  });
  try {
    await offscreenCreating;
  } finally {
    offscreenCreating = null;
  }
}

async function closeOffscreenIfIdle() {
  try {
    const { daymark_adhan_playing } = await chrome.storage.local.get("daymark_adhan_playing");
    if (daymark_adhan_playing) return;
    if (await chrome.offscreen.hasDocument()) {
      await chrome.offscreen.closeDocument();
    }
  } catch {
    // Ignore close errors
  }
}

async function getPrayerPrefs() {
  const { daymark_prayer_prefs } = await chrome.storage.local.get("daymark_prayer_prefs");
  return { ...DEFAULT_PRAYER_PREFS, ...(daymark_prayer_prefs || {}) };
}

async function playBackgroundAdhan() {
  try {
    const prefs = await getPrayerPrefs();
    const urls = getAdhanUrls(prefs.adhanPreset, prefs.adhanCustomUrl);
    const volume = Math.max(0.05, Math.min(1, Number(prefs.adhanVolume ?? 0.9)));
    await chrome.storage.local.set({ daymark_adhan_playing: true });
    await ensureOffscreenDocument();
    return await chrome.runtime.sendMessage({
      target: "offscreen",
      type: "PLAY_ADHAN",
      urls,
      volume
    });
  } catch (error) {
    await chrome.storage.local.set({ daymark_adhan_playing: false });
    console.error("Failed to play background Adhan:", error);
    return { ok: false, error: error?.message };
  }
}

async function stopBackgroundAdhan() {
  try {
    await chrome.storage.local.set({ daymark_adhan_playing: false });
    if (await chrome.offscreen.hasDocument()) {
      await chrome.runtime.sendMessage({ target: "offscreen", type: "STOP_ADHAN" });
      await chrome.offscreen.closeDocument().catch(() => {});
    }
  } catch (error) {
    console.error("Failed to stop background Adhan:", error);
  }
}

async function playBackgroundChime() {
  try {
    const { daymark_pomo_sound } = await chrome.storage.local.get("daymark_pomo_sound");
    if (daymark_pomo_sound === false) return;
    await ensureOffscreenDocument();
    await chrome.runtime.sendMessage({ target: "offscreen", type: "PLAY_CHIME", volume: 1 });
  } catch (error) {
    console.error("Failed to play Pomodoro chime:", error);
  }
}

/* ============================================================
   BACKGROUND POMODORO ENGINE, 7-DAY HISTORY & ICON BADGE
   ============================================================ */
async function getPomodoroState() {
  const data = await chrome.storage.local.get([
    "daymark_pomo_config",
    "daymark_pomo_timer",
    "daymark_pomo_stats",
    "daymark_pomo_history",
    "daymark_pomo_sound"
  ]);

  const config = { ...DEFAULT_POMO_CONFIG, ...(data.daymark_pomo_config || {}) };
  let stats = data.daymark_pomo_stats;
  if (!stats || stats.date !== todayKey()) {
    stats = { date: todayKey(), count: 0 };
    await chrome.storage.local.set({ daymark_pomo_stats: stats });
  }

  let timer = data.daymark_pomo_timer;
  if (!timer || !["focus", "short", "long"].includes(timer.mode)) {
    timer = {
      mode: "focus",
      remainingSec: getModeSeconds("focus", config),
      running: false,
      endTimestamp: null
    };
  }

  const history = data.daymark_pomo_history && typeof data.daymark_pomo_history === "object"
    ? data.daymark_pomo_history
    : {};
  const sound = data.daymark_pomo_sound !== false;
  return { config, stats, timer, history, sound };
}

function pruneHistory(history) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);
  const minKey = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, "0")}-${String(cutoff.getDate()).padStart(2, "0")}`;
  const out = {};
  Object.entries(history || {}).forEach(([k, v]) => {
    if (k >= minKey && Number.isFinite(Number(v)) && Number(v) > 0) out[k] = Number(v);
  });
  return out;
}

async function updateActionBadge() {
  try {
    const { config, stats, timer } = await getPomodoroState();
    const target = Number(config.targetSessions) || 0;

    if (timer.running && Number.isFinite(timer.endTimestamp)) {
      const leftSec = Math.max(0, Math.ceil((timer.endTimestamp - Date.now()) / 1000));
      const text = leftSec >= 60 ? `${Math.ceil(leftSec / 60)}m` : `${leftSec}s`;
      const color = timer.mode === "focus" ? "#0284c7" : "#059669";
      await chrome.action.setBadgeBackgroundColor({ color });
      await chrome.action.setBadgeTextColor?.({ color: "#ffffff" });
      await chrome.action.setBadgeText({ text });
      return;
    }

    if (target > 0 && stats.count >= target) {
      await chrome.action.setBadgeBackgroundColor({ color: "#16a34a" });
      await chrome.action.setBadgeTextColor?.({ color: "#ffffff" });
      await chrome.action.setBadgeText({ text: "✓" });
      return;
    }

    await chrome.action.setBadgeText({ text: "" });
  } catch (error) {
    console.error("Unable to update badge:", error);
  }
}

async function syncPomodoroAlarm(timer) {
  await chrome.alarms.clear(ALARM_POMO_END);
  if (timer.running && Number.isFinite(timer.endTimestamp) && timer.endTimestamp > Date.now()) {
    chrome.alarms.create(ALARM_POMO_END, { when: timer.endTimestamp });
  }
}

async function startPomodoroFromBackground(providedEnd = null) {
  const { config, stats, timer } = await getPomodoroState();
  const target = Number(config.targetSessions) || 0;
  if (target > 0 && stats.count >= target && timer.mode === "focus") {
    return { ok: false, reason: "GOAL_REACHED", config, stats, timer };
  }
  const endTimestamp = Number.isFinite(providedEnd) && providedEnd > Date.now()
    ? providedEnd
    : Date.now() + Math.max(1, timer.remainingSec) * 1000;
  const nextTimer = {
    ...timer,
    running: true,
    endTimestamp,
    remainingSec: Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000))
  };
  await chrome.storage.local.set({ daymark_pomo_timer: nextTimer });
  await syncPomodoroAlarm(nextTimer);
  await updateActionBadge();
  return { ok: true, config, stats, timer: nextTimer };
}

async function pausePomodoroFromBackground() {
  const { timer } = await getPomodoroState();
  const remainingSec = timer.running && Number.isFinite(timer.endTimestamp)
    ? Math.max(0, Math.ceil((timer.endTimestamp - Date.now()) / 1000))
    : timer.remainingSec;
  const nextTimer = {
    ...timer,
    running: false,
    endTimestamp: null,
    remainingSec
  };
  await chrome.storage.local.set({ daymark_pomo_timer: nextTimer });
  await chrome.alarms.clear(ALARM_POMO_END);
  await updateActionBadge();
  return { ok: true, timer: nextTimer };
}

async function resetPomodoroFromBackground() {
  const { config, timer } = await getPomodoroState();
  const nextTimer = {
    mode: timer.mode,
    running: false,
    endTimestamp: null,
    remainingSec: getModeSeconds(timer.mode, config)
  };
  await chrome.storage.local.set({ daymark_pomo_timer: nextTimer });
  await chrome.alarms.clear(ALARM_POMO_END);
  await updateActionBadge();
  return { ok: true, timer: nextTimer };
}

async function cyclePomodoroModeFromBackground() {
  const { config, timer } = await getPomodoroState();
  if (timer.running) return { ok: false, reason: "RUNNING" };
  const order = ["focus", "short", "long"];
  const nextMode = order[(order.indexOf(timer.mode) + 1) % order.length];
  const nextTimer = {
    mode: nextMode,
    running: false,
    endTimestamp: null,
    remainingSec: getModeSeconds(nextMode, config)
  };
  await chrome.storage.local.set({ daymark_pomo_timer: nextTimer });
  await updateActionBadge();
  return { ok: true, timer: nextTimer };
}

async function completePomodoroInBackground() {
  const { config, stats, timer, history } = await getPomodoroState();
  if (!timer.running) return;
  if (Number.isFinite(timer.endTimestamp) && timer.endTimestamp - Date.now() > 1500) {
    await syncPomodoroAlarm(timer);
    return;
  }

  await chrome.alarms.clear(ALARM_POMO_END);
  await playBackgroundChime();

  const finishedMode = timer.mode;
  let nextMode = "focus";
  let nextStats = stats;
  let nextHistory = pruneHistory(history);
  let shouldAutoStart = false;
  let notifTitle = "Pomodoro Complete";
  let notifMsg = "";

  if (finishedMode === "focus") {
    const today = todayKey();
    nextStats = { date: today, count: stats.count + 1 };
    nextHistory[today] = (Number(nextHistory[today]) || 0) + 1;
    const target = Number(config.targetSessions) || 0;
    if (target > 0 && nextStats.count >= target) {
      nextMode = "focus";
      notifTitle = "اكتملت جلسات اليوم!";
      notifMsg = `أنجزت جميع الجلسات (${target}/${target}). تم إيقاف المؤقت تلقائياً.`;
    } else {
      nextMode = nextStats.count % 4 === 0 ? "long" : "short";
      shouldAutoStart = Boolean(config.autoBreak);
      notifTitle = "انتهت جلسة التركيز!";
      notifMsg = shouldAutoStart ? "بدأ وقت الراحة تلقائياً." : "وقت راحة مستحق.";
    }
  } else {
    nextMode = "focus";
    shouldAutoStart = Boolean(config.autoFocus);
    notifTitle = "انتهى وقت الراحة!";
    notifMsg = shouldAutoStart ? "بدأت جلسة التركيز التالية تلقائياً." : "جاهز لجلسة تركيز جديدة.";
  }

  const nextSec = getModeSeconds(nextMode, config);
  const nextTimer = {
    mode: nextMode,
    remainingSec: nextSec,
    running: shouldAutoStart,
    endTimestamp: shouldAutoStart ? Date.now() + nextSec * 1000 : null
  };

  await chrome.storage.local.set({
    daymark_pomo_stats: nextStats,
    daymark_pomo_history: nextHistory,
    daymark_pomo_timer: nextTimer
  });

  if (shouldAutoStart) {
    await syncPomodoroAlarm(nextTimer);
  }
  await updateActionBadge();

  chrome.notifications.create(`pomo-${Date.now()}`, {
    type: "basic",
    iconUrl: "icon.png",
    title: notifTitle,
    message: notifMsg,
    priority: 2,
    requireInteraction: false
  });
}

/* ============================================================
   PRAYER TIMES, PRE-ADHAN & ADHKAR ALARMS
   ============================================================ */
async function refreshPrayerCacheIfNeeded(state) {
  const cache = state.daymark_prayer_cache;
  const today = todayKey();
  if (!cache || cache.date === today || typeof cache.lat !== "number" || typeof cache.lon !== "number") {
    return cache;
  }

  const method = state.daymark_prayer_method || cache.method || "5";
  const d = new Date();
  const dateParam = `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
  const url = `https://api.aladhan.com/v1/timings/${dateParam}?latitude=${cache.lat}&longitude=${cache.lon}&method=${encodeURIComponent(method)}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return cache;
    const json = await res.json();
    const data = json.data;
    if (!data || !data.timings) return cache;
    const h = data.date?.hijri;
    const updated = {
      date: today,
      lat: cache.lat,
      lon: cache.lon,
      method,
      timings: {
        Fajr: data.timings.Fajr,
        Sunrise: data.timings.Sunrise,
        Dhuhr: data.timings.Dhuhr,
        Asr: data.timings.Asr,
        Maghrib: data.timings.Maghrib,
        Isha: data.timings.Isha
      },
      hijri: h ? `${h.day} ${h.month?.en || ""} ${h.year} AH` : today
    };
    await chrome.storage.local.set({ daymark_prayer_cache: updated });
    return updated;
  } catch {
    return cache;
  }
}

async function checkPrayerAlarm() {
  const state = await chrome.storage.local.get([
    "daymark_prayer_cache",
    "daymark_prayer_method",
    "daymark_prayer_adhan",
    "daymark_prayer_last_adhan",
    "daymark_prayer_last_pre",
    "daymark_prayer_prefs"
  ]);

  const cache = await refreshPrayerCacheIfNeeded(state);
  if (!cache || !cache.timings) return;

  const prefs = { ...DEFAULT_PRAYER_PREFS, ...(state.daymark_prayer_prefs || {}) };
  const adhanEnabled = state.daymark_prayer_adhan !== false;
  const preMin = Math.max(0, Number(prefs.preAdhanMin) || 0);
  const now = Date.now();
  const today = todayKey();

  for (const p of PRAYER_LIST) {
    const dt = parsePrayerTimeToday(cache.timings[p.key]);
    if (!dt) continue;
    const targetMs = dt.getTime();

    // Pre-Adhan reminder check
    if (preMin > 0) {
      const preDiff = targetMs - now;
      if (preDiff > 0 && preDiff <= preMin * 60000 && preDiff > (preMin - 1.5) * 60000) {
        const preKey = `${today}-${p.key}-${preMin}`;
        if (state.daymark_prayer_last_pre !== preKey) {
          await chrome.storage.local.set({ daymark_prayer_last_pre: preKey });
          const minsLeft = Math.max(1, Math.round(preDiff / 60000));
          const notifId = `pre-${preKey}`;
          chrome.notifications.create(notifId, {
            type: "basic",
            iconUrl: "icon.png",
            title: `اقترب وقت صلاة ${p.ar}`,
            message: `متبقي حوالي ${minsLeft} دقيقة على الأذان.`,
            priority: 1,
            requireInteraction: false
          });
          chrome.alarms.create(`clear-${notifId}`, { delayInMinutes: 1 });
        }
      }
    }

    // Exact Adhan trigger check
    if (adhanEnabled) {
      const diff = now - targetMs;
      if (diff >= 0 && diff < 90000) {
        const key = `${today}-${p.key}`;
        if (state.daymark_prayer_last_adhan === key) break;

        await chrome.storage.local.set({ daymark_prayer_last_adhan: key });
        chrome.notifications.create(`adhan-${key}`, {
          type: "basic",
          iconUrl: "icon.png",
          title: `حان الآن وقت صلاة ${p.ar}`,
          message: "الله أكبر، الله أكبر — حي على الصلاة",
          buttons: [{ title: "إيقاف الأذان" }],
          priority: 2,
          requireInteraction: true
        });
        await playBackgroundAdhan();
        break;
      }
    }
  }
}

async function showDuaNotification() {
  const state = await chrome.storage.local.get([
    "daymark_prayer_dua",
    "daymark_prayer_last_dua_idx",
    "daymark_prayer_prefs"
  ]);
  if (state.daymark_prayer_dua === false) return;

  const prefs = { ...DEFAULT_PRAYER_PREFS, ...(state.daymark_prayer_prefs || {}) };
  const list = getDuasForCategory(prefs.duaCategory);
  if (!list.length) return;

  let idx = Math.floor(Math.random() * list.length);
  if (list.length > 1 && idx === state.daymark_prayer_last_dua_idx) {
    idx = (idx + 1) % list.length;
  }
  await chrome.storage.local.set({
    daymark_prayer_last_dua_idx: idx,
    daymark_prayer_last_dua_at: Date.now()
  });

  const durationMin = Math.max(0.5, (Number(prefs.duaDurationSec) || 60) / 60);
  const notifId = `dua-${Date.now()}`;
  chrome.notifications.create(notifId, {
    type: "basic",
    iconUrl: "icon.png",
    title: "ذكر ودعاء",
    message: list[idx],
    priority: 1,
    requireInteraction: false
  });
  chrome.alarms.create(`clear-${notifId}`, { delayInMinutes: durationMin });
}

async function configureDuaAlarm(forceReset = false) {
  const prefs = await getPrayerPrefs();
  const intervalMin = Math.max(5, Number(prefs.duaIntervalMin) || 30);
  if (forceReset) {
    await chrome.alarms.clear(ALARM_DUA);
    chrome.alarms.create(ALARM_DUA, { periodInMinutes: intervalMin, delayInMinutes: intervalMin });
    return;
  }
  const existing = await chrome.alarms.get(ALARM_DUA);
  if (!existing || existing.periodInMinutes !== intervalMin) {
    await chrome.alarms.clear(ALARM_DUA);
    chrome.alarms.create(ALARM_DUA, { periodInMinutes: intervalMin, delayInMinutes: intervalMin });
  }
}

function setupAlarms() {
  chrome.alarms.get(ALARM_PRAYER, (existing) => {
    if (!existing) chrome.alarms.create(ALARM_PRAYER, { periodInMinutes: 1 });
  });
  configureDuaAlarm(false);
}

chrome.runtime.onInstalled.addListener(async () => {
  setupAlarms();
  const data = await chrome.storage.local.get(["daymark_prayer_last_dua_at"]);
  if (!data.daymark_prayer_last_dua_at) {
    await chrome.storage.local.set({ daymark_prayer_last_dua_at: Date.now() });
  }
  await updateActionBadge();
});

chrome.runtime.onStartup.addListener(async () => {
  setupAlarms();
  await chrome.storage.local.set({ daymark_adhan_playing: false });
  await checkPrayerAlarm();
  const { timer } = await getPomodoroState();
  if (timer.running && Number.isFinite(timer.endTimestamp)) {
    if (timer.endTimestamp <= Date.now()) {
      await completePomodoroInBackground();
    } else {
      await syncPomodoroAlarm(timer);
    }
  }
  await updateActionBadge();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_PRAYER) {
    checkPrayerAlarm();
    updateActionBadge();
  } else if (alarm.name === ALARM_DUA) {
    showDuaNotification();
  } else if (alarm.name === ALARM_POMO_END) {
    completePomodoroInBackground();
  } else if (alarm.name.startsWith("clear-")) {
    chrome.notifications.clear(alarm.name.slice("clear-".length));
  }
});

chrome.notifications.onButtonClicked.addListener((notificationId) => {
  if (notificationId.startsWith("adhan-")) {
    stopBackgroundAdhan();
    chrome.notifications.clear(notificationId);
  }
});

chrome.notifications.onClosed.addListener((notificationId) => {
  if (notificationId.startsWith("adhan-")) {
    stopBackgroundAdhan();
  }
});

chrome.notifications.onClicked.addListener((notificationId) => {
  if (notificationId.startsWith("pomo-") || notificationId.startsWith("adhan-")) {
    openOrFocusDashboard();
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.daymark_pomo_timer || changes.daymark_pomo_stats || changes.daymark_pomo_config) {
    updateActionBadge();
  }
  if (changes.daymark_prayer_prefs) {
    const oldInt = changes.daymark_prayer_prefs.oldValue?.duaIntervalMin;
    const newInt = changes.daymark_prayer_prefs.newValue?.duaIntervalMin;
    if (oldInt !== newInt) configureDuaAlarm(true);
    const newVol = changes.daymark_prayer_prefs.newValue?.adhanVolume;
    if (typeof newVol === "number") {
      chrome.offscreen.hasDocument().then((has) => {
        if (has) chrome.runtime.sendMessage({ target: "offscreen", type: "SET_VOLUME", volume: newVol }).catch(() => {});
      }).catch(() => {});
    }
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.target === "offscreen") return;

  if (message.type === "ADHAN_ENDED") {
    chrome.storage.local.set({ daymark_adhan_playing: false }).then(() => closeOffscreenIfIdle());
    return;
  }
  if (message.type === "ADHAN_ERROR") {
    chrome.storage.local.set({ daymark_adhan_playing: false }).then(() => {
      closeOffscreenIfIdle();
      chrome.notifications.create(`adhan-err-${Date.now()}`, {
        type: "basic",
        iconUrl: "icon.png",
        title: "تعذر تحميل صوت الأذان",
        message: "تم تشغيل نغمة تنبيه بديلة لوقت الصلاة.",
        priority: 1
      });
    });
    return;
  }
  if (message.type === "CHIME_ENDED") {
    closeOffscreenIfIdle();
    return;
  }

  if (message.type === "PLAY_ADHAN") {
    playBackgroundAdhan().then(sendResponse);
    return true;
  }
  if (message.type === "STOP_ADHAN") {
    stopBackgroundAdhan().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (message.type === "SHOW_DUA_NOTIFICATION") {
    showDuaNotification().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (message.type === "ENSURE_ALARMS") {
    setupAlarms();
    updateActionBadge();
    sendResponse({ ok: true });
    return;
  }
  if (message.type === "OPEN_DASHBOARD") {
    openOrFocusDashboard().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (message.type === "POMO_START") {
    startPomodoroFromBackground(message.endTimestamp).then(sendResponse);
    return true;
  }
  if (message.type === "POMO_PAUSE") {
    pausePomodoroFromBackground().then(sendResponse);
    return true;
  }
  if (message.type === "POMO_RESET") {
    resetPomodoroFromBackground().then(sendResponse);
    return true;
  }
  if (message.type === "POMO_CYCLE_MODE") {
    cyclePomodoroModeFromBackground().then(sendResponse);
    return true;
  }
  if (message.type === "POMO_SYNC_BADGE") {
    getPomodoroState()
      .then(({ timer }) => syncPomodoroAlarm(timer))
      .then(() => updateActionBadge())
      .then(() => sendResponse({ ok: true }));
    return true;
  }
  if (message.type === "POMO_COMPLETE_NOW") {
    completePomodoroInBackground().then(() => sendResponse({ ok: true }));
    return true;
  }
});

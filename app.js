(() => {
  "use strict";

  /* ============================================================
     STORAGE & UTILITIES
     ============================================================ */
  const STORAGE_KEYS = {
    userName: "momentum_user_name",
    clock24h: "momentum_clock_24h",
    focus: "momentum_daily_focus",
    tasks: "momentum_tasks",
    taskFilter: "momentum_task_filter",
    notes: "momentum_notes",
    notesTint: "momentum_notes_tint",
    searchEngine: "momentum_search_engine",
    bookmarks: "momentum_bookmarks",
    bgConfig: "momentum_bg_config",
    weatherLoc: "momentum_weather_loc",
    weatherCache: "momentum_weather_cache",
    weatherUnit: "momentum_weather_unit",
    prayerCache: "daymark_prayer_cache",
    prayerMethod: "daymark_prayer_method",
    prayerAdhan: "daymark_prayer_adhan",
    prayerDua: "daymark_prayer_dua",
    prayerLastAdhan: "daymark_prayer_last_adhan",
    prayerLastDuaAt: "daymark_prayer_last_dua_at",
    prayerPrefs: "daymark_prayer_prefs",
    prayerTracker: "daymark_prayer_tracker",
    qiblaCache: "daymark_qibla_cache",
    lang: "daymark_lang",
    pomoStats: "momentum_pomo_stats",
    pomoHistory: "daymark_pomo_history",
    pomoSound: "momentum_pomo_sound",
    pomoConfig: "momentum_pomo_config",
    pomoTimer: "momentum_pomo_timer",
    notesList: "momentum_notes_list",
    activeNoteId: "momentum_active_note_id",
    quoteState: "momentum_quote_state",
    zenMode: "momentum_zen_mode"
  };

  const store = {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    }
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const hasExtStorage = () =>
    typeof chrome !== "undefined" && Boolean(chrome.storage?.local);
  const hasExtRuntime = () =>
    typeof chrome !== "undefined" && Boolean(chrome.runtime?.sendMessage);

  function closeAllPopovers(except = null) {
    const map = [
      { id: "bg-popover", btn: "bg-studio-btn" },
      { id: "weather-popover", btn: "weather-toggle-btn" },
      { id: "prayer-popover", btn: "prayer-toggle-btn" },
      { id: "pomo-popover", btn: null }
    ];
    map.forEach(({ id, btn }) => {
      if (id === except) return;
      const el = $(`#${id}`);
      if (el) el.classList.remove("is-open");
      if (btn) {
        const b = $(`#${btn}`);
        if (b) b.classList.remove("is-open");
      }
    });
    if (except !== "pomo-popover") {
      document.body.classList.remove("has-pomo-popover");
    }
  }

  const formatDateKey = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const todayKey = () => formatDateKey(new Date());
  const tomorrowKey = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return formatDateKey(d);
  };

  let toastTimer = null;
  function showToast(message, duration = 2400) {
    const el = $("#toast");
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), duration);
  }

  async function copyText(text, successMsg = "Copied to clipboard") {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      const tmp = document.createElement("textarea");
      tmp.value = text;
      tmp.style.position = "fixed";
      tmp.style.opacity = "0";
      document.body.appendChild(tmp);
      tmp.select();
      try {
        document.execCommand("copy");
        showToast(successMsg);
      } catch {
        showToast("Unable to copy");
      }
      tmp.remove();
    }
  }

  /* ============================================================
     1. DYNAMIC TIME ENGINE & GREETING & PROFILE
     ============================================================ */
  let is24Hour = store.get(STORAGE_KEYS.clock24h, false);
  let userName = store.get(STORAGE_KEYS.userName, "Traveler");

  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const WEEKDAYS_AR = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const MONTHS_AR = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
  ];

  let appLang = store.get(STORAGE_KEYS.lang, "en");

  const I18N = {
    en: {
      qiblaLabel: "Qibla Direction",
      locationLabel: "Location",
      calcMethod: "Calculation Method",
      preReminder: "Pre-Adhan Alert",
      adhanVoice: "Adhan Voice",
      adhanVol: "Volume",
      adhanAuto: "Play Adhan at prayer time",
      duaAuto: "Auto Adhkar reminders",
      duaCat: "Category",
      duaEvery: "Every",
      duaDur: "Show",
      feelsLike: "Feels Like",
      humidity: "Humidity",
      wind: "Wind",
      weeklyFocus: "Last 7 Days Focus",
      backupTitle: "Backup & Restore",
      backupDesc: "Export or import all tasks, notes, bookmarks & settings."
    },
    ar: {
      qiblaLabel: "اتجاه القبلة",
      locationLabel: "الموقع",
      calcMethod: "طريقة الحساب",
      preReminder: "تنبيه قبل الأذان",
      adhanVoice: "صوت الأذان",
      adhanVol: "مستوى الصوت",
      adhanAuto: "تشغيل الأذان وقت الصلاة",
      duaAuto: "أدعية وأذكار تلقائية",
      duaCat: "التصنيف",
      duaEvery: "كل",
      duaDur: "المدة",
      feelsLike: "الإحساس",
      humidity: "الرطوبة",
      wind: "الرياح",
      weeklyFocus: "التركيز آخر 7 أيام",
      backupTitle: "نسخ احتياطي واستعادة",
      backupDesc: "تصدير أو استيراد المهام والملاحظات والاختصارات والإعدادات."
    }
  };

  function applyLanguage() {
    const isAr = appLang === "ar";
    document.documentElement.lang = isAr ? "ar" : "en";
    document.documentElement.dir = isAr ? "rtl" : "ltr";
    const toggleBtn = $("#lang-toggle-btn");
    if (toggleBtn) toggleBtn.textContent = isAr ? "EN" : "AR";

    const dict = I18N[isAr ? "ar" : "en"];
    $$("[data-i18n]").forEach((el) => {
      const k = el.dataset.i18n;
      if (dict[k]) el.textContent = dict[k];
    });
    updateClockAndGreeting();
    if (typeof renderPrayerTimes === "function") renderPrayerTimes();
    if (typeof renderPomoHistoryChart === "function") renderPomoHistoryChart();
  }

  function updateClockAndGreeting() {
    const now = new Date();
    const rawHours = now.getHours();
    const mins = String(now.getMinutes()).padStart(2, "0");
    const secs = String(now.getSeconds()).padStart(2, "0");

    let displayHours;
    let ampm = "";
    if (is24Hour) {
      displayHours = String(rawHours).padStart(2, "0");
    } else {
      ampm = rawHours >= 12 ? (appLang === "ar" ? "م" : "PM") : (appLang === "ar" ? "ص" : "AM");
      const h12 = rawHours % 12 || 12;
      displayHours = String(h12);
    }

    $("#clock-main").textContent = `${displayHours}:${mins}`;
    $("#clock-seconds").textContent = `:${secs}`;

    const ampmEl = $("#clock-ampm");
    if (is24Hour) {
      ampmEl.classList.add("is-hidden");
    } else {
      ampmEl.classList.remove("is-hidden");
      ampmEl.textContent = ampm;
    }
    $("#clock-format-btn").textContent = is24Hour ? "24H" : "12H";

    const wdays = appLang === "ar" ? WEEKDAYS_AR : WEEKDAYS;
    const months = appLang === "ar" ? MONTHS_AR : MONTHS;
    const dateStr = appLang === "ar"
      ? `${wdays[now.getDay()]}، ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`
      : `${wdays[now.getDay()]}, ${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
    $("#date-display").textContent = dateStr;

    let greeting = appLang === "ar" ? "مساء الخير،" : "Good evening,";
    if (rawHours >= 5 && rawHours < 12) greeting = appLang === "ar" ? "صباح الخير،" : "Good morning,";
    else if (rawHours >= 12 && rawHours < 17) greeting = appLang === "ar" ? "مساء النور،" : "Good afternoon,";
    $("#greeting-prefix").textContent = greeting;
  }

  function renderUserName() {
    $("#user-name-text").textContent = userName || "Traveler";
  }

  function initTimeAndProfile() {
    updateClockAndGreeting();
    setInterval(updateClockAndGreeting, 250);
    renderUserName();

    $("#clock-format-btn").addEventListener("click", () => {
      is24Hour = !is24Hour;
      store.set(STORAGE_KEYS.clock24h, is24Hour);
      updateClockAndGreeting();
      renderPrayerTimes();
    });

    const nameBtn = $("#user-name-btn");
    const nameInput = $("#user-name-input");

    const openNameEdit = () => {
      nameBtn.hidden = true;
      nameInput.hidden = false;
      nameInput.value = userName;
      nameInput.focus();
      nameInput.select();
    };

    const closeNameEdit = (save) => {
      if (nameInput.hidden) return;
      if (save) {
        const val = nameInput.value.trim();
        userName = val || "Traveler";
        store.set(STORAGE_KEYS.userName, userName);
        renderUserName();
      }
      nameInput.hidden = true;
      nameBtn.hidden = false;
    };

    nameBtn.addEventListener("click", openNameEdit);
    nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        closeNameEdit(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeNameEdit(false);
      }
    });
    nameInput.addEventListener("blur", () => closeNameEdit(true));
  }

  /* ============================================================
     2. MULTI-ENGINE QUICK SEARCH
     ============================================================ */
  const SEARCH_ENGINES = [
    {
      id: "google",
      name: "Google",
      url: "https://www.google.com/search?q=",
      color: "#60a5fa",
      svg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-.9 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.3Z" fill="#60a5fa"/><path d="M12 22c2.7 0 5-.9 6.7-2.5l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.9v2.6C4.6 19.7 8 22 12 22Z" fill="#34d399"/><path d="M6.2 13.7c-.2-.6-.3-1.2-.3-1.7s.1-1.1.3-1.7V7.7H2.9C2.3 9 2 10.5 2 12s.3 3 .9 4.3l3.3-2.6Z" fill="#fbbf24"/><path d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8C16.9 3.1 14.7 2 12 2 8 2 4.6 4.3 2.9 7.7l3.3 2.6C7 7.8 9.3 6 12 6Z" fill="#f87171"/></svg>`
    },
    {
      id: "brave",
      name: "Brave Search",
      url: "https://search.brave.com/search?q=",
      color: "#fb923c",
      svg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 2.5 19.5 6l-1.3 8.8L12 21.5 5.8 14.8 4.5 6 12 2.5Z" fill="#fb923c"/><path d="M12 6.5 15.5 9l-.8 5.2L12 16.8l-2.7-2.6L8.5 9 12 6.5Z" fill="#fff7ed"/></svg>`
    },
    {
      id: "duckduckgo",
      name: "DuckDuckGo",
      url: "https://duckduckgo.com/?q=",
      color: "#f97316",
      svg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#ea580c"/><circle cx="10.2" cy="10" r="1.4" fill="#fff"/><circle cx="14.2" cy="10" r="1.4" fill="#fff"/><path d="M9.5 14.2c1.2 1 3.8 1 5.4.2.5-.3.8.5.2 1-1.8 1.2-4.7 1.1-6.2-.2-.5-.4.1-1.3.6-1Z" fill="#fde047"/></svg>`
    },
    {
      id: "youtube",
      name: "YouTube",
      url: "https://www.youtube.com/results?search_query=",
      color: "#ef4444",
      svg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><rect x="2" y="5" width="20" height="14" rx="4.5" fill="#ef4444"/><polygon points="10,9 16,12 10,15" fill="#fff"/></svg>`
    },
    {
      id: "bing",
      name: "Bing",
      url: "https://www.bing.com/search?q=",
      color: "#22d3ee",
      svg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M6 3v14.8l4.5 2.7 7.5-4.4v-4l-5.3-1.9 1.6 3.9-3.8 2.2V5.4L6 3Z" fill="#22d3ee"/></svg>`
    }
  ];

  let activeEngineId = store.get(STORAGE_KEYS.searchEngine, "google");

  function getActiveEngine() {
    return SEARCH_ENGINES.find((e) => e.id === activeEngineId) || SEARCH_ENGINES[0];
  }

  function renderSearchEngine() {
    const eng = getActiveEngine();
    $("#engine-current-icon").innerHTML = eng.svg;
    $("#engine-current-name").textContent = eng.name === "Brave Search" ? "Brave" : eng.name;
    $("#search-input").placeholder = `Search with ${eng.name}…`;

    const dropdown = $("#engine-dropdown");
    dropdown.innerHTML = "";
    SEARCH_ENGINES.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `engine-option${item.id === eng.id ? " is-active" : ""}`;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(item.id === eng.id));
      btn.innerHTML = `${item.svg}<span></span>`;
      btn.querySelector("span").textContent = item.name;
      btn.addEventListener("click", () => {
        activeEngineId = item.id;
        store.set(STORAGE_KEYS.searchEngine, activeEngineId);
        renderSearchEngine();
        dropdown.classList.remove("is-open");
        $("#engine-select-btn").setAttribute("aria-expanded", "false");
        $("#search-input").focus();
      });
      dropdown.appendChild(btn);
    });
  }

  function initSearch() {
    renderSearchEngine();
    const selectBtn = $("#engine-select-btn");
    const dropdown = $("#engine-dropdown");

    selectBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = dropdown.classList.toggle("is-open");
      selectBtn.setAttribute("aria-expanded", String(open));
    });

    let openInNewTab = false;
    $("#search-input").addEventListener("keydown", (e) => {
      openInNewTab = e.ctrlKey || e.metaKey;
    });

    $("#search-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const query = $("#search-input").value.trim();
      if (!query) {
        $("#search-input").focus();
        return;
      }
      const eng = getActiveEngine();
      const targetUrl = eng.url + encodeURIComponent(query);
      if (openInNewTab) {
        window.open(targetUrl, "_blank", "noopener,noreferrer");
        openInNewTab = false;
      } else {
        window.location.href = targetUrl;
      }
    });
  }

  /* ============================================================
     3. PRIMARY DAILY FOCUS TRACKER
     ============================================================ */
  let dailyFocus = (() => {
    const saved = store.get(STORAGE_KEYS.focus, null);
    if (!saved) return null;
    if (saved.done && saved.date && saved.date !== todayKey()) {
      store.set(STORAGE_KEYS.focus, null);
      return null;
    }
    return saved;
  })();

  function renderDailyFocus() {
    const promptWrap = $("#focus-prompt-wrap");
    const activeWrap = $("#focus-active-wrap");

    if (!dailyFocus || !dailyFocus.text) {
      promptWrap.hidden = false;
      activeWrap.hidden = true;
      return;
    }

    promptWrap.hidden = true;
    activeWrap.hidden = false;

    const eyebrow = $("#focus-eyebrow");
    const checkBtn = $("#focus-check-btn");
    const goalText = $("#focus-goal-text");

    goalText.textContent = dailyFocus.text;
    checkBtn.setAttribute("aria-checked", String(Boolean(dailyFocus.done)));
    checkBtn.classList.toggle("is-checked", Boolean(dailyFocus.done));
    goalText.classList.toggle("is-checked", Boolean(dailyFocus.done));
    eyebrow.classList.toggle("is-done", Boolean(dailyFocus.done));
    eyebrow.textContent = dailyFocus.done ? "Focus Completed ✓" : "Today's Focus";
  }

  function initDailyFocus() {
    renderDailyFocus();
    const focusInput = $("#focus-input");
    const goalText = $("#focus-goal-text");
    const editInput = $("#focus-edit-input");

    focusInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const text = focusInput.value.trim();
        if (!text) return;
        dailyFocus = { text, done: false, date: todayKey() };
        store.set(STORAGE_KEYS.focus, dailyFocus);
        focusInput.value = "";
        renderDailyFocus();
      }
    });

    $("#focus-check-btn").addEventListener("click", () => {
      if (!dailyFocus) return;
      dailyFocus.done = !dailyFocus.done;
      dailyFocus.date = todayKey();
      store.set(STORAGE_KEYS.focus, dailyFocus);
      renderDailyFocus();
      if (dailyFocus.done) showToast("Great job finishing your main focus!");
    });

    $("#focus-clear-btn").addEventListener("click", () => {
      dailyFocus = null;
      store.set(STORAGE_KEYS.focus, null);
      renderDailyFocus();
      $("#focus-input").focus();
    });

    const startEdit = () => {
      if (!dailyFocus) return;
      goalText.hidden = true;
      editInput.hidden = false;
      editInput.value = dailyFocus.text;
      editInput.focus();
      editInput.select();
    };

    const finishEdit = (save) => {
      if (editInput.hidden) return;
      if (save && dailyFocus) {
        const val = editInput.value.trim();
        if (val) {
          dailyFocus.text = val;
          store.set(STORAGE_KEYS.focus, dailyFocus);
        }
      }
      editInput.hidden = true;
      goalText.hidden = false;
      renderDailyFocus();
    };

    $("#focus-edit-btn").addEventListener("click", startEdit);
    goalText.addEventListener("dblclick", startEdit);
    editInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        finishEdit(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        finishEdit(false);
      }
    });
    editInput.addEventListener("blur", () => finishEdit(true));
  }

  /* ============================================================
     4. CUSTOM BOOKMARK SHORTCUT GRID
     ============================================================ */
  const DEFAULT_BOOKMARKS = [
    { id: "bm-github", title: "GitHub", url: "https://github.com" },
    { id: "bm-youtube", title: "YouTube", url: "https://www.youtube.com" },
    { id: "bm-chatgpt", title: "ChatGPT", url: "https://chatgpt.com" },
    { id: "bm-reddit", title: "Reddit", url: "https://www.reddit.com" },
    { id: "bm-gmail", title: "Gmail", url: "https://mail.google.com" },
    { id: "bm-claude", title: "Claude", url: "https://claude.ai" },
    { id: "bm-wiki", title: "Wikipedia", url: "https://www.wikipedia.org" }
  ];

  let bookmarks = store.get(STORAGE_KEYS.bookmarks, null);
  if (!Array.isArray(bookmarks)) {
    bookmarks = DEFAULT_BOOKMARKS.map((b) => ({ ...b }));
    store.set(STORAGE_KEYS.bookmarks, bookmarks);
  }

  const MONOGRAM_COLORS = [
    "linear-gradient(135deg, #3b82f6, #6366f1)",
    "linear-gradient(135deg, #06b6d4, #0284c7)",
    "linear-gradient(135deg, #10b981, #059669)",
    "linear-gradient(135deg, #f59e0b, #ea580c)",
    "linear-gradient(135deg, #ec4899, #9333ea)",
    "linear-gradient(135deg, #ef4444, #dc2626)"
  ];

  function normalizeUrl(raw) {
    let val = raw.trim();
    if (!val) return "";
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(val)) {
      val = "https://" + val;
    }
    try {
      const parsed = new URL(val);
      if (!["http:", "https:"].includes(parsed.protocol)) return "";
      return parsed.toString();
    } catch {
      return "";
    }
  }

  function getHost(url) {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  }

  function colorForString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    return MONOGRAM_COLORS[Math.abs(hash) % MONOGRAM_COLORS.length];
  }

  let editingBookmarkId = null;

  function openBookmarkModal(bm = null) {
    editingBookmarkId = bm ? bm.id : null;
    $("#bm-modal-title").textContent = bm ? "Edit Shortcut" : "Add Shortcut";
    $("#bm-title-input").value = bm ? bm.title : "";
    $("#bm-url-input").value = bm ? bm.url : "";
    $("#bookmark-modal").classList.add("is-open");
    setTimeout(() => $("#bm-title-input").focus(), 40);
  }

  function closeBookmarkModal() {
    $("#bookmark-modal").classList.remove("is-open");
    editingBookmarkId = null;
  }

  function renderBookmarks() {
    const grid = $("#bookmarks-grid");
    grid.innerHTML = "";

    bookmarks.forEach((bm) => {
      const card = document.createElement("a");
      card.className = "bookmark-card";
      card.href = bm.url;
      card.title = `${bm.title} — ${bm.url}`;

      const ctrls = document.createElement("div");
      ctrls.className = "bookmark-ctrl-group";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "bookmark-ctrl-btn";
      editBtn.title = "Edit shortcut";
      editBtn.setAttribute("aria-label", `Edit ${bm.title}`);
      editBtn.textContent = "✎";
      editBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openBookmarkModal(bm);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "bookmark-ctrl-btn delete";
      delBtn.title = "Remove shortcut";
      delBtn.setAttribute("aria-label", `Remove ${bm.title}`);
      delBtn.textContent = "×";
      delBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        bookmarks = bookmarks.filter((item) => item.id !== bm.id);
        store.set(STORAGE_KEYS.bookmarks, bookmarks);
        renderBookmarks();
        showToast(`Removed "${bm.title}"`);
      });

      ctrls.appendChild(editBtn);
      ctrls.appendChild(delBtn);

      const iconBox = document.createElement("div");
      iconBox.className = "bookmark-icon-box";

      const host = getHost(bm.url);
      if (host) {
        const img = document.createElement("img");
        img.className = "bookmark-favicon";
        img.alt = "";
        img.loading = "lazy";
        let fallbackStage = 0;
        img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
        img.addEventListener("error", () => {
          if (fallbackStage === 0) {
            fallbackStage = 1;
            img.src = `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`;
          } else {
            iconBox.innerHTML = "";
            const mono = document.createElement("div");
            mono.className = "bookmark-fallback-monogram";
            mono.style.background = colorForString(bm.title);
            mono.textContent = (bm.title || host || "?").charAt(0);
            iconBox.appendChild(mono);
          }
        });
        iconBox.appendChild(img);
      } else {
        const mono = document.createElement("div");
        mono.className = "bookmark-fallback-monogram";
        mono.style.background = colorForString(bm.title);
        mono.textContent = (bm.title || "?").charAt(0);
        iconBox.appendChild(mono);
      }

      const titleEl = document.createElement("span");
      titleEl.className = "bookmark-title";
      titleEl.textContent = bm.title;

      card.appendChild(ctrls);
      card.appendChild(iconBox);
      card.appendChild(titleEl);
      grid.appendChild(card);
    });

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "bookmark-add-btn";
    addBtn.title = "Add new shortcut";
    addBtn.innerHTML = `
      <div class="bookmark-add-icon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      </div>
      <span class="bookmark-title">Add</span>
    `;
    addBtn.addEventListener("click", () => openBookmarkModal(null));
    grid.appendChild(addBtn);
  }

  function initBookmarks() {
    renderBookmarks();
    $("#bm-close-btn").addEventListener("click", closeBookmarkModal);
    $("#bm-cancel-btn").addEventListener("click", closeBookmarkModal);
    $("#bookmark-modal").addEventListener("click", (e) => {
      if (e.target.id === "bookmark-modal") closeBookmarkModal();
    });

    $("#bm-restore-btn").addEventListener("click", () => {
      bookmarks = DEFAULT_BOOKMARKS.map((b) => ({ ...b }));
      store.set(STORAGE_KEYS.bookmarks, bookmarks);
      renderBookmarks();
      closeBookmarkModal();
      showToast("Default shortcuts restored");
    });

    $("#bm-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const title = $("#bm-title-input").value.trim();
      const cleanUrl = normalizeUrl($("#bm-url-input").value);
      if (!title) {
        showToast("Please enter a shortcut name");
        return;
      }
      if (!cleanUrl) {
        showToast("Please enter a valid http/https URL");
        return;
      }
      if (editingBookmarkId) {
        bookmarks = bookmarks.map((b) =>
          b.id === editingBookmarkId ? { ...b, title, url: cleanUrl } : b
        );
        showToast(`Updated "${title}"`);
      } else {
        bookmarks.push({ id: `bm-${Date.now()}`, title, url: cleanUrl });
        showToast(`Added "${title}"`);
      }
      store.set(STORAGE_KEYS.bookmarks, bookmarks);
      renderBookmarks();
      closeBookmarkModal();
    });
  }

  /* ============================================================
     5. INTEGRATED POMODORO FOCUS TIMER (HEADER + SETTINGS)
     ============================================================ */
  let pomoConfig = store.get(STORAGE_KEYS.pomoConfig, {
    focusMin: 25,
    shortMin: 5,
    longMin: 15,
    autoBreak: false,
    autoFocus: false,
    totalWorkMin: 100,
    targetSessions: 0
  });

  const POMO_MODES = {
    focus: { label: "Focus", isBreak: false },
    short: { label: "Short Break", isBreak: true },
    long: { label: "Long Break", isBreak: true }
  };
  const POMO_ORDER = ["focus", "short", "long"];
  const RING_CIRCUMFERENCE = 2 * Math.PI * 12.5;

  const getModeSeconds = (mode) => {
    if (mode === "short") return Math.max(1, Number(pomoConfig.shortMin) || 5) * 60;
    if (mode === "long") return Math.max(1, Number(pomoConfig.longMin) || 15) * 60;
    return Math.max(1, Number(pomoConfig.focusMin) || 25) * 60;
  };

  let pomoMode = "focus";
  let pomoRemainingSec = getModeSeconds("focus");
  let pomoRunning = false;
  let pomoEndTimestamp = null;
  let pomoInterval = null;
  let pomoSound = store.get(STORAGE_KEYS.pomoSound, true);
  let pomoAudioContext = null;

  let pomoStats = (() => {
    const s = store.get(STORAGE_KEYS.pomoStats, { date: todayKey(), count: 0 });
    if (s.date !== todayKey()) return { date: todayKey(), count: 0 };
    return s;
  })();

  function persistPomodoroState() {
    const payload = {
      mode: pomoMode,
      remainingSec: pomoRemainingSec,
      running: pomoRunning,
      endTimestamp: pomoEndTimestamp
    };
    if (!store.set(STORAGE_KEYS.pomoTimer, payload)) {
      console.error("Unable to save Pomodoro timer state.");
    }
    if (hasExtStorage()) {
      chrome.storage.local.set({ daymark_pomo_timer: payload }).catch(() => {});
    }
  }

  function pushPomoConfigToExtension() {
    if (!hasExtStorage()) return;
    chrome.storage.local.set({
      daymark_pomo_config: pomoConfig,
      daymark_pomo_stats: pomoStats,
      daymark_pomo_sound: Boolean(pomoSound)
    }).catch(() => {});
    if (hasExtRuntime()) {
      chrome.runtime.sendMessage({ type: "POMO_SYNC_BADGE" }).catch(() => {});
    }
  }

  function applyExternalPomodoroTimer(timer) {
    if (!timer || !Object.prototype.hasOwnProperty.call(POMO_MODES, timer.mode)) return;
    pomoMode = timer.mode;
    clearInterval(pomoInterval);
    pomoInterval = null;
    if (timer.running && Number.isFinite(timer.endTimestamp)) {
      pomoRunning = true;
      pomoEndTimestamp = timer.endTimestamp;
      pomoRemainingSec = Math.max(0, Math.ceil((pomoEndTimestamp - Date.now()) / 1000));
      pomoInterval = setInterval(updatePomodoroCountdown, 250);
    } else {
      pomoRunning = false;
      pomoEndTimestamp = null;
      if (Number.isFinite(timer.remainingSec) && timer.remainingSec >= 0) {
        pomoRemainingSec = Math.ceil(timer.remainingSec);
      } else {
        pomoRemainingSec = getModeSeconds(pomoMode);
      }
    }
    store.set(STORAGE_KEYS.pomoTimer, {
      mode: pomoMode,
      remainingSec: pomoRemainingSec,
      running: pomoRunning,
      endTimestamp: pomoEndTimestamp
    });
    renderPomodoro();
  }

  function restorePomodoroState() {
    const saved = store.get(STORAGE_KEYS.pomoTimer, null);
    if (!saved || !Object.prototype.hasOwnProperty.call(POMO_MODES, saved.mode)) return;

    pomoMode = saved.mode;
    if (Number.isFinite(saved.remainingSec) && saved.remainingSec >= 0) {
      pomoRemainingSec = Math.ceil(saved.remainingSec);
    }

    if (saved.running && Number.isFinite(saved.endTimestamp)) {
      pomoRunning = true;
      pomoEndTimestamp = saved.endTimestamp;
      pomoRemainingSec = Math.max(0, Math.ceil((pomoEndTimestamp - Date.now()) / 1000));
    }
  }

  function getPomodoroAudioContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!pomoAudioContext) pomoAudioContext = new AudioContextClass();
    return pomoAudioContext;
  }

  function unlockPomodoroAudio() {
    if (!pomoSound) return;

    try {
      const ctx = getPomodoroAudioContext();
      if (ctx?.state === "suspended") {
        ctx.resume().catch((error) => {
          console.error("Unable to resume Pomodoro audio:", error);
        });
      }
    } catch (error) {
      console.error("Unable to initialize Pomodoro audio:", error);
    }
  }

  function playChime() {
    if (!pomoSound) return;

    let ctx;
    try {
      ctx = getPomodoroAudioContext();
    } catch (error) {
      console.error("Unable to initialize Pomodoro audio:", error);
      return;
    }
    if (!ctx) return;

    const playNotes = () => {
      const notes = [659.25, 783.99, 987.77, 1174.66];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.7;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.3, start + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.85);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.9);
      });
    };

    if (ctx.state === "running") {
      playNotes();
    } else {
      ctx.resume().then(playNotes).catch((error) => {
        console.error("Unable to play Pomodoro completion chime:", error);
      });
    }
  }

  function renderPomodoro() {
    const cfg = POMO_MODES[pomoMode];
    const mins = String(Math.floor(pomoRemainingSec / 60)).padStart(2, "0");
    const secs = String(pomoRemainingSec % 60).padStart(2, "0");
    const timeStr = `${mins}:${secs}`;

    $("#pomo-display").textContent = timeStr;
    const modeBtn = $("#pomo-mode-btn");
    modeBtn.textContent = cfg.label;
    modeBtn.classList.toggle("is-break", cfg.isBreak);
    modeBtn.disabled = pomoRunning;
    modeBtn.title = pomoRunning
      ? "Pause the timer before changing modes"
      : "Switch timer mode (Focus / Short Break / Long Break)";

    const total = getModeSeconds(pomoMode);
    const progress = Math.min(1, Math.max(0, (total - pomoRemainingSec) / total));
    $("#pomo-progress-fill").style.width = `${(progress * 100).toFixed(1)}%`;
    $("#pomo-ring-fg").style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));
    $("#pomo-ring-fg").style.stroke = cfg.isBreak ? "#6ee7b7" : "var(--accent)";

    const playBtn = $("#pomo-play-btn");
    playBtn.classList.toggle("is-running", pomoRunning);
    $("#pomo-play-icon").innerHTML = pomoRunning
      ? `<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>`
      : `<polygon points="6 4 20 12 6 20 6 4"/>`;

    const target = Number(pomoConfig.targetSessions) || 0;
    const goalReached = target > 0 && pomoStats.count >= target;
    const sessionsEl = $("#pomo-sessions");
    sessionsEl.textContent = target > 0
      ? `● ${pomoStats.count}/${target}${goalReached ? " ✓" : ""}`
      : `● ${pomoStats.count}`;
    sessionsEl.classList.toggle("is-goal-done", goalReached);

    const soundIcon = $("#pomo-sound-icon");
    soundIcon.innerHTML = pomoSound
      ? `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>`
      : `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>`;

    document.title = pomoRunning ? `${timeStr} · ${cfg.label} — Daymark` : "Daymark — New Tab";
  }

  function pausePomodoro() {
    pomoRunning = false;
    pomoEndTimestamp = null;
    clearInterval(pomoInterval);
    pomoInterval = null;
    persistPomodoroState();
    renderPomodoro();
  }

  function updatePomodoroCountdown() {
    if (!pomoRunning || pomoEndTimestamp === null) return;

    pomoRemainingSec = Math.max(0, Math.ceil((pomoEndTimestamp - Date.now()) / 1000));
    renderPomodoro();
    if (pomoRemainingSec <= 0) {
      completePomodoro();
    }
  }

  function startPomodoroLoop(endTimestamp = null) {
    pomoRunning = true;
    pomoEndTimestamp = Number.isFinite(endTimestamp)
      ? endTimestamp
      : Date.now() + pomoRemainingSec * 1000;
    persistPomodoroState();
    renderPomodoro();
    clearInterval(pomoInterval);
    pomoInterval = setInterval(updatePomodoroCountdown, 250);
    updatePomodoroCountdown();
  }

  function completePomodoro() {
    if (hasExtRuntime()) {
      clearInterval(pomoInterval);
      pomoInterval = null;
      pomoRunning = false;
      pomoEndTimestamp = null;
      chrome.runtime.sendMessage({ type: "POMO_COMPLETE_NOW" }).catch(() => {});
      return;
    }
    const finishedMode = pomoMode;
    pausePomodoro();
    playChime();

    if (finishedMode === "focus") {
      const today = todayKey();
      pomoStats = { date: today, count: pomoStats.count + 1 };
      store.set(STORAGE_KEYS.pomoStats, pomoStats);
      const hist = store.get(STORAGE_KEYS.pomoHistory, {}) || {};
      hist[today] = (Number(hist[today]) || 0) + 1;
      store.set(STORAGE_KEYS.pomoHistory, hist);
      renderPomoHistoryChart();
      const target = Number(pomoConfig.targetSessions) || 0;
      if (target > 0 && pomoStats.count >= target) {
        pomoMode = "focus";
        pomoRemainingSec = getModeSeconds("focus");
        persistPomodoroState();
        renderPomodoro();
        showToast(`Completed all ${target} Pomodoros! Timer stopped.`);
        return;
      }
      showToast(
        pomoConfig.autoBreak
          ? "Focus session complete — break started!"
          : "Focus session complete — time for a break!",
        8000
      );
      pomoMode = pomoStats.count % 4 === 0 ? "long" : "short";
      pomoRemainingSec = getModeSeconds(pomoMode);
      persistPomodoroState();
      renderPomodoro();
      if (pomoConfig.autoBreak) {
        startPomodoroLoop();
      }
    } else {
      showToast(
        pomoConfig.autoFocus
          ? "Break finished — next focus sprint started!"
          : "Break finished — ready for the next focus sprint!",
        8000
      );
      pomoMode = "focus";
      pomoRemainingSec = getModeSeconds(pomoMode);
      persistPomodoroState();
      renderPomodoro();
      if (pomoConfig.autoFocus) {
        startPomodoroLoop();
      }
    }
  }

  function togglePomodoro() {
    if (pomoRunning) {
      if (hasExtRuntime()) {
        chrome.runtime.sendMessage({ type: "POMO_PAUSE" }).catch(() => pausePomodoro());
      } else {
        pausePomodoro();
      }
      return;
    }
    const target = Number(pomoConfig.targetSessions) || 0;
    if (target > 0 && pomoStats.count >= target && pomoMode === "focus") {
      showToast(`Goal (${target}/${target}) reached — reset count or raise limit in ⚙`);
      return;
    }
    unlockPomodoroAudio();
    if (hasExtRuntime()) {
      const endTs = Date.now() + Math.max(1, pomoRemainingSec) * 1000;
      chrome.runtime.sendMessage({ type: "POMO_START", endTimestamp: endTs }).then((res) => {
        if (res && !res.ok && res.reason === "GOAL_REACHED") {
          showToast(`Goal (${target}/${target}) reached — reset count or raise limit in ⚙`);
        }
      }).catch(() => startPomodoroLoop());
    } else {
      startPomodoroLoop();
    }
  }

  function resetPomodoro() {
    if (hasExtRuntime()) {
      chrome.runtime.sendMessage({ type: "POMO_RESET" }).catch(() => {
        pausePomodoro();
        pomoRemainingSec = getModeSeconds(pomoMode);
        persistPomodoroState();
        renderPomodoro();
      });
      return;
    }
    pausePomodoro();
    pomoRemainingSec = getModeSeconds(pomoMode);
    persistPomodoroState();
    renderPomodoro();
  }

  function cyclePomodoroMode() {
    if (pomoRunning) {
      showToast("Pause the timer before changing modes");
      return;
    }
    if (hasExtRuntime()) {
      chrome.runtime.sendMessage({ type: "POMO_CYCLE_MODE" }).catch(() => {});
      return;
    }
    const nextIdx = (POMO_ORDER.indexOf(pomoMode) + 1) % POMO_ORDER.length;
    pomoMode = POMO_ORDER[nextIdx];
    pomoRemainingSec = getModeSeconds(pomoMode);
    persistPomodoroState();
    renderPomodoro();
  }

  function updateDividePreview() {
    const total = Math.max(1, Number($("#pomo-total-work").value) || 100);
    const count = Math.max(0, Number($("#pomo-target-count").value) || 0);
    $("#pomo-divide-preview").textContent =
      count > 0
        ? `${total} min ÷ ${count} = ${Math.max(1, Math.round(total / count))} min each`
        : "Set Pomodoro Limit > 0 to divide";
  }

  function syncPomoSettingsUI() {
    $("#pomo-focus-min").value = pomoConfig.focusMin;
    $("#pomo-short-min").value = pomoConfig.shortMin;
    $("#pomo-long-min").value = pomoConfig.longMin;
    $("#pomo-total-work").value = pomoConfig.totalWorkMin || 100;
    $("#pomo-target-count").value = pomoConfig.targetSessions || 0;
    $("#pomo-auto-break").checked = Boolean(pomoConfig.autoBreak);
    $("#pomo-auto-focus").checked = Boolean(pomoConfig.autoFocus);
    updateDividePreview();
  }

  function initPomodoro() {
    restorePomodoroState();
    renderPomodoro();
    syncPomoSettingsUI();

    if (hasExtStorage()) {
      chrome.storage.local.get([
        "daymark_pomo_config",
        "daymark_pomo_timer",
        "daymark_pomo_stats",
        "daymark_pomo_sound"
      ]).then((data) => {
        if (data.daymark_pomo_config) {
          pomoConfig = { ...pomoConfig, ...data.daymark_pomo_config };
          store.set(STORAGE_KEYS.pomoConfig, pomoConfig);
        }
        if (data.daymark_pomo_stats) {
          pomoStats = data.daymark_pomo_stats.date === todayKey()
            ? data.daymark_pomo_stats
            : { date: todayKey(), count: 0 };
          store.set(STORAGE_KEYS.pomoStats, pomoStats);
        }
        if (typeof data.daymark_pomo_sound === "boolean") {
          pomoSound = data.daymark_pomo_sound;
          store.set(STORAGE_KEYS.pomoSound, pomoSound);
        }
        if (data.daymark_pomo_timer) {
          applyExternalPomodoroTimer(data.daymark_pomo_timer);
        } else {
          pushPomoConfigToExtension();
          persistPomodoroState();
        }
        if (data.daymark_pomo_history && typeof data.daymark_pomo_history === "object") {
          store.set(STORAGE_KEYS.pomoHistory, data.daymark_pomo_history);
          renderPomoHistoryChart();
        }
        syncPomoSettingsUI();
        renderPomodoro();
      }).catch(() => {});
    }

    $("#pomo-play-btn").addEventListener("click", togglePomodoro);
    $("#pomo-reset-btn").addEventListener("click", resetPomodoro);
    $("#pomo-mode-btn").addEventListener("click", cyclePomodoroMode);
    $("#pomo-sound-btn").addEventListener("click", () => {
      pomoSound = !pomoSound;
      store.set(STORAGE_KEYS.pomoSound, pomoSound);
      pushPomoConfigToExtension();
      if (pomoSound) unlockPomodoroAudio();
      renderPomodoro();
      showToast(pomoSound ? "Timer sound enabled" : "Timer sound muted");
    });

    $("#pomo-settings-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllPopovers("pomo-popover");
      const open = $("#pomo-popover").classList.toggle("is-open");
      document.body.classList.toggle("has-pomo-popover", open);
      if (open) syncPomoSettingsUI();
    });
    $("#pomo-settings-close").addEventListener("click", () => {
      $("#pomo-popover").classList.remove("is-open");
      document.body.classList.remove("has-pomo-popover");
    });

    $("#pomo-total-work").addEventListener("input", updateDividePreview);
    $("#pomo-target-count").addEventListener("input", updateDividePreview);

    $$(".pomo-preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("#pomo-focus-min").value = btn.dataset.focus;
        $("#pomo-short-min").value = btn.dataset.short;
        $("#pomo-long-min").value = btn.dataset.long;
        showToast(`Preset ${btn.dataset.focus}/${btn.dataset.short} loaded — click Apply Times`);
      });
    });

    $("#pomo-divide-btn").addEventListener("click", () => {
      const total = Math.max(5, Math.min(720, Number($("#pomo-total-work").value) || 100));
      const count = Math.max(1, Math.min(24, Number($("#pomo-target-count").value) || 4));
      const eachMin = Math.max(1, Math.round(total / count));
      pomoConfig.totalWorkMin = total;
      pomoConfig.targetSessions = count;
      pomoConfig.focusMin = eachMin;
      pomoConfig.shortMin = Math.max(1, Math.min(60, Number($("#pomo-short-min").value) || 5));
      pomoConfig.longMin = Math.max(1, Math.min(90, Number($("#pomo-long-min").value) || 15));
      pomoConfig.autoBreak = $("#pomo-auto-break").checked;
      pomoConfig.autoFocus = $("#pomo-auto-focus").checked;
      $("#pomo-focus-min").value = eachMin;
      $("#pomo-target-count").value = count;
      store.set(STORAGE_KEYS.pomoConfig, pomoConfig);
      if (!pomoRunning && pomoMode === "focus") {
        pomoRemainingSec = getModeSeconds("focus");
        persistPomodoroState();
      }
      pushPomoConfigToExtension();
      updateDividePreview();
      renderPomodoro();
      showToast(`Divided ${total}m into ${count} × ${eachMin}m Pomodoros`);
    });

    $("#pomo-save-settings-btn").addEventListener("click", () => {
      pomoConfig.focusMin = Math.max(1, Math.min(180, Number($("#pomo-focus-min").value) || 25));
      pomoConfig.shortMin = Math.max(1, Math.min(60, Number($("#pomo-short-min").value) || 5));
      pomoConfig.longMin = Math.max(1, Math.min(90, Number($("#pomo-long-min").value) || 15));
      pomoConfig.totalWorkMin = Math.max(5, Math.min(720, Number($("#pomo-total-work").value) || 100));
      pomoConfig.targetSessions = Math.max(0, Math.min(24, Number($("#pomo-target-count").value) || 0));
      pomoConfig.autoBreak = $("#pomo-auto-break").checked;
      pomoConfig.autoFocus = $("#pomo-auto-focus").checked;
      store.set(STORAGE_KEYS.pomoConfig, pomoConfig);
      if (!pomoRunning) {
        pomoRemainingSec = getModeSeconds(pomoMode);
        persistPomodoroState();
      }
      pushPomoConfigToExtension();
      renderPomodoro();
      $("#pomo-popover").classList.remove("is-open");
      document.body.classList.remove("has-pomo-popover");
      showToast("Pomodoro settings applied");
    });

    $("#pomo-reset-stats-btn").addEventListener("click", () => {
      pomoStats = { date: todayKey(), count: 0 };
      store.set(STORAGE_KEYS.pomoStats, pomoStats);
      pushPomoConfigToExtension();
      renderPomodoro();
      showToast("Session count reset");
    });

    // Midnight rollover for daily Pomodoro count & completed Daily Focus
    setInterval(() => {
      const today = todayKey();
      if (pomoStats.date !== today) {
        pomoStats = { date: today, count: 0 };
        store.set(STORAGE_KEYS.pomoStats, pomoStats);
        pushPomoConfigToExtension();
        renderPomodoro();
      }
      if (dailyFocus && dailyFocus.done && dailyFocus.date && dailyFocus.date !== today) {
        dailyFocus = null;
        store.set(STORAGE_KEYS.focus, null);
        renderDailyFocus();
      }
    }, 60000);

    if (pomoRunning) startPomodoroLoop(pomoEndTimestamp);
  }

  /* ============================================================
     6. INTERACTIVE TASK & TO-DO DRAWER (DUE DATES + ARCHIVE)
     ============================================================ */
  let tasks = store.get(STORAGE_KEYS.tasks, []);
  if (!Array.isArray(tasks)) tasks = [];
  tasks = tasks.map((t) => ({
    ...t,
    due: t.due || "today",
    archived: Boolean(t.archived)
  }));
  let taskFilter = store.get(STORAGE_KEYS.taskFilter, "all");
  if (!["all", "today", "tomorrow", "pending", "archive"].includes(taskFilter)) {
    taskFilter = "all";
  }
  let editingTaskId = null;

  function getTaskDueInfo(task) {
    if (task.archived) return { label: "Archived", cls: "" };
    const due = task.due || "today";
    const today = todayKey();
    const tomorrow = tomorrowKey();
    if (due === "today" || due === today) return { label: "Today", cls: "is-today" };
    if (due === "tomorrow" || due === tomorrow) return { label: "Tomorrow", cls: "is-tomorrow" };
    if (due === "pending") return { label: "Pending", cls: "is-pending" };
    if (/^\d{4}-\d{2}-\d{2}$/.test(due)) {
      const [y, m, d] = due.split("-").map(Number);
      const dt = new Date(y, m - 1, d);
      const formatted = `${MONTHS[dt.getMonth()].slice(0, 3)} ${dt.getDate()}`;
      if (due < today && !task.done) return { label: `Overdue · ${formatted}`, cls: "is-overdue" };
      return { label: formatted, cls: "" };
    }
    return { label: "Today", cls: "is-today" };
  }

  function matchesTaskFilter(task, filter) {
    if (filter === "archive") return Boolean(task.archived);
    if (task.archived) return false;
    if (filter === "all") return true;
    if (filter === "today") return task.due === "today" || task.due === todayKey();
    if (filter === "tomorrow") return task.due === "tomorrow" || task.due === tomorrowKey();
    if (filter === "pending") return task.due === "pending";
    return true;
  }

  function updateTaskStats() {
    const activeTasks = tasks.filter((t) => !t.archived);
    const total = activeTasks.length;
    const done = activeTasks.filter((t) => t.done).length;
    const remaining = total - done;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);

    const badge = $("#todo-badge");
    badge.textContent = total === 0 ? "0" : `${done}/${total}`;
    badge.classList.toggle("is-complete", total > 0 && remaining === 0);

    $("#todo-drawer-count").textContent = `${done}/${total}`;
    $("#todo-progress-label").textContent = `${done} of ${total} active completed`;
    $("#todo-progress-pct").textContent = `${pct}%`;
    $("#todo-progress-fill").style.width = `${pct}%`;

    const scopedDone = tasks.filter((t) => matchesTaskFilter(t, taskFilter) && t.done).length;
    $("#todo-clear-done-btn").disabled = scopedDone === 0;
    $("#todo-archive-done-btn").disabled = activeTasks.filter((t) => t.done).length === 0;
  }

  function renderTasks() {
    updateTaskStats();
    const list = $("#todo-list");
    list.innerHTML = "";

    $$(".filter-tab").forEach((tab) => {
      tab.classList.toggle("is-active", tab.dataset.filter === taskFilter);
    });

    const filtered = tasks.filter((t) => matchesTaskFilter(t, taskFilter));

    if (filtered.length === 0) {
      const empty = document.createElement("li");
      empty.className = "todo-empty";
      empty.textContent =
        taskFilter === "archive"
          ? "No archived tasks."
          : tasks.length === 0
            ? "No tasks yet. Add your first task below!"
            : `No tasks in ${taskFilter}.`;
      list.appendChild(empty);
      return;
    }

    filtered.forEach((task) => {
      const li = document.createElement("li");
      li.className = "todo-item";

      const checkBtn = document.createElement("button");
      checkBtn.type = "button";
      checkBtn.className = `todo-check${task.done ? " is-done" : ""}`;
      checkBtn.setAttribute("role", "checkbox");
      checkBtn.setAttribute("aria-checked", String(Boolean(task.done)));
      checkBtn.setAttribute("aria-label", `Mark "${task.text}" as ${task.done ? "incomplete" : "complete"}`);
      checkBtn.innerHTML = task.done
        ? `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`
        : "";
      checkBtn.addEventListener("click", () => {
        task.done = !task.done;
        store.set(STORAGE_KEYS.tasks, tasks);
        renderTasks();
      });

      li.appendChild(checkBtn);

      if (editingTaskId === task.id) {
        const stack = document.createElement("div");
        stack.className = "todo-edit-stack";

        const editInput = document.createElement("input");
        editInput.type = "text";
        editInput.className = "todo-edit-input";
        editInput.maxLength = 160;
        editInput.value = task.text;

        const metaRow = document.createElement("div");
        metaRow.className = "todo-edit-meta";

        const dueSelect = document.createElement("select");
        dueSelect.className = "todo-due-select";
        dueSelect.innerHTML = `
          <option value="today">Today</option>
          <option value="tomorrow">Tomorrow</option>
          <option value="pending">Pending</option>
          <option value="custom">Custom date</option>
        `;
        const isCustomDate = /^\d{4}-\d{2}-\d{2}$/.test(task.due || "");
        dueSelect.value = isCustomDate ? "custom" : (task.due || "today");

        const dateInp = document.createElement("input");
        dateInp.type = "date";
        dateInp.className = "todo-date-input";
        dateInp.value = isCustomDate ? task.due : todayKey();
        dateInp.hidden = dueSelect.value !== "custom";

        dueSelect.addEventListener("change", () => {
          dateInp.hidden = dueSelect.value !== "custom";
        });

        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "btn-subtle";
        saveBtn.style.padding = "2px 8px";
        saveBtn.style.fontSize = "0.72rem";
        saveBtn.textContent = "Save";

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "btn-subtle";
        cancelBtn.style.padding = "2px 8px";
        cancelBtn.style.fontSize = "0.72rem";
        cancelBtn.textContent = "Cancel";

        let settled = false;
        const commit = (save) => {
          if (settled) return;
          settled = true;
          if (save) {
            const val = editInput.value.trim();
            if (val) task.text = val;
            task.due = dueSelect.value === "custom" ? (dateInp.value || todayKey()) : dueSelect.value;
            store.set(STORAGE_KEYS.tasks, tasks);
          }
          editingTaskId = null;
          renderTasks();
        };

        editInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(true);
          } else if (e.key === "Escape") {
            e.preventDefault();
            commit(false);
          }
        });
        saveBtn.addEventListener("click", () => commit(true));
        cancelBtn.addEventListener("click", () => commit(false));

        metaRow.appendChild(dueSelect);
        metaRow.appendChild(dateInp);
        metaRow.appendChild(saveBtn);
        metaRow.appendChild(cancelBtn);
        stack.appendChild(editInput);
        stack.appendChild(metaRow);
        li.appendChild(stack);

        setTimeout(() => {
          editInput.focus();
          editInput.select();
        }, 0);
      } else {
        const textWrap = document.createElement("div");
        textWrap.className = "todo-text-wrap";

        const span = document.createElement("span");
        span.className = `todo-text${task.done ? " is-done" : ""}`;
        span.textContent = task.text;
        span.title = "Double-click to edit";
        span.addEventListener("dblclick", () => {
          editingTaskId = task.id;
          renderTasks();
        });

        const dueInfo = getTaskDueInfo(task);
        const dueBadge = document.createElement("span");
        dueBadge.className = `todo-due-badge ${dueInfo.cls}`;
        dueBadge.textContent = dueInfo.label;

        textWrap.appendChild(span);
        textWrap.appendChild(dueBadge);
        li.appendChild(textWrap);

        const actions = document.createElement("div");
        actions.className = "todo-item-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "todo-action-btn";
        editBtn.title = "Edit task & due date";
        editBtn.setAttribute("aria-label", `Edit ${task.text}`);
        editBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
        editBtn.addEventListener("click", () => {
          editingTaskId = task.id;
          renderTasks();
        });

        const archBtn = document.createElement("button");
        archBtn.type = "button";
        archBtn.className = "todo-action-btn";
        archBtn.title = task.archived ? "Restore from archive" : "Archive task";
        archBtn.setAttribute("aria-label", task.archived ? `Restore ${task.text}` : `Archive ${task.text}`);
        archBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/></svg>`;
        archBtn.addEventListener("click", () => {
          task.archived = !task.archived;
          store.set(STORAGE_KEYS.tasks, tasks);
          renderTasks();
          showToast(task.archived ? "Task archived" : "Task restored");
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "todo-action-btn delete";
        delBtn.title = "Delete task";
        delBtn.setAttribute("aria-label", `Delete ${task.text}`);
        delBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
        delBtn.addEventListener("click", () => {
          tasks = tasks.filter((t) => t.id !== task.id);
          store.set(STORAGE_KEYS.tasks, tasks);
          renderTasks();
        });

        const pinBtn = document.createElement("button");
        pinBtn.type = "button";
        pinBtn.className = "todo-action-btn pin";
        pinBtn.title = "Pin as Today's Focus";
        pinBtn.setAttribute("aria-label", `Pin ${task.text} as Today's Focus`);
        pinBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>`;
        pinBtn.addEventListener("click", () => {
          dailyFocus = { text: task.text, done: Boolean(task.done), date: todayKey() };
          store.set(STORAGE_KEYS.focus, dailyFocus);
          renderDailyFocus();
          showToast(`Pinned "${task.text}" as Today's Focus`);
        });

        actions.appendChild(pinBtn);
        actions.appendChild(editBtn);
        actions.appendChild(archBtn);
        actions.appendChild(delBtn);
        li.appendChild(actions);
      }

      list.appendChild(li);
    });
  }

  function toggleDrawer(drawerId, toggleBtnId, forceState) {
    const drawer = $(drawerId);
    const btn = $(toggleBtnId);
    const next = typeof forceState === "boolean" ? forceState : !drawer.classList.contains("is-open");
    drawer.classList.toggle("is-open", next);
    btn.classList.toggle("is-open", next);
    return next;
  }

  function initTasks() {
    renderTasks();

    $("#todo-toggle").addEventListener("click", (e) => {
      e.stopPropagation();
      const opened = toggleDrawer("#todo-drawer", "#todo-toggle");
      if (opened) setTimeout(() => $("#todo-add-input").focus(), 60);
    });
    $("#todo-close-btn").addEventListener("click", () => {
      toggleDrawer("#todo-drawer", "#todo-toggle", false);
    });

    let selectedDue = "today";
    const dateInput = $("#todo-date-input");
    dateInput.value = todayKey();
    $$("#todo-due-pills .todo-due-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        selectedDue = pill.dataset.due;
        $$("#todo-due-pills .todo-due-pill").forEach((p) => p.classList.toggle("is-active", p === pill));
        dateInput.hidden = selectedDue !== "custom";
      });
    });

    $("#todo-add-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("#todo-add-input");
      const text = input.value.trim();
      if (!text) return;
      const due = selectedDue === "custom" ? (dateInput.value || todayKey()) : selectedDue;
      tasks.push({
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text,
        done: false,
        due,
        archived: false
      });
      store.set(STORAGE_KEYS.tasks, tasks);
      input.value = "";
      if (taskFilter === "archive") {
        taskFilter = "all";
        store.set(STORAGE_KEYS.taskFilter, taskFilter);
      }
      renderTasks();
    });

    $$(".filter-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        taskFilter = tab.dataset.filter;
        store.set(STORAGE_KEYS.taskFilter, taskFilter);
        renderTasks();
      });
    });

    $("#todo-archive-done-btn").addEventListener("click", () => {
      tasks.forEach((t) => {
        if (!t.archived && t.done) t.archived = true;
      });
      store.set(STORAGE_KEYS.tasks, tasks);
      renderTasks();
      showToast("Completed tasks archived");
    });

    $("#todo-clear-done-btn").addEventListener("click", () => {
      tasks = tasks.filter((t) => !(matchesTaskFilter(t, taskFilter) && t.done));
      store.set(STORAGE_KEYS.tasks, tasks);
      renderTasks();
      showToast("Cleared completed tasks");
    });
  }

  /* ============================================================
     7. MULTI-NOTE SCRATCHPAD DRAWER (BOTTOM LEFT)
     ============================================================ */
  let notesList = (() => {
    const saved = store.get(STORAGE_KEYS.notesList, null);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    const legacyContent = store.get(STORAGE_KEYS.notes, "");
    const legacyTint = store.get(STORAGE_KEYS.notesTint, "slate");
    return [
      {
        id: "note-1",
        title: "Note 1",
        content: typeof legacyContent === "string" ? legacyContent : "",
        tint: legacyTint || "slate",
        updatedAt: Date.now()
      }
    ];
  })();

  let activeNoteId = store.get(STORAGE_KEYS.activeNoteId, notesList[0].id);
  if (!notesList.some((n) => n.id === activeNoteId)) {
    activeNoteId = notesList[0].id;
  }
  let clearConfirmArmed = false;
  let clearConfirmTimer = null;

  function resetNotesClearConfirm() {
    clearConfirmArmed = false;
    clearTimeout(clearConfirmTimer);
    const btn = $("#notes-clear-btn");
    if (btn) btn.textContent = "Clear";
  }

  function formatSavedTime(ts) {
    if (!ts) return "Saved locally";
    const d = new Date(ts);
    return `Saved ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function getActiveNote() {
    return notesList.find((n) => n.id === activeNoteId) || notesList[0];
  }

  function saveNotesState() {
    store.set(STORAGE_KEYS.notesList, notesList);
    store.set(STORAGE_KEYS.activeNoteId, activeNoteId);
  }

  const NOTE_TINT_COLORS = {
    slate: "#64748b",
    amber: "#f59e0b",
    sage: "#10b981",
    plum: "#a855f7"
  };

  function renderNotesDropdown() {
    const active = getActiveNote();
    $("#notes-active-title").textContent = active ? active.title : "Note 1";
    $("#notes-active-dot").style.background = NOTE_TINT_COLORS[active?.tint] || NOTE_TINT_COLORS.slate;
    $("#notes-count-pill").textContent = String(notesList.length);

    const listEl = $("#notes-dropdown-list");
    listEl.innerHTML = "";

    notesList.forEach((note) => {
      const row = document.createElement("div");
      row.className = `note-list-item${note.id === activeNoteId ? " is-active" : ""}`;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", String(note.id === activeNoteId));

      const dot = document.createElement("span");
      dot.className = "note-list-dot";
      dot.style.background = NOTE_TINT_COLORS[note.tint] || NOTE_TINT_COLORS.slate;

      const info = document.createElement("div");
      info.className = "note-list-info";

      const name = document.createElement("span");
      name.className = "note-list-name";
      name.textContent = note.title;

      const preview = document.createElement("span");
      preview.className = "note-list-preview";
      const snippet = (note.content || "").trim().replace(/\s+/g, " ");
      preview.textContent = snippet ? snippet.slice(0, 42) : "Empty note";

      info.appendChild(name);
      info.appendChild(preview);
      row.appendChild(dot);
      row.appendChild(info);

      if (notesList.length > 1) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "note-list-del";
        delBtn.title = `Delete ${note.title}`;
        delBtn.textContent = "×";
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const idx = notesList.findIndex((n) => n.id === note.id);
          notesList = notesList.filter((n) => n.id !== note.id);
          if (activeNoteId === note.id) {
            activeNoteId = notesList[Math.max(0, idx - 1)].id;
          }
          saveNotesState();
          syncNotesEditor();
        });
        row.appendChild(delBtn);
      }

      row.addEventListener("click", () => {
        activeNoteId = note.id;
        saveNotesState();
        syncNotesEditor();
        listEl.classList.remove("is-open");
        $("#notes-dropdown-btn").setAttribute("aria-expanded", "false");
        $("#notes-textarea").focus();
      });

      listEl.appendChild(row);
    });
  }

  function updateNotesUI() {
    const active = getActiveNote();
    const textarea = $("#notes-textarea");
    const val = textarea.value;
    const trimmed = val.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    $("#notes-stats").textContent = `${words} word${words === 1 ? "" : "s"} · ${val.length} chars`;

    const hasAnyContent = notesList.some((n) => n.content && n.content.trim().length > 0);
    $("#notes-badge").hidden = !hasAnyContent;

    const tint = active?.tint || "slate";
    $("#notes-drawer").setAttribute("data-tint", tint);
    $$(".tint-dot").forEach((dot) => {
      dot.classList.toggle("is-active", dot.dataset.setTint === tint);
    });
  }

  function syncNotesEditor() {
    resetNotesClearConfirm();
    const active = getActiveNote();
    $("#notes-textarea").value = active ? active.content : "";
    $("#notes-save-status").textContent = formatSavedTime(active?.updatedAt);
    renderNotesDropdown();
    updateNotesUI();
  }

  function initNotes() {
    syncNotesEditor();
    const textarea = $("#notes-textarea");
    const dropBtn = $("#notes-dropdown-btn");
    const dropList = $("#notes-dropdown-list");
    const renameInp = $("#notes-rename-input");

    $("#notes-toggle").addEventListener("click", (e) => {
      e.stopPropagation();
      const opened = toggleDrawer("#notes-drawer", "#notes-toggle");
      if (opened) setTimeout(() => textarea.focus(), 60);
    });
    $("#notes-close-btn").addEventListener("click", () => {
      dropList.classList.remove("is-open");
      toggleDrawer("#notes-drawer", "#notes-toggle", false);
    });

    dropBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = dropList.classList.toggle("is-open");
      dropBtn.setAttribute("aria-expanded", String(open));
      if (open) renderNotesDropdown();
    });

    const startRename = () => {
      const active = getActiveNote();
      if (!active) return;
      dropList.classList.remove("is-open");
      dropBtn.hidden = true;
      renameInp.hidden = false;
      renameInp.value = active.title;
      renameInp.focus();
      renameInp.select();
    };

    const finishRename = (save) => {
      if (renameInp.hidden) return;
      if (save) {
        const active = getActiveNote();
        const val = renameInp.value.trim();
        if (active && val) {
          active.title = val;
          saveNotesState();
        }
      }
      renameInp.hidden = true;
      dropBtn.hidden = false;
      renderNotesDropdown();
    };

    $("#notes-rename-btn").addEventListener("click", startRename);
    renameInp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        finishRename(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        finishRename(false);
      }
    });
    renameInp.addEventListener("blur", () => finishRename(true));

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".notes-dropdown-wrap")) {
        dropList.classList.remove("is-open");
        dropBtn.setAttribute("aria-expanded", "false");
      }
    });

    $("#notes-new-btn").addEventListener("click", () => {
      const nextNum = notesList.length + 1;
      const newNote = {
        id: `note-${Date.now()}`,
        title: `Note ${nextNum}`,
        content: "",
        tint: "slate",
        updatedAt: Date.now()
      };
      notesList.push(newNote);
      activeNoteId = newNote.id;
      saveNotesState();
      dropList.classList.remove("is-open");
      syncNotesEditor();
      textarea.focus();
    });

    textarea.addEventListener("input", () => {
      const active = getActiveNote();
      if (active) {
        active.content = textarea.value;
        active.updatedAt = Date.now();
        saveNotesState();
      }
      const now = new Date();
      $("#notes-save-status").textContent = `Saved ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      updateNotesUI();
    });

    $$(".tint-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        const active = getActiveNote();
        if (active) {
          active.tint = dot.dataset.setTint;
          saveNotesState();
        }
        updateNotesUI();
      });
    });

    $("#notes-copy-btn").addEventListener("click", () => {
      if (!textarea.value.trim()) {
        showToast("Scratchpad is empty");
        return;
      }
      copyText(textarea.value, "Note copied to clipboard");
    });

    $("#notes-download-btn").addEventListener("click", () => {
      if (!textarea.value.trim()) {
        showToast("Scratchpad is empty");
        return;
      }
      const active = getActiveNote();
      const safeTitle = (active?.title || "note").toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
      const blob = new Blob([textarea.value], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeTitle}-${todayKey()}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Downloaded note");
    });

    $("#notes-clear-btn").addEventListener("click", () => {
      const btn = $("#notes-clear-btn");
      if (!textarea.value) return;
      if (!clearConfirmArmed) {
        clearConfirmArmed = true;
        btn.textContent = "Confirm Clear?";
        clearTimeout(clearConfirmTimer);
        clearConfirmTimer = setTimeout(() => {
          clearConfirmArmed = false;
          btn.textContent = "Clear";
        }, 3000);
        return;
      }
      clearConfirmArmed = false;
      clearTimeout(clearConfirmTimer);
      btn.textContent = "Clear";
      textarea.value = "";
      const active = getActiveNote();
      if (active) {
        active.content = "";
        active.updatedAt = Date.now();
        saveNotesState();
      }
      updateNotesUI();
      showToast("Note cleared");
    });
  }

  /* ============================================================
     8. DYNAMIC BACKGROUND ENGINE (6 GRADIENTS + 6 HD SCENIC + CUSTOM)
     ============================================================ */
  const GRADIENT_PRESETS = [
    {
      id: "grad-aurora",
      name: "Aurora Borealis",
      dot: "linear-gradient(135deg, #2dd4bf, #6366f1)",
      vars: {
        "--g-c1": "rgba(20, 184, 166, 0.50)",
        "--g-c2": "rgba(99, 102, 241, 0.45)",
        "--g-c3": "rgba(56, 189, 248, 0.38)",
        "--g-c4": "rgba(16, 185, 129, 0.30)",
        "--g-base1": "#04111a",
        "--g-base2": "#0a192f",
        "--g-base3": "#111c33"
      }
    },
    {
      id: "grad-velvet",
      name: "Midnight Velvet",
      dot: "linear-gradient(135deg, #8b5cf6, #ec4899)",
      vars: {
        "--g-c1": "rgba(139, 92, 246, 0.50)",
        "--g-c2": "rgba(236, 72, 153, 0.36)",
        "--g-c3": "rgba(59, 130, 246, 0.38)",
        "--g-c4": "rgba(192, 132, 252, 0.28)",
        "--g-base1": "#090617",
        "--g-base2": "#130f2c",
        "--g-base3": "#1d1338"
      }
    },
    {
      id: "grad-ember",
      name: "Solar Ember",
      dot: "linear-gradient(135deg, #f97316, #be185d)",
      vars: {
        "--g-c1": "rgba(249, 115, 22, 0.46)",
        "--g-c2": "rgba(190, 24, 93, 0.44)",
        "--g-c3": "rgba(245, 158, 11, 0.30)",
        "--g-c4": "rgba(124, 58, 237, 0.28)",
        "--g-base1": "#15080d",
        "--g-base2": "#220d17",
        "--g-base3": "#191124"
      }
    },
    {
      id: "grad-oceanic",
      name: "Oceanic Abyss",
      dot: "linear-gradient(135deg, #06b6d4, #1d4ed8)",
      vars: {
        "--g-c1": "rgba(6, 182, 212, 0.48)",
        "--g-c2": "rgba(37, 99, 235, 0.48)",
        "--g-c3": "rgba(14, 165, 233, 0.36)",
        "--g-c4": "rgba(56, 189, 248, 0.28)",
        "--g-base1": "#030b17",
        "--g-base2": "#07182e",
        "--g-base3": "#0a2240"
      }
    },
    {
      id: "grad-nordic",
      name: "Nordic Mist",
      dot: "linear-gradient(135deg, #64748b, #34d399)",
      vars: {
        "--g-c1": "rgba(52, 211, 153, 0.30)",
        "--g-c2": "rgba(148, 163, 184, 0.34)",
        "--g-c3": "rgba(56, 189, 248, 0.24)",
        "--g-c4": "rgba(100, 116, 139, 0.30)",
        "--g-base1": "#0b1116",
        "--g-base2": "#142029",
        "--g-base3": "#1a2832"
      }
    },
    {
      id: "grad-dusk",
      name: "Cyber Sunset",
      dot: "linear-gradient(135deg, #f43f5e, #6366f1)",
      vars: {
        "--g-c1": "rgba(244, 63, 94, 0.45)",
        "--g-c2": "rgba(99, 102, 241, 0.46)",
        "--g-c3": "rgba(251, 191, 36, 0.30)",
        "--g-c4": "rgba(168, 85, 247, 0.32)",
        "--g-base1": "#11081b",
        "--g-base2": "#1c1230",
        "--g-base3": "#221633"
      }
    }
  ];

  const PHOTO_PRESETS = [
    {
      id: "photo-yosemite",
      name: "Yosemite Valley",
      url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=80",
      thumb: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=420&q=70",
      fallbackGrad: "grad-nordic"
    },
    {
      id: "photo-highlands",
      name: "Misty Highlands",
      url: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1920&q=80",
      thumb: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=420&q=70",
      fallbackGrad: "grad-aurora"
    },
    {
      id: "photo-alpine",
      name: "Alpine Peaks",
      url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=80",
      thumb: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=420&q=70",
      fallbackGrad: "grad-oceanic"
    },
    {
      id: "photo-starlit",
      name: "Starlit Peak",
      url: "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1920&q=80",
      thumb: "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=420&q=70",
      fallbackGrad: "grad-velvet"
    },
    {
      id: "photo-coast",
      name: "Coastal Shore",
      url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1920&q=80",
      thumb: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=420&q=70",
      fallbackGrad: "grad-dusk"
    },
    {
      id: "photo-lake",
      name: "Emerald Lake",
      url: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1920&q=80",
      thumb: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=420&q=70",
      fallbackGrad: "grad-oceanic"
    }
  ];

  let bgConfig = store.get(STORAGE_KEYS.bgConfig, {
    type: "gradient",
    id: "grad-aurora",
    customUrl: "",
    scrim: "0.46",
    blur: "0px",
    rotate: "off",
    lastRotateDate: todayKey()
  });

  // Lightweight IndexedDB helper for large local uploaded wallpapers
  const wallpaperDB = {
    open() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error("No IndexedDB"));
        const req = indexedDB.open("momentum_assets_db", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("wallpapers");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    },
    async save(dataUrl) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("wallpapers", "readwrite");
        tx.objectStore("wallpapers").put(dataUrl, "custom");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    async load() {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("wallpapers", "readonly");
        const req = tx.objectStore("wallpapers").get("custom");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    },
    async clear() {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("wallpapers", "readwrite");
        tx.objectStore("wallpapers").delete("custom");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  };

  function applyGradientVars(grad) {
    const canvas = $("#bg-gradient");
    Object.entries(grad.vars).forEach(([k, v]) => canvas.style.setProperty(k, v));
  }

  async function applyBackground() {
    document.documentElement.style.setProperty("--scrim-opacity", bgConfig.scrim || "0.46");
    document.documentElement.style.setProperty("--photo-blur", bgConfig.blur || "0px");

    const photoEl = $("#bg-photo");
    const dotEl = $("#bg-active-dot");
    const labelEl = $("#bg-active-label");

    if (bgConfig.type === "gradient") {
      const grad = GRADIENT_PRESETS.find((g) => g.id === bgConfig.id) || GRADIENT_PRESETS[0];
      applyGradientVars(grad);
      photoEl.classList.remove("is-visible");
      dotEl.style.background = grad.dot;
      labelEl.textContent = grad.name;
    } else if (bgConfig.type === "photo") {
      const photo = PHOTO_PRESETS.find((p) => p.id === bgConfig.id) || PHOTO_PRESETS[0];
      const fallbackGrad = GRADIENT_PRESETS.find((g) => g.id === photo.fallbackGrad) || GRADIENT_PRESETS[0];
      applyGradientVars(fallbackGrad);
      dotEl.style.background = fallbackGrad.dot;
      labelEl.textContent = photo.name;

      photoEl.classList.remove("is-visible");
      photoEl.onload = () => photoEl.classList.add("is-visible");
      photoEl.onerror = () => photoEl.classList.remove("is-visible");
      photoEl.src = photo.url;
      if (photoEl.complete && photoEl.naturalWidth > 0) {
        photoEl.classList.add("is-visible");
      }
    } else if (bgConfig.type === "custom-url" && bgConfig.customUrl) {
      applyGradientVars(GRADIENT_PRESETS[0]);
      dotEl.style.background = "linear-gradient(135deg, #f472b6, #38bdf8)";
      labelEl.textContent = "Custom Photo";
      photoEl.classList.remove("is-visible");
      photoEl.onload = () => photoEl.classList.add("is-visible");
      photoEl.onerror = () => {
        photoEl.classList.remove("is-visible");
        showToast("Custom image URL failed to load");
      };
      photoEl.src = bgConfig.customUrl;
    } else if (bgConfig.type === "custom-local") {
      applyGradientVars(GRADIENT_PRESETS[0]);
      dotEl.style.background = "linear-gradient(135deg, #34d399, #38bdf8)";
      labelEl.textContent = "Local Wallpaper";
      try {
        const dataUrl = await wallpaperDB.load();
        if (dataUrl) {
          photoEl.onload = () => photoEl.classList.add("is-visible");
          photoEl.src = dataUrl;
        }
      } catch {
        // Fallback to gradient if IndexedDB unavailable
      }
    }

    renderBgStudioState();
  }

  function renderBgStudioState() {
    $$("#bg-gradients-grid .bg-card").forEach((el) => {
      el.classList.toggle("is-active", bgConfig.type === "gradient" && bgConfig.id === el.dataset.id);
    });
    $$("#bg-photos-grid .bg-card").forEach((el) => {
      el.classList.toggle("is-active", bgConfig.type === "photo" && bgConfig.id === el.dataset.id);
    });
    $$("#scrim-seg .seg-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.scrim === String(bgConfig.scrim));
    });
    $$("#blur-seg .seg-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.blur === String(bgConfig.blur));
    });
    $$("#rotate-seg .seg-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.rotate === String(bgConfig.rotate));
    });
  }

  function maybeRotateBackground() {
    const mode = bgConfig.rotate;
    if (mode !== "tab" && !(mode === "daily" && bgConfig.lastRotateDate !== todayKey())) {
      return;
    }
    const all = [
      ...GRADIENT_PRESETS.map((g) => ({ type: "gradient", id: g.id })),
      ...PHOTO_PRESETS.map((p) => ({ type: "photo", id: p.id }))
    ];
    const choices = all.filter((item) => !(item.type === bgConfig.type && item.id === bgConfig.id));
    const pick = choices[Math.floor(Math.random() * choices.length)];
    if (pick) {
      bgConfig.type = pick.type;
      bgConfig.id = pick.id;
      bgConfig.lastRotateDate = todayKey();
      store.set(STORAGE_KEYS.bgConfig, bgConfig);
    }
  }

  function initBackgroundEngine() {
    maybeRotateBackground();

    const gradGrid = $("#bg-gradients-grid");
    GRADIENT_PRESETS.forEach((grad) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bg-card";
      btn.dataset.id = grad.id;
      btn.style.background = `radial-gradient(circle at 20% 20%, ${grad.vars["--g-c1"]}, transparent 65%), radial-gradient(circle at 80% 80%, ${grad.vars["--g-c2"]}, transparent 65%), linear-gradient(135deg, ${grad.vars["--g-base1"]}, ${grad.vars["--g-base3"]})`;
      btn.innerHTML = `<span class="bg-card-label"></span>`;
      btn.querySelector("span").textContent = grad.name;
      btn.addEventListener("click", () => {
        bgConfig.type = "gradient";
        bgConfig.id = grad.id;
        store.set(STORAGE_KEYS.bgConfig, bgConfig);
        applyBackground();
      });
      gradGrid.appendChild(btn);
    });

    const photoGrid = $("#bg-photos-grid");
    PHOTO_PRESETS.forEach((photo) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bg-card";
      btn.dataset.id = photo.id;
      const fb = GRADIENT_PRESETS.find((g) => g.id === photo.fallbackGrad) || GRADIENT_PRESETS[0];
      btn.style.backgroundImage = `url("${photo.thumb}"), linear-gradient(135deg, ${fb.vars["--g-base1"]}, ${fb.vars["--g-base3"]})`;
      btn.innerHTML = `<span class="bg-card-label"></span>`;
      btn.querySelector("span").textContent = photo.name;
      btn.addEventListener("click", () => {
        bgConfig.type = "photo";
        bgConfig.id = photo.id;
        store.set(STORAGE_KEYS.bgConfig, bgConfig);
        applyBackground();
      });
      photoGrid.appendChild(btn);
    });

    applyBackground();

    $("#bg-studio-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllPopovers("bg-popover");
      const open = $("#bg-popover").classList.toggle("is-open");
      $("#bg-studio-btn").classList.toggle("is-open", open);
    });
    $("#bg-close-btn").addEventListener("click", () => {
      $("#bg-popover").classList.remove("is-open");
      $("#bg-studio-btn").classList.remove("is-open");
    });

    $$("#scrim-seg .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        bgConfig.scrim = btn.dataset.scrim;
        store.set(STORAGE_KEYS.bgConfig, bgConfig);
        applyBackground();
      });
    });

    $$("#blur-seg .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        bgConfig.blur = btn.dataset.blur;
        store.set(STORAGE_KEYS.bgConfig, bgConfig);
        applyBackground();
      });
    });

    $$("#rotate-seg .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        bgConfig.rotate = btn.dataset.rotate;
        bgConfig.lastRotateDate = todayKey();
        store.set(STORAGE_KEYS.bgConfig, bgConfig);
        renderBgStudioState();
      });
    });

    $("#custom-bg-apply").addEventListener("click", () => {
      const clean = normalizeUrl($("#custom-bg-url").value);
      if (!clean) {
        showToast("Enter a valid image URL");
        return;
      }
      bgConfig.type = "custom-url";
      bgConfig.customUrl = clean;
      store.set(STORAGE_KEYS.bgConfig, bgConfig);
      applyBackground();
      showToast("Custom background applied");
    });

    $("#custom-bg-reset").addEventListener("click", async () => {
      try {
        await wallpaperDB.clear();
      } catch {
        // Ignore if IndexedDB unavailable
      }
      bgConfig.type = "gradient";
      bgConfig.id = "grad-aurora";
      bgConfig.customUrl = "";
      $("#custom-bg-url").value = "";
      store.set(STORAGE_KEYS.bgConfig, bgConfig);
      applyBackground();
      showToast("Background reset to Aurora Borealis");
    });

    $("#custom-bg-file").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) {
        showToast("Please pick an image smaller than 8 MB");
        e.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = reader.result;
        try {
          await wallpaperDB.save(dataUrl);
          bgConfig.type = "custom-local";
          store.set(STORAGE_KEYS.bgConfig, bgConfig);
          applyBackground();
          showToast("Local wallpaper saved");
        } catch {
          showToast("Could not store local wallpaper");
        }
      };
      reader.readAsDataURL(file);
    });
  }

  /* ============================================================
     9. LIVE WEATHER WIDGET (GEOLOCATION + OPEN-METEO API)
     ============================================================ */
  let weatherUnit = store.get(STORAGE_KEYS.weatherUnit, "C");
  let savedLocation = store.get(STORAGE_KEYS.weatherLoc, null);
  let weatherCache = store.get(STORAGE_KEYS.weatherCache, null);

  function wmoToInfo(code, isDay = 1) {
    if (code === 0) return { label: isDay ? "Clear Sky" : "Clear Night", icon: isDay ? "sun" : "moon" };
    if (code === 1 || code === 2) return { label: "Partly Cloudy", icon: isDay ? "partly" : "cloud-moon" };
    if (code === 3) return { label: "Overcast", icon: "cloud" };
    if (code === 45 || code === 48) return { label: "Foggy", icon: "fog" };
    if ([51, 53, 55, 56, 57].includes(code)) return { label: "Drizzle", icon: "rain" };
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: "Rain", icon: "rain" };
    if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: "Snow", icon: "snow" };
    if ([95, 96, 99].includes(code)) return { label: "Thunderstorm", icon: "storm" };
    return { label: "Fair", icon: isDay ? "partly" : "cloud-moon" };
  }

  function weatherSvg(kind) {
    const icons = {
      sun: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4" fill="rgba(251,191,36,0.3)"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
      moon: `<svg width="19" height="19" viewBox="0 0 24 24" fill="rgba(191,219,254,0.28)" stroke="#bfdbfe" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
      partly: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41M15.947 12.65a4 4 0 0 0-5.925-4.128" stroke="#fbbf24"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" fill="rgba(255,255,255,0.2)" stroke="#e2e8f0"/></svg>`,
      "cloud-moon": `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.188 8.5A6 6 0 0 1 16 4a1 1 0 0 0 6 6 6 6 0 0 1-3 5.197" stroke="#93c5fd"/><path d="M13 16a3 3 0 1 1 0 6H7a5 5 0 1 1 4.9-6Z" fill="rgba(255,255,255,0.16)"/></svg>`,
      cloud: `<svg width="20" height="20" viewBox="0 0 24 24" fill="rgba(226,232,240,0.2)" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`,
      fog: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 17H7M17 21H9"/></svg>`,
      rain: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" stroke="#e2e8f0"/><path d="M8 19v2M12 19v2M16 19v2"/></svg>`,
      snow: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#bae6fd" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" stroke="#e2e8f0"/><path d="M8 19h.01M12 19h.01M16 19h.01M10 22h.01M14 22h.01"/></svg>`,
      storm: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#facc15" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973" stroke="#cbd5e1"/><path d="m13 12-3 5h4l-3 5"/></svg>`
    };
    return icons[kind] || icons.partly;
  }

  function formatTemp(celsius) {
    if (typeof celsius !== "number" || Number.isNaN(celsius)) return "--°";
    const val = weatherUnit === "F" ? (celsius * 9) / 5 + 32 : celsius;
    return `${Math.round(val)}°${weatherUnit}`;
  }

  function renderWeather() {
    $$("#temp-unit-seg .seg-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.unit === weatherUnit);
    });

    if (!weatherCache) {
      $("#weather-icon").innerHTML = weatherSvg("partly");
      $("#weather-temp").textContent = "--°";
      $("#weather-city").textContent = savedLocation?.name || "Set Location";
      $("#weather-cond").textContent = "Click to configure";
      return;
    }

    const info = wmoToInfo(weatherCache.code, weatherCache.isDay);
    $("#weather-icon").innerHTML = weatherSvg(info.icon);
    $("#weather-temp").textContent = formatTemp(weatherCache.tempC);
    $("#weather-city").textContent = weatherCache.city || "Local Weather";
    $("#weather-cond").textContent = info.label;

    $("#w-detail-city").textContent = weatherCache.city || "Current Location";
    $("#w-detail-desc").textContent = info.label;
    $("#w-detail-temp").textContent = formatTemp(weatherCache.tempC);
    $("#w-feels").textContent = formatTemp(weatherCache.feelsC);
    $("#w-humidity").textContent = `${Math.round(weatherCache.humidity)}%`;
    $("#w-wind").textContent = `${Math.round(weatherCache.windKmh)} km/h`;

    const hlEl = $("#w-high-low");
    if (hlEl) {
      hlEl.textContent =
        typeof weatherCache.highC === "number" && typeof weatherCache.lowC === "number"
          ? `H: ${formatTemp(weatherCache.highC)} · L: ${formatTemp(weatherCache.lowC)}`
          : "H: --° · L: --°";
    }

    const hourlyEl = $("#w-hourly-strip");
    if (hourlyEl) {
      hourlyEl.innerHTML = "";
      const list = Array.isArray(weatherCache.hourly) ? weatherCache.hourly : [];
      list.forEach((h) => {
        const cell = document.createElement("div");
        cell.className = "w-hour-cell";
        const t = document.createElement("span");
        t.textContent = h.label;
        const val = document.createElement("span");
        val.className = "w-hour-temp";
        val.textContent = formatTemp(h.tempC);
        cell.appendChild(t);
        cell.appendChild(val);
        hourlyEl.appendChild(cell);
      });
    }
  }

  async function resolveCityName(lat, lon, timezone) {
    try {
      const res = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`
      );
      if (res.ok) {
        const data = await res.json();
        const city = data.city || data.locality || data.principalSubdivision;
        if (city) return city;
      }
    } catch {
      // Fallback to timezone segment
    }
    if (timezone && timezone.includes("/")) {
      return timezone.split("/").pop().replace(/_/g, " ");
    }
    return "Local Area";
  }

  async function fetchOpenMeteo(lat, lon, explicitName = null) {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&hourly=temperature_2m,weather_code&forecast_days=1&timezone=auto`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Weather fetch failed");
      const data = await res.json();
      const cur = data.current;
      const cityName = explicitName || (await resolveCityName(lat, lon, data.timezone));

      const nowHour = new Date().getHours();
      const hourlyTimes = data.hourly?.time || [];
      const hourlyTemps = data.hourly?.temperature_2m || [];
      const hourly = [];
      for (let i = 0; i < hourlyTimes.length && hourly.length < 5; i++) {
        const hr = Number(String(hourlyTimes[i]).split("T")[1]?.split(":")[0]);
        if (!Number.isNaN(hr) && hr >= nowHour) {
          hourly.push({
            label: is24Hour ? `${String(hr).padStart(2, "0")}:00` : `${hr % 12 || 12}${hr >= 12 ? "p" : "a"}`,
            tempC: hourlyTemps[i]
          });
        }
      }

      weatherCache = {
        tempC: cur.temperature_2m,
        feelsC: cur.apparent_temperature,
        humidity: cur.relative_humidity_2m,
        isDay: cur.is_day,
        code: cur.weather_code,
        windKmh: cur.wind_speed_10m,
        highC: data.daily?.temperature_2m_max?.[0] ?? null,
        lowC: data.daily?.temperature_2m_min?.[0] ?? null,
        hourly,
        city: cityName,
        lat,
        lon,
        fetchedAt: Date.now()
      };
      store.set(STORAGE_KEYS.weatherCache, weatherCache);
      renderWeather();
      fetchPrayerTimes(lat, lon);
      fetchQiblaDirection(lat, lon);
    } catch {
      if (!weatherCache) {
        $("#weather-city").textContent = "Weather offline";
        $("#weather-cond").textContent = "Click to retry";
      }
    }
  }

  function detectGeolocationWeather(force = false) {
    if (!force && savedLocation && savedLocation.manual) {
      fetchOpenMeteo(savedLocation.lat, savedLocation.lon, savedLocation.name);
      return;
    }
    if (!navigator.geolocation) {
      $("#weather-city").textContent = "Set City";
      $("#weather-cond").textContent = "No geolocation";
      return;
    }
    $("#weather-cond").textContent = "Detecting GPS…";
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        savedLocation = { lat: latitude, lon: longitude, name: null, manual: false };
        store.set(STORAGE_KEYS.weatherLoc, savedLocation);
        fetchOpenMeteo(latitude, longitude, null);
      },
      () => {
        if (savedLocation && typeof savedLocation.lat === "number") {
          fetchOpenMeteo(savedLocation.lat, savedLocation.lon, savedLocation.name);
        } else {
          $("#weather-city").textContent = "Set Location";
          $("#weather-cond").textContent = "Click to search city";
        }
      },
      { timeout: 7000, maximumAge: 600000 }
    );
  }

  function initWeather() {
    renderWeather();

    const staleMs = 20 * 60 * 1000;
    const isStale = !weatherCache || Date.now() - weatherCache.fetchedAt > staleMs;
    if (isStale) {
      detectGeolocationWeather(false);
    }

    $("#weather-toggle-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllPopovers("weather-popover");
      const open = $("#weather-popover").classList.toggle("is-open");
      $("#weather-toggle-btn").classList.toggle("is-open", open);
      if (open && !weatherCache) {
        setTimeout(() => $("#city-search-input").focus(), 40);
      }
    });
    $("#weather-close-btn").addEventListener("click", () => {
      $("#weather-popover").classList.remove("is-open");
      $("#weather-toggle-btn").classList.remove("is-open");
    });

    $$("#temp-unit-seg .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        weatherUnit = btn.dataset.unit;
        store.set(STORAGE_KEYS.weatherUnit, weatherUnit);
        renderWeather();
      });
    });

    $("#weather-refresh-btn").addEventListener("click", () => {
      if (savedLocation && typeof savedLocation.lat === "number") {
        fetchOpenMeteo(savedLocation.lat, savedLocation.lon, savedLocation.name);
        showToast("Refreshing weather…");
      } else {
        detectGeolocationWeather(true);
      }
    });

    $("#weather-geo-btn").addEventListener("click", () => {
      savedLocation = null;
      store.set(STORAGE_KEYS.weatherLoc, null);
      detectGeolocationWeather(true);
    });

    $("#city-search-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = $("#city-search-input").value.trim();
      const resultsEl = $("#city-results");
      if (!q) return;
      resultsEl.innerHTML = `<div style="font-size:0.78rem;color:var(--text-muted);padding:4px 2px;">Searching…</div>`;
      try {
        const res = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=en&format=json`
        );
        const data = await res.json();
        resultsEl.innerHTML = "";
        if (!data.results || data.results.length === 0) {
          resultsEl.innerHTML = `<div style="font-size:0.78rem;color:var(--text-muted);padding:4px 2px;">No matching cities found.</div>`;
          return;
        }
        data.results.forEach((city) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "city-result-btn";
          const region = [city.admin1, city.country].filter(Boolean).join(", ");
          btn.textContent = `${city.name}${region ? ` — ${region}` : ""}`;
          btn.addEventListener("click", () => {
            savedLocation = { lat: city.latitude, lon: city.longitude, name: city.name, manual: true };
            store.set(STORAGE_KEYS.weatherLoc, savedLocation);
            fetchOpenMeteo(city.latitude, city.longitude, city.name);
            resultsEl.innerHTML = "";
            $("#city-search-input").value = "";
            showToast(`Location set to ${city.name}`);
          });
          resultsEl.appendChild(btn);
        });
      } catch {
        resultsEl.innerHTML = `<div style="font-size:0.78rem;color:var(--danger);padding:4px 2px;">Unable to search cities right now.</div>`;
      }
    });
  }

  /* ============================================================
     9B. PRAYER TIMES, ADHAN, ADHKAR, TRACKER & QIBLA
     ============================================================ */
  const SHARED = window.DAYMARK_SHARED || {
    COUNTABLE_PRAYERS: [
      { key: "Fajr", en: "Fajr", ar: "الفجر", countable: true },
      { key: "Sunrise", en: "Sunrise", ar: "الشروق", countable: false },
      { key: "Dhuhr", en: "Dhuhr", ar: "الظهر", countable: true },
      { key: "Asr", en: "Asr", ar: "العصر", countable: true },
      { key: "Maghrib", en: "Maghrib", ar: "المغرب", countable: true },
      { key: "Isha", en: "Isha", ar: "العشاء", countable: true }
    ],
    getDuasForCategory: () => ["سُبْحَانَ اللَّهِ وَبِحَمْدِهِ ، سُبْحَانَ اللَّهِ الْعَظِيمِ"],
    getAdhanUrls: () => ["https://www.islamcan.com/audio/adhan/azan1.mp3"]
  };

  const PRAYER_ORDER = SHARED.COUNTABLE_PRAYERS.map((p) => ({
    ...p,
    label: p.en
  }));

  const DEFAULT_PRAYER_PREFS = {
    adhanPreset: "makkah1",
    adhanCustomUrl: "",
    adhanVolume: 0.9,
    preAdhanMin: 0,
    duaCategory: "all",
    duaIntervalMin: 30,
    duaDurationSec: 60
  };

  let prayerMethod = String(store.get(STORAGE_KEYS.prayerMethod, "5"));
  let prayerCache = store.get(STORAGE_KEYS.prayerCache, null);
  let prayerPrefs = { ...DEFAULT_PRAYER_PREFS, ...(store.get(STORAGE_KEYS.prayerPrefs, {}) || {}) };
  let prayerTracker = store.get(STORAGE_KEYS.prayerTracker, {});
  if (!prayerTracker || typeof prayerTracker !== "object") prayerTracker = {};
  let qiblaCache = store.get(STORAGE_KEYS.qiblaCache, null);
  let adhanEnabled = store.get(STORAGE_KEYS.prayerAdhan, true);
  let duaEnabled = store.get(STORAGE_KEYS.prayerDua, true);
  let lastPlayedAdhanKey = store.get(STORAGE_KEYS.prayerLastAdhan, "");
  let lastDuaShownAt = (() => {
    const saved = Number(store.get(STORAGE_KEYS.prayerLastDuaAt, 0)) || 0;
    if (!saved) {
      const now = Date.now();
      store.set(STORAGE_KEYS.prayerLastDuaAt, now);
      return now;
    }
    return saved;
  })();
  let lastPrayerRefetchKey = null;
  let adhanAudio = null;
  let duaHideTimer = null;
  let lastDuaIndex = -1;

  function prayerDisplayName(p) {
    return appLang === "ar" ? (p.ar || p.en) : (p.en || p.label);
  }

  function calcPrayerStreak() {
    let streak = 0;
    const d = new Date();
    const todaySet = prayerTracker[todayKey()] || {};
    const todayDone = PRAYER_ORDER.filter((p) => p.countable && todaySet[p.key]).length;
    if (todayDone < 5) d.setDate(d.getDate() - 1);
    for (let i = 0; i < 60; i++) {
      const k = formatDateKey(d);
      const dayMap = prayerTracker[k] || {};
      const cnt = PRAYER_ORDER.filter((p) => p.countable && dayMap[p.key]).length;
      if (cnt === 5) {
        streak++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  function renderQibla() {
    const degEl = $("#qibla-deg-text");
    const needle = $("#qibla-needle");
    if (!degEl || !needle) return;
    if (!qiblaCache || typeof qiblaCache.direction !== "number") {
      degEl.textContent = "--°";
      needle.setAttribute("transform", "rotate(0 24 24)");
      return;
    }
    const deg = qiblaCache.direction;
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    const dir = dirs[Math.round(deg / 45) % 8];
    degEl.textContent = `${Math.round(deg)}° ${dir}`;
    needle.setAttribute("transform", `rotate(${deg.toFixed(1)} 24 24)`);
  }

  async function fetchQiblaDirection(lat, lon) {
    if (typeof lat !== "number" || typeof lon !== "number") return;
    if (
      qiblaCache &&
      Math.abs((qiblaCache.lat || 0) - lat) < 0.05 &&
      Math.abs((qiblaCache.lon || 0) - lon) < 0.05
    ) {
      renderQibla();
      return;
    }
    try {
      const res = await fetch(`https://api.aladhan.com/v1/qibla/${lat}/${lon}`);
      if (!res.ok) return;
      const json = await res.json();
      const dir = json.data?.direction;
      if (typeof dir === "number") {
        qiblaCache = { lat, lon, direction: dir };
        store.set(STORAGE_KEYS.qiblaCache, qiblaCache);
        renderQibla();
      }
    } catch {
      // Ignore offline Qibla fetch error
    }
  }

  function renderPomoHistoryChart() {
    const container = $("#pomo-history-chart");
    if (!container) return;
    const hist = store.get(STORAGE_KEYS.pomoHistory, {}) || {};
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = formatDateKey(d);
      const count = Number(hist[key]) || (i === 0 ? (pomoStats.count || 0) : 0);
      const wdays = appLang === "ar" ? WEEKDAYS_AR : WEEKDAYS;
      days.push({ label: wdays[d.getDay()].slice(0, appLang === "ar" ? 3 : 2), count });
    }
    const maxVal = Math.max(1, ...days.map((d) => d.count));
    container.innerHTML = "";
    days.forEach((d) => {
      const col = document.createElement("div");
      col.className = "pomo-bar-col";
      col.title = `${d.label}: ${d.count}`;
      const bar = document.createElement("div");
      bar.className = `pomo-bar-fill${d.count === 0 ? " is-empty" : ""}`;
      bar.style.height = d.count === 0 ? "10%" : `${Math.max(18, Math.round((d.count / maxVal) * 82))}%`;
      const lbl = document.createElement("span");
      lbl.className = "pomo-bar-lbl";
      lbl.textContent = d.label;
      col.appendChild(bar);
      col.appendChild(lbl);
      container.appendChild(col);
    });
  }

  function syncPrayerToExtension(extra = {}) {
    if (!hasExtStorage()) return;
    try {
      chrome.storage.local.set(extra).catch(() => {});
    } catch {
      // Ignore outside extension context
    }
  }

  function setAdhanButtonsState(isPlaying) {
    const stopBtn = $("#prayer-adhan-stop-btn");
    const testBtn = $("#prayer-adhan-test-btn");
    if (stopBtn) stopBtn.hidden = !isPlaying;
    if (testBtn) testBtn.textContent = isPlaying ? "الأذان يعمل…" : "تجربة الأذان";
  }

  function stopAdhan() {
    if (adhanAudio) {
      adhanAudio.pause();
      adhanAudio.currentTime = 0;
    }
    if (hasExtStorage() && chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage({ type: "STOP_ADHAN" }).catch(() => {});
    }
    setAdhanButtonsState(false);
  }

  function playAdhan(prayerLabel = "") {
    const urls = SHARED.getAdhanUrls(prayerPrefs.adhanPreset, prayerPrefs.adhanCustomUrl);
    if (!adhanAudio) {
      adhanAudio = new Audio();
      adhanAudio.preload = "none";
      adhanAudio.addEventListener("ended", () => setAdhanButtonsState(false));
      adhanAudio.addEventListener("error", () => {
        setAdhanButtonsState(false);
        showToast("تعذر تحميل صوت الأذان", 5000);
      });
    }
    adhanAudio.src = urls[0];
    adhanAudio.volume = Math.max(0.05, Math.min(1, Number(prayerPrefs.adhanVolume ?? 0.9)));
    adhanAudio.currentTime = 0;
    setAdhanButtonsState(true);
    adhanAudio.play().then(() => {
      if (prayerLabel) showToast(`حان الآن وقت صلاة ${prayerLabel}`, 9000);
    }).catch(() => {
      setAdhanButtonsState(false);
      if (prayerLabel) {
        showToast(`حان وقت صلاة ${prayerLabel} — افتح مواقيت الصلاة واضغط تجربة الأذان`, 9000);
      } else {
        showToast("اضغط على زر تجربة الأذان مرة لتفعيل الصوت", 5000);
      }
    });
  }

  function checkAdhanTrigger() {
    if (!adhanEnabled || !prayerCache || !prayerCache.timings) return;
    // In extension mode, background.js handles Adhan + notification across all tabs
    if (hasExtStorage()) return;
    const now = Date.now();
    const today = todayKey();
    for (const p of PRAYER_ORDER) {
      if (!p.countable) continue;
      const dt = parsePrayerTimeToday(prayerCache.timings[p.key]);
      if (!dt) continue;
      const diff = now - dt.getTime();
      if (diff >= 0 && diff < 60000) {
        const key = `${today}-${p.key}`;
        if (lastPlayedAdhanKey !== key) {
          lastPlayedAdhanKey = key;
          store.set(STORAGE_KEYS.prayerLastAdhan, key);
          playAdhan(p.label);
        }
        break;
      }
    }
  }

  function showRandomDua() {
    const banner = $("#dua-banner");
    const textEl = $("#dua-banner-text");
    if (!banner || !textEl) return;
    const list = SHARED.getDuasForCategory(prayerPrefs.duaCategory);
    if (!list.length) return;
    let idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && idx === lastDuaIndex) {
      idx = (idx + 1) % list.length;
    }
    lastDuaIndex = idx;
    textEl.textContent = list[idx];
    banner.classList.add("is-visible");
    clearTimeout(duaHideTimer);
    const durMs = Math.max(15000, (Number(prayerPrefs.duaDurationSec) || 60) * 1000);
    duaHideTimer = setTimeout(() => banner.classList.remove("is-visible"), durMs);
  }

  function checkDuaInterval() {
    if (!duaEnabled) return;
    // In extension mode, background.js manages the scheduled alarm to prevent duplicate notifications
    if (hasExtStorage()) return;
    const intervalMs = Math.max(5, Number(prayerPrefs.duaIntervalMin) || 30) * 60 * 1000;
    const now = Date.now();
    if (now - lastDuaShownAt >= intervalMs) {
      lastDuaShownAt = now;
      store.set(STORAGE_KEYS.prayerLastDuaAt, lastDuaShownAt);
      showRandomDua();
    }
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

  function formatPrayerDisplayTime(rawTime) {
    const dt = parsePrayerTimeToday(rawTime);
    if (!dt) return "--:--";
    const h = dt.getHours();
    const m = String(dt.getMinutes()).padStart(2, "0");
    if (is24Hour) {
      return `${String(h).padStart(2, "0")}:${m}`;
    }
    const ampm = h >= 12 ? "PM" : "AM";
    return `${h % 12 || 12}:${m} ${ampm}`;
  }

  function formatCountdownMs(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const hrs = String(Math.floor(totalSec / 3600)).padStart(2, "0");
    const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
    const secs = String(totalSec % 60).padStart(2, "0");
    return `${hrs}:${mins}:${secs}`;
  }

  function getNextPrayerInfo(timings) {
    if (!timings) return null;
    const now = Date.now();
    for (const p of PRAYER_ORDER) {
      if (!p.countable) continue;
      const dt = parsePrayerTimeToday(timings[p.key]);
      if (dt && dt.getTime() > now) {
        return { key: p.key, label: p.label, time: dt, raw: timings[p.key], diffMs: dt.getTime() - now };
      }
    }
    const fajr = parsePrayerTimeToday(timings.Fajr);
    if (fajr) {
      const nextFajr = new Date(fajr.getTime() + 86400000);
      return { key: "Fajr", label: "Fajr", time: nextFajr, raw: timings.Fajr, diffMs: nextFajr.getTime() - now };
    }
    return null;
  }

  function renderPrayerTimes() {
    const select = $("#prayer-method-select");
    if (select) select.value = prayerMethod;

    const cityLabel = savedLocation?.name || weatherCache?.city || "Set in Weather";
    $("#prayer-city").textContent = cityLabel;

    if (!prayerCache || !prayerCache.timings) {
      $("#prayer-next-name").textContent = "Prayer";
      $("#prayer-next-countdown").textContent = "Set city";
      $("#prayer-hero-name").textContent = "No location";
      $("#prayer-hero-time").textContent = "Set your city in Weather";
      $("#prayer-hero-countdown").textContent = "--:--:--";
      $("#prayer-hijri").textContent = "Waiting for location";
      $("#prayer-list").innerHTML = "";
      return;
    }

    const next = getNextPrayerInfo(prayerCache.timings);
    if (next) {
      const pObj = PRAYER_ORDER.find((p) => p.key === next.key);
      const dispName = pObj ? prayerDisplayName(pObj) : next.label;
      const cd = formatCountdownMs(next.diffMs);
      $("#prayer-next-name").textContent = dispName;
      $("#prayer-next-countdown").textContent = `${appLang === "ar" ? "بعد " : "in "}${cd}`;
      $("#prayer-hero-name").textContent = dispName;
      $("#prayer-hero-time").textContent = formatPrayerDisplayTime(next.raw);
      $("#prayer-hero-countdown").textContent = cd;
    }

    $("#prayer-hijri").textContent = prayerCache.hijri || todayKey();

    const today = todayKey();
    const todayMap = prayerTracker[today] || {};
    const doneCount = PRAYER_ORDER.filter((p) => p.countable && todayMap[p.key]).length;
    const pct = Math.round((doneCount / 5) * 100);
    $("#prayer-tracker-label").textContent =
      appLang === "ar" ? `صلوات اليوم: ${doneCount}/5` : `Daily Prayers: ${doneCount}/5`;
    $("#prayer-tracker-fill").style.width = `${pct}%`;
    $("#prayer-streak-badge").textContent = `🔥 ${calcPrayerStreak()}`;

    const listEl = $("#prayer-list");
    listEl.innerHTML = "";
    PRAYER_ORDER.forEach((p) => {
      const li = document.createElement("li");
      const isNext = next && next.key === p.key;
      li.className = `prayer-row${isNext ? " is-next" : ""}${!p.countable ? " is-sunrise" : ""}`;

      const left = document.createElement("div");
      left.className = "prayer-row-left";

      if (p.countable) {
        const chk = document.createElement("button");
        chk.type = "button";
        const isDone = Boolean(todayMap[p.key]);
        chk.className = `prayer-check${isDone ? " is-done" : ""}`;
        chk.setAttribute("role", "checkbox");
        chk.setAttribute("aria-checked", String(isDone));
        chk.innerHTML = isDone
          ? `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`
          : "";
        chk.addEventListener("click", () => {
          if (!prayerTracker[today]) prayerTracker[today] = {};
          prayerTracker[today][p.key] = !prayerTracker[today][p.key];
          store.set(STORAGE_KEYS.prayerTracker, prayerTracker);
          syncPrayerToExtension({ daymark_prayer_tracker: prayerTracker });
          renderPrayerTimes();
        });
        left.appendChild(chk);
      }

      const nameEl = document.createElement("span");
      nameEl.textContent = prayerDisplayName(p);
      left.appendChild(nameEl);

      const timeEl = document.createElement("span");
      timeEl.className = "prayer-row-time";
      timeEl.textContent = formatPrayerDisplayTime(prayerCache.timings[p.key]);

      li.appendChild(left);
      li.appendChild(timeEl);
      listEl.appendChild(li);
    });
    renderQibla();
  }

  function updatePrayerCountdown() {
    if (!prayerCache || !prayerCache.timings) return;

    const today = todayKey();
    if (prayerCache.date !== today && lastPrayerRefetchKey !== today && typeof prayerCache.lat === "number") {
      lastPrayerRefetchKey = today;
      fetchPrayerTimes(prayerCache.lat, prayerCache.lon, true);
    }

    const next = getNextPrayerInfo(prayerCache.timings);
    if (!next) return;
    const cd = formatCountdownMs(next.diffMs);
    $("#prayer-next-name").textContent = next.label;
    $("#prayer-next-countdown").textContent = `in ${cd}`;
    $("#prayer-hero-name").textContent = next.label;
    $("#prayer-hero-time").textContent = formatPrayerDisplayTime(next.raw);
    $("#prayer-hero-countdown").textContent = cd;

    const rows = $$("#prayer-list .prayer-row");
    PRAYER_ORDER.forEach((p, idx) => {
      if (rows[idx]) rows[idx].classList.toggle("is-next", next.key === p.key);
    });

    checkAdhanTrigger();
    checkDuaInterval();
  }

  async function fetchPrayerTimes(lat, lon, force = false) {
    if (typeof lat !== "number" || typeof lon !== "number") return;
    const today = todayKey();
    const isSameCache =
      prayerCache &&
      prayerCache.date === today &&
      prayerCache.method === prayerMethod &&
      Math.abs((prayerCache.lat || 0) - lat) < 0.01 &&
      Math.abs((prayerCache.lon || 0) - lon) < 0.01;

    if (!force && isSameCache) {
      renderPrayerTimes();
      return;
    }

    try {
      const d = new Date();
      const dateParam = `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
      const url = `https://api.aladhan.com/v1/timings/${dateParam}?latitude=${lat}&longitude=${lon}&method=${encodeURIComponent(prayerMethod)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Prayer fetch failed");
      const json = await res.json();
      const data = json.data;
      if (!data || !data.timings) throw new Error("Invalid prayer response");

      const h = data.date?.hijri;
      const hijriText = h ? `${h.day} ${h.month?.en || ""} ${h.year} AH` : today;

      prayerCache = {
        date: today,
        lat,
        lon,
        method: prayerMethod,
        timings: {
          Fajr: data.timings.Fajr,
          Sunrise: data.timings.Sunrise,
          Dhuhr: data.timings.Dhuhr,
          Asr: data.timings.Asr,
          Maghrib: data.timings.Maghrib,
          Isha: data.timings.Isha
        },
        hijri: hijriText
      };
      store.set(STORAGE_KEYS.prayerCache, prayerCache);
      syncPrayerToExtension({ daymark_prayer_cache: prayerCache });
      renderPrayerTimes();
    } catch {
      if (!prayerCache) {
        $("#prayer-next-countdown").textContent = "Offline";
        $("#prayer-hijri").textContent = "Unable to load";
      }
    }
  }

  function initPrayerTimes() {
    if (hasExtStorage()) {
      chrome.storage.local.get([
        "daymark_prayer_cache",
        "daymark_prayer_method",
        "daymark_prayer_adhan",
        "daymark_prayer_dua",
        "daymark_prayer_last_adhan",
        "daymark_prayer_last_dua_at",
        "daymark_adhan_playing"
      ]).then((data) => {
        const toPush = {};
        if (data.daymark_prayer_cache) {
          prayerCache = data.daymark_prayer_cache;
          store.set(STORAGE_KEYS.prayerCache, prayerCache);
        } else if (prayerCache) {
          toPush.daymark_prayer_cache = prayerCache;
        }
        if (data.daymark_prayer_method !== undefined) {
          prayerMethod = String(data.daymark_prayer_method);
          store.set(STORAGE_KEYS.prayerMethod, prayerMethod);
        } else {
          toPush.daymark_prayer_method = prayerMethod;
        }
        if (typeof data.daymark_prayer_adhan === "boolean") {
          adhanEnabled = data.daymark_prayer_adhan;
          store.set(STORAGE_KEYS.prayerAdhan, adhanEnabled);
        } else {
          toPush.daymark_prayer_adhan = Boolean(adhanEnabled);
        }
        if (typeof data.daymark_prayer_dua === "boolean") {
          duaEnabled = data.daymark_prayer_dua;
          store.set(STORAGE_KEYS.prayerDua, duaEnabled);
        } else {
          toPush.daymark_prayer_dua = Boolean(duaEnabled);
        }
        if (data.daymark_prayer_last_adhan) {
          lastPlayedAdhanKey = data.daymark_prayer_last_adhan;
          store.set(STORAGE_KEYS.prayerLastAdhan, lastPlayedAdhanKey);
        }
        if (data.daymark_prayer_last_dua_at) {
          lastDuaShownAt = Number(data.daymark_prayer_last_dua_at) || lastDuaShownAt;
          store.set(STORAGE_KEYS.prayerLastDuaAt, lastDuaShownAt);
        }
        if (data.daymark_prayer_prefs && typeof data.daymark_prayer_prefs === "object") {
          prayerPrefs = { ...DEFAULT_PRAYER_PREFS, ...data.daymark_prayer_prefs };
          store.set(STORAGE_KEYS.prayerPrefs, prayerPrefs);
        } else {
          toPush.daymark_prayer_prefs = prayerPrefs;
        }
        if (data.daymark_prayer_tracker && typeof data.daymark_prayer_tracker === "object") {
          prayerTracker = data.daymark_prayer_tracker;
          store.set(STORAGE_KEYS.prayerTracker, prayerTracker);
        } else if (Object.keys(prayerTracker).length > 0) {
          toPush.daymark_prayer_tracker = prayerTracker;
        }
        if (Object.keys(toPush).length > 0) {
          syncPrayerToExtension(toPush);
        }
        $("#prayer-adhan-toggle").checked = Boolean(adhanEnabled);
        $("#prayer-dua-toggle").checked = Boolean(duaEnabled);
        setAdhanButtonsState(Boolean(data.daymark_adhan_playing));
        renderPrayerTimes();
      }).catch(() => {});
      if (hasExtRuntime()) {
        chrome.runtime.sendMessage({ type: "ENSURE_ALARMS" }).catch(() => {});
      }
    }
    renderPrayerTimes();

    const coords =
      savedLocation && typeof savedLocation.lat === "number"
        ? savedLocation
        : weatherCache && typeof weatherCache.lat === "number"
          ? weatherCache
          : null;
    if (coords) {
      fetchPrayerTimes(coords.lat, coords.lon);
    }

    setInterval(updatePrayerCountdown, 1000);

    $("#prayer-toggle-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllPopovers("prayer-popover");
      const open = $("#prayer-popover").classList.toggle("is-open");
      $("#prayer-toggle-btn").classList.toggle("is-open", open);
      if (open) renderPrayerTimes();
    });

    $("#prayer-close-btn").addEventListener("click", () => {
      $("#prayer-popover").classList.remove("is-open");
      $("#prayer-toggle-btn").classList.remove("is-open");
    });

    $("#prayer-refresh-btn").addEventListener("click", () => {
      const loc =
        savedLocation && typeof savedLocation.lat === "number"
          ? savedLocation
          : weatherCache && typeof weatherCache.lat === "number"
            ? weatherCache
            : null;
      if (loc) {
        fetchPrayerTimes(loc.lat, loc.lon, true);
        showToast("Refreshing prayer times…");
      } else {
        showToast("Set your location in Weather first");
      }
    });

    $("#prayer-method-select").addEventListener("change", (e) => {
      prayerMethod = e.target.value;
      store.set(STORAGE_KEYS.prayerMethod, prayerMethod);
      syncPrayerToExtension({ daymark_prayer_method: prayerMethod });
      const loc =
        savedLocation && typeof savedLocation.lat === "number"
          ? savedLocation
          : weatherCache && typeof weatherCache.lat === "number"
            ? weatherCache
            : null;
      if (loc) {
        fetchPrayerTimes(loc.lat, loc.lon, true);
        showToast("Prayer calculation method updated");
      }
    });

    const adhanToggle = $("#prayer-adhan-toggle");
    adhanToggle.checked = Boolean(adhanEnabled);
    adhanToggle.addEventListener("change", () => {
      adhanEnabled = adhanToggle.checked;
      store.set(STORAGE_KEYS.prayerAdhan, adhanEnabled);
      syncPrayerToExtension({ daymark_prayer_adhan: Boolean(adhanEnabled) });
      if (!adhanEnabled) stopAdhan();
      showToast(adhanEnabled ? "تم تفعيل الأذان التلقائي" : "تم إيقاف الأذان التلقائي");
    });

    $("#prayer-adhan-test-btn").addEventListener("click", () => {
      if (hasExtRuntime()) {
        setAdhanButtonsState(true);
        chrome.runtime.sendMessage({ type: "PLAY_ADHAN" }).then((res) => {
          if (res && !res.ok) {
            setAdhanButtonsState(false);
            showToast("تعذر تحميل صوت الأذان — تم تشغيل نغمة بديلة", 5000);
          }
        }).catch(() => playAdhan(""));
      } else {
        playAdhan("");
      }
    });

    $("#prayer-adhan-stop-btn").addEventListener("click", () => {
      stopAdhan();
      showToast("تم إيقاف الأذان");
    });

    const duaToggle = $("#prayer-dua-toggle");
    duaToggle.checked = Boolean(duaEnabled);
    duaToggle.addEventListener("change", () => {
      duaEnabled = duaToggle.checked;
      store.set(STORAGE_KEYS.prayerDua, duaEnabled);
      syncPrayerToExtension({ daymark_prayer_dua: Boolean(duaEnabled) });
      showToast(duaEnabled ? "تم تفعيل الأدعية كل 30 دقيقة" : "تم إيقاف تذكير الأدعية");
    });

    $("#prayer-dua-now-btn").addEventListener("click", () => {
      showRandomDua();
    });

    $("#dua-close-btn").addEventListener("click", () => {
      $("#dua-banner").classList.remove("is-visible");
      clearTimeout(duaHideTimer);
    });

    // Sync new prayer preference controls
    const syncPrefsUI = () => {
      $("#prayer-pre-select").value = String(prayerPrefs.preAdhanMin || 0);
      $("#prayer-adhan-preset").value = prayerPrefs.adhanPreset || "makkah1";
      $("#prayer-custom-url").value = prayerPrefs.adhanCustomUrl || "";
      $("#prayer-custom-url").hidden = prayerPrefs.adhanPreset !== "custom";
      const pct = Math.round((Number(prayerPrefs.adhanVolume ?? 0.9)) * 100);
      $("#prayer-volume-slider").value = String(pct);
      $("#prayer-volume-val").textContent = `${pct}%`;
      $("#dua-category-select").value = prayerPrefs.duaCategory || "all";
      $("#dua-interval-select").value = String(prayerPrefs.duaIntervalMin || 30);
      $("#dua-duration-select").value = String(prayerPrefs.duaDurationSec || 60);
    };
    const savePrayerPrefs = () => {
      store.set(STORAGE_KEYS.prayerPrefs, prayerPrefs);
      syncPrayerToExtension({ daymark_prayer_prefs: prayerPrefs });
    };
    syncPrefsUI();

    $("#prayer-pre-select").addEventListener("change", (e) => {
      prayerPrefs.preAdhanMin = Number(e.target.value) || 0;
      savePrayerPrefs();
      showToast(prayerPrefs.preAdhanMin > 0 ? `تنبيه قبل الصلاة بـ ${prayerPrefs.preAdhanMin} د` : "تم إيقاف التنبيه المسبق");
    });
    $("#prayer-adhan-preset").addEventListener("change", (e) => {
      prayerPrefs.adhanPreset = e.target.value;
      $("#prayer-custom-url").hidden = prayerPrefs.adhanPreset !== "custom";
      savePrayerPrefs();
    });
    $("#prayer-custom-url").addEventListener("change", (e) => {
      prayerPrefs.adhanCustomUrl = e.target.value.trim();
      savePrayerPrefs();
    });
    $("#prayer-volume-slider").addEventListener("input", (e) => {
      const pct = Number(e.target.value) || 90;
      $("#prayer-volume-val").textContent = `${pct}%`;
      prayerPrefs.adhanVolume = pct / 100;
      if (adhanAudio) adhanAudio.volume = prayerPrefs.adhanVolume;
      savePrayerPrefs();
    });
    $("#dua-category-select").addEventListener("change", (e) => {
      prayerPrefs.duaCategory = e.target.value;
      savePrayerPrefs();
    });
    $("#dua-interval-select").addEventListener("change", (e) => {
      prayerPrefs.duaIntervalMin = Number(e.target.value) || 30;
      savePrayerPrefs();
    });
    $("#dua-duration-select").addEventListener("change", (e) => {
      prayerPrefs.duaDurationSec = Number(e.target.value) || 60;
      savePrayerPrefs();
    });

    if (coords) fetchQiblaDirection(coords.lat, coords.lon);
    renderQibla();
    renderPomoHistoryChart();
  }

  /* ============================================================
     10. INSPIRATIONAL QUOTE GENERATOR
     ============================================================ */
  const QUOTES = [
    { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
    { text: "You have power over your mind — not outside events. Realize this, and you will find strength.", author: "Marcus Aurelius" },
    { text: "Focus is a matter of deciding what things you're not going to do.", author: "John Carmack" },
    { text: "Simplicity is about subtracting the obvious and adding the meaningful.", author: "John Maeda" },
    { text: "What we do today is what matters most.", author: "Buddha" },
    { text: "Luck is what happens when preparation meets opportunity.", author: "Seneca" },
    { text: "Amateurs sit and wait for inspiration, the rest of us just get up and go to work.", author: "Stephen King" },
    { text: "Do the hard jobs first. The easy jobs will take care of themselves.", author: "Dale Carnegie" },
    { text: "Action is the foundational key to all success.", author: "Pablo Picasso" },
    { text: "It is not that we have a short time to live, but that we waste a lot of it.", author: "Seneca" },
    { text: "Well done is better than well said.", author: "Benjamin Franklin" },
    { text: "Small daily improvements over time lead to stunning results.", author: "Robin Sharma" },
    { text: "Nothing in life is to be feared, it is only to be understood.", author: "Marie Curie" },
    { text: "He who has a why to live can bear almost any how.", author: "Friedrich Nietzsche" },
    { text: "Your time is limited, so don't waste it living someone else's life.", author: "Steve Jobs" },
    { text: "Quality is not an act, it is a habit.", author: "Aristotle" },
    { text: "The best way to predict the future is to invent it.", author: "Alan Kay" },
    { text: "Either you run the day, or the day runs you.", author: "Jim Rohn" },
    { text: "Perfection is achieved not when there is nothing more to add, but when there is nothing left to take away.", author: "Antoine de Saint-Exupéry" },
    { text: "Discipline equals freedom.", author: "Jocko Willink" },
    { text: "How we spend our days is, of course, how we spend our lives.", author: "Annie Dillard" },
    { text: "Clarity about what matters provides clarity about what does not.", author: "Cal Newport" },
    { text: "Make each day your masterpiece.", author: "John Wooden" },
    { text: "Stay hungry, stay foolish.", author: "Stewart Brand" },
    { text: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
    { text: "An investment in knowledge pays the best interest.", author: "Benjamin Franklin" },
    { text: "Begin at once to live, and count each separate day as a separate life.", author: "Seneca" },
    { text: "Great acts are made up of small deeds.", author: "Lao Tzu" },
    { text: "Imagination is more important than knowledge.", author: "Albert Einstein" },
    { text: "Done is better than perfect.", author: "Sheryl Sandberg" }
  ];

  let quoteIdx = (() => {
    const saved = store.get(STORAGE_KEYS.quoteState, null);
    if (saved && saved.date === todayKey() && typeof saved.index === "number") {
      return saved.index % QUOTES.length;
    }
    const idx = Math.floor(Math.random() * QUOTES.length);
    store.set(STORAGE_KEYS.quoteState, { date: todayKey(), index: idx });
    return idx;
  })();

  function renderQuote() {
    const q = QUOTES[quoteIdx] || QUOTES[0];
    const textEl = $("#quote-text");
    textEl.style.opacity = "0";
    setTimeout(() => {
      textEl.textContent = `“${q.text}”`;
      $("#quote-author").textContent = `— ${q.author}`;
      textEl.style.opacity = "1";
    }, 120);
  }

  function initQuotes() {
    renderQuote();
    $("#quote-refresh-btn").addEventListener("click", () => {
      let next = Math.floor(Math.random() * QUOTES.length);
      if (QUOTES.length > 1 && next === quoteIdx) {
        next = (quoteIdx + 1) % QUOTES.length;
      }
      quoteIdx = next;
      store.set(STORAGE_KEYS.quoteState, { date: todayKey(), index: quoteIdx });
      renderQuote();
    });

    $("#quote-copy-btn").addEventListener("click", () => {
      const q = QUOTES[quoteIdx] || QUOTES[0];
      copyText(`"${q.text}" — ${q.author}`, "Quote copied to clipboard");
    });
  }

  /* ============================================================
     11. ZEN MODE, SETUP MODAL, GLOBAL CLICK & SHORTCUTS
     ============================================================ */
  function initChromeAndShortcuts() {
    const ZEN_MODES = ["off", "minimal", "full"];
    const ZEN_TOASTS = {
      off: "Zen Mode off",
      minimal: "Minimal Zen Mode on",
      full: "Full Pomodoro Zen Mode on"
    };

    let zenMode = (() => {
      const saved = store.get(STORAGE_KEYS.zenMode, "off");
      if (saved === true) return "full";
      if (saved === false) return "off";
      return ZEN_MODES.includes(saved) ? saved : "off";
    })();

    const applyZen = () => {
      document.body.classList.toggle("zen-minimal", zenMode === "minimal");
      document.body.classList.toggle("zen-full", zenMode === "full");
      const minimalBtn = $("#zen-minimal-toggle");
      const fullBtn = $("#zen-full-toggle");
      minimalBtn.classList.toggle("is-active", zenMode === "minimal");
      fullBtn.classList.toggle("is-active", zenMode === "full");
      minimalBtn.setAttribute("aria-pressed", String(zenMode === "minimal"));
      fullBtn.setAttribute("aria-pressed", String(zenMode === "full"));
      minimalBtn.title = `${zenMode === "minimal" ? "Exit" : "Enable"} Minimal Zen Mode (Z)`;
      fullBtn.title = `${zenMode === "full" ? "Exit" : "Enable"} Full Zen Mode (Shift+Z)`;

      if (zenMode !== "off") {
        $("#engine-dropdown").classList.remove("is-open");
        closeAllPopovers();
        toggleDrawer("#notes-drawer", "#notes-toggle", false);
        toggleDrawer("#todo-drawer", "#todo-toggle", false);
      }
    };
    applyZen();

    const setZenMode = (next, broadcast = true) => {
      zenMode = ZEN_MODES.includes(next) ? next : "off";
      store.set(STORAGE_KEYS.zenMode, zenMode);
      if (broadcast && hasExtStorage()) {
        chrome.storage.local.set({ daymark_zen_mode: zenMode }).catch(() => {});
      }
      applyZen();
      if (zenMode === "full") {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      showToast(ZEN_TOASTS[zenMode]);
    };

    if (hasExtStorage()) {
      chrome.storage.local.get("daymark_zen_mode").then((data) => {
        if (ZEN_MODES.includes(data.daymark_zen_mode) && data.daymark_zen_mode !== zenMode) {
          zenMode = data.daymark_zen_mode;
          store.set(STORAGE_KEYS.zenMode, zenMode);
          applyZen();
        } else if (!data.daymark_zen_mode) {
          chrome.storage.local.set({ daymark_zen_mode: zenMode }).catch(() => {});
        }
      }).catch(() => {});

      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        if (changes.daymark_pomo_config) {
          pomoConfig = { ...pomoConfig, ...(changes.daymark_pomo_config.newValue || {}) };
          store.set(STORAGE_KEYS.pomoConfig, pomoConfig);
          syncPomoSettingsUI();
          renderPomodoro();
        }
        if (changes.daymark_pomo_stats && changes.daymark_pomo_stats.newValue) {
          pomoStats = changes.daymark_pomo_stats.newValue;
          store.set(STORAGE_KEYS.pomoStats, pomoStats);
          renderPomodoro();
          renderPomoHistoryChart();
        }
        if (changes.daymark_pomo_history && changes.daymark_pomo_history.newValue) {
          store.set(STORAGE_KEYS.pomoHistory, changes.daymark_pomo_history.newValue);
          renderPomoHistoryChart();
        }
        if (changes.daymark_pomo_sound) {
          pomoSound = changes.daymark_pomo_sound.newValue !== false;
          store.set(STORAGE_KEYS.pomoSound, pomoSound);
          renderPomodoro();
        }
        if (changes.daymark_pomo_timer && changes.daymark_pomo_timer.newValue) {
          applyExternalPomodoroTimer(changes.daymark_pomo_timer.newValue);
        }
        if (changes.daymark_zen_mode && ZEN_MODES.includes(changes.daymark_zen_mode.newValue)) {
          if (changes.daymark_zen_mode.newValue !== zenMode) {
            setZenMode(changes.daymark_zen_mode.newValue, false);
          }
        }
        if (changes.daymark_adhan_playing) {
          setAdhanButtonsState(Boolean(changes.daymark_adhan_playing.newValue));
        }
        if (changes.daymark_prayer_cache && changes.daymark_prayer_cache.newValue) {
          prayerCache = changes.daymark_prayer_cache.newValue;
          store.set(STORAGE_KEYS.prayerCache, prayerCache);
          renderPrayerTimes();
        }
      });
    }

    // Cross-tab localStorage sync (tasks, notes, focus, bookmarks, profile)
    window.addEventListener("storage", (e) => {
      if (!e.key) return;
      if (e.key === STORAGE_KEYS.tasks) {
        const next = store.get(STORAGE_KEYS.tasks, []);
        if (Array.isArray(next)) {
          tasks = next.map((t) => ({ ...t, due: t.due || "today", archived: Boolean(t.archived) }));
          renderTasks();
        }
      } else if (e.key === STORAGE_KEYS.notesList) {
        const next = store.get(STORAGE_KEYS.notesList, null);
        if (Array.isArray(next) && next.length > 0) {
          notesList = next;
          if (!notesList.some((n) => n.id === activeNoteId)) activeNoteId = notesList[0].id;
          syncNotesEditor();
        }
      } else if (e.key === STORAGE_KEYS.focus) {
        dailyFocus = store.get(STORAGE_KEYS.focus, null);
        renderDailyFocus();
      } else if (e.key === STORAGE_KEYS.bookmarks) {
        const next = store.get(STORAGE_KEYS.bookmarks, null);
        if (Array.isArray(next)) {
          bookmarks = next;
          renderBookmarks();
        }
      } else if (e.key === STORAGE_KEYS.userName) {
        userName = store.get(STORAGE_KEYS.userName, "Traveler");
        renderUserName();
      } else if (e.key === STORAGE_KEYS.clock24h) {
        is24Hour = store.get(STORAGE_KEYS.clock24h, false);
        updateClockAndGreeting();
        renderPrayerTimes();
      } else if (e.key === STORAGE_KEYS.pomoStats && !hasExtStorage()) {
        pomoStats = store.get(STORAGE_KEYS.pomoStats, pomoStats);
        renderPomodoro();
      }
    });

    const toggleZenMode = (mode) => {
      setZenMode(zenMode === mode ? "off" : mode);
    };

    $("#zen-minimal-toggle").addEventListener("click", () => toggleZenMode("minimal"));
    $("#zen-full-toggle").addEventListener("click", () => toggleZenMode("full"));
    $("#pomo-exit-zen-btn").addEventListener("click", () => setZenMode("off"));

    $("#setup-btn").addEventListener("click", () => {
      $("#setup-url-input").value = window.location.href;
      $("#setup-modal").classList.add("is-open");
    });
    $("#setup-close-btn").addEventListener("click", () => {
      $("#setup-modal").classList.remove("is-open");
    });
    $("#setup-modal").addEventListener("click", (e) => {
      if (e.target.id === "setup-modal") $("#setup-modal").classList.remove("is-open");
    });
    $("#setup-copy-btn").addEventListener("click", () => {
      copyText($("#setup-url-input").value, "Dashboard URL copied");
    });

    // Language toggle (EN / AR)
    applyLanguage();
    $("#lang-toggle-btn").addEventListener("click", () => {
      appLang = appLang === "ar" ? "en" : "ar";
      store.set(STORAGE_KEYS.lang, appLang);
      if (hasExtStorage()) chrome.storage.local.set({ daymark_lang: appLang }).catch(() => {});
      applyLanguage();
      showToast(appLang === "ar" ? "تم التبديل إلى العربية" : "Switched to English");
    });

    // Backup Export / Import JSON
    $("#backup-export-btn").addEventListener("click", () => {
      const data = {};
      Object.values(STORAGE_KEYS).forEach((k) => {
        const raw = localStorage.getItem(k);
        if (raw !== null) data[k] = JSON.parse(raw);
      });
      const blob = new Blob([JSON.stringify({ app: "daymark", version: "1.3.0", exportedAt: new Date().toISOString(), data }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `daymark-backup-${todayKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Backup exported");
    });

    $("#backup-import-file").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const payload = parsed.data && typeof parsed.data === "object" ? parsed.data : parsed;
          const allowed = new Set(Object.values(STORAGE_KEYS));
          Object.entries(payload).forEach(([k, v]) => {
            if (allowed.has(k)) store.set(k, v);
          });
          showToast("Backup imported — reloading…");
          setTimeout(() => window.location.reload(), 650);
        } catch {
          showToast("Invalid backup JSON file");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    // Command Palette (Ctrl+K / Cmd+K)
    const cmdModal = $("#cmd-modal");
    const cmdInput = $("#cmd-input");
    const cmdResults = $("#cmd-results");
    let cmdSelected = 0;
    let cmdFiltered = [];

    const buildCommands = () => {
      const items = [
        { label: "Start / Pause Pomodoro", tag: "Timer", run: () => togglePomodoro() },
        { label: "Reset Pomodoro", tag: "Timer", run: () => resetPomodoro() },
        { label: "Open Pomodoro Settings", tag: "Timer", run: () => { closeAllPopovers("pomo-popover"); $("#pomo-popover").classList.add("is-open"); document.body.classList.add("has-pomo-popover"); } },
        { label: "Toggle Minimal Zen Mode", tag: "Zen", run: () => toggleZenMode("minimal") },
        { label: "Toggle Full Focus Zen Mode", tag: "Zen", run: () => toggleZenMode("full") },
        { label: "Open Prayer Times & Adhan", tag: "Prayer", run: () => { closeAllPopovers("prayer-popover"); $("#prayer-popover").classList.add("is-open"); renderPrayerTimes(); } },
        { label: "Show Dhikr / Dua Now", tag: "Prayer", run: () => showRandomDua() },
        { label: "Play / Test Adhan", tag: "Prayer", run: () => $("#prayer-adhan-test-btn").click() },
        { label: "Stop Adhan", tag: "Prayer", run: () => stopAdhan() },
        { label: "Open Weather & City Search", tag: "Widget", run: () => { closeAllPopovers("weather-popover"); $("#weather-popover").classList.add("is-open"); } },
        { label: "Open Background Studio", tag: "Theme", run: () => { closeAllPopovers("bg-popover"); $("#bg-popover").classList.add("is-open"); } },
        { label: "Toggle Tasks Drawer", tag: "Panel", run: () => toggleDrawer("#todo-drawer", "#todo-toggle") },
        { label: "Toggle Notes Drawer", tag: "Panel", run: () => toggleDrawer("#notes-drawer", "#notes-toggle") },
        { label: appLang === "ar" ? "Switch to English" : "التبديل إلى العربية", tag: "Lang", run: () => $("#lang-toggle-btn").click() },
        { label: "Export Backup JSON", tag: "Data", run: () => $("#backup-export-btn").click() }
      ];
      bookmarks.forEach((bm) => {
        items.push({ label: `Open ${bm.title}`, tag: "Link", run: () => { window.location.href = bm.url; } });
      });
      notesList.forEach((n) => {
        items.push({ label: `Note: ${n.title}`, tag: "Note", run: () => { activeNoteId = n.id; saveNotesState(); syncNotesEditor(); toggleDrawer("#notes-drawer", "#notes-toggle", true); } });
      });
      return items;
    };

    const renderCmdList = () => {
      const q = cmdInput.value.trim().toLowerCase();
      cmdFiltered = buildCommands().filter((c) => !q || c.label.toLowerCase().includes(q) || c.tag.toLowerCase().includes(q));
      if (cmdSelected >= cmdFiltered.length) cmdSelected = 0;
      cmdResults.innerHTML = "";
      cmdFiltered.forEach((item, idx) => {
        const li = document.createElement("li");
        li.className = `cmd-item${idx === cmdSelected ? " is-selected" : ""}`;
        const span = document.createElement("span");
        span.textContent = item.label;
        const tag = document.createElement("span");
        tag.className = "cmd-item-tag";
        tag.textContent = item.tag;
        li.appendChild(span);
        li.appendChild(tag);
        li.addEventListener("click", () => {
          cmdModal.classList.remove("is-open");
          item.run();
        });
        cmdResults.appendChild(li);
      });
    };

    const openCmd = () => {
      cmdInput.value = "";
      cmdSelected = 0;
      renderCmdList();
      cmdModal.classList.add("is-open");
      setTimeout(() => cmdInput.focus(), 30);
    };

    $("#cmd-open-btn").addEventListener("click", openCmd);
    cmdModal.addEventListener("click", (e) => {
      if (e.target === cmdModal) cmdModal.classList.remove("is-open");
    });
    cmdInput.addEventListener("input", () => {
      cmdSelected = 0;
      renderCmdList();
    });
    cmdInput.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (cmdFiltered.length) { cmdSelected = (cmdSelected + 1) % cmdFiltered.length; renderCmdList(); }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (cmdFiltered.length) { cmdSelected = (cmdSelected - 1 + cmdFiltered.length) % cmdFiltered.length; renderCmdList(); }
      } else if (e.key === "Enter") {
        e.preventDefault();
        const item = cmdFiltered[cmdSelected];
        if (item) { cmdModal.classList.remove("is-open"); item.run(); }
      } else if (e.key === "Escape") {
        e.preventDefault();
        cmdModal.classList.remove("is-open");
      }
    });

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (cmdModal.classList.contains("is-open")) cmdModal.classList.remove("is-open");
        else openCmd();
      }
    });

    // Click outside popovers / dropdowns to dismiss cleanly
    document.addEventListener("click", (e) => {
      const target = e.target;
      if (!target.closest("#engine-dropdown") && !target.closest("#engine-select-btn")) {
        $("#engine-dropdown").classList.remove("is-open");
        $("#engine-select-btn").setAttribute("aria-expanded", "false");
      }
      if (!target.closest("#bg-popover") && !target.closest("#bg-studio-btn")) {
        $("#bg-popover").classList.remove("is-open");
        $("#bg-studio-btn").classList.remove("is-open");
      }
      if (!target.closest("#weather-popover") && !target.closest("#weather-toggle-btn")) {
        $("#weather-popover").classList.remove("is-open");
        $("#weather-toggle-btn").classList.remove("is-open");
      }
      if (!target.closest("#prayer-popover") && !target.closest("#prayer-toggle-btn")) {
        $("#prayer-popover").classList.remove("is-open");
        $("#prayer-toggle-btn").classList.remove("is-open");
      }
      if (!target.closest("#pomo-popover") && !target.closest("#pomo-settings-btn")) {
        $("#pomo-popover").classList.remove("is-open");
        document.body.classList.remove("has-pomo-popover");
      }
    });

    // Global keyboard shortcuts (when not typing inside an input/textarea)
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const notesDrop = $("#notes-dropdown-list");
        if (notesDrop && notesDrop.classList.contains("is-open")) {
          notesDrop.classList.remove("is-open");
          $("#notes-dropdown-btn").setAttribute("aria-expanded", "false");
          return;
        }
        $("#engine-dropdown").classList.remove("is-open");
        closeAllPopovers();
        toggleDrawer("#notes-drawer", "#notes-toggle", false);
        toggleDrawer("#todo-drawer", "#todo-toggle", false);
        closeBookmarkModal();
        $("#setup-modal").classList.remove("is-open");
        $("#cmd-modal").classList.remove("is-open");
        if (zenMode !== "off") setZenMode("off");
        return;
      }

      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "/") {
        e.preventDefault();
        $("#search-input").focus();
      } else if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        const opened = toggleDrawer("#todo-drawer", "#todo-toggle");
        if (opened) setTimeout(() => $("#todo-add-input").focus(), 60);
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        const opened = toggleDrawer("#notes-drawer", "#notes-toggle");
        if (opened) setTimeout(() => $("#notes-textarea").focus(), 60);
      } else if (e.key.toLowerCase() === "p") {
        e.preventDefault();
        togglePomodoro();
      } else if (e.key.toLowerCase() === "z") {
        e.preventDefault();
        toggleZenMode(e.shiftKey ? "full" : "minimal");
      }
    });
  }

  /* ============================================================
     BOOTSTRAP
     ============================================================ */
  initTimeAndProfile();
  initSearch();
  initDailyFocus();
  initBookmarks();
  initPomodoro();
  initTasks();
  initNotes();
  initBackgroundEngine();
  initWeather();
  initPrayerTimes();
  initQuotes();
  initChromeAndShortcuts();
})();

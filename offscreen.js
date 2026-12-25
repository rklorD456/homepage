"use strict";

let audio = null;
let fallbackIndex = 0;
let activeUrls = [];
let activeNotifyDone = false;
let currentVolume = 1;

function stopPlayback() {
  if (audio) {
    audio.pause();
    audio.currentTime = 0;
  }
  activeUrls = [];
  fallbackIndex = 0;
  activeNotifyDone = false;
}

function playFallbackChime(volume = 1) {
  return new Promise((resolve) => {
    try {
      const AudioCtx = self.AudioContext || self.webkitAudioContext;
      if (!AudioCtx) {
        resolve(false);
        return;
      }
      const ctx = new AudioCtx();
      const notes = [659.25, 783.99, 987.77, 1174.66];
      const peak = Math.max(0.05, Math.min(0.4, 0.3 * volume));
      const startPlay = () => {
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = freq;
          const start = ctx.currentTime + idx * 0.5;
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.exponentialRampToValueAtTime(peak, start + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.75);
        });
        setTimeout(() => {
          ctx.close().catch(() => {});
          resolve(true);
        }, 2800);
      };
      if (ctx.state === "running") {
        startPlay();
      } else {
        ctx.resume().then(startPlay).catch(() => resolve(false));
      }
    } catch {
      resolve(false);
    }
  });
}

function tryPlayNextAdhanUrl(sendResponse) {
  if (fallbackIndex >= activeUrls.length) {
    activeNotifyDone = true;
    playFallbackChime(currentVolume).finally(() => {
      chrome.runtime.sendMessage({ type: "ADHAN_ERROR" }).catch(() => {});
    });
    if (sendResponse) sendResponse({ ok: false, error: "All Adhan URLs failed" });
    return;
  }

  const url = activeUrls[fallbackIndex++];
  if (!audio) {
    audio = new Audio();
    audio.preload = "auto";
    audio.addEventListener("ended", () => {
      if (!activeNotifyDone) {
        activeNotifyDone = true;
        chrome.runtime.sendMessage({ type: "ADHAN_ENDED" }).catch(() => {});
      }
    });
    audio.addEventListener("error", () => {
      if (activeNotifyDone) return;
      if (fallbackIndex < activeUrls.length) {
        tryPlayNextAdhanUrl(null);
      } else {
        activeNotifyDone = true;
        playFallbackChime(currentVolume).finally(() => {
          chrome.runtime.sendMessage({ type: "ADHAN_ERROR" }).catch(() => {});
        });
      }
    });
  }

  audio.src = url;
  audio.volume = currentVolume;
  audio.currentTime = 0;
  audio.play()
    .then(() => {
      if (sendResponse) sendResponse({ ok: true });
    })
    .catch((error) => {
      if (fallbackIndex < activeUrls.length) {
        tryPlayNextAdhanUrl(sendResponse);
      } else {
        activeNotifyDone = true;
        playFallbackChime(currentVolume).finally(() => {
          chrome.runtime.sendMessage({ type: "ADHAN_ERROR" }).catch(() => {});
        });
        if (sendResponse) sendResponse({ ok: false, error: error?.message || "Playback failed" });
      }
    });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.target !== "offscreen") return;

  if (message.type === "PLAY_ADHAN") {
    stopPlayback();
    currentVolume = Math.max(0.05, Math.min(1, Number(message.volume ?? 1)));
    activeUrls = Array.isArray(message.urls) && message.urls.length > 0
      ? message.urls
      : (message.url ? [message.url] : []);
    if (activeUrls.length === 0) {
      sendResponse({ ok: false, error: "Missing audio URL" });
      return;
    }
    tryPlayNextAdhanUrl(sendResponse);
    return true;
  }

  if (message.type === "SET_VOLUME") {
    currentVolume = Math.max(0.05, Math.min(1, Number(message.volume ?? 1)));
    if (audio) audio.volume = currentVolume;
    sendResponse({ ok: true });
    return;
  }

  if (message.type === "PLAY_CHIME") {
    const vol = Math.max(0.05, Math.min(1, Number(message.volume ?? 1)));
    playFallbackChime(vol).then((ok) => {
      chrome.runtime.sendMessage({ type: "CHIME_ENDED" }).catch(() => {});
      sendResponse({ ok });
    });
    return true;
  }

  if (message.type === "STOP_ADHAN") {
    stopPlayback();
    sendResponse({ ok: true });
  }
});

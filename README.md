# Daymark Dashboard

Daymark is a calm, customizable browser dashboard for your new-tab and home page. It brings your clock, daily focus, tasks, notes, bookmarks, weather, Pomodoro timer, prayer schedule, and adhkar together in one workspace for Chrome, Brave, and other Chromium-based browsers.

## Features

- **Dynamic clock and greeting** — 12/24-hour clock, local date, personalized name, and English/Arabic language support.
- **Quick search** — Google, Brave, DuckDuckGo, YouTube, Bing, and Ctrl/Cmd+K command palette.
- **Daily focus** — Set one primary goal, mark it complete, and edit or reset it throughout the day.
- **Task manager** — Organize work for today, tomorrow, pending dates, or custom dates; filter, archive, and clear completed tasks.
- **Quick scratchpad** — Create and rename multiple notes, choose a color theme, copy or download text, and track word and character counts.
- **Custom bookmarks** — Add, edit, remove, and restore shortcut tiles for frequently used sites.
- **Pomodoro timer** — Configurable focus, short-break, and long-break sessions, session targets, 7-day history, auto-start options, and completion chimes.
- **Background timer controls** — The timer continues through the extension service worker and can be controlled from the toolbar popup.
- **Prayer times** — Location-based Fajr, Dhuhr, Asr, Maghrib, and Isha times with calculation methods, countdowns, and Qibla direction.
- **Adhan and adhkar** — Optional Adhan playback, pre-Adhan alerts, Adhan volume and voice selection, and timed Arabic dhikr reminders.
- **Weather** — Current conditions and forecast data from Open-Meteo, with location search and Celsius/Fahrenheit units.
- **Background Studio** — Six gradients, six curated scenic photos, custom URLs, local image uploads, and appearance controls.
- **Zen modes** — A minimal view for quiet focus or a full view that hides the surrounding dashboard.
- **Data backup** — Export your settings and data to JSON or restore it with an import.

## Installation

Daymark is an unpacked Manifest V3 extension.

### Brave

1. Open `brave://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this project folder.

### Chrome and Chromium-based browsers

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this project folder.

Pin the Daymark icon to the toolbar for quick timer, Zen, prayer, and Adhan controls.

## Set Daymark as the New Tab

After loading the extension:

1. Open the Daymark setup panel from the dashboard header.
2. Use the provided extension URL or copy it from the setup dialog.
3. Set it as the browser home page or startup page when supported by the browser.

The extension also redirects Brave/Chromium `chrome://newtab` and `brave://newtab` pages to the dashboard.

## Using the Dashboard

- Click the greeting name to personalize it.
- Set a primary focus by typing in the focus prompt and pressing Enter.
- Use the bottom-left Notes button and bottom-right Tasks button to open the slide-out panels.
- Open Background Studio from the top-left background control.
- Use the Prayer and Weather pills for location and reminder settings.
- Open the Pomodoro settings control beside the timer to adjust durations, goals, and auto-start behavior.
- Use the setup panel to export or import your saved data.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd+K` | Open command palette |
| `/` | Focus search |
| `T` | Open tasks |
| `N` | Open notes |
| `P` | Start/pause Pomodoro |
| `Z` | Toggle minimal Zen mode |
| `Shift+Z` | Toggle full Zen mode |
| `Esc` | Close the active overlay or panel |

## Backup and Restore

Open **Setup** from the dashboard header and use **Export JSON** to download a backup.

Use **Import JSON** to restore a previously exported backup. Import restores the tasks, notes, bookmarks, preferences, and supported dashboard settings contained in the file.

## Privacy and Storage

Daymark stores dashboard data locally in the browser:

- Personal settings, tasks, notes, focus, bookmarks, and Pomodoro data use `localStorage` or `chrome.storage.local`.
- No account or cloud sync is built into the extension.
- Prayer and weather features make network requests when you provide or detect a location.
- Removing the extension or clearing the browser's extension data will remove its saved information.

The extension may connect to:

- Aladhan for prayer times and Qibla direction
- Open-Meteo for weather and place search
- BigDataCloud for reverse geocoding
- Islamcan for built-in Adhan audio
- Unsplash for default scenic backgrounds
- Google or DuckDuckGo favicon services for bookmark icons

Only requests needed for the selected features are made. For example, location is used for weather and prayer calculations, and adhan audio is downloaded or streamed only when playback is triggered.

## Project Structure

| File | Purpose |
| --- | --- |
| `manifest.json` | Chrome Manifest V3 configuration, permissions, and entry points |
| `index.html` | New-tab dashboard layout |
| `app.js` | Dashboard UI, persistence, widgets, timers, tasks, notes, and search |
| `styles.css` | Main dashboard styles |
| `popup.html` / `popup.css` / `popup.js` | Toolbar popup and quick controls |
| `background.js` | Service worker for tab redirects, alarms, notifications, Adhan, and persistent Pomodoro state |
| `shared-data.js` | Shared prayer, Adhan, and adhkar definitions |
| `offscreen.html` / `offscreen.js` | Audio playback document for background Adhan and chimes |
| `icon.png` | Extension icon |

## Local Development

No build step or package installation is required.

1. Clone or download this repository.
2. Load the project folder as an unpacked extension using the instructions above.
3. Make changes to the HTML, CSS, or JavaScript files.
4. Open `chrome://extensions` or `brave://extensions` and click **Reload** for the Daymark extension.

When testing new-tab behavior, close existing Daymark tabs and open a new tab to verify the redirect.

BUILD PROMPT: Disappointed Overlay

What to build. A small, local, Windows-only desktop utility that samples what you're doing at random intervals and, when it catches you on a disallowed app or site, shows a topmost overlay with a quote drawn from a stored pool. It is not a blocker; it nudges. No accounts, no cloud, no telemetry. Everything stays on the machine.

Why. Install ? open YouTube ? at a random moment an overlay appears with a quote. The overlay should feel like a quiet tap on the shoulder, not a modal dialog.

Division of responsibility (important)

    Desktop app = the brain and the only place where anything is configured. All lists, quotes, exclusions, timings, overlay placement, and settings live here and are edited here.

    Browser extension = a sensor with no controls. It reports the current tab's URL and (on YouTube) the channel name to the desktop. It has no toggle, no settings, no lists, no quick-add. Its popup is read-only status: whether it can reach the desktop app ("Working — connected" / "Not connected"). Enabling/disabling the extension is done through the browser's own extensions page, not through any custom UI.

Architecture

    Desktop app (Electron is the pragmatic choice; Tauri is fine if the agent prefers it and the overlay works). Responsibilities:

        Sample the foreground window (process name, window title) on Windows. active-win or a Win32 call via a small native module.

        Run a tiny localhost-only server (127.0.0.1:<port>, WebSocket preferred) the extension connects to. Reject anything not from localhost. Use a per-launch random token the extension must send.

        Store the last reported URL/channel from the extension in memory only.

        Decide whether to show the overlay at each sample.

        Render the overlay: frameless, transparent, always-on-top, non-focus-stealing. Click or Esc dismisses; auto-dismiss after a configurable duration.

        Tray icon: Open settings, Pause for 30 min, Quit.

        Show extension connection status in settings: Connected / Not connected.

    Browser extension (Chrome/Edge, Manifest V3). Responsibilities:

        On tab activation / URL change, send {url, channel} to the desktop's localhost server. Channel name from window.ytInitialPlayerResponse.videoDetails.author on watch pages, or the DOM on channel pages; fall back to "unknown".

        Background service worker does the reporting.

        A tiny popup that shows only a status line: "Working — connected to desktop app" or "Not connected". No controls. Closing the popup is the only interaction. No stored settings at all.

Behavior when the extension is disabled or not connected

If the extension is disabled in the browser (via the browser's extensions page) or the desktop app isn't running, no browser reports arrive. The desktop then skips browser-based checks (bad sites, YouTube channel rules) and only evaluates bad apps. No false positives from missing data. Treat absence of recent reports (older than, say, 10 minutes) as "no browser data."

Core mechanic: random check timing

The desktop does not continuously monitor. It samples at random intervals within a user-configured range (default: 3 to 50 minutes). At each sample it looks at the current foreground app and, if a browser is foreground and the extension has reported recently, the URL/channel. If the sample catches you on a bad app/site/channel ? show overlay with a random eligible quote. Otherwise ? no overlay, schedule the next random sample. The randomness is the point: the nudge should feel unpredictable, not like a machine firing on every visit.

Quote system

Quotes are stored locally in a pool on the desktop. Each quote:
text

{ text: string, language: "en" | "de" | "ja" | ..., categories: string[] }

Categories are hierarchical paths, e.g. ["family", "parents", "mother"]. A quote can carry multiple category tags at any depth. The user configures exclusions as a set of category paths. A quote is eligible if none of its categories (or any ancestor of one of its categories) is in the exclusion set. Example: excluding family excludes family/parents and family/parents/mother; excluding parents excludes parents/mother but not family/children.

Ship with a starter pool per supported language (English, German, Japanese), user-editable in settings (add, edit, delete, tag). At each overlay, pick uniformly at random from the eligible quotes for the chosen language. If no eligible quote exists, fall back to a built-in neutral default so the overlay never renders empty.

First-run onboarding (the only Latin-only screens)

    Language — pick the quote language (English / German / Japanese / add your own). Sets the active quote pool.

    Exclusions — a nested checkbox tree of categories. Checking a parent disables all descendants (with a short note: "excluding family also excludes parents, mother, …"). Option to "exclude nothing"; editable later in settings.

    Install the extension — a screen with a link/instruction to install the browser extension (zip in the app's install directory, or a link to the extension folder). A button: "I've installed it."

    Connection check — after clicking, stay on the same screen and show a spinner: "Waiting for the extension to connect…" Poll the localhost server every 2 seconds. On first successful handshake ? advance. If no signal after 20 seconds ? replace the spinner with "No signal. Try activating the extension or reinstalling it." plus a Retry button. Do not block the user from skipping to the main app after the timeout (the app still works for native apps, just without browser reporting).

    First sample — once connected, do one immediate sample so the user sees the overlay behavior before the random timer starts.

Overlay behavior and placement

    Size: ~420–480px wide, dark translucent card, one quote line, small "click to dismiss" hint.

    Placement: default bottom-center of the right half of the screen — visible, doesn't cover the reading area, feels like a notification. Optional setting: at cursor position (place near the cursor if it's on-screen; otherwise fall back to the default). Optional third: center of screen. Pick one as default; the user can change it in settings.

    Always on top, does not steal focus (focusable: false, showInactive(), window level 'screen-saver' or equivalent so it survives fullscreen apps). Test against a fullscreen app.

    Click anywhere or Esc dismisses; auto-dismiss after the configured duration (default 8 s).

    Subtle fade-in.

Settings (desktop — the only settings UI)

    Bad apps (process names) — add/remove.

    Bad sites (hostnames) — add/remove.

    Good YouTube channels — add/remove.

    Toggle: unknown YouTube channel ? block / allow.

    Quote pool: language selector, per-language quote editor with category tags, exclusion tree.

    Random check interval: min and max minutes (default 3–50), with a note that checks are randomized in that range.

    Overlay: duration, placement (default / cursor / center), cooldown (default 60 s).

    Start on login.

    "Test overlay" button.

    Extension status line (Connected / Not connected).

    All local.

Tech notes for the agent

    Electron: BrowserWindow for the overlay with alwaysOnTop: true, frame: false, transparent: true, skipTaskbar: true, focusable: false; showInactive() to avoid stealing focus; window level 'screen-saver' for fullscreen coexistence.

    Localhost server: bind 127.0.0.1; WebSocket for event push; a random per-launch token written to a small file the extension reads on connect.

    Foreground window detection: small native module preferred over PowerShell per poll.

    Extension ? app: WebSocket; extension reports {url, channel} on every tab change. Desktop samples the last reported value at check time. Stale reports (older than, say, 10 minutes) are treated as "no data."

    Do not store browsing history. Only the last reported URL/channel in memory, for the current sample.

    Quote selection: uniform random over eligible pool; deterministic seed optional for testing.

    Extension is enabled/disabled only through the browser's own extensions page; its popup shows status only.

Explicitly excluded

    macOS, Linux.

    Hard blocking of sites or apps.

    Stats, history, dashboards.

    Cloud sync, accounts, telemetry.

    AI-generated quotes, rotating "smart" classification.

    Mobile, browser-only mode.

    Any controls, settings, or lists in the extension (popup is read-only status).

    Anything requiring a server beyond 127.0.0.1.

Day-1 test (build first, throwaway if needed)

End-to-end: extension reports youtube.com + channel ? desktop's localhost server receives it ? desktop's sample logic decides overlay ? overlay renders with a quote. Also test the onboarding polling: extension connects within 20 s ? "connected" state; extension absent ? timeout message. If channel capture is unreliable, the fallback is "blocks YouTube unless allowlisted or unknown=allow," and decide whether that's still worth building before continuing.

Deliverable

    Desktop app runs on Windows; tray icon works; pause-for-30-min works.

    Extension loads unpacked in Chrome/Edge, has only a read-only status popup, connects over localhost WebSocket, reports URL/channel.

    Onboarding: language ? nested exclusions ? install prompt ? connection check with spinner / timeout + retry ? first sample.

    Random sampling fires within the configured range; overlay appears with a random non-excluded quote at the chosen placement; dismisses on click/Esc/auto.

    All lists and settings edited in the desktop app only; extension has no configuration.

    Settings persist; "test overlay" works.

    No data leaves the machine.

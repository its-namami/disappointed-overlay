# Disappointed Overlay

<img src="src/ui/icon.svg" width="96" alt="A disappointed face">

A small app for Windows, Mac, and Linux with [niri](https://github.com/YaLTeR/niri), that checks what you're doing at random moments. If it catches you on an app, site or YouTube channel you wanted to avoid, it shows a short quote on top of your screen:

> You said "just five minutes" an hour ago.

![A quote at the bottom of the screen while a video is playing](docs/overlay.png)

It never blocks anything. The quote disappears when you click it, press Esc (not on Linux) or wait a few seconds.

## Install

On Windows:

1. Download the setup file from [Releases](https://github.com/its-namami/disappointed-overlay/releases) and run it. The app isn't signed, so Windows may warn you. Choose **More info**, then **Run anyway**.
2. The app then helps you choose a language and install the browser extension.

On a Mac:

1. Download the `.dmg` from [Releases](https://github.com/its-namami/disappointed-overlay/releases): `arm64` for Apple chips (M1 and newer), `x64` for Intel. Open it and drag the app into **Applications**.
2. Open the app. It isn't signed by a registered developer, so macOS blocks it the first time. Go to **System Settings > Privacy & Security**, scroll down and click **Open Anyway**.
3. The app has no Dock icon. Look for the disappointed face in the menu bar.

On Linux with niri:

1. Install [Quickshell](https://quickshell.org). If you use Dux shell (DMS), you already have it. Without it, quotes appear as normal notifications.
2. Download the AppImage from [Releases](https://github.com/its-namami/disappointed-overlay/releases): `x86_64` for most computers, `arm64` for ARM. Put it where it can stay.
3. Make it executable with `chmod +x Disappointed-Overlay-*.AppImage` and open it.

Other Linux desktops don't work. To find the ID of an app you want to add, run `niri msg pick-window` and click its window.

The extension works in Chrome, Edge and other Chromium browsers, and in Firefox and browsers based on it, such as Zen. You can use several browsers at once: install it in each of them, and only the one in front counts.

Firefox only accepts files signed by Mozilla. If it calls the file corrupt, that version isn't signed yet. Zen also takes unsigned files after you set `xpinstall.signatures.required` to `false` in `about:config`.

 Without it, the app can only check apps, not websites. After an update, reload the extension on your browser's extensions page. The app tells you when that's needed.

## What you can set

- **Bad apps and sites** that get a nudge.
- **YouTube channels that are fine**, by link, @handle, ID or name. All other channels get a nudge.
- **Time between checks**, 3 to 50 minutes by default. The exact moment is random.
- **Quotes**, 70 each in English, German and Japanese. You can edit them, add your own or exclude categories such as family.
- **Language** of the app and the quotes. **Custom** starts without quotes, so you write them all yourself.

To pause for 30 minutes or quit, right-click the tray icon (on a Mac, click the menu bar icon).

![The settings: bad apps, bad sites, YouTube channels and timing](docs/settings.png)

![The quotes and their categories](docs/quotes.png)

## Privacy

Everything stays on your computer. There are no accounts, no tracking and no history. The extension only talks to the app on your own machine, and the app only remembers the last page it was told about until you close it.

## Development

You need Node.js, and Windows, a Mac or Linux with niri.

```
npm install
npm start        # run the app
npm test         # quick logic tests
npm run test:app # test the whole app, takes about a minute
npm run dist     # build the download files for your system into dist/
npm run icon     # rebuild the icons after changing icon.svg
```

If `npm run dist` fails with "Cannot create symbolic link", turn on Developer Mode in Windows and try again.

To publish a new version, see [UPDATING.md](UPDATING.md).

## License

[MIT](LICENSE): do what you like with it, but keep the copyright notice. It comes without any warranty.

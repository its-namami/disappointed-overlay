# Disappointed Overlay

<img src="src/ui/icon.svg" width="96" alt="A disappointed face">

A small Windows app that checks what you're doing at random moments. If it catches you on an app, site or YouTube channel you wanted to avoid, it shows a short quote on top of your screen:

> Your mother would be disappointed.

It never blocks anything. The quote disappears when you click it, press Esc or wait a few seconds.

## Install

1. Download the setup file from [Releases](https://github.com/its-namami/disappointed-overlay/releases) and run it. The app isn't signed, so Windows may warn you. Choose **More info**, then **Run anyway**.
2. The app then helps you choose a language and install the browser extension.

The extension works in Chrome, Edge and other Chromium browsers. Without it, the app can only check apps, not websites. After an update, reload the extension on your browser's extensions page. The app tells you when that's needed.

## What you can set

- **Bad apps and sites** that get a nudge.
- **YouTube channels that are fine**, by link, @handle, ID or name. All other channels get a nudge.
- **Time between checks**, 3 to 50 minutes by default. The exact moment is random.
- **Quotes**, 70 each in English, German and Japanese. You can edit them, add your own or exclude categories such as family.
- **Language** of the app and the quotes. **Custom** starts without quotes, so you write them all yourself.

To pause for 30 minutes or quit, right-click the tray icon.

## Privacy

Everything stays on your computer. There are no accounts, no tracking and no history. The extension only talks to the app on your own machine, and the app only remembers the last page it was told about until you close it.

## Development

You need Windows and Node.js.

```
npm install
npm start        # run the app
npm test         # logic tests
npm run dist     # build the setup file into dist/
npm run icon     # rebuild icon.ico after changing icon.svg
```

`test/e2e.js` tests the running app. The instructions are at the top of the file.

If `npm run dist` fails with "Cannot create symbolic link", turn on Developer Mode in Windows and try again.

## License

[MIT](LICENSE): do what you like with it, but keep the copyright notice. It comes without any warranty.

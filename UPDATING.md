# How to update

Everything happens on GitHub. You don't need to install or build anything.

## Once a month: keep it safe

Dependabot is GitHub's helper that looks for new versions of the parts this app is built from, such as Electron. It suggests them as a pull request and emails you.

1. Open [Pull requests](https://github.com/its-namami/disappointed-overlay/pulls).
2. Is there a green check? Click **Merge**. GitHub has already built and tested the app with the update.
3. Is there a red cross? Don't merge. Something needs fixing first.
4. Release it, see below.

If nothing is open, there's nothing to do.

## Release a new version

1. Open [Actions > Release](https://github.com/its-namami/disappointed-overlay/actions/workflows/release.yml).
2. Click **Run workflow**, keep **patch** and click the green button.
3. Wait about 15 minutes. The new version for Windows, Mac and Linux then appears under [Releases](https://github.com/its-namami/disappointed-overlay/releases).

If a test fails, nothing is published.

| Choose | When | Example |
| --- | --- | --- |
| patch | Fixes and updates | 1.0.1 to 1.0.2 |
| minor | Something new, such as a new setting | 1.0.1 to 1.1.0 |
| major | Old settings or setups stop working | 1.0.1 to 2.0.0 |

## If you change the extension

**Firefox:** run [Actions > Firefox](https://github.com/its-namami/disappointed-overlay/actions/workflows/firefox.yml) before the release. Mozilla then signs the extension, and the file in `firefox/` is replaced. It needs a free Mozilla account, once:

1. Create the keys at [addons.mozilla.org](https://addons.mozilla.org/developers/addon/api/key/).
2. Save them under [Settings > Secrets](https://github.com/its-namami/disappointed-overlay/settings/secrets/actions) as `AMO_KEY` (JWT issuer) and `AMO_SECRET` (JWT secret).

Also raise the version in `extension/manifest.json`. The app then tells people to reload the extension in their browser.

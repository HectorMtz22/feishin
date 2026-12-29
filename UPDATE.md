# Updating the sandboxed Feishin app

This branch (`hardening/no-telemetry-app-sandbox`) adds three things on top of the official project: no analytics, a macOS App Sandbox build, and online cover art for Discord. The app does not update itself, so new versions are built from source.

Do not install the official DMG over it. That brings back the version with analytics and without the sandbox.

## 1. Get the new version

Run these from the project folder. `git status` should show no modified files before you start.

```sh
git switch hardening/no-telemetry-app-sandbox
git status
git branch -f backup/before-update
git fetch origin --tags
```

Then pick one:

```sh
# Latest development code
git rebase origin/development

# Or a release (replace the version, and only use one newer than your current version)
git rebase v1.18.0
```

If git reports conflicts, see [Troubleshooting](#troubleshooting).

## 2. Check that analytics did not come back

```sh
git grep -niE "umami|analytics_disabled" -- src Dockerfile settings.js.template
```

This should print nothing. If it prints something, review it before building.

## 3. Build

```sh
pnpm install
pnpm run package:mac:sandbox
```

The new app is written to `dist/mas-arm64/Feishin.app` on Apple Silicon.

## 4. Install

Quit Feishin with Cmd+Q, then run:

```sh
mv /Applications/Feishin.app ~/.Trash/Feishin-$(date +%Y%m%d-%H%M%S).app
ditto dist/mas-arm64/Feishin.app /Applications/Feishin.app
```

Always move the old app away first, because `ditto` merges into an existing app instead of replacing it. Settings are kept, since they live in `~/Library/Containers/org.jeffvli.feishin`.

## 5. Check that it works

- Your server loads and music plays.
- The media keys work.
- Discord shows the song and its cover.

## 6. Push to your fork

Once everything works, upload the updated branch and delete the backup:

```sh
git push --force-with-lease fork hardening/no-telemetry-app-sandbox
git branch -D backup/before-update
```

The rebase rewrites the commits, so a normal push is rejected. Do not run `git pull` between the rebase and this push, because it mixes the old commits back in.

`origin` is the official project and `fork` is your copy. On a new clone of your fork, set them up first:

```sh
git remote rename origin fork
git remote add origin https://github.com/jeffvli/feishin.git
```

## Troubleshooting

**The rebase has conflicts.** Fix the listed files, then run `git add <file>` and `git rebase --continue`. To cancel and go back to where you were, run `git rebase --abort`.

**The new version is broken.** Go back to the previous code, then repeat steps 3 and 4:

```sh
git reset --hard backup/before-update
```

This discards uncommitted changes.

**"A network error occurred".** macOS treats each build as a changed app. Turn Feishin off and on in System Settings > Privacy & Security > Local Network, then reopen it.

**macOS asks for Keychain access.** This can happen after a rebuild. Feishin uses the Keychain to encrypt your saved server password.

**Discord shows no status.** Open Discord before Feishin and check that rich presence is on in Settings > Window. The build only works for the macOS user who built it.

**Discord shows no cover.** Turn on "Find Discord cover art online" and turn off "Serve Discord images from server" in Settings > Window.

**Feishin closes right after opening.** This can happen once after a crash. Open it again.

See [docs/MACOS_SANDBOX.md](docs/MACOS_SANDBOX.md) for what the sandbox allows and its limitations.

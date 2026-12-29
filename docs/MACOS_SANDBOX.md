# macOS App Sandbox build

```sh
pnpm install
pnpm run package:mac:sandbox
```

The app is written to `dist/mas-<arch>/Feishin.app`. It is signed ad-hoc, so no Apple Developer account is needed. It keeps its data in `~/Library/Containers/org.jeffvli.feishin`, separate from the regular build.

## Permissions

The app can use the network (client and server) and files you pick in an open dialog. It has no access to the rest of your home folder, the camera, the microphone or Accessibility.

It can also connect to Discord's local socket for rich presence. That path is specific to the macOS user who builds the app, so each user needs their own build.

## Media keys

Media keys use Media Session (the macOS Now Playing system), which is enabled by default in this build. The regular build uses global hotkeys that require the Accessibility permission.

## Differences from the regular build

- MPV is unavailable because the sandbox cannot launch external binaries. The web player is used.
- DLNA features that need `ffmpeg` are unavailable for the same reason.
- The tag editor cannot open library files outside the sandbox.
- A custom font may need to be selected again after a restart.
- The built-in updater is disabled. Pull and rebuild to update.
- After a crash, the first launch may quit immediately. Launch the app again.

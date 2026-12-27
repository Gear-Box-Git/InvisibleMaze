# Invisible Maze

You see the walls for three seconds. Then they vanish, but they are still there, and you have to walk to the glowing door from memory.

## Run it

Needs Node 20.19 or newer.

```
npm install
npm run dev      # then open the address it prints
npm run build    # makes dist/, which runs from any static host
```

## Make the Windows program

```
npm run windows
```

makes two files in `desktop/out/`, on Windows, Mac or Linux:

- `InvisibleMaze.exe`: one file, nothing to install. It unpacks itself each time, so it opens a little slowly.
- `InvisibleMaze-windows.zip`: a folder with `Invisible Maze.exe` in it, which opens faster. Unzip it before playing.

Both keep stars in the same place, `%APPDATA%\Invisible Maze`. The files are not signed, so Windows warns the first time: choose "More info", then "Run anyway". F11 is full screen. Open the program a second time for a second window.

## Make the Android app

```
npm run android
```

makes `android/out/InvisibleMaze.apk`, for tablets (and phones) with Android 8 or newer. It needs a JDK (17 or newer) and the Android SDK, with `ANDROID_HOME` pointing at it.

To install it, open the file on the tablet and allow installing from that app when Android asks. Android's back button pauses, or goes one screen back.

A tablet only accepts an update signed with the same key as the copy it has. The key is not in this repository: put its details in `android/signing.properties` (see `android/app/build.gradle`). Without that file the app is signed with your computer's test key. For a new version raise `versionCode` and `versionName` in `android/app/build.gradle`.

`node tools/android.mjs debug`, after a build, makes a copy that Chrome can inspect at `chrome://inspect`.

## Builds on GitHub

GitHub tests the game and builds both programs for every pull request and every change to the main branch. Open the run under [Actions](https://github.com/gear-box-git/invisiblemaze/actions) and download the files from "Artifacts". They are kept for 14 days.

- **Android key:** the real key belongs in two repository secrets, `ANDROID_KEYSTORE_BASE64` (the key file as base64) and `ANDROID_KEYSTORE_PASSWORD`. Without them, and always in pull requests, the app is called `InvisibleMaze-test-key.apk`. It works, but cannot update a copy signed with the real key.
- **Release:** raise the versions in `desktop/package.json` and `android/app/build.gradle`, then choose "Run workflow" on the [Build page](https://github.com/gear-box-git/invisiblemaze/actions/workflows/build.yml) with the release box ticked, or push a tag such as `v1.1`. That prepares a draft under Releases with all three files. Nobody else sees it until you press Publish. It needs the real key.

## Play

| | Keyboard | Touch |
|---|---|---|
| Walk | Arrow keys or WASD, hold to keep going | Swipe, hold to keep going, or tap towards a tile |
| Lantern | Space | Lantern button |
| Start again | R | Round arrow |
| Pause | Esc | Menu button |
| Menus | Arrow keys, Enter, Esc to go back | Tap |

## Play with a friend

One of you is the lookout with a lamp, the other walks. Choose "Play with a friend" on the title screen.

- **Two devices:** one player picks a place and gets a five-letter code and a link. The other types the code or opens the link. Talk on a call or across the room. Both need internet the first moment, to find each other.
- **Two windows on one computer:** the same, and it works offline.
- **One screen:** the walker shuts their eyes and uses the arrow keys (or the pad on a phone) while the lookout moves the lamp.

To try two devices from your own computer, run `npm run dev -- --host` and open the network address it prints on both.

Devices are introduced by the free public PeerJS server and then talk to each other directly. To use your own (`npx -p peer peerjs --port 9000 --path /meet`), build with `VITE_LOOKOUT_SERVER=https://your.host:9000/meet`.

## Check it

```
npm test         # rules and maze tests
npm run smoke    # plays gardens, menus, rain and the daily maze in a real browser
npm run campaign # plays all 65 gardens from an empty save
npm run lookout  # plays the two-player mode on several screens
npm run tour     # saves pictures of each moment in shots/
node tools/listen.mjs         # records the music and effects to shots/sound/
node tools/print-mazes.mjs   # prints every maze with its route
node tools/difficulty.mjs    # compares how hard the gardens are
node tools/monkey.mjs 1      # presses things at random for a minute
```

`smoke`, `tour` and `listen` need Playwright with Chromium.

The plan is in [docs/PLAN.md](docs/PLAN.md), the choices made in [docs/DECISIONS.md](docs/DECISIONS.md).

// Wraps dist/ as an Android app in android/out/. Run through `npm run android`.
// Needs a JDK (17 or newer) and the Android SDK, with ANDROID_HOME pointing at it.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';

if (!process.env.ANDROID_HOME && !existsSync('android/local.properties')) {
  console.error('Set ANDROID_HOME to the folder of your Android SDK first.');
  process.exit(1);
}
const kind = process.argv[2] === 'debug' ? 'debug' : 'release';
const game = 'android/app/src/main/assets/game';
rmSync(game, { recursive: true, force: true });
cpSync('dist', game, { recursive: true });
const windows = process.platform === 'win32';
execFileSync(windows ? 'gradlew.bat' : './gradlew', [kind === 'debug' ? 'assembleDebug' : 'assembleRelease'], { cwd: 'android', stdio: 'inherit', shell: windows });
mkdirSync('android/out', { recursive: true });
const out = `android/out/InvisibleMaze${kind === 'debug' ? '-debug' : ''}.apk`;
cpSync(`android/app/build/outputs/apk/${kind}/app-${kind}.apk`, out);
console.log(`Made ${out}`);

// The Windows program: the built game (copied to game/) in a window of its own.
const { app, BrowserWindow, Menu, net, protocol, session, shell } = require('electron');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, 'game');
const HOME = 'app://game/index.html';
/** A second launch this soon is an impatient double-click, not a wish for a second window. */
const IMPATIENT = 8000;

let lastOpened = 0;

// A real origin rather than file://, so that saved stars, modules and two linked windows work.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function openWindow() {
  lastOpened = Date.now();
  const win = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 480,
    minHeight: 480,
    show: false,
    backgroundColor: '#0f5f59',
    title: 'Invisible Maze',
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.on('before-input-event', (e, key) => {
    if (key.type !== 'keyDown' || key.key !== 'F11') return;
    e.preventDefault();
    win.setFullScreen(!win.isFullScreen());
  });
  win.webContents.on('will-navigate', (e) => {
    if (!e.url.startsWith('app://game/')) e.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  void win.loadURL(HOME);
}

/** The file asked for, or null if it lies outside the game. */
function fileFor(url) {
  const file = path.join(ROOT, decodeURIComponent(new URL(url).pathname));
  return file.startsWith(ROOT + path.sep) ? file : null;
}

/** "name.png", or "name (1).png" where that is taken. */
function freeName(dir, name) {
  const { name: stem, ext } = path.parse(name);
  let file = path.join(dir, name);
  for (let n = 1; existsSync(file); n++) file = path.join(dir, `${stem} (${n})${ext}`);
  return file;
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  // Windows of one program can play together offline; two separate programs could not.
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win && Date.now() - lastOpened < IMPATIENT) win.focus();
    else openWindow();
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', (req) => {
      const file = fileFor(req.url);
      return file && existsSync(file) ? net.fetch(pathToFileURL(file).href) : new Response('Not found', { status: 404 });
    });
    const allowed = ['clipboard-sanitized-write', 'fullscreen'];
    session.defaultSession.setPermissionRequestHandler((_, what, answer) => answer(allowed.includes(what)));
    // The game says "Saved with your downloads", so save there without asking.
    session.defaultSession.on('will-download', (_, item) => item.setSavePath(freeName(app.getPath('downloads'), item.getFilename())));
    // Otherwise it goes online for a dictionary.
    session.defaultSession.setSpellCheckerEnabled(false);
    openWindow();
  });
}

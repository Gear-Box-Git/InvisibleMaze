// Wraps dist/ as a Windows program in desktop/out/. Run through `npm run windows`.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';

rmSync('desktop/game', { recursive: true, force: true });
cpSync('dist', 'desktop/game', { recursive: true });
const run = (command) => execSync(command, { cwd: 'desktop', stdio: 'inherit' });
if (!existsSync('desktop/node_modules')) run('npm ci');
run('npm run pack');

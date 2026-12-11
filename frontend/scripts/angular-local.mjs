import { spawn, spawnSync } from 'node:child_process';
import { existsSync, opendirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../', import.meta.url));
const [command, ...options] = process.argv.slice(2);

// esbuild resolves paths by enumerating ancestors. Some Windows profiles allow
// access to the project but disallow listing a parent directory.
function restrictedAncestor(folder) {
  let ancestor = path.dirname(folder);
  for (;;) {
    try {
      opendirSync(ancestor).closeSync();
    } catch (error) {
      if (['EACCES', 'EPERM'].includes(error.code)) return true;
      throw error;
    }
    const parent = path.dirname(ancestor);
    if (parent === ancestor) return false;
    ancestor = parent;
  }
}

function projectDrive(folder) {
  for (const letter of 'ZYXWVUTSRQPONMLKJIHGFED') {
    const name = letter + ':';
    if (existsSync(name + '\\')) continue;
    const mapping = spawnSync('subst.exe', [name, folder], { windowsHide: true });
    if (mapping.status === 0) return name;
  }
  throw new Error('O Angular precisa de um caminho de trabalho que possa enumerar. Não foi possível mapear a pasta do projeto.');
}

const directory = path.resolve(source);
const drive = process.platform === 'win32' && restrictedAncestor(directory)
  ? projectDrive(directory)
  : null;
const cwd = drive ? drive + '\\' : directory;
const cli = path.join(cwd, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
if (drive && command === 'build' && !options.includes('--preserve-symlinks')) options.push('--preserve-symlinks');
if (drive && command === 'serve' && !options.some(option => option.startsWith('--prebundle'))) options.push('--prebundle=false');

let mapped = drive;
function release() {
  if (!mapped) return;
  spawnSync('subst.exe', [mapped, '/d'], { windowsHide: true });
  mapped = null;
}
process.once('exit', release);
const angular = spawn(process.execPath, [cli, command, ...options], { cwd, stdio: 'inherit' });
function stop() {
  if (angular.exitCode === null && !angular.killed) angular.kill();
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
angular.once('error', error => {
  console.error(error.message);
  process.exitCode = 1;
});
angular.once('close', code => {
  release();
  process.exitCode = code ?? 1;
});

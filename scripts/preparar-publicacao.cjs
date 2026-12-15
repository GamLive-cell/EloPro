const {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} = require('node:fs');
const { join } = require('node:path');

const projeto = realpathSync(join(__dirname, '..'));
const frontend = join(projeto, 'frontend', 'dist', 'elopro', 'browser');
const backend = join(projeto, 'backend');
const compilado = join(backend, 'dist');
for (const arquivo of [join(frontend, 'index.html'), join(compilado, 'main.js')]) {
  if (!existsSync(arquivo)) throw new Error('Arquivo de build ausente: ' + arquivo);
}

const dist = join(projeto, 'dist');
mkdirSync(dist, { recursive: true });
const bundle = join(dist, 'elopro');
if (realpathSync(dist) !== dist || (existsSync(bundle) && realpathSync(bundle) !== bundle)) {
  throw new Error('O diretório de publicação precisa estar dentro da pasta dist do projeto.');
}
rmSync(bundle, { recursive: true, force: true });
mkdirSync(bundle);

cpSync(frontend, join(bundle, 'web'), { recursive: true });
cpSync(compilado, join(bundle, 'api'), { recursive: true });
copyFileSync(join(projeto, 'server.js'), join(bundle, 'server.js'));
copyFileSync(join(backend, 'package-lock.json'), join(bundle, 'package-lock.json'));
const pacote = JSON.parse(readFileSync(join(backend, 'package.json'), 'utf8'));
pacote.scripts = { start: 'node server.js' };
writeFileSync(join(bundle, 'package.json'), JSON.stringify(pacote, null, 2) + '\n');

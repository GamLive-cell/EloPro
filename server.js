const { existsSync } = require('node:fs');
const { join } = require('node:path');

const bundle = existsSync(join(__dirname, 'api', 'main.js'))
  ? __dirname
  : join(__dirname, 'dist', 'elopro');
const entrada = join(bundle, 'api', 'main.js');
if (!existsSync(entrada)) {
  throw new Error('A versão de publicação ainda não foi gerada. Execute npm run build:hostinger.');
}

process.env.NODE_ENV ??= 'production';

const { bootstrap } = require(entrada);
void bootstrap(join(bundle, 'web'));

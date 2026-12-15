# Integração e publicação do EloPro

## Build integrado

Na raiz do repositório, use Node.js 24.15 ou mais recente na linha 24 e execute `npm run build:hostinger`. O build instala as dependências travadas dos dois projetos, compila Angular e NestJS e prepara a aplicação em `dist/elopro`. O diretório inclui a API compilada, os arquivos estáticos e as dependências de execução.

O comando `npm start` inicia a versão preparada. Ela serve o Angular no domínio público e atende as rotas do NestJS em `/api`. As rotas do Angular funcionam ao abrir ou recarregar uma página diretamente, como `/engenheiro/perfil` ou `/recuperar-senha/nova`. No desenvolvimento, `backend` e `frontend` mantêm seus comandos de inicialização.

## Deploy pelo GitHub na Hostinger

No hPanel, abra o web app do EloPro ou adicione uma aplicação Node.js ao domínio autorizado. Importe `GamLive-cell/EloPro` e selecione a branch que contém o build integrado. Estas são as configurações recomendadas para a aplicação completa. [Deploy de aplicações Node.js na Hostinger](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/).

| Campo | Valor |
| --- | --- |
| Runtime | Node.js 24.x |
| Framework | Other, com entrada Node.js |
| Diretório raiz | Raiz do repositório |
| Gerenciador de pacotes | `npm` |
| Comando de build | `npm run build:hostinger` |
| Diretório de saída | `dist/elopro` |
| Arquivo de entrada | `server.js` |

O pacote contém `server.js` tanto na raiz do repositório quanto em `dist/elopro`. A mesma entrada funciona com a raiz do projeto ou com o diretório preparado. Use HTTPS para que o navegador envie o cookie seguro das sessões.

## Ambiente de produção

Configure os valores no painel de ambiente da aplicação.

| Variável | Uso |
| --- | --- |
| `NODE_ENV` | `production`. A entrada de publicação usa esse modo por padrão. |
| `APP_PUBLIC_ORIGIN` | Origem HTTPS exata do EloPro, por exemplo `https://elopro.exemplo.com`. Inclui somente protocolo, domínio e porta, se aplicável. |
| `MONGODB_URI` | Conexão autenticada de um MongoDB acessível a partir da hospedagem. Nos planos Web e Cloud da Hostinger, pode ser um cluster MongoDB Atlas. |
| `MONGODB_DB` | Nome do banco de produção, por exemplo `elopro`. |
| `BREVO_API_KEY` | Chave de e-mail transacional da Brevo autorizada para este ambiente. |
| `BREVO_SENDER_EMAIL` | Endereço remetente verificado na Brevo. |
| `EMAIL_VERIFICATION_SECRET` | Segredo novo de 32 bytes em hexadecimal. Gere com `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. |
| `TRUST_PROXY` | Endereços ou redes confiáveis do proxy, separados por vírgula, quando o proxy do ambiente exige ajuste. O padrão é `loopback`. |

O runtime usa a variável `PORT` quando a plataforma a fornece. Verifique as regras de acesso do MongoDB com o provedor antes de publicar. O build cria os arquivos da aplicação. As contas, vagas, currículos e mensagens de teste do banco local permanecem no banco de origem. [Bancos disponíveis nos planos Hostinger](https://www.hostinger.com/support/which-databases-and-data-tools-are-supported-at-hostinger/), [Express atrás de um proxy](https://expressjs.com/en/guide/behind-proxies.html).

## Conferir o deploy

1. Abra `/api/health` no domínio publicado. A resposta esperada é `{"status":"ok","database":"up"}`.
2. Abra `/entrar` e `/engenheiro/perfil` diretamente. Confira também o catálogo em `/api/vagas`.
3. Com contas de teste autorizadas, confira cadastro, login, recebimento do código de verificação e envio de uma candidatura. Na triagem, selecione o profissional para entrevista e teste o chat em duas sessões.
4. Para reverter o código, selecione o deploy anterior no painel. Alterações confirmadas no MongoDB permanecem no banco.

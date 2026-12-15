# Back-end do EloPro

API em NestJS com MongoDB e Mongoose. O back-end tem cadastro de contas, login por sessão e persistência dos perfis de engenheiro e de empresa.

## Rodar localmente

Use Node.js 24 e mantenha o serviço MongoDB instalado e em execução. No PowerShell, execute os comandos a partir da raiz do repositório.

```powershell
cd backend
Get-Service MongoDB
npm.cmd ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd run start:dev
```

O `.env.local` tem prioridade sobre o `.env`. Variáveis definidas no ambiente do processo têm prioridade sobre os dois arquivos. O `.env.example` pode ser versionado como referência para a equipe.

| Variável      | Valor para desenvolvimento  | Uso                                         |
| ------------- | --------------------------- | ------------------------------------------- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017` | Endereço do serviço instalado no computador |
| `MONGODB_DB`  | `elopro`                    | Nome do banco usado pelo Mongoose           |
| `PORT`        | `3000`                      | Porta HTTP da API                           |
| `APP_PUBLIC_ORIGIN` | `http://127.0.0.1:4200` | Origem do Angular usada nos links por e-mail |

O banco e as coleções são preparados conforme os módulos passam a usá-los. O ambiente local usa as coleções `contas`, `sessoes`, `tokens_email`, `engenheiros`, `empresas` e `vagas`.

## Conferir a conexão

Com a API em execução, abra outro terminal para consultar o estado.

```powershell
Invoke-RestMethod http://127.0.0.1:3000/health
```

A rota `GET /health` faz um `ping` no MongoDB pela conexão da aplicação, com limite de dois segundos. A consulta de saúde apenas verifica a resposta do servidor.

| HTTP  | Resposta                               | Significado                                     |
| ----- | -------------------------------------- | ----------------------------------------------- |
| `200` | `{"status":"ok","database":"up"}`      | A API conseguiu consultar o MongoDB             |
| `503` | `{"status":"error","database":"down"}` | A API está no ar e a consulta ao MongoDB falhou |

Se a API não iniciar, confira se o serviço `MongoDB` está em execução e se o valor de `MONGODB_URI` em `.env.local` corresponde à instalação. O Angular usa o proxy de desenvolvimento para encaminhar as chamadas de `/api` à porta `3000`.

## Compilar e testar

```powershell
npm.cmd run build
npm.cmd test -- --runInBand
npm.cmd run test:e2e -- --runInBand
```

Os testes unitários simulam o MongoDB e verificam o comportamento da rota de saúde. Os testes de integração verificam a saúde da API, o login e a leitura e gravação de perfis usando o MongoDB local.

## Contas e login

O [guia de contas e login](docs/contas-e-login.md) descreve as rotas de cadastro, sessão e logout, as permissões e um exemplo completo para testar no PowerShell.

## Perfis

O [guia de perfis](docs/perfis.md) descreve o preenchimento dos formulários, as rotas privadas e a persistência no MongoDB.

## Verificação de e-mail

O [guia de verificação](docs/verificacao-de-email.md) explica como configurar o remetente gratuito, guardar a chave da API e testar o código.

## Recuperação de senha

O [guia de recuperação](docs/recuperacao-de-senha.md) documenta a redefinição pelo link enviado pelo Brevo.

## Vagas

O [guia de vagas](docs/vagas.md) explica a publicação, o catálogo público e a gestão por empresa.

## Currículos e fotos

O [guia de currículos e fotos](docs/curriculos-e-fotos.md) explica o envio, a persistência no MongoDB e o acesso aos arquivos do perfil.

## EloPro Match

Consulte o cálculo, o significado das pendências e as rotas privadas no [guia do EloPro Match](docs/elopro-match.md).

## Candidaturas

O [guia de candidaturas](docs/candidaturas.md) cobre o envio, a triagem, os status e o acesso ao currículo anexado.

## Mensagens

O [guia de mensagens](docs/mensagens.md) explica como a empresa inicia a conversa e como os participantes consultam o histórico.

## Publicação

O [guia de publicação](docs/publicacao.md) explica o build integrado, a configuração do MongoDB e da Brevo e os campos do deploy na Hostinger.

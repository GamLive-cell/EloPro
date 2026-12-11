# Back-end do EloPro

API em NestJS com MongoDB e Mongoose. O back-end tem cadastro de contas, login por sessão e persistência do perfil de engenheiro. O módulo de empresas tem as rotas iniciais e será integrado ao banco numa etapa própria.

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

O banco e as coleções são preparados conforme os módulos passam a usá-los. Esta etapa usa o MongoDB instalado e prepara `contas`, `sessoes` e a coleção existente `engenheiros`.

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

Se a API não iniciar, confira se o serviço `MongoDB` está em execução e se o valor de `MONGODB_URI` em `.env.local` corresponde à instalação. O Angular usa o proxy de desenvolvimento para encaminhar `/api/engenheiros` à porta `3000`.

## Compilar e testar

```powershell
npm.cmd run build
npm.cmd test -- --runInBand
npm.cmd run test:e2e -- --runInBand
```

Os testes unitários simulam o MongoDB e verificam o comportamento da rota de saúde. Os testes de integração iniciam a aplicação e consultam `GET /health` usando o MongoDB configurado para o ambiente local.

## Contas e login

O [guia de contas e login](docs/contas-e-login.md) descreve as rotas de cadastro, sessão e logout, as permissões e um exemplo completo para testar no PowerShell.

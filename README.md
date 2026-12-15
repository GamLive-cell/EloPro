# EloPro

O EloPro reúne vagas de engenharia elétrica para a indústria. Engenheiros podem consultar oportunidades, montar um perfil, enviar candidaturas e acompanhar o retorno. Empresas publicam vagas, fazem a triagem e conversam com os profissionais selecionados para entrevista.

**Site publicado** · [elopro.online](https://elopro.online/)

## Documentação

| Documento | O que cobre |
| --- | --- |
| [Documentação técnica](docs/documentacao-tecnica.md) | Arquitetura, regras do produto, dados, rotas da API e operação |
| [Guia de uso](docs/guia-de-uso.md) | Como usar o EloPro como engenheiro ou empresa |
| [Roteiro de validação](docs/roteiro-de-validacao.md) | Testes automatizados e conferência manual antes de publicar |
| [Publicação e manutenção](backend/docs/publicacao.md) | Build, configuração da Hostinger, MongoDB Atlas, Brevo e reversão |
| [Front-end](frontend/README.md) e [back-end](backend/README.md) | Instruções e referências de cada parte do código |

## Rodar no computador

Use **Node.js 24.15 ou superior na linha 24**, npm e o serviço MongoDB local em execução. Os exemplos abaixo usam PowerShell no Windows. Use `npm` no lugar de `npm.cmd` em outros sistemas.

Clone o repositório e abra a pasta criada.

```powershell
git clone https://github.com/GamLive-cell/EloPro.git
cd EloPro
```

No primeiro terminal, copie o modelo de configuração se ainda estiver preparando o ambiente.

```powershell
cd backend
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd ci
npm.cmd run start:dev
```

Em outro terminal, partindo da raiz do repositório, inicie o Angular.

```powershell
cd frontend
npm.cmd ci
npm.cmd start
```

Abra [http://127.0.0.1:4200](http://127.0.0.1:4200). A [rota de saúde pelo proxy](http://127.0.0.1:4200/api/health) deve devolver `{"status":"ok","database":"up"}`. Para receber códigos e links de recuperação, configure o remetente de desenvolvimento conforme o [guia da Brevo](backend/docs/verificacao-de-email.md#configurar-o-brevo).

## Estrutura do repositório

- [`frontend/`](frontend/) contém a interface Angular e os recursos visuais derivados do projeto no Penpot.
- [`backend/`](backend/) contém a API NestJS, os esquemas do MongoDB e os testes de integração.
- [`scripts/`](scripts/) e [`server.js`](server.js) preparam e iniciam a versão que serve a interface e a API no mesmo domínio.
- [`docs/`](docs/) reúne a documentação geral. [`backend/docs/`](backend/docs/) detalha cada módulo.

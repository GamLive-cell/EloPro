# EloPro · Front-end Angular

Interface de recrutamento de engenheiros eletricistas para o setor industrial. A composição desktop segue as pranchas de 1920 × 1080 do EloPro no Penpot. Em telas estreitas, os controles são reorganizados em fluxo vertical e as tabelas permitem rolagem horizontal.

## Executar

Use Node.js 24.15 ou mais recente na linha 24, ou uma das versões indicadas no manifesto do projeto. Inicie o [MongoDB e a API](../backend/README.md#rodar-localmente) primeiro. Execute os comandos a seguir em outro terminal aberto na raiz do repositório.

```powershell
cd frontend
npm.cmd ci
npm.cmd start
```

Abra [http://127.0.0.1:4200](http://127.0.0.1:4200). O proxy de desenvolvimento encaminha `/api` ao NestJS na porta 3000. Para conferir a conexão pelo Angular, consulte [a rota de saúde pelo proxy](http://127.0.0.1:4200/api/health). A resposta esperada é `{"status":"ok","database":"up"}`.

## Experimentar os fluxos

- **Engenheiro**. Crie uma conta, preencha o perfil obrigatório e salve. Ao entrar novamente com seu e-mail e senha, use **Meu perfil** para editar os dados.
- **Empresa**. Crie uma conta empresarial, salve o perfil da empresa e volte pela Visão geral para consultar ou alterar seus dados.
- **Sessão**. A área aberta após o login depende do tipo da conta. O cookie mantém a sessão ao recarregar a página. Use **Sair** na Visão geral para encerrá-la.

Consulte os guias de [contas e login](../backend/docs/contas-e-login.md) e [perfis](../backend/docs/perfis.md).

O EloPro usa o estado da verificação de e-mail da API para liberar o envio da candidatura. O catálogo, a gestão de vagas, o EloPro Match, o histórico, a triagem e as conversas usam a API. [Verificação de e-mail](../backend/docs/verificacao-de-email.md), [recuperação de senha](../backend/docs/recuperacao-de-senha.md), [vagas](../backend/docs/vagas.md), [EloPro Match](../backend/docs/elopro-match.md), [candidaturas](../backend/docs/candidaturas.md), [mensagens](../backend/docs/mensagens.md).

As alterações da foto e do currículo são enviadas para a API ao salvar o perfil. A análise opcional do currículo ocorre no navegador e prepara sugestões para o formulário. [Currículos e fotos](../backend/docs/curriculos-e-fotos.md).

## Compilar e hospedar

Execute `npm.cmd run build`. Publique o conteúdo de `dist/elopro/browser`, configure as rotas do Angular para servir `index.html` e encaminhe `/api/**` para o NestJS no mesmo domínio HTTPS, removendo o prefixo `/api` ao encaminhar. A hospedagem estática serve a interface. Cadastro, login e perfis dependem do acesso à API.

## Estrutura

- `src/app/account-session.ts` conecta cadastro, login e sessão à API.
- `src/app/profile-api.ts` converte os formulários para os contratos de perfis.
- `src/app/store.ts` carrega o perfil da conta e mantém o estado das demonstrações.
- `src/app/recruitment.ts` concentra tipos, registros demonstrativos e comparação de requisitos.
- `src/app/routes.ts` define as rotas dos dois tipos de conta.
- `src/app/results.*` implementa tabelas com dados, ações e paginação.
- `public/design/` reúne a composição visual das pranchas. O Angular apresenta as telas com texto, controles e tabelas HTML. Os SVGs em `public/assets/` são elementos da identidade.

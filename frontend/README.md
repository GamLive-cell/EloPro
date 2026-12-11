# EloPro · Front-end Angular

Interface de recrutamento de engenheiros eletricistas para o setor industrial. A composição desktop segue as pranchas de 1920 × 1080 do EloPro no Penpot. Em telas estreitas, os controles são reorganizados em fluxo vertical e as tabelas permitem rolagem horizontal.

## Executar

Use Node.js 24.15 ou mais recente na linha 24, ou uma das versões indicadas no manifesto do projeto.

```powershell
cd frontend
npm ci
npm start
```

Abra [http://127.0.0.1:4200](http://127.0.0.1:4200). Use `npm run build` para compilar a aplicação.

## Experimentar os fluxos

- **Engenheiro**. Selecione **Encontrar oportunidades**, preencha o cadastro, salve o perfil, filtre vagas e confirme uma candidatura.
- **Empresa**. Selecione **Encontrar profissionais**, salve o perfil empresarial e publique uma vaga. A triagem de manutenção e utilidades contém os perfis de exemplo. A vaga recém-publicada recebe candidaturas feitas pelo fluxo do engenheiro no mesmo navegador.
- Para explorar os painéis pelo login, informe um e-mail de teste e uma senha de demonstração, depois escolha a área.

Autenticação, empresas, vagas, candidaturas e EloPro Match funcionam como demonstrações locais. A recuperação de senha simula o fluxo da interface. A senha digitada fica apenas em memória na tela de autenticação. Os dados restantes ficam no armazenamento do navegador. Os percentuais iniciais são ilustrativos e os requisitos obrigatórios são exibidos separadamente.

## Cadastro de engenheiros no NestJS

No perfil do engenheiro, clique em **Dados de demonstração** e marque **Salvar o perfil pela API local**. O Angular encaminha `/api/engenheiros` para o NestJS em `http://localhost:3000/engenheiros` pelo proxy de desenvolvimento. Use seus próprios dados de teste ao ativar a integração. O primeiro salvamento usa `POST` e guarda o identificador devolvido. As edições do perfil salvo usam `PATCH`.

O proxy é uma configuração de desenvolvimento. Ao hospedar o front-end, configure a infraestrutura para encaminhar `/api/**` à API. O contrato de empresas presente no back-end ainda está em desenvolvimento. Os formulários empresariais usam persistência local.

## Estrutura

- `src/app/recruitment.ts` concentra tipos, registros demonstrativos e comparação de requisitos.
- `src/app/store.ts` mantém o estado local e integra o cadastro de engenheiros.
- `src/app/routes.ts` define as rotas dos dois perfis.
- `src/app/results.*` implementa tabelas com dados, ações e paginação.
- `public/design/` reúne a composição visual das pranchas. O Angular apresenta as telas com texto, controles e tabelas HTML. Os SVGs em `public/assets/` são elementos da identidade.

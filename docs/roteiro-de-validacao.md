# Roteiro de validação do EloPro

Use este roteiro quando uma mudança afetar a interface, a API ou a publicação. Comece no ambiente local com contas e arquivos fictícios. Para testar e-mail real, use endereços a que a equipe tenha acesso.

## Testes no repositório

Com o [ambiente local preparado](../README.md#rodar-no-computador), rode os comandos abaixo na raiz do projeto.

```powershell
npm.cmd run build --prefix frontend
npm.cmd run build --prefix backend
npm.cmd test --prefix backend -- --runInBand
npm.cmd run test:e2e --prefix backend -- --runInBand
```

A suíte de autenticação usa um banco temporário na instância local do MongoDB e simula as respostas da Brevo. O teste de saúde separado inicializa a API com a configuração do ambiente. Confira se `backend/.env.local` aponta para `127.0.0.1` antes de rodar a suíte completa. As requisições de teste usam o NestJS dentro do processo, então o servidor de desenvolvimento pode estar parado.

As verificações automatizadas estão em [`backend/test/`](../backend/test/) e [`app.controller.spec.ts`](../backend/src/app.controller.spec.ts). Para concentrar o teste em um fluxo, use o nome do cenário mostrado no respectivo [guia de módulo](documentacao-tecnica.md#referências-por-módulo).

## Conferência dos fluxos

| Fluxo | O que conferir |
| --- | --- |
| Catálogo público | A busca abre vagas disponíveis e o detalhe pode ser acessado diretamente pelo navegador. |
| Cadastro e login | As duas modalidades de conta abrem áreas diferentes. Recarregar mantém a sessão. Sair bloqueia a próxima visita à área privada. |
| Perfil | Campos obrigatórios impedem o salvamento incompleto. A cidade aceita uma sugestão. Telefone, CPF, salário, idiomas e data são preservados ao reabrir o perfil. |
| Verificação por código | Entrar e editar o perfil funciona com e-mail pendente. Tentar se candidatar exige a verificação. Código inválido recebe erro. Após confirmar o código correto, o envio fica disponível. |
| Recuperação de senha | O link abre na página correta, permite cadastrar uma nova senha uma vez e invalida as sessões antigas. |
| Foto e currículo | Confira recorte e prévia da foto. Anexe um currículo com a análise desligada e outro com a análise ativada. Salve e verifique o arquivo em outra sessão da mesma conta. |
| Vagas | A empresa dona da vaga consegue publicar, editar e encerrar. Uma conta de outra empresa recebe acesso restrito. |
| EloPro Match | Compare uma vaga atendida com outra que tenha uma pendência obrigatória. Edite um requisito e confira o novo resultado na área do profissional. |
| Candidaturas | Dois envios à mesma vaga deixam um único registro. A triagem mostra o currículo da hora do envio mesmo após trocá-lo no perfil. |
| Mensagens | A empresa inicia o chat depois da seleção para entrevista. O engenheiro recebe e responde. Uma terceira conta fica sem acesso. Após encerrar o processo, os participantes ainda leem o histórico. |

Para conferência entre contas, use dois perfis de navegador ou uma janela anônima. Isso evita trocar o cookie da sessão durante a triagem.

## Celular

1. Compare os estados do menu inferior em Visão geral, Vagas, Candidaturas ou Triagem e Perfil.
2. Deslize na área principal e confira a troca de aba. Confira também a rolagem vertical e a digitação dentro dos formulários.
3. Em Safari no iPhone, abra o perfil com a data de nascimento vazia e preenchida. Verifique se o campo cabe no painel e se o seletor de data abre normalmente.
4. Confira as setas de navegação na página inicial, no perfil e nas listas de vagas. Abra a ajuda no perfil e digite uma pergunta com o teclado visível.
5. Se a mudança afetar upload, teste o seletor de foto e currículo no aparelho.

## Depois de publicar

1. Consulte [a saúde da API](https://elopro.online/api/health). A resposta esperada é `{"status":"ok","database":"up"}`.
2. Abra [a página inicial](https://elopro.online/) e [o login](https://elopro.online/entrar), inclusive por acesso direto. Confira se o endereço com `www` leva a `https://elopro.online`.
3. Abra [o catálogo](https://elopro.online/api/vagas) e compare a lista com as vagas esperadas para o momento.
4. Para alterações em sessão ou e-mail, teste login, logout e a entrega de uma mensagem transacional com uma conta autorizada. O ping do MongoDB verifica a conexão da API. A entrega de e-mail precisa de uma conferência própria.
5. Registre no commit ou na descrição da alteração os testes executados, o resultado e qualquer ponto que dependa de validação presencial ou em outro aparelho.

# Etapa 5 · Vagas

## Fluxo da empresa

Em **Gerenciar vagas**, selecione **Publicar vaga**. Preencha título, descrição, responsabilidades, cidade, estado e modalidade. A faixa salarial é opcional. Na segunda tela, informe formação, senioridade, experiência mínima, certificações, habilidades e se a disponibilidade para mudança será considerada.

A publicação guarda a vaga no MongoDB. O nome e a descrição apresentados no catálogo vêm do perfil empresarial no momento da publicação. Quando a empresa ainda está preenchendo seu perfil, o catálogo usa o nome cadastrado na conta.

**Minhas vagas** mostra as vagas abertas e encerradas da conta. Uma empresa pode editar suas vagas abertas ou encerrá-las. O encerramento retira a vaga das buscas e mantém a página pública com a indicação de que a vaga encerrou.

## Fluxo do candidato

A página inicial e **Oportunidades** consultam o catálogo aberto da API. Os filtros da interface ajudam a buscar por cargo, empresa, localidade, modalidade e outros requisitos. O detalhe apresenta as informações publicadas, incluindo descrição, responsabilidades e faixa salarial. Para se candidatar, o engenheiro precisa entrar, preencher o perfil e verificar o e-mail. Nesta etapa, as candidaturas, a triagem e as conversas continuam no fluxo de demonstração do navegador.

## API

| Método e caminho | Acesso | Comportamento |
| --- | --- | --- |
| `GET /vagas` | Público | Lista as vagas abertas da mais recente à mais antiga. |
| `GET /vagas/:id` | Público | Consulta uma vaga publicada e o seu estado atual. |
| `GET /vagas/minhas` | Empresa | Lista as vagas vinculadas à conta autenticada. |
| `POST /vagas` | Empresa | Publica uma vaga. A repetição com o mesmo `publicacaoId` devolve o mesmo registro. |
| `PUT /vagas/:id` | Empresa titular | Atualiza uma vaga aberta. A faixa salarial pode ser removida. |
| `PATCH /vagas/:id/encerrar` | Empresa titular | Encerra a vaga. Novas chamadas mantêm a vaga encerrada. |

A API valida os dados e a ordem dos valores da faixa salarial. O identificador da empresa vem da sessão e é gravado em `vagas.contaId`. As respostas do catálogo contêm apenas dados publicados da vaga, incluindo nome e descrição da empresa.

## Testar localmente

Com o NestJS, o MongoDB e o Angular em execução, publique uma vaga com uma conta empresarial e confira a lista em outra janela. Depois edite e encerre a vaga. Os testes de integração também conferem a persistência, a autorização de edição e o bloqueio de alterações de vagas pertencentes a outra empresa.

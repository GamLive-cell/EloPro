# Perfis

Engenheiros e empresas podem editar seus perfis assim que entram na conta. A verificação do e-mail de acesso será exigida ao enviar uma candidatura. O envio real do código e a recuperação de senha entram na etapa 4.

## Fluxo no Angular

1. Abra [o EloPro local](http://127.0.0.1:4200) com a API e o MongoDB em execução.
2. Crie uma conta de engenheiro ou empresa. O EloPro abre o formulário do tipo cadastrado.
3. Complete os campos obrigatórios e salve. O Angular consulta o perfil da conta ao voltar à página ou ao abrir o site em outro navegador.
4. Para trocar de conta, use **Sair** na Visão geral e entre com o e-mail de acesso e a senha.

O nome do cadastro e o e-mail de acesso preenchem os campos iniciais de contato do engenheiro. As outras informações são preenchidas no perfil. O e-mail de contato pode ser editado sem alterar o e-mail de acesso. A análise opcional do currículo pode sugerir valores para o formulário. A sugestão só é gravada no perfil depois de confirmada e salva. Foto e arquivo do currículo ficam no navegador atual, vinculados ao identificador da conta. O armazenamento de arquivos no servidor está previsto para a etapa 6.

## Rotas

| Método e rota | Resultado |
| --- | --- |
| `GET /engenheiros/me` | `200` com `{ "perfil": null }` antes do primeiro preenchimento ou `{ "perfil": {...} }` com os dados da conta. |
| `PUT /engenheiros/me` | Cria ou atualiza o perfil de engenheiro e responde `200` com o documento salvo. |
| `GET /empresas/me` | `200` com `{ "perfil": null }` ou com o perfil da empresa no mesmo formato. |
| `PUT /empresas/me` | Cria ou atualiza o perfil empresarial e responde `200` com o documento salvo. |

Os caminhos acima são da API NestJS. O Angular usa os mesmos caminhos com o prefixo `/api`. Todas as rotas aceitam apenas a sessão do tipo correspondente. A API retorna `401` quando a sessão é inválida, `403` para o tipo de conta incorreto e `400` para um formulário inválido. Os dados pessoais são devolvidos somente no perfil do próprio engenheiro. A verificação no navegador usada pela candidatura de demonstração não modifica a conta no MongoDB.

### Engenheiro

O formulário envia nome, e-mail de contato, formação, senioridade, cidade, UF, jornada, habilidades, idiomas com nível e dados pessoais. A experiência industrial em meses e a disponibilidade de mudança também são gravados. As certificações, o CREA, a pretensão salarial e os dados opcionais podem ser alterados ou removidos.

Os dados pessoais obrigatórios incluem telefone, CPF, nascimento, nacionalidade, estado civil e sexo. Redes sociais, links, identidade de gênero, orientação sexual e cor ou raça são opcionais. As candidaturas de demonstração usam um resumo profissional e excluem o conjunto de dados pessoais do perfil.

### Empresa

O perfil guarda razão social, nome fantasia, CNPJ com 14 dígitos, e-mail corporativo, cidade, UF, segmento e descrição. O e-mail corporativo pode ser diferente do endereço usado para entrar.

## Persistência

O MongoDB guarda os perfis nas coleções `engenheiros` e `empresas`. O vínculo `contaId` é preenchido pela API com o identificador da sessão e tem um índice único por coleção. Cada novo salvamento atualiza o mesmo documento. Os documentos de engenheiro já vinculados na etapa 2 são carregados com os campos profissionais existentes, e o formulário pede os campos que faltam. O sistema mantém sem vínculo os registros históricos que nunca tiveram `contaId`. Se um documento sem vínculo já ocupar o e-mail da conta, a API responde `409` e preserva o documento. Os perfis da antiga demonstração também não são associados automaticamente a contas reais.

## Testes

Use `npm.cmd run test:e2e -- --runInBand` na pasta `backend` com o MongoDB local em execução. Os cenários usam um banco temporário para verificar login, permissões, criação, edição e leitura dos perfis.

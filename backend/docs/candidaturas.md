# Candidaturas

## Enviar e acompanhar

1. Entre como engenheiro, preencha o perfil profissional e abra uma vaga.
2. Selecione **Candidatar-me** e confira os dados compartilhados. O currículo é opcional. Se já estiver salvo no perfil, a versão atual segue junto com a candidatura.
3. Clique em **Confirmar envio**. Se o e-mail estiver pendente, confirme o código e volte à vaga para concluir o envio.
4. Abra **Minhas candidaturas** para ver a vaga, a data e a situação. O histórico carrega os dados da conta ao entrar em outro dispositivo.

## Fazer a triagem

1. Entre com a conta da empresa que publicou a vaga e abra **Vagas → Triagem**.
2. Use os filtros para localizar os candidatos e comparar a compatibilidade técnica e as pendências obrigatórias.
3. Abra **Ver perfil** para consultar os dados que o profissional enviou, incluindo o currículo caso tenha anexado um.
4. Use **Alterar status** ou **Selecionar para entrevista**. As situações disponíveis são **Enviada**, **Em análise**, **Selecionada para entrevista** e **Processo encerrado**. O profissional vê a situação atual ao abrir o histórico novamente.

Encerrar a vaga impede novas candidaturas e mantém as recebidas acessíveis para triagem. A empresa pode iniciar uma conversa após selecionar o profissional para entrevista. [Mensagens](mensagens.md).

## Rotas e permissões

| Método e rota | Acesso e resposta |
| --- | --- |
| `GET /candidaturas` | Engenheiro recebe as próprias candidaturas. Empresa recebe as candidaturas das vagas que publicou. |
| `POST /candidaturas/vagas/:id` | Engenheiro com e-mail verificado e perfil preenchido envia para uma vaga aberta. |
| `PATCH /candidaturas/:id/status` | Empresa dona da vaga atualiza a situação da candidatura. |
| `GET /candidaturas/:id/curriculo` | Engenheiro que enviou ou empresa que recebeu baixa a versão anexada no envio. |

O Angular chama as mesmas rotas com o prefixo `/api`. No envio, o corpo contém `contaId` igual ao identificador retornado no login. A API confere esse valor com a sessão para detectar troca de conta entre abas. A vaga e o perfil são lidos no servidor. O resultado indica `criada: true` na primeira gravação e `criada: false` ao reenviar para a mesma vaga.

O servidor retorna `403` quando a verificação de e-mail está pendente e `409` para perfil incompleto ou vaga encerrada. A alteração de status recebe `statusAnterior` e `status`. Se outra sessão já aplicou o status desejado, a API devolve o registro atual. Se aplicou outro status, a API devolve `409` e o Angular atualiza a lista para que a empresa possa revisar.

## Persistência dos dados

O MongoDB guarda as candidaturas na coleção `candidaturas`. O índice único de candidato e vaga evita duplicidade mesmo em envios simultâneos. Cada candidatura conserva os dados da vaga, o resumo profissional e o EloPro Match da hora do envio. O histórico do candidato continua disponível mesmo depois que a vaga sai do catálogo. [Índices únicos do MongoDB](https://www.mongodb.com/docs/manual/core/index-unique/).

CPF, nascimento, telefone, e-mail de acesso, foto e as respostas pessoais opcionais ficam no perfil privado. O currículo que a pessoa escolheu anexar pode conter dados adicionais. O servidor cria uma cópia em GridFS vinculada à candidatura, que continua acessível aos participantes mesmo se a pessoa trocar ou remover a versão atual do perfil. [GridFS no MongoDB](https://www.mongodb.com/docs/drivers/node/current/crud/gridfs/).

O histórico da demonstração fica identificado como **Registro local** para o titular no navegador onde foi criado. Para tornar uma candidatura anterior disponível à empresa, o engenheiro pode confirmar um novo envio enquanto a vaga estiver aberta.

## Teste

Com o MongoDB local ativo, execute `npm.cmd run test:e2e -- --runInBand -t "persiste candidaturas únicas"` na pasta `backend`. O cenário verifica bloqueios, dois envios simultâneos, envio com e sem currículo, preservação do anexo, acesso entre contas, mudança de status e novas tentativas após o encerramento.

# Mensagens

## Conversar pelo EloPro

1. Entre como empresa, abra a triagem de uma vaga sua e selecione o profissional para entrevista.
2. No perfil do candidato, clique em **Enviar mensagem** para iniciar a conversa.
3. Com a conta do engenheiro, abra **Minhas candidaturas** e selecione **Mensagens** na vaga para ler e responder.

A conversa pertence à candidatura. A empresa inicia o contato e, com a candidatura selecionada para entrevista, o engenheiro pode responder. O chat busca novas mensagens automaticamente enquanto está aberto. Se o status mudar, os participantes podem consultar o histórico. Quando o processo é encerrado, a conversa fica somente para leitura.

As mensagens ficam na coleção `mensagens_candidatura` do MongoDB e são carregadas ao entrar em outro dispositivo. Cada texto pode ter até 2.000 caracteres. Para consultar mensagens antigas, use **Carregar mensagens anteriores**. Conversas guardadas pela antiga demonstração podem ser consultadas em **Histórico salvo neste navegador**.

## API

| Método e rota | Resultado |
| --- | --- |
| `GET /candidaturas/:id/mensagens` | Devolve a situação da candidatura, a permissão de envio e até 50 mensagens, das mais antigas para as mais recentes na página. |
| `POST /candidaturas/:id/mensagens` | Grava uma mensagem de um participante quando o status permite. |

Use o identificador da candidatura e a sessão da empresa dona da vaga ou do engenheiro que enviou a candidatura. A leitura permite `antesDe` como cursor opcional. Passe o campo `antesDe` da resposta para obter a página anterior. O Angular usa o prefixo `/api`.

O envio recebe `contaId`, `envioId` e `texto`. A API confere a conta com a sessão e determina o remetente. Um reenvio com o mesmo identificador, remetente e texto devolve a mensagem já registrada. Um índice único impede duas gravações da mesma tentativa. [Documentação do MongoDB sobre índices únicos](https://www.mongodb.com/docs/manual/core/index-unique/).

A API responde `404` a quem não participa da candidatura e `409` quando o envio está indisponível. Ao abrir o chat, o Angular consulta novamente a API a cada quatro segundos para acompanhar mensagens e mudanças de status.

## Teste

Com o MongoDB local ativo, rode `npm.cmd run test:e2e -- --runInBand -t "libera mensagens"` na pasta `backend`. O cenário verifica acesso entre contas, seleção para entrevista, primeira mensagem da empresa, resposta do engenheiro, reenvio sem duplicidade, paginação e histórico após o encerramento.

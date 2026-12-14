# Verificação de e-mail

O engenheiro pode entrar e editar o perfil com a verificação pendente. O aviso acompanha a rolagem no perfil profissional. Ao confirmar uma candidatura, o EloPro abre a verificação se o endereço ainda estiver pendente. O código é enviado quando o engenheiro seleciona **Enviar código**.

O destinatário é o e-mail usado para entrar. O endereço de contato editável no perfil tem outra finalidade. Ao confirmar o código, o servidor atualiza `emailVerificado` na conta do MongoDB. A confirmação permanece válida ao sair, recarregar ou entrar em outro dispositivo. Ao voltar para uma candidatura, o engenheiro confirma o envio no formulário da vaga.

O EloPro envia o código e confirma o sucesso em dois e-mails com a logo oficial. Ambas têm versões em HTML e em texto simples. A confirmação é enviada apenas quando a conta passa de pendente para verificada. Se o Brevo recusar essa mensagem, a conta continua verificada e o back-end registra a falha de envio.

## Configurar o Brevo

1. Crie uma conta no [Brevo](https://app.brevo.com/account/register) e escolha o plano gratuito. Ele permite até 300 envios por dia. [Limites do plano gratuito](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan)
2. Para testar sem comprar domínio, use uma caixa de e-mail exclusiva do projeto, como `elopro.verificacao@gmail.com`, se o endereço estiver disponível. Na Brevo, abra **Settings → Senders, Domains, IPs → Senders → Add a sender**. Informe **EloPro**, o e-mail da caixa, e digite na Brevo o código de confirmação do remetente. Com domínio público, o provedor pode mostrar um endereço `@brevosend.com` como remetente da mensagem. [Criar Gmail](https://support.google.com/mail/answer/56256?hl=pt-br) · [Cadastrar remetente](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email) · [Remetentes de domínio público](https://help.brevo.com/hc/en-us/articles/16045394674066-Troubleshooting-Domain-authentication)
3. Em **Settings → SMTP & API → API Keys & MCP**, use **Generate API key**. Chame a chave de **EloPro — verificação**, selecione **Restricted** e conceda **All** somente em **Transactional email**. Copie o valor da chave padrão para o arquivo local na hora da criação. [Página de chaves](https://app.brevo.com/settings/keys/api) · [Permissões de chaves](https://help.brevo.com/hc/en-us/articles/40158285046930-About-API-key-permissions)

No ambiente local, defina estas variáveis em `backend/.env.local`. O arquivo está no `.gitignore`. Em hospedagem, defina as mesmas variáveis nas configurações do processo do NestJS.

| Variável | Valor |
| --- | --- |
| `BREVO_API_KEY` | Chave padrão copiada da Brevo. |
| `BREVO_SENDER_EMAIL` | Endereço confirmado na lista de remetentes. |
| `EMAIL_VERIFICATION_SECRET` | Segredo do EloPro com 32 bytes em hexadecimal. Use o valor gerado na configuração local ou gere outro para a hospedagem. |

Para gerar o segredo em um novo ambiente, rode `node -p "require('node:crypto').randomBytes(32).toString('hex')"` num terminal privado. Guarde o resultado somente nas variáveis do back-end.

Reinicie o NestJS depois de salvar. Entre com uma conta de teste cujo e-mail você possa abrir, acesse o perfil, clique em **Verificar e-mail** e depois em **Enviar código**. Confirme o código recebido. Se o provedor mostrar que o envio transacional está desativado, solicite a ativação pelo suporte da Brevo. [Ativação do envio transacional](https://help.brevo.com/hc/en-us/articles/115000188150-Troubleshooting-Issues-with-Brevo-SMTP)

## API

As rotas usam o cookie da sessão de engenheiro. No Angular, os caminhos começam com `/api`.

| Método e rota | Resultado |
| --- | --- |
| `POST /auth/email/codigo` | Solicita o envio ao endereço da conta. Responde com o estado da verificação e, em caso de um novo envio, com a validade em minutos e o intervalo para reenviar. |
| `POST /auth/email/confirmar` | Recebe `{ "codigo": "123456" }` e atualiza a conta se o código estiver válido. |
| `GET /auth/me` | Devolve o estado atual em `emailVerificado`. |

O código tem seis dígitos, vale por dez minutos e aceita até cinco tentativas. Só um código por conta fica ativo de cada vez. Há um intervalo de um minuto entre envios por conta e limites adicionais por IP na API. O MongoDB guarda um resumo HMAC e os metadados no documento da conta. A confirmação altera o estado da conta e remove o desafio na mesma operação. Se o provedor falhar, o servidor invalida o código daquele envio e devolve `503`.

Os testes de integração usam o MongoDB local e simulam a resposta da Brevo. A entrega na caixa de entrada depende da chave, do remetente e da ativação no provedor. O servidor confere a verificação ao gravar a candidatura. O mesmo remetente é usado na recuperação de senha. [Candidaturas](candidaturas.md), [recuperação de senha](recuperacao-de-senha.md).

# Recuperação de senha

A recuperação está disponível para engenheiros e empresas. Na tela de login, selecione **Esqueci minha senha** e informe o e-mail usado para entrar. O EloPro mostra a mesma confirmação de solicitação para qualquer endereço válido. Quando a conta existe, o Brevo envia um link por e-mail.

No link, escolha uma senha de 8 a 128 caracteres e confirme a digitação. O link vale por 30 minutos e pode ser usado uma vez. Ao concluir, entre com a nova senha. As sessões abertas da conta são encerradas e os outros links de recuperação são invalidados. O estado da verificação de e-mail segue o [fluxo por código](verificacao-de-email.md).

## Configuração

O fluxo usa o mesmo remetente e a mesma chave do Brevo configurados para a [verificação](verificacao-de-email.md#configurar-o-brevo). Defina `APP_PUBLIC_ORIGIN` no back-end com a origem do Angular. Em desenvolvimento, o padrão é `http://127.0.0.1:4200`. Em produção, informe o endereço público HTTPS da interface.

## API

| Rota | Dados | Resposta |
| --- | --- | --- |
| `POST /auth/senha/recuperar` | `email` | `202` sem informação sobre a existência da conta. |
| `POST /auth/senha/redefinir` | `token`, `senha` | `204` ao salvar ou `400` para link inválido, vencido ou usado. |

A solicitação tem limite por IP e um intervalo de um minuto entre envios para a mesma conta. O MongoDB guarda o hash do token em `tokens_email`, com índice TTL para limpeza dos registros vencidos. O token do link fica no fragmento da URL. A senha é armazenada com o mesmo hash scrypt usado no cadastro. Cada troca avança a versão da senha e torna inválidas as sessões anteriores, inclusive um login iniciado com a senha antiga enquanto a troca estava em andamento.

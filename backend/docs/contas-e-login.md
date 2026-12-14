# Contas e login

A conta guarda nome, e-mail, tipo e estado da verificação. Cada endereço de e-mail identifica uma única conta. O tipo, `engenheiro` ou `empresa`, é definido no cadastro e usado pela API para decidir o que a conta pode acessar.

## Rotas

| Método e rota         | Envio                            | Resultado                                                 |
| --------------------- | -------------------------------- | --------------------------------------------------------- |
| `POST /auth/cadastro` | `nome`, `email`, `senha`, `tipo` | `201` e os dados da conta.                                |
| `POST /auth/login`    | `email`, `senha`                 | `200`, os dados da conta e o cookie da sessão.            |
| `GET /auth/me`        | Cookie da sessão                 | `200` e os dados da conta autenticada.                    |
| `POST /auth/logout`   | Cookie da sessão                 | `204`. A sessão é removida do banco e o cookie é apagado. |

Os dados devolvidos são `id`, `nome`, `email`, `tipo` e `emailVerificado`. A conta é criada com `emailVerificado` igual a `false`. A [confirmação por código](verificacao-de-email.md) é exigida ao enviar candidaturas. O [fluxo de recuperação](recuperacao-de-senha.md) envia um link por e-mail e encerra as sessões anteriores após a troca.

O cadastro recebe uma senha de 8 a 128 caracteres. E-mails duplicados retornam `409`, e campos inválidos ou inesperados retornam `400`. O login responde `401` com a mesma mensagem para e-mail desconhecido e senha incorreta. O limite por endereço IP é de cinco cadastros e dez tentativas de login por minuto. Ao ultrapassá-lo, a API responde `429`.

## Como a sessão funciona

1. O cadastro normaliza o e-mail e salva um hash da senha com `scrypt` na coleção `contas`.
2. O login valida a senha e gera um token aleatório. O navegador recebe o token em um cookie `HttpOnly` com `SameSite=Lax`. A coleção `sessoes` guarda o hash do token.
3. A API usa a sessão para carregar a conta a cada chamada protegida. A sessão dura até sete dias e expira após um dia de inatividade. O índice TTL do MongoDB limpa os registros expirados.
4. O logout revoga a sessão imediatamente. Em produção, execute a API com `NODE_ENV=production` para usar o cookie seguro sobre HTTPS.

## Permissões

As rotas `/engenheiros` exigem conta de engenheiro e consultam apenas perfis vinculados ao identificador dessa conta. O e-mail usado para entrar permanece na conta. O e-mail de contato é editado no [perfil](perfis.md). Os perfis antigos sem vínculo permanecem no banco.

As rotas de `/empresas` exigem conta empresarial e também limitam o acesso ao perfil da própria conta. Uma chamada protegida sem sessão válida recebe `401`. Uma conta do tipo errado recebe `403`. Um perfil fora da conta autenticada recebe `404`.

## Testar com o MongoDB local

Com o [back-end rodando](../README.md#rodar-localmente), abra outro PowerShell e use um endereço de teste ainda livre.

```powershell
$apiEloPro = 'http://127.0.0.1:3000'
$emailTesteEloPro = 'engenheiro.teste@example.com'
$senhaTesteEloPro = Read-Host -MaskInput 'Digite uma senha de teste com pelo menos 8 caracteres'

$cadastroEloPro = @{
    nome = 'Pessoa de Teste'
    email = $emailTesteEloPro
    senha = $senhaTesteEloPro
    tipo = 'engenheiro'
} | ConvertTo-Json
Invoke-RestMethod "$apiEloPro/auth/cadastro" -Method Post -ContentType 'application/json' -Body $cadastroEloPro

$credenciaisEloPro = @{ email = $emailTesteEloPro; senha = $senhaTesteEloPro } | ConvertTo-Json
Invoke-RestMethod "$apiEloPro/auth/login" -Method Post -ContentType 'application/json' -Body $credenciaisEloPro -SessionVariable sessaoEloPro
Invoke-RestMethod "$apiEloPro/auth/me" -WebSession $sessaoEloPro
Invoke-WebRequest "$apiEloPro/auth/logout" -Method Post -WebSession $sessaoEloPro | Select-Object StatusCode
```

Para testar uma empresa, use `tipo = 'empresa'` e outro e-mail. No Angular, o cadastro cria a conta e inicia uma sessão. No login, a API devolve o tipo de conta e o Angular abre a área correspondente. O navegador continua a sessão depois de recarregar a página. Use **Sair** na Visão geral para encerrá-la.

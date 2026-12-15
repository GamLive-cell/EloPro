# Integração e publicação do EloPro

A produção do EloPro está em [elopro.online](https://elopro.online/). O hPanel roda um aplicativo Node.js que serve as páginas do Angular e atende a API NestJS em `/api`. O MongoDB Atlas guarda os dados e a Brevo envia os e-mails transacionais.

O repositório no GitHub guarda o código e a documentação. A publicação atual na Hostinger recebe um **ZIP do build integrado**. Depois de enviar alterações ao GitHub, gere o ZIP da versão que vai ao ar e reimplante pelo hPanel. [Reimplantação de aplicativos Node.js na Hostinger](https://www.hostinger.com/support/how-to-redeploy-a-node-js-application/)

## Preparar o pacote

Use Node.js 24.15 ou superior na linha 24. Na raiz do repositório, rode o build integrado. Ele instala as dependências travadas, compila Angular e NestJS e prepara `dist/elopro`.

```powershell
npm.cmd run build:hostinger
```

Para montar o ZIP com a mesma estrutura da publicação atual, rode no PowerShell, ainda na raiz do repositório.

```powershell
$versao = git rev-parse --short HEAD
$pasta = Join-Path ([IO.Path]::GetTempPath()) ('elopro-publicacao-' + $versao + '-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
$raizNoZip = Join-Path $pasta 'frontend'
New-Item -ItemType Directory -Path $raizNoZip -Force | Out-Null
foreach ($item in @('server.js', 'package.json', 'package-lock.json', 'api', 'web')) {
  Copy-Item -LiteralPath (Join-Path 'dist/elopro' $item) -Destination $raizNoZip -Recurse -ErrorAction Stop
}
$zip = Join-Path $pasta ('elopro-producao-' + $versao + '.zip')
tar.exe -a -cf $zip -C $pasta frontend
if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar o pacote de publicação.' }
Get-Item -LiteralPath $zip
```

A pasta `frontend` dentro do ZIP representa o pacote de produção inteiro. Ela contém `api/` e `web/`, além dos manifestos e de `server.js`. O painel instala as dependências com npm. Os arquivos `.env`, as credenciais, os dados de teste e uma cópia de `node_modules` ficam fora do ZIP.

Para conferir o build integrado no computador, defina as variáveis locais no terminal da raiz antes de rodar `npm.cmd start`. Nesse modo, o Angular e a API ficam na mesma porta. Use a origem local abaixo para que o cookie e os links reconheçam esse endereço.

```powershell
$env:NODE_ENV = 'development'
$env:MONGODB_URI = 'mongodb://127.0.0.1:27017'
$env:MONGODB_DB = 'elopro'
$env:APP_PUBLIC_ORIGIN = 'http://127.0.0.1:3000'
$env:PORT = '3000'
npm.cmd start
```

## Reimplantar pela Hostinger

1. No hPanel, abra **Sites** e selecione **elopro.online**.
2. Em **Implantações**, clique em **Reimplantar** e escolha **Carregar novos arquivos**.
3. Selecione o ZIP, confira as configurações e clique em **Salvar e reimplantar**.
4. Confirme que o arquivo correspondente ao commit aparece como implantação atual e execute a conferência no endereço público.

| Campo | Valor da publicação atual |
| --- | --- |
| Tipo de aplicativo | Node.js |
| Configuração predefinida | Other / Outro |
| Versão do Node.js | 24.x |
| Diretório raiz | `frontend` |
| Gerenciador de pacotes | npm |
| Comando de build | Nenhum. O Angular e o NestJS já estão compilados no ZIP. |
| Diretório de saída | `.` |
| Arquivo de entrada | `server.js` |

O servidor usa a porta fornecida pela plataforma. O domínio principal é `https://elopro.online`, com redirecionamento do endereço `www`. Mantenha `APP_PUBLIC_ORIGIN` alinhada com a origem HTTPS que o usuário abre. Ela também é usada nos links de recuperação de senha.

## Variáveis de produção

Configure as variáveis no hPanel do aplicativo. Use o banco Atlas, o remetente transacional e os segredos de produção já aprovados pela equipe. [Variáveis de ambiente na Hostinger](https://www.hostinger.com/support/how-to-edit-or-add-environment-variables-after-deployment/)

| Variável | Uso |
| --- | --- |
| `NODE_ENV` | `production`. Ativa a configuração de sessão de produção. |
| `APP_PUBLIC_ORIGIN` | `https://elopro.online`. Inclui o protocolo e o domínio. |
| `MONGODB_URI` | Conexão autenticada com o MongoDB Atlas. |
| `MONGODB_DB` | `elopro`. |
| `BREVO_API_KEY` | Chave privada de e-mail transacional do projeto. |
| `BREVO_SENDER_EMAIL` | Remetente confirmado na Brevo. |
| `EMAIL_VERIFICATION_SECRET` | Segredo usado para validar os códigos de e-mail. Para um ambiente novo, gere 32 bytes em hexadecimal. |
| `TRUST_PROXY` | Ajuste opcional para redes de proxy confiáveis. O padrão do aplicativo é `loopback`. |

Guarde as credenciais no local privado acordado pela equipe. Em uma reimplantação de rotina, mantenha os valores configurados. Antes de trocar a credencial do Atlas, confira qual origem de rede o aplicativo usa. O usuário da aplicação precisa ler e gravar no banco `elopro` e o IP de saída da hospedagem precisa estar autorizado. [Lista de IPs no MongoDB Atlas](https://www.mongodb.com/docs/atlas/security/ip-access-list/) · [Usuários e permissões no Atlas](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/)

## Conferir a publicação

1. Abra [elopro.online](https://elopro.online/) e recarregue [a página de login](https://elopro.online/entrar).
2. Consulte [a saúde da API](https://elopro.online/api/health). O estado saudável devolve `{"status":"ok","database":"up"}`.
3. Confira [o catálogo público](https://elopro.online/api/vagas) e, se a mudança envolver arquivos, teste o download em uma conta autorizada.
4. Antes de concluir mudanças nas integrações, confira um login e o recebimento de um e-mail com uma conta de teste autorizada.
5. Abra o site em um celular para confirmar navegação, formulários e o trecho alterado. Consulte o [roteiro de validação](../../docs/roteiro-de-validacao.md) para os demais fluxos.

## Voltar à versão anterior

Se a implantação falhar, abra os registros de construção e de execução para identificar a causa. Se a aplicação estiver indisponível, selecione uma implantação funcional em **Implantações** e use a opção de reversão. Confirme o site e a saúde da API depois da troca. [Reversão na Hostinger](https://www.hostinger.com/support/how-to-redeploy-a-node-js-application/)

A reversão troca os arquivos e a versão executada. Os dados gravados no Atlas desde aquela publicação continuam no banco. Mudanças de dados ou correções de configuração precisam da sua própria conferência.

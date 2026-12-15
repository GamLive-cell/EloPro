# Documentação técnica do EloPro

O EloPro organiza o recrutamento de engenheiros eletricistas para a indústria. O catálogo ajuda o profissional a localizar vagas e entender os requisitos. A área da empresa reúne a publicação das vagas, a triagem das candidaturas e as conversas com os selecionados para entrevista.

A produção fica em [elopro.online](https://elopro.online/). O código está no repositório [GamLive-cell/EloPro](https://github.com/GamLive-cell/EloPro). Para começar pelo uso da plataforma, veja o [guia de uso](guia-de-uso.md).

## Índice

1. [O que está disponível](#o-que-está-disponível)
2. [Arquitetura](#arquitetura)
3. [Conta, perfil e arquivos](#conta-perfil-e-arquivos)
4. [Vagas e EloPro Match](#vagas-e-elopro-match)
5. [Candidatura, triagem e conversa](#candidatura-triagem-e-conversa)
6. [MongoDB](#mongodb)
7. [Rotas da API](#rotas-da-api)
8. [Ambientes e publicação](#ambientes-e-publicação)
9. [Validação e diagnóstico](#validação-e-diagnóstico)
10. [Referências por módulo](#referências-por-módulo)

## O que está disponível

| Área | Acesso | Funções |
| --- | --- | --- |
| Página inicial e catálogo | Público | Pesquisar vagas, consultar anúncios e abrir as perguntas frequentes |
| Área do engenheiro | Conta de engenheiro | Completar o perfil, salvar foto e currículo, consultar o Match e acompanhar candidaturas |
| Área da empresa | Conta empresarial | Manter o perfil da empresa, publicar vagas, conduzir a triagem e iniciar conversas |
| Ajuda do EloPro | Dentro do site | Responder dúvidas recorrentes e indicar páginas da plataforma |

A jornada do profissional passa por catálogo, perfil e candidatura. A jornada da empresa parte do anúncio e segue pela triagem. Os dois lados se encontram na candidatura. É nesse registro que ficam a situação do processo, os dados do envio e a conversa.

## Arquitetura

A aplicação tem uma interface **Angular 22**, uma API **NestJS 12** e um banco **MongoDB**, acessado pela API com Mongoose. O ambiente de produção usa o MongoDB Atlas. A Brevo entrega mensagens transacionais, como o código de verificação e o link de nova senha. O front-end trata os dados dos formulários e a navegação. O servidor aplica as regras que decidem quem pode ler ou gravar cada registro.

```mermaid
flowchart LR
    U["Navegador"] -->|HTTPS| H["Hostinger · Node.js"]
    H -->|Páginas e arquivos| W["Angular"]
    H -->|/api| A["NestJS"]
    A --> M["MongoDB Atlas e GridFS"]
    A --> B["Brevo"]
    B --> E["Caixa de e-mail"]
```

### Da página até a API

Em produção, `server.js` inicia o NestJS com o pacote da interface. Os arquivos CSS, JavaScript e imagens são servidos no mesmo domínio. URLs de páginas como `/engenheiro/perfil` recebem o HTML do Angular para que o roteador possa abri-las mesmo após recarregar. Os caminhos que começam com `/api` chegam aos controladores do servidor.

No desenvolvimento, o Angular roda em `127.0.0.1:4200` e o NestJS na porta 3000. O proxy encaminha `/api/...` e retira o prefixo antes de enviar a requisição. Por isso a mesma chamada de saúde é `GET /health` no acesso direto ao NestJS e `GET /api/health` pelo Angular ou pelo domínio publicado. [Proxy do Angular](../frontend/proxy.conf.json) · [Inicialização do servidor](../backend/src/main.ts)

### Onde cada parte do código fica

| Caminho | Responsabilidade |
| --- | --- |
| [`frontend/src/app/routes.ts`](../frontend/src/app/routes.ts) | Endereços das páginas e verificação de entrada de acordo com o tipo de conta |
| [`frontend/src/app/account-session.ts`](../frontend/src/app/account-session.ts) | Cadastro, login, logout e leitura da conta ativa |
| [`frontend/public/design/`](../frontend/public/design/) | Referências de composição das telas derivadas do Penpot |
| [`frontend/src/app/scene-page.ts`](../frontend/src/app/scene-page.ts) | Formulários, perfis e ações das cenas de recrutamento |
| [`frontend/src/app/profile-api.ts`](../frontend/src/app/profile-api.ts), [`jobs-api.ts`](../frontend/src/app/jobs-api.ts) e [`applications-api.ts`](../frontend/src/app/applications-api.ts) | Comunicação com a API de perfis, vagas e candidaturas |
| [`backend/src/auth/`](../backend/src/auth/) | Contas, sessões, verificação de e-mail e recuperação de senha |
| [`backend/src/engenheiros/`](../backend/src/engenheiros/) e [`backend/src/empresas/`](../backend/src/empresas/) | Perfis, validações e arquivos privados |
| [`backend/src/vagas/`](../backend/src/vagas/) e [`backend/src/candidaturas/`](../backend/src/candidaturas/) | Anúncios, compatibilidade técnica, triagem e conversas |
| [`scripts/preparar-publicacao.cjs`](../scripts/preparar-publicacao.cjs) e [`server.js`](../server.js) | Estrutura do pacote integrado e inicialização em produção |

### Interface no computador e no celular

O Penpot foi a referência visual do front-end. A composição desktop aproveita as áreas laterais e as tabelas. Em telas estreitas, formulários e cartões seguem o fluxo vertical. A barra inferior mantém as opções da área atual, e um gesto horizontal pode trocar de aba sem interferir na digitação e nos controles que têm rolagem própria.

Os ícones de ação usam SVG para manter a forma e a cor nos navegadores. No campo de nascimento, o espaçamento fica no contorno do formulário para que o seletor de data nativo caiba no painel do iPhone. A ajuda em formato de chat funciona dentro do Angular. Ela procura correspondências entre a pergunta e os tópicos do EloPro, usando conteúdo registrado em `help-topics.ts`. [Menu móvel](../frontend/src/app/mobile-navigation.ts) · [Gestos de navegação](../frontend/src/app/mobile-tab-swipe.ts) · [Ajuda](../frontend/src/app/help-topics.ts)

## Conta, perfil e arquivos

### Conta e sessão

No cadastro, a pessoa escolhe o tipo `engenheiro` ou `empresa`. O e-mail identifica uma conta única, e a senha é guardada como hash. A API devolve os dados básicos da conta. O login estabelece uma sessão por cookie, e cada rota privada consulta a sessão e a política de acesso antes de executar a ação. Em produção, o cookie usa HTTPS, com validade máxima de sete dias e expiração por inatividade após um dia.

As duas contas podem acessar seus perfis depois do login. Para o engenheiro com e-mail pendente, o aviso aparece na área de perfil. A API exige confirmação ao enviar uma candidatura. O código tem seis dígitos, vale por dez minutos e pode ser solicitado novamente após o intervalo de um minuto. Ao confirmar, o estado da conta é atualizado e o EloPro envia uma mensagem de confirmação. [Contas e login](../backend/docs/contas-e-login.md) · [Verificação de e-mail](../backend/docs/verificacao-de-email.md)

A recuperação de senha começa em **Esqueci minha senha** e vale para os dois tipos de conta. A página recebe a mesma confirmação para endereços cadastrados e desconhecidos. Quando a conta existe, a Brevo envia um link de uso único com validade de 30 minutos. Depois da troca, as sessões anteriores deixam de servir para acessar a conta. [Recuperação de senha](../backend/docs/recuperacao-de-senha.md)

### O que fica no perfil

O perfil de engenheiro é vinculado à conta. Ele guarda a formação, senioridade, jornada, experiência em meses, habilidades, certificações, idiomas e níveis, cidade, UF e disponibilidade de mudança. O formulário sugere cidades com base na lista de municípios distribuída com o Angular. Também apresenta ajuda para o registro no CREA e formata telefone e salário durante a digitação.

O CPF passa pelas regras de formato e dígitos verificadores no formulário e no servidor. Uma consulta à Receita seria uma integração separada. Telefone, CPF, nascimento, nacionalidade, estado civil e sexo fazem parte do formulário obrigatório. Redes sociais, identidade de gênero, orientação sexual e cor ou raça são opcionais. O e-mail de contato pode ser diferente do e-mail usado para entrar.

O perfil empresarial contém dados como razão social, nome fantasia, CNPJ, e-mail corporativo, segmento, cidade e UF. A API preenche o vínculo com o identificador da sessão, tanto para engenheiros quanto para empresas. [Perfis](../backend/docs/perfis.md)

### Foto, currículo e sugestões

A foto pode ser reposicionada e ampliada, com prévia circular antes de confirmar. O Angular envia o recorte junto das alterações do perfil. O arquivo de currículo também é enviado no salvamento. A foto de origem pode ter até 10 MB e, após recortada, o servidor aceita o arquivo de perfil até 2 MB. O currículo aceita até 50 MB, com tipos conferidos no servidor conforme o conteúdo.

A análise do currículo é opcional e começa só quando o usuário marca a opção. O navegador tenta extrair texto do documento e, em formatos compatíveis, usa leitura de imagem quando necessário. O código apresenta sugestões ao usuário, que escolhe o que aplicar. O PDF.js e o Tesseract fazem parte desse processamento no cliente. O currículo pode ser salvo mesmo se a extração não retornar sugestões.

Os binários são armazenados no GridFS. O documento do perfil guarda as referências atuais. Quando o currículo segue em uma candidatura, o servidor cria uma cópia associada ao envio. Trocar o arquivo no perfil depois disso preserva a versão entregue à empresa. [Currículos e fotos](../backend/docs/curriculos-e-fotos.md)

## Vagas e EloPro Match

### Publicação das vagas

A empresa preenche a oportunidade, define os requisitos e publica. O catálogo público lista as vagas abertas, com os dados do anúncio que podem ser exibidos ao visitante. Só a empresa titular pode alterar ou encerrar sua vaga. Encerrar muda a disponibilidade para novas candidaturas e conserva o histórico de quem já se inscreveu. [Vagas](../backend/docs/vagas.md)

### Como o Match é calculado

O servidor compara o perfil salvo com os requisitos da vaga. Cada item técnico considerado vale uma unidade. Formação, senioridade e experiência industrial entram conforme o que a vaga exige. Certificações obrigatórias e habilidades desejáveis contam por item distinto. Se a vaga não exigir meses de experiência, esse critério fica fora da conta.

Por exemplo, **6 de 7 critérios atendidos resultam em 85% técnico**, após arredondar para baixo. Uma pendência obrigatória continua visível mesmo com percentual alto. A lista do engenheiro com perfil técnico suficiente prioriza o percentual, as vagas com menos pendências em caso de empate e, depois, as mais recentes.

Pretensão salarial e mobilidade aparecem como aspectos à parte do percentual técnico. CPF, nascimento, sexo, gênero, raça e os demais dados pessoais ficam fora do cálculo. A decisão sobre quem segue para entrevista cabe à empresa.

A consulta de oportunidades usa o perfil e a vaga atuais. Na triagem, a empresa vê a comparação registrada quando a candidatura foi enviada. Assim, uma edição feita depois no anúncio ou no perfil convive com o histórico do processo. [EloPro Match](../backend/docs/elopro-match.md) · [Implementação do cálculo](../backend/src/vagas/elopro-match.ts)

## Candidatura, triagem e conversa

### Do envio à triagem

1. O engenheiro escolhe uma vaga aberta. Antes de enviar, lê o resumo profissional que vai compartilhar. A API consulta a sessão, a verificação de e-mail e o perfil salvo.
2. O servidor grava a candidatura e guarda um retrato da vaga, dos dados profissionais compartilhados e do Match naquele momento. Quando há currículo, guarda também uma cópia do anexo.
3. O índice de candidato e vaga impede que um duplo clique ou um reenvio crie outro registro. A API pode devolver uma candidatura já gravada.
4. A empresa vê somente as candidaturas das próprias vagas. Ela pode ler o perfil enviado e alterar a situação para **Em análise**, **Selecionada para entrevista** ou **Processo encerrado**.
5. O engenheiro acompanha o andamento em **Minhas candidaturas**. A situação inicial é **Enviada**.

O envio conserva o necessário para a triagem. CPF, nascimento, telefone, e-mail de acesso, foto e respostas pessoais opcionais são guardados no perfil privado. O próprio currículo pode conter informações adicionais escolhidas pela pessoa. Ao testar, revise o que aparece na triagem com uma segunda conta. [Candidaturas](../backend/docs/candidaturas.md)

### Conversa da candidatura

A empresa pode iniciar o contato depois de selecionar o profissional para entrevista. Após a primeira mensagem, o engenheiro pode responder enquanto a situação permitir. Os participantes continuam com acesso ao histórico quando o processo é encerrado.

O chat consulta mensagens novas a cada quatro segundos enquanto está aberto. A leitura pagina o histórico, e o envio tem um identificador para que repetir uma tentativa não grave duas mensagens. A API identifica o remetente pela sessão e pela candidatura. [Mensagens](../backend/docs/mensagens.md)

## MongoDB

A API usa o banco configurado em `MONGODB_DB`. No computador, o endereço normalmente é `mongodb://127.0.0.1:27017` e o banco de desenvolvimento chama-se `elopro`. Na hospedagem, o banco `elopro` está no Atlas, acessado pela aplicação Node.js.

| Coleção | Conteúdo e relação principal |
| --- | --- |
| `contas` | Identidade de acesso, hash da senha, tipo e verificação. O e-mail tem índice único. |
| `sessoes` | Sessões vinculadas à conta e expiração pelo índice TTL. |
| `tokens_email` | Tokens de recuperação, finalidade e prazo. O código de verificação da conta guarda seu resumo e metadados em `contas`. |
| `engenheiros` | Perfil profissional e pessoal, com `contaId` único e referências aos arquivos. |
| `empresas` | Perfil empresarial, com `contaId` único. |
| `vagas` | Anúncios, requisitos, vínculo com a empresa e situação de abertura. |
| `candidaturas` | Inscrições, situação, dados do momento do envio e referência ao currículo anexado. A combinação de candidato e vaga é única. |
| `mensagens_candidatura` | Conversas ligadas à candidatura. Um índice associa candidatura, remetente e identificador de envio. |
| `perfil_arquivos.files` e `perfil_arquivos.chunks` | Metadados e partes dos binários das fotos, currículos do perfil e cópias de currículos enviados. |

### Banco de desenvolvimento e dados da produção

Os módulos criam ou usam as coleções conforme a aplicação inicia e grava dados. Gerar a versão de publicação só prepara os arquivos do programa. A migração do MongoDB local para o Atlas é uma operação separada. Ela precisa preservar identificadores, referências e os documentos do GridFS junto de seus binários.

Na migração inicial, as contas, os perfis, as vagas e os arquivos de perfil disponíveis foram copiados para o Atlas. O banco local ficou como cópia. As sessões antigas e os desafios de e-mail ficavam ligados ao ambiente original. As contas migradas puderam abrir sessões novas com as mesmas senhas.

Ainda há leitura de registros vindos da demonstração em algumas telas. Esses registros pertencem ao navegador em que foram criados e podem aparecer como históricos locais. Para saber se um registro está disponível em outra conta ou aparelho, use dados gravados pela API e confira com a conta correta.

## Rotas da API

Os caminhos abaixo incluem `/api`, que é o prefixo usado pelo Angular e pela aplicação publicada. Para chamar o NestJS isolado na porta 3000, retire esse prefixo.

### Conta, sessão e perfis

| Método e caminho | Acesso e finalidade |
| --- | --- |
| `GET /api/health` | Público. Confere se a API consegue consultar o MongoDB. |
| `POST /api/auth/cadastro` | Público. Cadastra uma conta para o tipo informado. |
| `POST /api/auth/login` | Público. Valida as credenciais e inicia a sessão. |
| `GET /api/auth/me` | Sessão ativa. Consulta a conta e a situação da verificação. |
| `POST /api/auth/logout` | Sessão ativa. Encerra a sessão atual. |
| `POST /api/auth/email/codigo` | Engenheiro. Solicita o código para o e-mail de acesso. |
| `POST /api/auth/email/confirmar` | Engenheiro. Confirma um código recebido. |
| `POST /api/auth/senha/recuperar` | Público. Solicita um link de recuperação. |
| `POST /api/auth/senha/redefinir` | Público, com token válido. Define a nova senha. |
| `GET /api/engenheiros/me` e `PUT /api/engenheiros/me` | Engenheiro. Lê e salva o próprio perfil. |
| `PUT /api/engenheiros/me/anexos` | Engenheiro. Salva o perfil com alterações na foto ou no currículo em multipart. |
| `GET /api/engenheiros/me/:tipo/:id` | Engenheiro. Lê a própria foto ou baixa o currículo atual. |
| `GET /api/empresas/me` e `PUT /api/empresas/me` | Empresa. Lê e salva o próprio perfil. |

### Vagas, triagem e conversa

| Método e caminho | Acesso e finalidade |
| --- | --- |
| `GET /api/vagas` e `GET /api/vagas/:id` | Público. Consultam o catálogo e o anúncio disponível. |
| `GET /api/vagas/minhas` | Empresa. Consulta os anúncios vinculados à conta. |
| `POST /api/vagas` | Empresa. Publica uma oportunidade. |
| `PUT /api/vagas/:id` e `PATCH /api/vagas/:id/encerrar` | Empresa titular. Edita ou encerra a vaga. |
| `GET /api/vagas/match` e `GET /api/vagas/:id/match` | Engenheiro. Consultam o resumo e os detalhes de compatibilidade. |
| `GET /api/candidaturas` | Sessão ativa. Lista os envios do engenheiro ou as candidaturas recebidas pela empresa. |
| `POST /api/candidaturas/vagas/:id` | Engenheiro com perfil e e-mail verificado. Envia para uma vaga aberta. |
| `PATCH /api/candidaturas/:id/status` | Empresa titular. Atualiza a situação da candidatura. |
| `GET /api/candidaturas/:id/curriculo` | Participante. Baixa a versão anexada ao envio. |
| `GET /api/candidaturas/:id/mensagens` | Participante. Lê a conversa e consulta a permissão de envio. |
| `POST /api/candidaturas/:id/mensagens` | Participante habilitado. Registra uma mensagem. |

As tabelas cobrem as rotas usadas nos fluxos principais da interface. Consulte os controladores e os guias por módulo para tipos de requisição, validações e rotas auxiliares e de compatibilidade.

### O que conferir quando uma chamada falha

| HTTP | Causas comuns no EloPro |
| --- | --- |
| `400` | Campo inválido, corpo inesperado, identificador inválido ou link de recuperação fora da validade. |
| `401` | Login recusado ou sessão ausente, revogada ou expirada. |
| `403` | Tipo de conta incompatível com a ação, e-mail pendente na candidatura ou sessão trocada antes do envio. |
| `404` | Registro indisponível ou pertencente a outra conta. |
| `409` | Conflito de estado, como e-mail já cadastrado, vaga encerrada, perfil incompleto ou mudança simultânea na triagem. |
| `429` | Limite de tentativas atingido. |
| `503` | Dependência indisponível, como MongoDB na rota de saúde ou falha no pedido de envio do código. |

## Ambientes e publicação

| Configuração | Desenvolvimento | Produção |
| --- | --- | --- |
| Interface | Angular em `127.0.0.1:4200` | Site em `https://elopro.online` |
| API | NestJS em `127.0.0.1:3000` | NestJS no mesmo domínio, em `/api` |
| Banco | Serviço MongoDB instalado localmente | MongoDB Atlas com credencial do banco da aplicação |
| E-mail | Remetente de teste quando necessário | Brevo configurada nas variáveis privadas da Hostinger |
| Origem da sessão e dos links | `http://127.0.0.1:4200` | `https://elopro.online` |

Em desenvolvimento, o NestJS lê `backend/.env.local` antes de `backend/.env`. Variáveis já definidas no processo prevalecem sobre os arquivos. A [configuração de exemplo](../backend/.env.example) traz os nomes e os valores locais que podem ficar versionados.

A versão publicada na Hostinger usa **Node.js 24**, o build Angular compilado e a API empacotada. O código e a documentação ficam no GitHub. Hoje a implantação do domínio é atualizada por ZIP no hPanel. O build é preparado na raiz do repositório, e a publicação recebe as variáveis privadas pelo painel.

O endereço com `www` redireciona para `elopro.online`. A origem principal precisa corresponder a `APP_PUBLIC_ORIGIN`. Isso mantém as verificações de origem da sessão e os links de redefinição de senha no mesmo endereço. [Publicação e manutenção](../backend/docs/publicacao.md)

## Validação e diagnóstico

Para conferir uma alteração, comece pela rota de saúde. Depois teste a função afetada com as contas envolvidas. As verificações de papel e de titularidade precisam de pelo menos duas sessões separadas. Testes locais com e-mail simulado conferem a lógica. A entrega real depende de um teste com uma caixa de entrada autorizada.

- **A interface abre, mas a API falha.** Consulte `/api/health`. Se a rota retornar erro, veja os logs do NestJS e confira a conexão do MongoDB da aplicação.
- **O login abre, mas a sessão não se mantém.** Confira se o navegador está no endereço principal por HTTPS e se `APP_PUBLIC_ORIGIN` aponta para o mesmo domínio.
- **O usuário recebe 403 ao se candidatar.** Confirme o tipo de conta e o estado do e-mail. Se a conta mudou em outra aba, recarregue a página antes de repetir o envio.
- **O link ou o código não chega.** Separe o teste da API do teste de entrega. Confira remetente, chave transacional e registros de envio na Brevo, além da pasta de spam.
- **O currículo falha no envio pelo celular.** Confira formato e tamanho. Se arquivos menores funcionam, verifique os limites e os tempos de upload da camada de hospedagem.
- **Uma correção do front-end ainda não aparece.** Compare o arquivo usado na última implantação da Hostinger com a versão esperada. Depois confira a página em outra sessão do navegador, sem cache.
- **É preciso voltar uma versão.** Restaure uma implantação funcional no hPanel e confira a saúde novamente. A reversão do código conserva as alterações feitas no banco desde aquela implantação.

O [roteiro de validação](roteiro-de-validacao.md) reúne os comandos, cenários e verificações para o celular e o site publicado.

## Referências por módulo

| Módulo | Detalhes |
| --- | --- |
| Contas e sessões | [Contratos de cadastro e login](../backend/docs/contas-e-login.md) |
| Perfis | [Formulários, permissões e persistência](../backend/docs/perfis.md) |
| E-mail | [Verificação por código](../backend/docs/verificacao-de-email.md) e [recuperação de senha](../backend/docs/recuperacao-de-senha.md) |
| Vagas | [Anúncios, catálogo e gestão](../backend/docs/vagas.md) |
| Arquivos | [Foto, currículo e GridFS](../backend/docs/curriculos-e-fotos.md) |
| Match | [Critérios, cálculo e privacidade](../backend/docs/elopro-match.md) |
| Candidaturas | [Envio, triagem e histórico](../backend/docs/candidaturas.md) |
| Mensagens | [Permissões, paginação e envio](../backend/docs/mensagens.md) |
| Operação | [Build, Hostinger e conferência do ambiente](../backend/docs/publicacao.md) |

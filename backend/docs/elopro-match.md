# EloPro Match

## Usar no EloPro

1. Entre com uma conta de engenheiro e salve a formação, o nível profissional, a experiência e as habilidades no perfil. Informe as certificações que você possui.
2. Abra **Oportunidades**. A lista usa o percentual técnico para ordenar as vagas abertas. Em caso de empate, aparecem primeiro as vagas com menos pendências obrigatórias e depois as mais recentes.
3. Abra uma vaga para ver quais requisitos estão atendidos, quais estão pendentes e como a pretensão salarial e a mobilidade se comparam à vaga.
4. Use **Entenda o EloPro Match** para conferir a regra e a quantidade de critérios atendidos naquela vaga.

Quem visita o catálogo sem uma conta de engenheiro ou ainda precisa completar o perfil vê a lista por data e pode consultar os requisitos de cada vaga. A verificação de e-mail continua sendo pedida na candidatura.

## Regra inicial de cálculo

O NestJS lê os requisitos da vaga e os dados profissionais salvos no MongoDB. Cada critério técnico vale um item. O percentual é a quantidade de itens atendidos dividida pela quantidade de itens considerados, multiplicada por 100 e arredondada para baixo. A regra inicial tem o mesmo peso por item e pode ser ajustada após validação da equipe.

| Critério | Regra |
| --- | --- |
| Formação | Compara a formação registrada com a exigida. |
| Nível profissional | Compara o nível do perfil com o nível especificado pela empresa. |
| Experiência industrial | Compara os meses informados com o mínimo exigido. Se o mínimo é zero, a experiência não entra na conta. |
| Certificações | Conta cada certificação obrigatória distinta. |
| Habilidades | Conta cada competência desejável distinta e a identifica como desejável na interface. |

A comparação ignora maiúsculas, acentos e diferenças de espaçamento. Variações como **NR-10**, **NR 10** e **NR10** são tratadas como uma única certificação. O Match usa as informações declaradas no perfil.

Por exemplo, se a pessoa atende a seis de sete critérios, o resultado é **85% técnico**. Se faltar uma certificação obrigatória, a pendência aparece na lista e nos detalhes da vaga. A decisão sobre a seleção é da empresa.

A pretensão salarial é comparada com os limites divulgados. A mobilidade considera a cidade da vaga e a disponibilidade declarada conforme a modalidade e a preferência da empresa. Ambos são exibidos junto da análise.

## API e privacidade

| Método e rota | Resposta |
| --- | --- |
| `GET /vagas/match` | Resumo privado das vagas abertas, com identificador, percentual e número de obrigatórios pendentes. |
| `GET /vagas/:id/match` | Comparação detalhada para uma vaga, incluindo as evidências do resultado. |

As rotas usam a sessão de engenheiro e respondem com `status: 'perfil-incompleto'` quando faltam dados técnicos. A aplicação busca apenas formação, nível, experiência, certificações, habilidades, pretensão salarial, localização profissional e disponibilidade de mudança para calcular. CPF, gênero, idade, raça, foto e outros dados pessoais ficam fora da consulta. O catálogo público continua disponível para todos.

O resultado é calculado ao consultar a API, usando o perfil e os requisitos vigentes. A triagem de demonstração no mesmo navegador pode apresentar o Match registrado no envio de uma nova candidatura. A triagem entre contas em outros dispositivos depende da persistência de candidaturas.

## Verificação

Com o MongoDB local em execução, rode `npm.cmd run test:e2e -- --runInBand -t "calcula o Match"` na pasta `backend`. O teste verifica a compatibilidade com dados salvos, a privacidade entre contas, uma pendência obrigatória com nota alta e o recálculo após editar a vaga.

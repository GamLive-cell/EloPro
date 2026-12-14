# Currículos e fotos

## Testar no EloPro

1. Entre com uma conta de engenheiro e abra **Meu perfil profissional**.
2. Para adicionar uma foto, escolha um JPG, PNG ou WebP de até 10 MB. Ajuste posição e zoom, confira a prévia circular e clique em **Usar foto**.
3. Para anexar um currículo, escolha **Anexar currículo** e arraste o arquivo ou clique em **Escolher arquivo**. O anexo é opcional.
4. Se quiser aproveitar dados do documento, marque **Analisar currículo para sugerir dados no perfil**. A extração é feita no navegador. Revise as sugestões e confirme os campos que deseja usar.
5. Clique em **Salvar e ver oportunidades**. Ao entrar com a mesma conta em outro navegador, abra o perfil para conferir a foto e usar **Baixar currículo**.
6. Para trocar ou excluir um anexo, use os controles ao lado do arquivo e salve o perfil novamente.

O currículo pode ter até 50 MB nos formatos PDF, DOC, DOCX, ODT, RTF, TXT, PNG, JPG, JPEG, WebP, GIF, BMP, TIF, TIFF, HEIC e HEIF. Os formatos aceitos para anexar abrangem também arquivos que o analisador do navegador não consegue ler. A API valida o tamanho e confere o tipo com base no conteúdo. O Angular envia o recorte da foto em JPEG. A API aceita JPG, PNG e WebP de até 2 MB para a imagem já preparada para o perfil.

As fotos e os currículos guardados antes da etapa 6 aparecem no mesmo navegador em que foram adicionados, quando o perfil ainda não tem uma versão gravada na API para aquele arquivo. Abra o perfil e salve para transferi-los. Se o currículo antigo não estiver mais disponível, escolha o arquivo novamente.

## API e persistência

| Método e rota | Comportamento |
| --- | --- |
| `GET /engenheiros/me` | Devolve o perfil e as referências `foto` e `curriculo`, quando presentes. |
| `PUT /engenheiros/me` | Salva os dados profissionais e pessoais em JSON. |
| `PUT /engenheiros/me/anexos` | Salva o perfil e as alterações nos arquivos em `multipart/form-data`. |
| `GET /engenheiros/me/foto/:id` | Exibe a foto atual. |
| `GET /engenheiros/me/curriculo/:id` | Baixa o currículo atual com o nome do arquivo. |

O Angular usa o prefixo `/api`. O envio multipart tem `perfil` como texto JSON com o mesmo conteúdo do formulário de perfil e `contaId` com o identificador obtido no login. Envie arquivos nos campos `foto` e `curriculo`. Para excluir um arquivo, envie `removerFoto=true` ou `removerCurriculo=true`. Campos de arquivo omitidos conservam o anexo atual.

Os arquivos ficam nas coleções `perfil_arquivos.files` e `perfil_arquivos.chunks`, criadas pelo GridFS do MongoDB. O perfil em `engenheiros` guarda as referências. O NestJS valida o formulário e os arquivos antes de gravar os dados. Após atualizar as referências, remove as versões substituídas. O download é transmitido em fluxo. [Documentação do MongoDB sobre GridFS](https://www.mongodb.com/docs/drivers/node/current/crud/gridfs/)

As rotas conferem a sessão do engenheiro e devolvem somente o arquivo atual vinculado à conta. O currículo é servido como download. Na triagem de demonstração, a candidatura guarda uma cópia do currículo no navegador usado para enviar. O acesso de empresas em outros dispositivos depende da etapa de candidaturas.

## Verificação

Na pasta `backend`, com o MongoDB local ativo, rode `npm.cmd run test:e2e -- --runInBand -t "anexos privados"`. O teste verifica upload, leitura por uma segunda sessão, proteção entre contas, troca de currículo acima de 16 MB e remoção das versões antigas.

Na hospedagem, configure o proxy de `/api` para encaminhar corpos multipart de pelo menos 53 MB e dar tempo para uploads em conexões móveis. O aplicativo mantém o limite de 50 MB por currículo.

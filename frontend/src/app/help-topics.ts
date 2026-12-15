import { clean } from './recruitment';
import { RESUME_MAX_BYTES } from './resume-files';

interface HelpLink {
  path: string;
  label: string;
  fragment?: string;
}

export interface HelpReply {
  answer: string;
  link?: HelpLink;
}

export interface HelpTopic extends HelpReply {
  question: string;
  matches: RegExp;
}

const resumeLimit = `${RESUME_MAX_BYTES / 1_000_000} MB`;

export const helpTopics = {
  recovery: {
    question: 'Esqueci a senha. Como recupero?',
    answer: 'Abra Esqueci minha senha na tela de login e informe o e-mail da conta. Se o endereço estiver cadastrado, você receberá um link para definir uma nova senha.',
    link: { path: '/recuperar-senha', label: 'Abrir recuperação de senha' },
    matches: /\b(?:esqueci|resetar|recuperar|recuperacao|redefinir)\b.*\b(?:senha|acesso)\b|\bsenha\b.*\b(?:esqueci|recuperar|perdi)\b/,
  },
  privacy: {
    question: 'Que dados a empresa vê na minha candidatura?',
    answer: 'A triagem mostra os dados profissionais que acompanham a candidatura e o currículo, se houver anexo. Dados como CPF, data de nascimento e respostas opcionais ficam no seu perfil privado.',
    matches: /\b(?:privacidade|quem (?:ve|pode ver|tem acesso)|onde (?:ficam|salva))\b|\bempresa\b.*\b(?:ve|pode ver|consegue ver|tem acesso)\b|\b(?:cpf|data de nascimento|dados pessoais)\b.*\b(?:visivel|aparece|empresa)\b/,
  },
  resumeAnalysis: {
    question: 'Como aproveito os dados do meu currículo?',
    answer: 'Ao anexar o currículo em Meu perfil profissional, marque a opção de analisar o arquivo para receber sugestões como nome, e-mail e telefone. Você também pode escolher Analisar currículo depois. Revise os dados, clique em Usar dados selecionados e salve o perfil. A leitura é feita no navegador.',
    link: { path: '/engenheiro/perfil', label: 'Abrir Meu perfil profissional' },
    matches: /\b(?:curriculo|cv|arquivo)\b.*\b(?:analis\w*|extrai\w*|autopreench\w*|ocr|preencher|dados selecionados)\b|\b(?:analis\w*|extrai\w*|importar (?:os )?dados|(?:aproveitar|uso|usar) (?:os )?dados|preencher)\b.*\b(?:curriculo|cv|arquivo)\b|\busar dados selecionados\b/,
  },
  messages: {
    question: 'Como envio uma mensagem pela candidatura?',
    answer: 'Depois da seleção para entrevista, a empresa inicia a conversa na triagem. O candidato abre Mensagens em Minhas candidaturas para acompanhar e responder. O histórico fica disponível ao entrar em outro dispositivo.',
    matches: /\b(?:mensage\w*|convers\w*|chat)\b|\b(?:falo|falar)\b.*\b(?:empresa|recrutador|candidato)\b/,
  },
  match: {
    question: 'O que o EloPro Match compara?',
    answer: 'O Match mostra quantos critérios técnicos da vaga seu perfil atende, incluindo formação, nível, experiência, certificações e habilidades. Abra a vaga para ver as pendências obrigatórias, a faixa salarial e a mobilidade.',
    matches: /\b(?:match|compatibilidade|porcentagem de compatibilidade|requisitos pendentes)\b|\b(?:calcula|calculo)\b.*\brequisitos\b/,
  },
  crea: {
    question: 'O que é o Registro CREA?',
    answer: 'O CREA é o Conselho Regional de Engenharia e Agronomia. O campo Registro CREA corresponde ao seu número de inscrição no conselho. No perfil, o ícone de interrogação ao lado do campo também explica esse dado.',
    link: { path: '/engenheiro/perfil', label: 'Abrir Meu perfil profissional' },
    matches: /\bcrea\b/,
  },
  resume: {
    question: 'Preciso anexar um currículo?',
    answer: `O currículo é opcional. Você pode se candidatar com os dados do perfil. Para incluir um arquivo, abra Meu perfil profissional, selecione Anexar currículo, confirme o anexo e salve o perfil. O site aceita PDF, Word, documentos de texto e imagens de até ${resumeLimit}.`,
    link: { path: '/engenheiro/perfil', label: 'Abrir Meu perfil profissional' },
    matches: /\b(?:curriculo|curriculum|cv|anex\w*|pdf|docx|odt|rtf)\b|\b(?:50 mb|tamanho do arquivo|formatos? de arquivo)\b/,
  },
  hiring: {
    question: 'Como publico uma vaga?',
    answer: 'Na área da empresa, abra Vagas e selecione Publicar vaga. Preencha a descrição, a localização e os requisitos. Depois de publicar, abra a triagem da vaga para avaliar as candidaturas.',
    link: { path: '/empresa/vagas/nova', label: 'Abrir publicação de vaga' },
    matches: /\b(?:publicar|publico|postar|posto|cadastrar|cadastro|criar|crio|anunciar|anuncio|abrir uma)\b.*\bvagas?\b|\bvagas?\b.*\b(?:publicar|anunciar)\b/,
  },
  company: {
    question: 'Como cadastro minha empresa?',
    answer: 'Escolha Criar perfil de empresa na página inicial. Cadastre a conta e preencha o perfil empresarial para publicar vagas e acessar a triagem.',
    link: { path: '/cadastro/empresa', label: 'Abrir cadastro de empresa' },
    matches: /\b(?:cadast\w*|conta|perfil)\b.*\b(?:empresa|empresarial)\b|\bempresa\b.*\b(?:cadast\w*|conta|perfil)\b/,
  },
  screening: {
    question: 'Como faço a triagem dos candidatos?',
    answer: 'Na área da empresa, vá a Vagas e abra a triagem da oportunidade. Ali você pode filtrar candidaturas, abrir o perfil de cada pessoa e atualizar o status da seleção.',
    link: { path: '/empresa/vagas', label: 'Ver vagas da empresa' },
    matches: /\b(?:triagem|recrutar|recrutamento)\b|\b(?:avali\w*|filtr\w*|selecion\w*)\b.*\bcandidat\w*\b/,
  },
  tracking: {
    question: 'Como acompanho uma candidatura?',
    answer: 'Abra Minhas candidaturas na área do engenheiro para consultar as vagas a que se candidatou e o status de cada seleção.',
    link: { path: '/engenheiro/candidaturas', label: 'Abrir Minhas candidaturas' },
    matches: /\b(?:status|andamento|acompanh\w*|resultado)\b.*\b(?:candidat\w*|selecao)\b|\bcandidatura\b.*\b(?:status|andamento|acompanhar)\b|\b(?:minhas candidaturas|fui selecionad[oa]|fui chamad[oa])\b/,
  },
  application: {
    question: 'Como me candidato a uma vaga?',
    answer: 'Abra a vaga, clique em Candidatar-me e complete os campos obrigatórios do perfil. Ao confirmar o envio, o EloPro solicita o código se o e-mail ainda estiver pendente. Depois de enviar, acompanhe a seleção em Minhas candidaturas.',
    link: { path: '/engenheiro/oportunidades', label: 'Ver oportunidades' },
    matches: /\b(?:me candidat\w*|para me candidatar|candidatar|candidatura|candidaturas|inscrever|inscricao)\b/,
  },
  browse: {
    question: 'Preciso criar conta para ver as vagas?',
    answer: 'Você pode buscar vagas e conferir local, modalidade, faixa salarial e requisitos na página inicial. Crie um perfil quando quiser se candidatar.',
    link: { path: '/', fragment: 'vagas', label: 'Buscar vagas na página inicial' },
    matches: /\b(?:vagas?|oportunidades|salario|requisitos)\b/,
  },
  personalFields: {
    question: 'Quais dados pessoais são obrigatórios?',
    answer: 'Para salvar o perfil profissional, preencha telefone, CPF, data de nascimento, nacionalidade, estado civil e sexo. Identidade de gênero, orientação sexual, cor ou raça e redes sociais são opcionais. Em Estado civil e Sexo você pode escolher Prefiro não informar.',
    link: { path: '/engenheiro/perfil', label: 'Abrir Meu perfil profissional' },
    matches: /\b(?:cpf|data de nascimento|estado civil|nacionalidade|dados pessoais|identidade de genero|orientacao sexual|redes sociais)\b/,
  },
  profile: {
    question: 'Como completo meu perfil?',
    answer: 'Na área do engenheiro, abra Meu perfil profissional. Preencha os campos obrigatórios e clique em Salvar e ver oportunidades. Você também pode adicionar uma foto e informar seus idiomas e habilidades.',
    link: { path: '/engenheiro/perfil', label: 'Abrir Meu perfil profissional' },
    matches: /\b(?:perfil|foto|senioridade|idiomas|habilidades|dados pessoais|editar (?:meu )?e mail)\b/,
  },
  createAccount: {
    question: 'Como crio uma conta de candidato?',
    answer: 'Na página inicial, selecione Criar perfil. Faça o cadastro de engenheiro e complete seu perfil profissional para enviar candidaturas.',
    link: { path: '/cadastro/engenheiro', label: 'Abrir cadastro de candidato' },
    matches: /\b(?:cadast\w*|criar (?:uma |minha )?conta|registrar)\b/,
  },
  login: {
    question: 'Como faço login?',
    answer: 'Abra Entrar, preencha o e-mail e a senha para acessar a área vinculada à sua conta.',
    link: { path: '/entrar', label: 'Ir para Entrar' },
    matches: /\b(?:login|entrar|acessar minha conta)\b/,
  },
  about: {
    question: 'O que é o EloPro?',
    answer: 'O EloPro conecta engenheiros eletricistas a vagas do setor industrial. Você pode buscar oportunidades, comparar os requisitos com seu perfil e acompanhar candidaturas. As empresas podem publicar vagas e fazer a triagem.',
    matches: /\b(?:o que e (?:o )?elopro|como funciona(?: o elopro| o site)?|o que faz (?:o )?elopro|(?:sobre|para que serve) (?:o )?elopro|o que posso fazer (?:aqui|no site))\b/,
  },
} satisfies Record<string, HelpTopic>;

export const landingFaq = [helpTopics.browse, helpTopics.resume, helpTopics.match, helpTopics.privacy, helpTopics.tracking];

export function findHelpTopic(question: string, previous: HelpTopic | undefined): HelpTopic | undefined {
  const normalized = clean(question).replace(/[^a-z0-9]+/g, ' ').trim();
  if ((previous === helpTopics.resume || previous === helpTopics.resumeAnalysis) &&
    /\b(?:limite|tamanho|formatos?|obrigatorio|opcional|quantos mb|so isso)\b/.test(normalized)) return helpTopics.resume;

  return Object.values(helpTopics).find(topic => topic.matches.test(normalized));
}

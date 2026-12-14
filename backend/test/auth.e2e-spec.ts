import { createHash, randomUUID } from 'node:crypto';
import { jest } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Express } from 'express';
import { Types, type Connection } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import type { Sessao } from '../src/auth/sessao.schema';
import type { TokenEmail } from '../src/auth/token-email.schema';

const mongoLocal = 'mongodb://127.0.0.1:27017';
const bancoDeTeste = `elopro_auth_test_${randomUUID().replaceAll('-', '')}`;
const ambienteAnterior = {
  APP_PUBLIC_ORIGIN: process.env.APP_PUBLIC_ORIGIN,
  MONGODB_URI: process.env.MONGODB_URI,
  MONGODB_DB: process.env.MONGODB_DB,
  BREVO_API_KEY: process.env.BREVO_API_KEY,
  BREVO_SENDER_EMAIL: process.env.BREVO_SENDER_EMAIL,
  EMAIL_VERIFICATION_SECRET: process.env.EMAIL_VERIFICATION_SECRET,
};
const senha = 'senha-de-integracao-2026';
const engenheiro = {
  nome: 'Pessoa Engenheira',
  email: 'engenheiro@example.com',
  senha,
  tipo: 'engenheiro',
};
const segundoEngenheiro = { ...engenheiro, email: 'segundo@example.com' };
const empresa = {
  nome: 'Representante de Empresa',
  email: 'empresa@example.com',
  senha,
  tipo: 'empresa',
};

describe('Contas e login (e2e)', () => {
  let app: INestApplication<App>;
  let mongo: Connection;
  let contaDoEngenheiro: { id: string };

  beforeAll(async () => {
    process.env.APP_PUBLIC_ORIGIN = 'http://127.0.0.1:4200';
    process.env.MONGODB_URI = mongoLocal;
    process.env.MONGODB_DB = bancoDeTeste;
    process.env.BREVO_API_KEY = 'chave-ficticia-para-teste';
    process.env.BREVO_SENDER_EMAIL = 'verificacao@example.com';
    process.env.EMAIL_VERIFICATION_SECRET = 'aa'.repeat(32);
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication();
    app.getHttpAdapter().getInstance<Express>().set('trust proxy', 'loopback');
    mongo = app.get(getConnectionToken());
    await app.init();
    if (mongo.name !== bancoDeTeste || mongo.host !== '127.0.0.1') {
      throw new Error(
        'Os testes de autenticação exigem o banco local temporário.',
      );
    }

    const response = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        ...engenheiro,
        nome: ` ${engenheiro.nome} `,
        email: ` ${engenheiro.email.toUpperCase()} `,
      })
      .expect(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      nome: engenheiro.nome,
      email: engenheiro.email,
      tipo: engenheiro.tipo,
      emailVerificado: false,
    });
    contaDoEngenheiro = response.body;
    await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send(segundoEngenheiro)
      .expect(201);
    await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send(empresa)
      .expect(201);
  });

  it('guarda um hash de senha e rejeita e-mail duplicado ou tipo de conta inválido', async () => {
    const registro = await mongo
      .collection('contas')
      .findOne({ email: engenheiro.email });
    expect(registro?.senhaHash).toEqual(expect.any(String));
    expect(registro?.senhaHash).not.toBe(senha);
    expect(registro).not.toHaveProperty('senha');

    await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({ ...empresa, email: engenheiro.email.toUpperCase() })
      .expect(409);
    await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({ ...engenheiro, email: 'novo@example.com', tipo: 'admin' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({ ...engenheiro, email: 'limite@example.com' })
      .expect(429);
  });

  it('inicia uma sessão real, consulta a conta e encerra a sessão no logout', async () => {
    const servidor = app.getHttpServer();
    await request(servidor).get('/auth/me').expect(401);
    const erro = {
      message: 'E-mail ou senha inválidos',
      error: 'Unauthorized',
      statusCode: 401,
    };
    await request(servidor)
      .post('/auth/login')
      .send({ email: engenheiro.email, senha: 'incorreta' })
      .expect(401, erro);
    await request(servidor)
      .post('/auth/login')
      .send({ email: 'ausente@example.com', senha })
      .expect(401, erro);
    await request(servidor)
      .post('/auth/login')
      .send({ email: engenheiro.email, senha, tipo: 'empresa' })
      .expect(400);

    const resposta = await request(servidor)
      .post('/auth/login')
      .send({ email: engenheiro.email, senha })
      .expect(200);
    const cookieCompleto = (
      resposta.headers['set-cookie'] as unknown as string[]
    )[0];
    expect(cookieCompleto).toMatch(/HttpOnly/i);
    expect(cookieCompleto).toMatch(/SameSite=Lax/i);
    const cookie = cookieCompleto.split(';', 1)[0];
    const token = cookie.slice(cookie.indexOf('=') + 1);
    const idSessao = createHash('sha256').update(token).digest('base64url');
    const sessoes = mongo.collection<Sessao>('sessoes');
    expect(await sessoes.countDocuments({ _id: idSessao })).toBe(1);
    expect(await sessoes.countDocuments({ _id: token })).toBe(0);

    await request(servidor)
      .get('/auth/me')
      .set('Cookie', cookie)
      .expect(200, resposta.body);
    await request(servidor)
      .post('/auth/logout')
      .set('Cookie', cookie)
      .expect(204);
    await request(servidor).get('/auth/me').set('Cookie', cookie).expect(401);
    expect(await sessoes.countDocuments({ _id: idSessao })).toBe(0);
  });

  it('restringe o tipo de conta e o acesso aos perfis do próprio engenheiro', async () => {
    const servidor = app.getHttpServer();
    const titular = request.agent(servidor);
    const outro = request.agent(servidor);
    const recrutador = request.agent(servidor);
    await titular
      .post('/auth/login')
      .send({ email: engenheiro.email, senha })
      .expect(200);
    await outro
      .post('/auth/login')
      .send({ email: segundoEngenheiro.email, senha })
      .expect(200);
    await recrutador
      .post('/auth/login')
      .send({ email: empresa.email, senha })
      .expect(200);

    await request(servidor).get('/engenheiros').expect(401);
    await recrutador.get('/engenheiros').expect(403);
    await titular.get('/empresas').expect(403);
    await recrutador.get('/empresas').expect(200);
    await recrutador.post('/auth/email/codigo').expect(403);
    await recrutador
      .post('/auth/email/confirmar')
      .send({ codigo: '123456' })
      .expect(403);

    const dados = {
      nome: engenheiro.nome,
      email: engenheiro.email,
      formacao: 'Engenharia elétrica',
      nivelProfissional: 'JUNIOR',
      cidade: 'Fortaleza',
      estado: 'CE',
    };
    const legado = await mongo
      .collection('engenheiros')
      .insertOne({ ...dados, email: segundoEngenheiro.email });
    await outro
      .get(`/engenheiros/${legado.insertedId.toHexString()}`)
      .expect(404);
    await outro.get('/engenheiros').expect(200, []);
    await titular
      .post('/engenheiros')
      .send({ ...dados, email: empresa.email })
      .expect(403);

    const novo = await titular.post('/engenheiros').send(dados).expect(201);
    const perfil = `/engenheiros/${novo.body._id as string}`;
    expect(novo.body.contaId).toBe(contaDoEngenheiro.id);
    await titular.get(perfil).expect(200);
    await outro.get(perfil).expect(404);
    await outro.patch(perfil).send({ cidade: 'Outra cidade' }).expect(404);
    await outro.delete(perfil).expect(404);
    await titular.patch(perfil).send({ email: empresa.email }).expect(403);
    await titular.patch(perfil).send({ cidade: 'Caucaia' }).expect(200);
    await titular.delete(perfil).expect(200);

    await request(servidor).get('/engenheiros/me').expect(401);
    await recrutador.get('/engenheiros/me').expect(403);
    await titular.get('/empresas/me').expect(403);
    await titular.get('/engenheiros/me').expect(200, { perfil: null });
    await recrutador.get('/empresas/me').expect(200, { perfil: null });
    const { email: _emailDaConta, ...profissional } = dados;
    const completo = {
      ...profissional,
      emailContato: 'contato@example.com',
      jornada: 'Integral',
      habilidades: ['Comunicação'],
      idiomas: [{ nome: 'Português', nivel: 'Nativo' }],
      pretensaoSalarial: 7000,
      dadosPessoais: {
        telefone: '48999998888',
        cpf: '52998224725',
        nascimento: '1997-04-20',
        nacionalidade: 'Brasileira',
        estadoCivil: 'Prefiro não informar',
        sexo: 'Prefiro não informar',
        redesSociais: { linkedin: 'https://www.linkedin.com/in/exemplo' },
        corRaca: 'Prefiro não informar',
      },
    };
    await titular
      .put('/engenheiros/me')
      .send({ ...completo, idiomas: [] })
      .expect(400);
    await titular
      .put('/engenheiros/me')
      .send({ ...completo, contaId: contaDoEngenheiro.id })
      .expect(400);
    await titular
      .put('/engenheiros/me')
      .send({
        ...completo,
        dadosPessoais: { ...completo.dadosPessoais, nascimento: '1997-02-30' },
      })
      .expect(400);
    for (const cpf of ['52998224726', '11111111111']) {
      const invalido = await titular
        .put('/engenheiros/me')
        .send({
          ...completo,
          dadosPessoais: { ...completo.dadosPessoais, cpf },
        })
        .expect(400);
      expect(invalido.body.message).toContain(
        'dadosPessoais.CPF inválido. Confira os dígitos e tente novamente.',
      );
    }

    await outro.put('/engenheiros/me').send(completo).expect(409);
    await outro.get('/engenheiros/me').expect(200, { perfil: null });

    const salvo = await titular
      .put('/engenheiros/me')
      .send(completo)
      .expect(200);
    const lido = await titular
      .get('/engenheiros/me')
      .expect('Cache-Control', 'no-store')
      .expect(200);
    expect(lido.body.perfil).toMatchObject({
      ...completo,
      email: engenheiro.email,
    });
    expect(
      await mongo
        .collection('engenheiros')
        .countDocuments({ email: engenheiro.email }),
    ).toBe(1);
    expect((await titular.get('/auth/me').expect(200)).body).toMatchObject({
      email: engenheiro.email,
      emailVerificado: false,
    });

    const atualizado = await titular
      .put('/engenheiros/me')
      .send({
        ...completo,
        pretensaoSalarial: null,
        dadosPessoais: { ...completo.dadosPessoais, corRaca: undefined },
      })
      .expect(200);
    expect(atualizado.body._id).toBe(salvo.body._id);
    expect(atualizado.body).not.toHaveProperty('pretensaoSalarial');
    expect(atualizado.body.dadosPessoais).not.toHaveProperty('corRaca');

    const dadosEmpresa = {
      razaoSocial: 'Empresa de Teste Ltda.',
      nomeFantasia: 'Empresa de Teste',
      cnpj: '12345678000100',
      emailContato: 'recrutamento@example.com',
      cidade: 'Fortaleza',
      estado: 'CE',
      segmento: 'Energia',
      descricao: 'Projetos industriais.',
    };
    await request(servidor).put('/empresas/me').send(dadosEmpresa).expect(401);
    await titular.put('/empresas/me').send(dadosEmpresa).expect(403);
    await recrutador
      .put('/empresas/me')
      .send({ ...dadosEmpresa, cnpj: '123' })
      .expect(400);
    const registros = await Promise.all([
      recrutador.put('/empresas/me').send(dadosEmpresa).expect(200),
      recrutador.put('/empresas/me').send(dadosEmpresa).expect(200),
    ]);
    expect(registros[0].body._id).toBe(registros[1].body._id);
    const atual = await recrutador
      .get('/empresas/me')
      .expect('Cache-Control', 'no-store')
      .expect(200);
    expect(atual.body.perfil).toMatchObject(dadosEmpresa);
    expect(await mongo.collection('empresas').countDocuments()).toBe(1);
  });

  it('recusa início de sessão de outra origem e encerra sessões expiradas', async () => {
    const servidor = app.getHttpServer();
    await request(servidor)
      .post('/auth/login')
      .set('Origin', 'https://outro-site.example')
      .send({ email: engenheiro.email, senha })
      .expect(403);

    const cliente = request.agent(servidor);
    await cliente
      .post('/auth/login')
      .send({ email: engenheiro.email, senha })
      .expect(200);
    await mongo
      .collection('sessoes')
      .updateMany(
        { userId: contaDoEngenheiro.id },
        { $set: { expiresAt: new Date(0) } },
      );
    await cliente.get('/auth/me').expect(401);
  });

  it('entrega o código por e-mail e confirma somente a conta que o solicitou', async () => {
    const servidor = app.getHttpServer();
    await request(servidor).post('/auth/email/codigo').expect(401);
    const titular = request.agent(servidor);
    const outro = request.agent(servidor);
    await titular
      .post('/auth/login')
      .set('X-Forwarded-For', '192.0.2.10')
      .send({ email: engenheiro.email, senha })
      .expect(200);
    await outro
      .post('/auth/login')
      .set('X-Forwarded-For', '192.0.2.10')
      .send({ email: segundoEngenheiro.email, senha })
      .expect(200);

    const mensagens: { codigo: string; destino: string }[] = [];
    const confirmacoes: { destino: string; assunto: string }[] = [];
    let falhaDeEnvio = false;
    let falhaDeConfirmacao = false;
    const transporte = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (url, opcoes) => {
        expect(url).toBe('https://api.brevo.com/v3/smtp/email');
        expect(new Headers(opcoes?.headers).get('api-key')).toBe(
          'chave-ficticia-para-teste',
        );
        const corpo = JSON.parse(opcoes?.body as string) as {
          sender: { email: string };
          htmlContent: string;
          subject: string;
          textContent: string;
          to: { email: string }[];
        };
        expect(corpo.sender.email).toBe('verificacao@example.com');
        expect(corpo.htmlContent).toContain('/assets/elopro-oficial.png');
        expect(corpo.htmlContent).toContain('alt="EloPro"');
        if (corpo.subject === 'Seu e-mail foi confirmado no EloPro') {
          expect(corpo.htmlContent).toContain('Parabéns!');
          expect(corpo.textContent).toContain('Minhas candidaturas');
          expect(corpo.textContent).not.toMatch(/\b\d{6}\b/);
          confirmacoes.push({
            destino: corpo.to[0].email,
            assunto: corpo.subject,
          });
          return new Response(null, { status: falhaDeConfirmacao ? 503 : 201 });
        }
        const codigo = corpo.textContent.match(/\b\d{6}\b/)?.[0];
        if (!codigo)
          throw new Error(
            'A mensagem de teste deve ter um código de seis dígitos.',
          );
        expect(corpo.htmlContent).toContain(codigo);
        expect(corpo.htmlContent).toContain('10 minutos');
        mensagens.push({ codigo, destino: corpo.to[0].email });
        return Promise.resolve(
          new Response(null, { status: falhaDeEnvio ? 503 : 201 }),
        );
      });
    const contas = mongo.collection('contas');
    const filtro = { email: engenheiro.email };
    const liberarReenvio = () =>
      contas.updateOne(filtro, {
        $set: { 'verificacaoEmail.reenvioEm': new Date(0) },
      });
    const confirmar = (codigo: string) =>
      titular.post('/auth/email/confirmar').send({ codigo });

    try {
      await titular
        .post('/auth/email/codigo')
        .set('Origin', 'https://outro-site.example')
        .expect(401);
      expect(mensagens).toHaveLength(0);
      await confirmar('123456').expect(400);
      const requisicoes = await Promise.all([
        titular.post('/auth/email/codigo'),
        titular.post('/auth/email/codigo'),
      ]);
      expect(
        requisicoes.map((resposta) => resposta.status).sort((a, b) => a - b),
      ).toEqual([200, 429]);
      expect(
        requisicoes.find((resposta) => resposta.status === 200)?.body,
      ).toEqual({
        emailVerificado: false,
        validadeMinutos: 10,
        reenvioEmSegundos: 60,
      });
      expect(mensagens).toHaveLength(1);
      const [{ codigo, destino }] = mensagens;
      expect(destino).toBe(engenheiro.email);
      const registrada = await contas.findOne(filtro);
      expect(registrada?.verificacaoEmail).toMatchObject({
        resumo: expect.stringMatching(/^[a-f0-9]{64}$/),
      });
      expect(registrada?.verificacaoEmail).not.toHaveProperty('codigo');
      await outro.post('/auth/email/confirmar').send({ codigo }).expect(400);
      expect(
        (await titular.get('/auth/me').expect(200)).body,
      ).not.toHaveProperty('verificacaoEmail');
      expect(
        (await titular.get('/auth/me').expect(200)).body.emailVerificado,
      ).toBe(false);

      const incorreto = codigo === '111111' ? '222222' : '111111';
      for (let tentativa = 0; tentativa < 5; tentativa++)
        await confirmar(incorreto).expect(400);
      await confirmar(codigo).expect(400);

      await liberarReenvio();
      falhaDeEnvio = true;
      await titular.post('/auth/email/codigo').expect(503);
      await confirmar(mensagens.at(-1)!.codigo).expect(400);
      falhaDeEnvio = false;

      await liberarReenvio();
      await titular.post('/auth/email/codigo').expect(200);
      await contas.updateOne(filtro, {
        $set: { 'verificacaoEmail.expiraEm': new Date(0) },
      });
      await confirmar(mensagens.at(-1)!.codigo).expect(400);

      await liberarReenvio();
      await titular.post('/auth/email/codigo').expect(200);
      const codigoValido = mensagens.at(-1)!.codigo;
      await Promise.all([
        confirmar(codigoValido).expect(200, { emailVerificado: true }),
        confirmar(codigoValido).expect(200, { emailVerificado: true }),
      ]);
      expect(
        (await titular.get('/auth/me').expect(200)).body.emailVerificado,
      ).toBe(true);
      expect(
        (await outro.get('/auth/me').expect(200)).body.emailVerificado,
      ).toBe(false);
      expect((await contas.findOne(filtro))?.verificacaoEmail).toBeUndefined();
      await titular
        .post('/auth/email/codigo')
        .expect(200, { emailVerificado: true });
      expect(mensagens).toHaveLength(4);
      expect(confirmacoes).toEqual([
        {
          destino: engenheiro.email,
          assunto: 'Seu e-mail foi confirmado no EloPro',
        },
      ]);
      await confirmar(codigoValido).expect(200, { emailVerificado: true });
      expect(confirmacoes).toHaveLength(1);

      await outro.post('/auth/email/codigo').expect(200);
      falhaDeConfirmacao = true;
      await outro
        .post('/auth/email/confirmar')
        .send({ codigo: mensagens.at(-1)!.codigo })
        .expect(200, { emailVerificado: true });
      expect(confirmacoes).toHaveLength(2);
      expect(
        (await outro.get('/auth/me').expect(200)).body.emailVerificado,
      ).toBe(true);
    } finally {
      transporte.mockRestore();
    }
  });

  it('publica vagas reais, separa o catálogo da gestão e limita alterações à empresa titular', async () => {
    const servidor = app.getHttpServer();
    const recrutador = request.agent(servidor);
    const concorrente = request.agent(servidor);
    const candidato = request.agent(servidor);
    const outraEmpresa = { ...empresa, email: 'outra-empresa@example.com' };
    await request(servidor)
      .post('/auth/cadastro')
      .set('X-Forwarded-For', '192.0.2.50')
      .send(outraEmpresa)
      .expect(201);
    for (const [cliente, email] of [
      [recrutador, empresa.email],
      [concorrente, outraEmpresa.email],
      [candidato, engenheiro.email],
    ] as const) {
      await cliente
        .post('/auth/login')
        .set('X-Forwarded-For', '192.0.2.50')
        .send({ email, senha })
        .expect(200);
    }

    const publicacaoId = randomUUID();
    const dados = {
      title: 'Engenheiro de Automação',
      description: 'Implantação de sistemas industriais.',
      duties: 'Acompanhar a manutenção e registrar testes.',
      city: 'Camaçari',
      state: 'BA',
      mode: 'Híbrido',
      education: 'Engenharia Elétrica',
      level: 'Pleno',
      min: 24,
      salaryMin: 6000.5,
      salaryMax: 8000,
      certifications: ['NR-10'],
      skills: ['Automação industrial'],
      considerMove: true,
    };
    const visitante = request(servidor);
    await visitante.get('/vagas').expect(200, []);
    await visitante.get('/vagas/minhas').expect(401);
    await candidato.get('/vagas/minhas').expect(403);
    await visitante
      .post('/vagas')
      .send({ ...dados, publicacaoId })
      .expect(401);
    await candidato
      .post('/vagas')
      .send({ ...dados, publicacaoId })
      .expect(403);
    await recrutador
      .post('/vagas')
      .send({ ...dados, publicacaoId, state: 'AB' })
      .expect(400);
    await recrutador
      .post('/vagas')
      .send({ ...dados, publicacaoId, title: '  ' })
      .expect(400);
    await recrutador
      .post('/vagas')
      .send({ ...dados, publicacaoId, salaryMax: 100 })
      .expect(400);
    await recrutador
      .post('/vagas')
      .send({ ...dados, publicacaoId, company: 'Terceiros' })
      .expect(400);

    const publicados = await Promise.all([
      recrutador
        .post('/vagas')
        .send({ ...dados, publicacaoId })
        .expect(201),
      recrutador
        .post('/vagas')
        .send({ ...dados, publicacaoId })
        .expect(201),
    ]);
    expect(publicados[0].body).toMatchObject({
      id: publicacaoId,
      managed: true,
      open: true,
    });
    expect(publicados[1].body.id).toBe(publicacaoId);
    expect(await mongo.collection('vagas').countDocuments()).toBe(1);
    const catalogo = await visitante.get('/vagas').expect(200);
    expect(catalogo.body).toHaveLength(1);
    expect(catalogo.body[0]).toMatchObject({
      ...dados,
      id: publicacaoId,
      managed: false,
      context: 'Automação industrial',
    });
    expect(catalogo.body[0]).not.toHaveProperty('contaId');
    expect(catalogo.body[0]).not.toHaveProperty('emailContato');

    await concorrente.get('/vagas/minhas').expect(200, []);
    await concorrente
      .put('/vagas/' + publicacaoId)
      .send(dados)
      .expect(404);
    await concorrente.patch('/vagas/' + publicacaoId + '/encerrar').expect(404);
    const { salaryMin: _minimo, salaryMax: _maximo, ...semFaixa } = dados;
    const atualizado = await recrutador
      .put('/vagas/' + publicacaoId)
      .send({ ...semFaixa, city: 'Betim', state: 'MG' })
      .expect(200);
    expect(atualizado.body).not.toHaveProperty('salaryMin');
    expect(atualizado.body).not.toHaveProperty('salaryMax');
    expect(
      (await visitante.get('/vagas/' + publicacaoId).expect(200)).body,
    ).toMatchObject({ city: 'Betim', state: 'MG' });
    await recrutador.patch('/vagas/' + publicacaoId + '/encerrar').expect(200);
    await recrutador.patch('/vagas/' + publicacaoId + '/encerrar').expect(200);
    await visitante.get('/vagas').expect(200, []);
    expect(
      (await visitante.get('/vagas/' + publicacaoId).expect(200)).body.open,
    ).toBe(false);
    expect(
      (await recrutador.get('/vagas/minhas').expect(200)).body[0],
    ).toMatchObject({ id: publicacaoId, open: false });
    await recrutador
      .put('/vagas/' + publicacaoId)
      .send(dados)
      .expect(409);
  });

  it('calcula o Match com os dados atuais do próprio engenheiro e as vagas publicadas', async () => {
    const servidor = app.getHttpServer();
    const titular = request.agent(servidor);
    const outro = request.agent(servidor);
    const recrutador = request.agent(servidor);
    const credenciais = [
      { ...engenheiro, email: 'match-titular@example.com' },
      { ...engenheiro, email: 'match-outro@example.com' },
    ];
    for (const [index, sessao] of [titular, outro].entries()) {
      const conta = credenciais[index];
      await sessao
        .post('/auth/cadastro')
        .set('X-Forwarded-For', '192.0.2.70')
        .send(conta)
        .expect(201);
      await sessao
        .post('/auth/login')
        .set('X-Forwarded-For', '192.0.2.70')
        .send({ email: conta.email, senha })
        .expect(200);
    }
    await recrutador
      .post('/auth/login')
      .set('X-Forwarded-For', '192.0.2.70')
      .send({ email: empresa.email, senha })
      .expect(200);

    const publicacaoId = randomUUID();
    const vaga = {
      publicacaoId,
      title: 'Engenharia de automação',
      description: 'Atuação na indústria.',
      duties: 'Acompanhar a manutenção.',
      city: 'São José',
      state: 'SC',
      mode: 'Presencial',
      considerMove: true,
      salaryMin: 5000,
      salaryMax: 6000,
      education: 'Engenharia Elétrica',
      level: 'Júnior',
      min: 12,
      certifications: ['NR-10', ' nr 10 ', 'NR-35'],
      skills: [
        'Automação industrial',
        'automacao   industrial',
        'Comandos elétricos',
      ],
    };
    await recrutador.post('/vagas').send(vaga).expect(201);
    const url = '/vagas/' + publicacaoId + '/match';
    await request(servidor).get('/vagas/match').expect(401);
    await recrutador.get(url).expect(403);
    await titular.get(url).expect(200, { status: 'perfil-incompleto' });
    await titular.get('/vagas/not-a-uuid/match').expect(400);
    await titular.get('/vagas/' + randomUUID() + '/match').expect(404);

    const perfil = {
      nome: 'Engenheira Teste de Match',
      emailContato: 'contato-match@example.com',
      formacao: ' engenharia eletrica ',
      nivelProfissional: 'JUNIOR',
      experienciaIndustrialMeses: 12,
      certificacoes: ['NR10'],
      habilidades: [' AUTOMACAO INDUSTRIAL ', 'Comandos Elétricos'],
      cidade: 'Joinville',
      estado: 'SC',
      disponibilidadeMudanca: true,
      pretensaoSalarial: 6500,
      jornada: 'Integral',
      idiomas: [{ nome: 'Português', nivel: 'Nativo' }],
      dadosPessoais: {
        telefone: '48999998888',
        cpf: '52998224725',
        nascimento: '1997-04-20',
        nacionalidade: 'Brasileira',
        estadoCivil: 'Prefiro não informar',
        sexo: 'Prefiro não informar',
      },
    };
    await titular.put('/engenheiros/me').send(perfil).expect(200);
    const detalhado = await titular
      .get(url)
      .expect('Cache-Control', 'no-store')
      .expect(200);
    expect(detalhado.body).toMatchObject({
      status: 'calculado',
      resultado: {
        score: 85,
        attended: 6,
        total: 7,
        pending: [{ key: 'certification:nr 35', label: 'NR-35', ok: false }],
        salary: 'Acima da faixa',
        mobility: 'Disponibilidade para mudança informada',
      },
    });
    expect(detalhado.text).not.toContain(perfil.dadosPessoais.cpf);
    expect(detalhado.text).not.toContain(perfil.emailContato);
    expect(detalhado.text).not.toContain(perfil.nome);
    await outro.get(url).expect(200, { status: 'perfil-incompleto' });

    const lista = await titular
      .get('/vagas/match')
      .expect('Cache-Control', 'no-store')
      .expect(200);
    expect(lista.body.vagas).toContainEqual({
      jobId: publicacaoId,
      score: 85,
      pendingCount: 1,
    });
    const catalogo = await request(servidor)
      .get('/vagas/' + publicacaoId)
      .expect(200);
    expect(catalogo.body).not.toHaveProperty('score');

    await titular
      .put('/engenheiros/me')
      .send({
        ...perfil,
        pretensaoSalarial: 5500,
        cidade: 'SAO JOSE',
        disponibilidadeMudanca: false,
      })
      .expect(200);
    const contexto = await titular.get(url).expect(200);
    expect(contexto.body.resultado).toMatchObject({
      score: 85,
      salary: 'Dentro da faixa',
      mobility: 'Reside na cidade da vaga',
    });

    const { publicacaoId: _id, ...edicao } = vaga;
    await recrutador
      .put('/vagas/' + publicacaoId)
      .send({
        ...edicao,
        certifications: ['NR-10'],
        min: 0,
        mode: 'Remoto',
      })
      .expect(200);
    const atualizado = await titular.get(url).expect(200);
    expect(atualizado.body.resultado).toMatchObject({
      score: 100,
      total: 5,
      pending: [],
      mobility: 'A vaga é remota',
    });
    await recrutador.patch('/vagas/' + publicacaoId + '/encerrar').expect(200);
    const aposEncerrar = await titular.get('/vagas/match').expect(200);
    expect(aposEncerrar.body.vagas).not.toContainEqual(
      expect.objectContaining({ jobId: publicacaoId }),
    );
  });

  it('persiste candidaturas únicas, preserva o currículo enviado e restringe a triagem à empresa da vaga', async () => {
    const servidor = app.getHttpServer();
    const titular = request.agent(servidor);
    const outroEngenheiro = request.agent(servidor);
    const titularEmpresa = request.agent(servidor);
    const outraEmpresa = request.agent(servidor);
    const credenciais = [
      [titular, { ...engenheiro, email: 'envio@example.com' }],
      [outroEngenheiro, { ...engenheiro, email: 'outro-envio@example.com' }],
      [titularEmpresa, { ...empresa, email: 'dona-da-vaga@example.com' }],
      [outraEmpresa, { ...empresa, email: 'empresa-sem-acesso@example.com' }],
    ] as const;
    for (const [sessao, dados] of credenciais) {
      await sessao
        .post('/auth/cadastro')
        .set('X-Forwarded-For', '192.0.2.80')
        .send(dados)
        .expect(201);
      await sessao
        .post('/auth/login')
        .set('X-Forwarded-For', '192.0.2.80')
        .send({ email: dados.email, senha })
        .expect(200);
    }
    const conta = (await titular.get('/auth/me').expect(200)).body as {
      id: string;
      email: string;
    };
    const outraConta = (await outroEngenheiro.get('/auth/me').expect(200))
      .body as { id: string; email: string };
    const perfil = {
      nome: 'Engenheira da candidatura',
      emailContato: 'privado@example.com',
      formacao: 'Engenharia Elétrica',
      nivelProfissional: 'JUNIOR',
      experienciaIndustrialMeses: 18,
      certificacoes: ['NR-10'],
      habilidades: ['Automação industrial'],
      cidade: 'Joinville',
      estado: 'SC',
      jornada: 'Integral',
      idiomas: [{ nome: 'Português', nivel: 'Nativo' }],
      dadosPessoais: {
        telefone: '48999998888',
        cpf: '52998224725',
        nascimento: '1997-04-20',
        nacionalidade: 'Brasileira',
        estadoCivil: 'Prefiro não informar',
        sexo: 'Feminino',
        identidadeGenero: 'Dado pessoal de teste',
      },
    };
    const vagaId = randomUUID();
    const vaga = {
      title: 'Engenharia de automação',
      description: 'Atuação em instalações industriais.',
      duties: 'Acompanhar projetos.',
      city: 'Joinville',
      state: 'SC',
      mode: 'Presencial',
      education: 'Engenharia Elétrica',
      level: 'Júnior',
      min: 12,
      certifications: ['NR-10'],
      skills: ['Automação industrial'],
      considerMove: true,
    };
    await titularEmpresa
      .post('/vagas')
      .send({ ...vaga, publicacaoId: vagaId })
      .expect(201);
    const url = '/candidaturas/vagas/' + vagaId;
    const enviar = () => titular.post(url).send({ contaId: conta.id });
    await request(servidor).get('/candidaturas').expect(401);
    await titularEmpresa.post(url).send({ contaId: conta.id }).expect(403);
    await titular.post(url).send({ contaId: outraConta.id }).expect(403);
    const semVerificar = await enviar().expect(403);
    expect(semVerificar.body.code).toBe('EMAIL_NAO_VERIFICADO');
    await mongo
      .collection('contas')
      .updateMany(
        { email: { $in: [conta.email, outraConta.email] } },
        { $set: { emailVerificado: true } },
      );
    const incompleto = await enviar().expect(409);
    expect(incompleto.body.code).toBe('PERFIL_INCOMPLETO');
    await titular
      .post(url)
      .send({ contaId: conta.id, status: 'Em análise' })
      .expect(400);

    const arquivo = Buffer.from(
      'Currículo enviado para automação industrial.',
      'utf8',
    );
    const foto = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cTYQAAAAASUVORK5CYII=',
      'base64',
    );
    await titular
      .put('/engenheiros/me/anexos')
      .field('contaId', conta.id)
      .field('perfil', JSON.stringify(perfil))
      .attach('foto', foto, 'foto.png')
      .attach('curriculo', arquivo, 'Currículo original.txt')
      .expect(200);

    const respostas = await Promise.all([
      enviar().expect(201),
      enviar().expect(201),
    ]);
    expect(respostas.filter((res) => res.body.criada === true)).toHaveLength(1);
    expect(respostas.filter((res) => res.body.criada === false)).toHaveLength(
      1,
    );
    const recebida = respostas[0].body.candidatura as { id: string };
    expect(respostas[1].body.candidatura.id).toBe(recebida.id);
    expect(
      await mongo.collection('candidaturas').countDocuments({ vagaId }),
    ).toBe(1);
    const anexos = mongo.collection('perfil_arquivos.files');
    expect(
      await anexos.countDocuments({ filename: 'Currículo original.txt' }),
    ).toBe(2);

    const recebidas = await titularEmpresa
      .get('/candidaturas')
      .expect('Cache-Control', 'no-store')
      .expect(200);
    expect(recebidas.body).toEqual([
      expect.objectContaining({
        id: recebida.id,
        jobId: vagaId,
        status: 'Enviada',
        applicant: expect.objectContaining({ name: perfil.nome }),
        match: expect.objectContaining({ score: 100 }),
      }),
    ]);
    const dados = recebidas.body[0].applicant;
    for (const chave of [
      'personal',
      'dadosPessoais',
      'email',
      'emailContato',
      'photo',
      'foto',
      'contaId',
    ]) {
      expect(dados).not.toHaveProperty(chave);
    }
    expect(recebidas.text).not.toContain(perfil.dadosPessoais.cpf);
    expect(recebidas.text).not.toContain(perfil.dadosPessoais.identidadeGenero);

    const download = '/candidaturas/' + recebida.id + '/curriculo';
    const status = '/candidaturas/' + recebida.id + '/status';
    const entrevista = {
      statusAnterior: 'Enviada',
      status: 'Selecionada para entrevista',
    };
    await outraEmpresa.get('/candidaturas').expect(200, []);
    await outroEngenheiro.get('/candidaturas').expect(200, []);
    await outraEmpresa.get(download).expect(404);
    await outroEngenheiro.get(download).expect(404);
    await outraEmpresa.patch(status).send(entrevista).expect(404);
    await titular.patch(status).send(entrevista).expect(403);

    await titular
      .put('/engenheiros/me/anexos')
      .field('contaId', conta.id)
      .field(
        'perfil',
        JSON.stringify({ ...perfil, nome: 'Nome atualizado no perfil' }),
      )
      .field('removerCurriculo', 'true')
      .expect(200);
    expect(
      await anexos.countDocuments({ filename: 'Currículo original.txt' }),
    ).toBe(1);
    await titularEmpresa
      .get(download)
      .expect('Content-Disposition', /Curr%C3%ADculo%20original\.txt/)
      .expect(200, arquivo);
    await titular.get(download).expect(200, arquivo);
    await titularEmpresa.patch(status).send(entrevista).expect(200);
    await titularEmpresa.patch(status).send(entrevista).expect(200);
    await titularEmpresa
      .patch(status)
      .send({ ...entrevista, status: 'Em análise' })
      .expect(409);
    const historico = await titular.get('/candidaturas').expect(200);
    expect(historico.body[0]).toMatchObject({
      id: recebida.id,
      status: 'Selecionada para entrevista',
      applicant: { name: perfil.nome },
    });

    const vagaSemAnexo = randomUUID();
    await titularEmpresa
      .post('/vagas')
      .send({ ...vaga, publicacaoId: vagaSemAnexo })
      .expect(201);
    const semCurriculo = await titular
      .post('/candidaturas/vagas/' + vagaSemAnexo)
      .send({ contaId: conta.id })
      .expect(201);
    expect(semCurriculo.body.candidatura.applicant).not.toHaveProperty(
      'resume',
    );

    await titularEmpresa.patch('/vagas/' + vagaId + '/encerrar').expect(200);
    await outroEngenheiro.put('/engenheiros/me').send(perfil).expect(200);
    const encerrada = await outroEngenheiro
      .post(url)
      .send({ contaId: outraConta.id })
      .expect(409);
    expect(encerrada.body.code).toBe('VAGA_ENCERRADA');
    expect((await enviar().expect(201)).body.criada).toBe(false);
  }, 30_000);

  it('libera mensagens para os participantes da entrevista e preserva o histórico privado', async () => {
    const servidor = app.getHttpServer();
    const candidato = request.agent(servidor);
    const recrutador = request.agent(servidor);
    const outro = request.agent(servidor);
    const contas = [
      [candidato, engenheiro.email],
      [recrutador, empresa.email],
      [outro, segundoEngenheiro.email],
    ] as const;
    for (const [agente, email] of contas) {
      await agente
        .post('/auth/login')
        .set('X-Forwarded-For', '192.0.2.90')
        .send({ email, senha })
        .expect(200);
    }
    const candidatoId = String(
      (await candidato.get('/auth/me').expect(200)).body.id,
    );
    const empresaId = String(
      (await recrutador.get('/auth/me').expect(200)).body.id,
    );
    const outroId = String((await outro.get('/auth/me').expect(200)).body.id);
    const vagaId = randomUUID();
    const now = new Date();
    const candidatura = await mongo.collection('candidaturas').insertOne({
      candidatoId: new Types.ObjectId(candidatoId),
      empresaId: new Types.ObjectId(empresaId),
      vagaId,
      vaga: { id: vagaId, title: 'Engenharia de testes' },
      perfil: { name: 'Engenheira da conversa' },
      status: 'Enviada',
      createdAt: now,
      updatedAt: now,
    });
    const id = candidatura.insertedId.toHexString();
    const url = '/candidaturas/' + id + '/mensagens';
    const status = '/candidaturas/' + id + '/status';
    const pergunta = {
      contaId: empresaId,
      envioId: randomUUID(),
      texto: ' Olá! Podemos conversar? ',
    };
    const resposta = {
      contaId: candidatoId,
      envioId: randomUUID(),
      texto: 'Sim, tenho disponibilidade.',
    };

    await request(servidor).get(url).expect(401);
    await outro.get(url).expect(404);
    await outro
      .post(url)
      .send({ ...resposta, contaId: outroId })
      .expect(404);
    await recrutador
      .post(url)
      .send({ ...pergunta, contaId: candidatoId })
      .expect(403);
    await recrutador.post(url).send(pergunta).expect(409);
    await candidato.get(url).expect('Cache-Control', 'no-store').expect(200, {
      status: 'Enviada',
      disponivel: false,
      podeEnviar: false,
      mensagens: [],
      antesDe: null,
    });

    const selecionada = await recrutador
      .patch(status)
      .send({
        statusAnterior: 'Enviada',
        status: 'Selecionada para entrevista',
      })
      .expect(200);
    expect(selecionada.body.conversaIniciada).toBe(false);
    await candidato.post(url).send(resposta).expect(409);
    await recrutador
      .post(url)
      .send({ ...pergunta, texto: '  ' })
      .expect(400);
    await recrutador
      .post(url)
      .send({ ...pergunta, texto: 'A'.repeat(2001) })
      .expect(400);
    const enviadas = await Promise.all([
      recrutador.post(url).send(pergunta).expect(201),
      recrutador.post(url).send(pergunta).expect(201),
    ]);
    expect(enviadas[0].body).toMatchObject({
      party: 'company',
      text: 'Olá! Podemos conversar?',
    });
    expect(enviadas[1].body.id).toBe(enviadas[0].body.id);
    await recrutador
      .post(url)
      .send({ ...pergunta, texto: 'Outra mensagem' })
      .expect(409);
    const primeiraLeitura = await candidato.get(url).expect(200);
    expect(primeiraLeitura.body).toMatchObject({
      disponivel: true,
      podeEnviar: true,
      mensagens: [enviadas[0].body],
    });
    await candidato.post(url).send(resposta).expect(201);
    const amostra = await recrutador.get(url).expect(200);
    expect(amostra.body.mensagens).toHaveLength(2);
    expect(amostra.body.mensagens[1]).toMatchObject({
      party: 'engineer',
      text: resposta.texto,
    });
    const lista = await candidato.get('/candidaturas').expect(200);
    expect(lista.body).toContainEqual(
      expect.objectContaining({ id, conversaIniciada: true }),
    );

    await mongo.collection('mensagens_candidatura').insertMany(
      Array.from({ length: 51 }, (_, i) => ({
        _id: new Types.ObjectId(),
        candidaturaId: candidatura.insertedId,
        party: 'company',
        envioId: randomUUID(),
        text: 'Mensagem de paginação ' + i,
        enviadaEm: new Date(),
      })),
    );
    const recente = await recrutador.get(url).expect(200);
    expect(recente.body.mensagens).toHaveLength(50);
    expect(recente.body.antesDe).toEqual(recente.body.mensagens[0].id);
    const anteriores = await recrutador
      .get(url)
      .query({ antesDe: recente.body.antesDe })
      .expect(200);
    expect(anteriores.body.mensagens).toHaveLength(3);
    expect(anteriores.body.antesDe).toBeNull();
    expect(anteriores.body.mensagens[0].id).toBe(enviadas[0].body.id);

    await recrutador
      .patch(status)
      .send({
        statusAnterior: 'Selecionada para entrevista',
        status: 'Processo encerrado',
      })
      .expect(200);
    const encerrada = await candidato.get(url).expect(200);
    expect(encerrada.body).toMatchObject({
      status: 'Processo encerrado',
      disponivel: true,
      podeEnviar: false,
    });
    await recrutador
      .post(url)
      .send({ ...pergunta, envioId: randomUUID() })
      .expect(409);
    await candidato
      .post(url)
      .send({ ...resposta, envioId: randomUUID() })
      .expect(409);
    await recrutador.post(url).send(pergunta).expect(201, enviadas[0].body);
    await outro.get(url).expect(404);
  }, 30_000);

  it('guarda e substitui anexos privados do perfil no GridFS', async () => {
    const servidor = app.getHttpServer();
    const titular = request.agent(servidor);
    const outraSessao = request.agent(servidor);
    const outroEngenheiro = request.agent(servidor);
    const recrutador = request.agent(servidor);
    for (const [sessao, email] of [
      [titular, engenheiro.email],
      [outraSessao, engenheiro.email],
      [outroEngenheiro, segundoEngenheiro.email],
      [recrutador, empresa.email],
    ] as const) {
      await sessao
        .post('/auth/login')
        .set('X-Forwarded-For', '192.0.2.60')
        .send({ email, senha })
        .expect(200);
    }
    const perfil = {
      nome: engenheiro.nome,
      emailContato: engenheiro.email,
      formacao: 'Engenharia Elétrica',
      nivelProfissional: 'JUNIOR',
      cidade: 'Fortaleza',
      estado: 'CE',
      jornada: 'Integral',
      habilidades: ['Comunicação'],
      idiomas: [{ nome: 'Português', nivel: 'Nativo' }],
      dadosPessoais: {
        telefone: '48999998888',
        cpf: '52998224725',
        nascimento: '1997-04-20',
        nacionalidade: 'Brasileira',
        estadoCivil: 'Prefiro não informar',
        sexo: 'Prefiro não informar',
      },
    };
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cTYQAAAAASUVORK5CYII=',
      'base64',
    );
    const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
    const enviar = (dados = perfil, contaId = contaDoEngenheiro.id) =>
      titular
        .put('/engenheiros/me/anexos')
        .field('perfil', JSON.stringify(dados))
        .field('contaId', contaId);
    const arquivos = mongo.collection('perfil_arquivos.files');
    const blocos = mongo.collection('perfil_arquivos.chunks');
    const arquivosAnteriores = await arquivos.countDocuments();
    const blocosAnteriores = await blocos.countDocuments();
    await enviar({ ...perfil, idiomas: [] })
      .attach('foto', png, 'foto.png')
      .expect(400);
    await enviar()
      .attach(
        'curriculo',
        Buffer.from('<html>arquivo incorreto</html>'),
        'cv.pdf',
      )
      .expect(400);
    await enviar(perfil, '000000000000000000000000')
      .attach('curriculo', pdf, 'cv.pdf')
      .expect(403);
    expect(await arquivos.countDocuments()).toBe(arquivosAnteriores);

    const salvo = await enviar()
      .attach('foto', png, 'foto.png')
      .attach('curriculo', pdf, 'Currículo.pdf')
      .expect(200);
    const foto = '/engenheiros/me/foto/' + String(salvo.body.foto.id);
    const anexo =
      '/engenheiros/me/curriculo/' + String(salvo.body.curriculo.id);
    const lido = await outraSessao.get('/engenheiros/me').expect(200);
    expect(lido.body.perfil.curriculo).toMatchObject({
      nome: 'Currículo.pdf',
      tamanho: pdf.length,
    });
    await outraSessao
      .get(foto)
      .expect('Content-Type', 'image/png')
      .expect('Cache-Control', 'no-store')
      .expect(200, png);
    await outraSessao
      .get(anexo)
      .expect('Content-Disposition', /attachment;.*Curr%C3%ADculo\.pdf/)
      .expect('Content-Type', 'application/octet-stream')
      .expect(200, pdf);
    await outroEngenheiro.get(anexo).expect(404);
    await recrutador.get(anexo).expect(403);
    await request(servidor).get(foto).expect(401);

    await titular
      .put('/engenheiros/me')
      .send({ ...perfil, cidade: 'Caucaia' })
      .expect(200);
    await titular.get(anexo).expect(200);
    const grande = Buffer.alloc(17_000_000, 'A');
    const trocado = await enviar()
      .attach('curriculo', grande, 'perfil.txt')
      .expect(200);
    const novoAnexo =
      '/engenheiros/me/curriculo/' + String(trocado.body.curriculo.id);
    expect(trocado.body.curriculo.tamanho).toBe(grande.length);
    expect(await arquivos.countDocuments()).toBe(arquivosAnteriores + 2);
    await titular.get(anexo).expect(404);
    await outraSessao
      .get(novoAnexo)
      .expect('Content-Length', String(grande.length))
      .expect(200);

    const removido = await enviar()
      .field('removerFoto', 'true')
      .field('removerCurriculo', 'true')
      .expect(200);
    expect(removido.body).toMatchObject({ foto: null, curriculo: null });
    await titular.get(foto).expect(404);
    await titular.get(novoAnexo).expect(404);
    expect(await arquivos.countDocuments()).toBe(arquivosAnteriores);
    expect(await blocos.countDocuments()).toBe(blocosAnteriores);
  }, 30_000);

  it('redefine uma senha por link sem indicar quais contas existem e encerra as sessões anteriores', async () => {
    const servidor = app.getHttpServer();
    const emitir = (email: string) =>
      request(servidor)
        .post('/auth/senha/recuperar')
        .send({ email })
        .expect(202);
    const entrar = (
      cliente: ReturnType<typeof request.agent>,
      palavraPasse: string,
      http: number,
    ) =>
      cliente
        .post('/auth/login')
        .set('X-Forwarded-For', '192.0.2.11')
        .send({ email: empresa.email, senha: palavraPasse })
        .expect(http);
    const primeiraSessao = request.agent(servidor);
    const segundaSessao = request.agent(servidor);
    await entrar(primeiraSessao, senha, 200);
    await entrar(segundaSessao, senha, 200);

    const links: URL[] = [];
    const transporte = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (url, opcoes) => {
        expect(url).toBe('https://api.brevo.com/v3/smtp/email');
        const corpo = JSON.parse(opcoes?.body as string) as {
          subject: string;
          textContent: string;
          htmlContent: string;
          to: { email: string }[];
        };
        expect(corpo.to).toEqual([{ email: empresa.email }]);
        expect(corpo.subject).toBe('Redefina sua senha do EloPro');
        expect(corpo.htmlContent).toContain('/assets/elopro-oficial.png');
        const endereco = corpo.textContent.match(/http:\/\/\S+/)?.[0];
        if (!endereco) throw new Error('O e-mail de teste não contém o link.');
        links.push(new URL(endereco));
        return new Response(null, { status: 201 });
      });
    const tokens = mongo.collection<TokenEmail>('tokens_email');
    const tokenDoEmail = async (indice: number) => {
      const limite = Date.now() + 2500;
      while (!links[indice] && Date.now() < limite) {
        await new Promise((resolve) => setTimeout(resolve, 15));
      }
      const link = links[indice];
      expect(link?.pathname).toBe('/recuperar-senha/nova');
      expect(link.search).toBe('');
      const token = new URLSearchParams(link.hash.slice(1)).get('token') ?? '';
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      return token;
    };
    const novaSenha = 'outra-senha-para-teste-2026';
    const redefinir = (token: string, palavraPasse = novaSenha) =>
      request(servidor)
        .post('/auth/senha/redefinir')
        .send({ token, senha: palavraPasse });

    try {
      const ausente = await emitir('recuperacao-ausente@example.com');
      const presente = await emitir(empresa.email.toUpperCase());
      expect(ausente.text).toBe(presente.text);
      const primeiro = await tokenDoEmail(0);
      const hash = createHash('sha256').update(primeiro).digest('base64url');
      expect(await tokens.findOne({ _id: hash })).toMatchObject({
        purpose: 'password-reset',
        email: empresa.email,
      });
      expect(await tokens.findOne({ _id: primeiro })).toBeNull();
      await emitir(empresa.email);
      await tokens.updateOne(
        { _id: hash },
        { $set: { expiresAt: new Date(0) } },
      );
      await redefinir(primeiro).expect(400);
      expect(links).toHaveLength(1);
      await mongo.collection('contas').updateOne(
        { email: empresa.email },
        {
          $set: { ultimoLinkSenhaEm: new Date(0) },
        },
      );
      await emitir(empresa.email);
      const valido = await tokenDoEmail(1);
      await redefinir(valido, 'curta').expect(400);
      await primeiraSessao.get('/auth/me').expect(200);
      const concorrentes = await Promise.all([
        redefinir(valido),
        redefinir(valido),
      ]);
      expect(
        concorrentes.map((res) => res.status).sort((a, b) => a - b),
      ).toEqual([204, 400]);
      await redefinir(valido).expect(400);
      await primeiraSessao.get('/auth/me').expect(401);
      await segundaSessao.get('/auth/me').expect(401);
      await entrar(request.agent(servidor), senha, 401);
      const novaSessao = request.agent(servidor);
      await entrar(novaSessao, novaSenha, 200);
      expect(
        (await novaSessao.get('/auth/me').expect(200)).body.emailVerificado,
      ).toBe(false);
      expect(await tokens.countDocuments({ email: empresa.email })).toBe(0);
    } finally {
      transporte.mockRestore();
    }
  });

  afterAll(async () => {
    try {
      if (mongo?.name === bancoDeTeste && mongo.host === '127.0.0.1') {
        await mongo.dropDatabase();
      }
    } finally {
      await app?.close();
      for (const [chave, valor] of Object.entries(ambienteAnterior)) {
        if (valor === undefined) delete process.env[chave];
        else process.env[chave] = valor;
      }
    }
  });
});

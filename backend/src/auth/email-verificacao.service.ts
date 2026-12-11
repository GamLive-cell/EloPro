import {
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { ContaAtual } from './conta';
import { Conta } from './conta.schema';
import { EmailVerificacaoMailer } from './email-verificacao.mailer';

const validadeMinutos = 10;
const intervaloReenvioSegundos = 60;
const tentativasPorCodigo = 5;

@Injectable()
export class EmailVerificacaoService {
  constructor(
    @InjectModel(Conta.name) private readonly contas: Model<Conta>,
    private readonly config: ConfigService,
    private readonly mailer: EmailVerificacaoMailer,
  ) {}

  async enviar(conta: ContaAtual) {
    if (conta.emailVerificado) return { emailVerificado: true };
    this.mailer.verificarConfiguracao();
    const id = randomUUID();
    const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const resumo = this.resumo(conta, id, codigo).toString('hex');
    const agora = new Date();
    const filtroConta = { _id: conta.id, email: conta.email };
    const reservada = await this.contas
      .updateOne(
        {
          ...filtroConta,
          emailVerificado: { $ne: true },
          $or: [
            { 'verificacaoEmail.reenvioEm': { $exists: false } },
            { 'verificacaoEmail.reenvioEm': { $lte: agora } },
          ],
        },
        {
          $set: {
            verificacaoEmail: {
              id,
              resumo,
              tentativasRestantes: tentativasPorCodigo,
              expiraEm: new Date(agora.getTime() + validadeMinutos * 60_000),
              reenvioEm: new Date(
                agora.getTime() + intervaloReenvioSegundos * 1000,
              ),
            },
          },
        },
      )
      .exec();
    if (!reservada.matchedCount) {
      if (await this.contas.exists({ ...filtroConta, emailVerificado: true })) {
        return { emailVerificado: true };
      }
      throw new HttpException(
        'Aguarde um minuto antes de pedir outro código.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    try {
      await this.mailer.enviar(conta.email, codigo, validadeMinutos);
    } catch (error) {
      await this.contas
        .updateOne(
          { ...filtroConta, 'verificacaoEmail.id': id },
          {
            $unset: { 'verificacaoEmail.resumo': 1 },
            $set: { 'verificacaoEmail.tentativasRestantes': 0 },
          },
        )
        .exec();
      throw error;
    }

    return {
      emailVerificado: false,
      validadeMinutos,
      reenvioEmSegundos: intervaloReenvioSegundos,
    };
  }

  async confirmar(conta: ContaAtual, codigo: string) {
    if (conta.emailVerificado) return { emailVerificado: true };
    const filtroConta = { _id: conta.id, email: conta.email };
    const registro = await this.contas
      .findOne(filtroConta)
      .select('emailVerificado +verificacaoEmail')
      .lean()
      .exec();
    if (registro?.emailVerificado) return { emailVerificado: true };
    const desafio = registro?.verificacaoEmail;
    if (
      !desafio?.resumo ||
      desafio.expiraEm.getTime() <= Date.now() ||
      desafio.tentativasRestantes <= 0
    ) {
      throw new BadRequestException(
        'Peça um novo código para verificar seu e-mail.',
      );
    }

    const filtroDesafio = {
      ...filtroConta,
      emailVerificado: { $ne: true },
      'verificacaoEmail.id': desafio.id,
      'verificacaoEmail.expiraEm': { $gt: new Date() },
      'verificacaoEmail.tentativasRestantes': { $gt: 0 },
    };
    const esperado = Buffer.from(desafio.resumo, 'hex');
    const informado = this.resumo(conta, desafio.id, codigo);
    if (
      esperado.length !== informado.length ||
      !timingSafeEqual(esperado, informado)
    ) {
      const atual = await this.contas
        .findOneAndUpdate(
          filtroDesafio,
          { $inc: { 'verificacaoEmail.tentativasRestantes': -1 } },
          { returnDocument: 'after' },
        )
        .select('+verificacaoEmail')
        .lean()
        .exec();
      if (atual?.verificacaoEmail?.tentativasRestantes) {
        throw new BadRequestException(
          'Código incorreto. Confira os números do e-mail.',
        );
      }
      throw new BadRequestException(
        'Peça um novo código para verificar seu e-mail.',
      );
    }

    const verificada = await this.contas
      .updateOne(filtroDesafio, {
        $set: { emailVerificado: true },
        $unset: { verificacaoEmail: 1 },
      })
      .exec();
    if (verificada.matchedCount) {
      await this.mailer.enviarConfirmacao(conta.email);
    } else if (
      !(await this.contas.exists({ ...filtroConta, emailVerificado: true }))
    ) {
      throw new BadRequestException(
        'Peça um novo código para verificar seu e-mail.',
      );
    }
    return { emailVerificado: true };
  }

  private resumo(conta: ContaAtual, id: string, codigo: string) {
    const segredo = this.config
      .get<string>('EMAIL_VERIFICATION_SECRET')
      ?.trim();
    if (!segredo || !/^[0-9a-f]{64}$/i.test(segredo)) {
      throw new ServiceUnavailableException(
        'O envio de e-mail está indisponível no momento.',
      );
    }
    return createHmac('sha256', Buffer.from(segredo, 'hex'))
      .update(JSON.stringify([conta.id, conta.email, id, codigo]))
      .digest();
  }
}

import { AsyncLocalStorage } from 'node:async_hooks';
import { BadRequestException, Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  PasswordResetHandler,
  PasswordResetService,
  type PasswordResetLink,
} from '@nestjs/authentication';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Conta } from './conta.schema';
import { EmailContaMailer } from './email-conta.mailer';

const linkInvalido =
  'Link inválido, expirado ou já utilizado. Solicite um novo.';
const intervaloEnvioMs = 60_000;

@Injectable()
export class RecuperacaoSenhaService extends PasswordResetHandler {
  private readonly contexto = new AsyncLocalStorage<
    | { acao: 'solicitar'; horario: Date }
    | { acao: 'redefinir'; senhaHash?: string }
  >();

  constructor(
    @InjectModel(Conta.name) private readonly contas: Model<Conta>,
    private readonly reset: PasswordResetService,
    private readonly mailer: EmailContaMailer,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('passwordReset', this);
  }

  solicitar(email: string) {
    this.mailer.verificarConfiguracao();
    this.contexto.run({ acao: 'solicitar', horario: new Date() }, () =>
      this.reset.request(email),
    );
  }

  async redefinir(token: string, senha: string) {
    const resultado = await this.contexto.run({ acao: 'redefinir' }, () =>
      this.reset.reset(token, senha),
    );
    if (!resultado) throw new BadRequestException(linkInvalido);
  }

  async findUser(email: string) {
    const contexto = this.contexto.getStore();
    const query =
      contexto?.acao === 'solicitar'
        ? this.contas.findOneAndUpdate(
            {
              email,
              $or: [
                { ultimoLinkSenhaEm: { $exists: false } },
                {
                  ultimoLinkSenhaEm: {
                    $lte: new Date(
                      contexto.horario.getTime() - intervaloEnvioMs,
                    ),
                  },
                },
              ],
            },
            { $set: { ultimoLinkSenhaEm: contexto.horario } },
          )
        : this.contas.findOne({ email });
    const conta = await query.select('+senhaHash').lean().exec();
    if (!conta) return null;
    if (contexto?.acao === 'redefinir') contexto.senhaHash = conta.senhaHash;
    return {
      id: conta._id.toHexString(),
      email: conta.email,
      passwordHash: conta.senhaHash,
    };
  }

  async send(link: PasswordResetLink) {
    const contexto = this.contexto.getStore();
    const url = new URL(link.url);
    url.hash = url.search.slice(1);
    url.search = '';
    try {
      await this.mailer.enviarRecuperacao(link.email, url.toString());
    } catch (error) {
      if (contexto?.acao === 'solicitar') {
        await this.contas
          .updateOne(
            { _id: link.userId, ultimoLinkSenhaEm: contexto.horario },
            {
              $unset: { ultimoLinkSenhaEm: 1 },
            },
          )
          .exec();
      }
      throw error;
    }
  }

  async updatePassword(userId: string, senhaHash: string) {
    const contexto = this.contexto.getStore();
    const antiga =
      contexto?.acao === 'redefinir' ? contexto.senhaHash : undefined;
    if (!antiga) throw new BadRequestException(linkInvalido);
    const atualizacao = await this.contas
      .updateOne(
        {
          _id: userId,
          senhaHash: antiga,
        },
        {
          $set: { senhaHash },
          $inc: { versaoSenha: 1 },
          $unset: { ultimoLinkSenhaEm: 1 },
        },
      )
      .exec();
    if (!atualizacao.matchedCount) throw new BadRequestException(linkInvalido);
  }
}

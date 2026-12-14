import {
  ConflictException,
  Injectable,
  type OnModuleInit,
} from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type Types } from 'mongoose';
import type { CadastroDto, LoginDto } from './auth.dto';
import type { ContaAtual } from './conta';
import { Conta } from './conta.schema';

@Injectable()
export class ContasService implements OnModuleInit {
  constructor(
    @InjectModel(Conta.name) private readonly contas: Model<Conta>,
    private readonly passwords: PasswordHasher,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.contas.init();
  }

  async cadastrar({
    nome,
    email,
    tipo,
    senha,
  }: CadastroDto): Promise<ContaAtual> {
    const senhaHash = await this.passwords.hash(senha);
    try {
      const conta = await this.contas.create({ nome, email, tipo, senhaHash });
      return this.dadosDaConta(conta);
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new ConflictException('E-mail já cadastrado');
      }
      throw error;
    }
  }

  async validarSenha({ email, senha }: LoginDto) {
    const conta = await this.contas
      .findOne({ email })
      .select('+senhaHash')
      .exec();
    const valida = await this.passwords.verify(senha, conta?.senhaHash);
    return valida && conta
      ? { conta: this.dadosDaConta(conta), versaoSenha: conta.versaoSenha ?? 0 }
      : null;
  }

  async buscarDaSessao(
    id: string,
    versaoSenha: unknown,
  ): Promise<ContaAtual | null> {
    const conta = await this.contas.findById(id).exec();
    return conta && (conta.versaoSenha ?? 0) === (versaoSenha ?? 0)
      ? this.dadosDaConta(conta)
      : null;
  }

  private dadosDaConta(conta: Conta & { _id: Types.ObjectId }): ContaAtual {
    return {
      id: conta._id.toHexString(),
      nome: conta.nome,
      email: conta.email,
      tipo: conta.tipo,
      emailVerificado: conta.emailVerificado,
    };
  }
}

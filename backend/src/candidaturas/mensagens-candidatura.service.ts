import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, isObjectIdOrHexString } from 'mongoose';
import { TipoConta, type ContaAtual } from '../auth/conta';
import { Candidatura } from './candidatura.schema';
import { filtroTitular, idCandidatura } from './candidaturas.service';
import type { EnviarMensagemDto } from './enviar-mensagem.dto';
import {
  limiteMensagem,
  MensagemCandidatura,
  type Remetente,
} from './mensagem-candidatura.schema';

const entrevista = 'Selecionada para entrevista';
const tamanhoPagina = 50;

function remetente(conta: ContaAtual): Remetente {
  return conta.tipo === TipoConta.Empresa ? 'company' : 'engineer';
}

function apresentar(mensagem: MensagemCandidatura & { _id: Types.ObjectId }) {
  return {
    id: mensagem._id.toHexString(),
    party: mensagem.party,
    text: mensagem.text,
    timestamp: mensagem.enviadaEm.getTime(),
  };
}

@Injectable()
export class MensagensCandidaturaService implements OnModuleInit {
  constructor(
    @InjectModel(Candidatura.name)
    private readonly candidaturas: Model<Candidatura>,
    @InjectModel(MensagemCandidatura.name)
    private readonly mensagens: Model<MensagemCandidatura>,
  ) {}

  async onModuleInit() {
    await this.mensagens.init();
  }

  async consultar(conta: ContaAtual, id: string, antesDe?: string) {
    const titular = { _id: idCandidatura(id), ...filtroTitular(conta) };
    if (antesDe !== undefined && !isObjectIdOrHexString(antesDe)) {
      throw new BadRequestException('Página de mensagens inválida.');
    }
    const candidatura = await this.candidaturas
      .findOne(titular)
      .select('status')
      .lean()
      .exec();
    if (!candidatura)
      throw new NotFoundException('Candidatura não encontrada.');

    const candidaturaId = candidatura._id;
    const filtro = antesDe
      ? { candidaturaId, _id: { $lt: new Types.ObjectId(antesDe) } }
      : { candidaturaId };
    const [mensagens, iniciou] = await Promise.all([
      this.mensagens
        .find(filtro)
        .sort({ _id: -1 })
        .limit(tamanhoPagina + 1)
        .lean()
        .exec(),
      this.mensagens.exists({ candidaturaId, party: 'company' }),
    ]);
    const pagina = mensagens.slice(0, tamanhoPagina).reverse();
    return {
      status: candidatura.status,
      disponivel: candidatura.status === entrevista || !!iniciou,
      podeEnviar:
        candidatura.status === entrevista &&
        (remetente(conta) === 'company' || !!iniciou),
      mensagens: pagina.map(apresentar),
      antesDe:
        mensagens.length > tamanhoPagina ? pagina[0]._id.toHexString() : null,
    };
  }

  async enviar(conta: ContaAtual, id: string, dto: EnviarMensagemDto) {
    if (dto.contaId !== conta.id) {
      throw new ForbiddenException(
        'A conta mudou. Entre novamente antes de enviar a mensagem.',
      );
    }
    if (dto.texto.length > limiteMensagem) {
      throw new BadRequestException(
        'Digite uma mensagem com até 2.000 caracteres.',
      );
    }
    const titular = { _id: idCandidatura(id), ...filtroTitular(conta) };
    const candidatura = await this.candidaturas
      .findOne(titular)
      .select('status')
      .lean()
      .exec();
    if (!candidatura)
      throw new NotFoundException('Candidatura não encontrada.');

    const party = remetente(conta);
    const candidaturaId = candidatura._id;
    const filtro = { candidaturaId, party, envioId: dto.envioId };
    const existente = await this.mensagens.findOne(filtro).lean().exec();
    if (existente) return this.confirmarReenvio(existente, dto.texto);

    if (candidatura.status !== entrevista) {
      throw new ConflictException(
        'A candidatura precisa estar selecionada para entrevista para enviar mensagens.',
      );
    }
    if (
      party === 'engineer' &&
      !(await this.mensagens.exists({ candidaturaId, party: 'company' }))
    ) {
      throw new ConflictException(
        'Aguarde a empresa enviar a primeira mensagem.',
      );
    }
    if (!(await this.candidaturas.exists({ ...titular, status: entrevista }))) {
      throw new ConflictException(
        'O status da candidatura mudou. O envio de mensagens foi pausado.',
      );
    }

    try {
      return apresentar(
        await this.mensagens.create({ ...filtro, text: dto.texto }),
      );
    } catch (error) {
      const criada = await this.mensagens
        .findOne(filtro)
        .lean()
        .exec()
        .catch(() => null);
      if (criada) return this.confirmarReenvio(criada, dto.texto);
      throw error;
    }
  }

  private confirmarReenvio(
    mensagem: MensagemCandidatura & { _id: Types.ObjectId },
    texto: string,
  ) {
    if (mensagem.text !== texto) {
      throw new ConflictException(
        'Esta tentativa de envio já foi usada para outra mensagem.',
      );
    }
    return apresentar(mensagem);
  }
}

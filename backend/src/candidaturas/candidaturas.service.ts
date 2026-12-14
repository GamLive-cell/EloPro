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
import {
  ArquivosPerfilService,
  type AnexoPerfil,
} from '../engenheiros/arquivos-perfil.service';
import { EngenheirosService } from '../engenheiros/engenheiros.service';
import type { Engenheiro } from '../engenheiros/entities/engenheiro.entity';
import { calcularMatch, perfilComparavel } from '../vagas/elopro-match';
import { VagasService } from '../vagas/vagas.service';
import type { AtualizarStatusDto } from './candidatura.dto';
import { Candidatura, type PerfilEnviado } from './candidatura.schema';
import { MensagemCandidatura } from './mensagem-candidatura.schema';

export function filtroTitular(conta: ContaAtual) {
  return conta.tipo === TipoConta.Empresa
    ? { empresaId: conta.id }
    : { candidatoId: conta.id };
}

export function idCandidatura(id: string) {
  if (!isObjectIdOrHexString(id))
    throw new BadRequestException('Candidatura inválida.');
  return id;
}

const dataLocal = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Sao_Paulo',
});

function apresentar(
  candidatura: Candidatura & { _id: Types.ObjectId },
  conversaIniciada?: boolean,
) {
  const id = candidatura._id.toHexString();
  const { curriculo } = candidatura;
  return {
    id,
    jobId: candidatura.vagaId,
    job: candidatura.vaga,
    date: dataLocal.format(candidatura.createdAt),
    status: candidatura.status,
    updatedAt: candidatura.updatedAt.toISOString(),
    conversaIniciada,
    applicant: {
      ...candidatura.perfil,
      resume: curriculo
        ? {
            id: curriculo.id.toHexString(),
            name: curriculo.nome,
            size: curriculo.tamanho,
          }
        : undefined,
    },
    match: candidatura.match,
  };
}

function resumoProfissional(
  perfil: Engenheiro,
  jornada: string,
): PerfilEnviado {
  const nivel = {
    INICIANTE: 'Iniciante',
    JUNIOR: 'Júnior',
    PLENO: 'Pleno',
    SENIOR: 'Sênior',
  } as const;
  return {
    name: perfil.nome,
    education: perfil.formacao,
    crea: perfil.crea ?? '',
    level: nivel[perfil.nivelProfissional as keyof typeof nivel],
    months: perfil.experienciaIndustrialMeses ?? 0,
    certifications: Array.from(perfil.certificacoes ?? []),
    skills: Array.from(perfil.habilidades),
    salary: perfil.pretensaoSalarial,
    city: perfil.cidade,
    state: perfil.estado,
    canMove: perfil.disponibilidadeMudanca ?? false,
    schedule: jornada,
    languages: (perfil.idiomas ?? []).map((item) => ({
      name: item.nome,
      level: item.nivel,
    })),
  };
}

@Injectable()
export class CandidaturasService implements OnModuleInit {
  constructor(
    @InjectModel(Candidatura.name)
    private readonly candidaturas: Model<Candidatura>,
    @InjectModel(MensagemCandidatura.name)
    private readonly mensagens: Model<MensagemCandidatura>,
    private readonly vagas: VagasService,
    private readonly engenheiros: EngenheirosService,
    private readonly arquivos: ArquivosPerfilService,
  ) {}

  async onModuleInit() {
    await this.candidaturas.init();
  }

  async listar(conta: ContaAtual) {
    const rows = await this.candidaturas
      .find(filtroTitular(conta))
      .sort({ createdAt: -1, _id: -1 })
      .lean()
      .exec();
    if (!rows.length) return [];
    const ids = await this.mensagens
      .distinct('candidaturaId', {
        candidaturaId: { $in: rows.map((row) => row._id) },
        party: 'company',
      })
      .exec();
    const iniciadas = new Set(ids.map((id) => id.toHexString()));
    return rows.map((row) =>
      apresentar(row, iniciadas.has(row._id.toHexString())),
    );
  }

  async enviar(conta: ContaAtual, vagaId: string) {
    if (!conta.emailVerificado) {
      throw new ForbiddenException({
        code: 'EMAIL_NAO_VERIFICADO',
        message: 'Verifique seu e-mail antes de enviar a candidatura.',
      });
    }
    const candidatoId = new Types.ObjectId(conta.id);
    const filtro = { candidatoId, vagaId };
    const existente = await this.candidaturas.findOne(filtro).lean().exec();
    if (existente)
      return {
        criada: false,
        candidatura: await this.apresentarComConversa(existente),
      };

    const [perfil, oportunidade] = await Promise.all([
      this.engenheiros.findProfile(conta.id),
      this.vagas.buscarComEmpresa(vagaId),
    ]);
    this.verificarVagaAberta(oportunidade.vaga.open);
    if (
      !perfilComparavel(perfil) ||
      !perfil.dadosPessoais ||
      !perfil.jornada ||
      !perfil.idiomas?.length
    ) {
      throw new ConflictException({
        code: 'PERFIL_INCOMPLETO',
        message: 'Preencha e salve seu perfil antes de enviar a candidatura.',
      });
    }

    const curriculo = perfil.curriculo
      ? await this.arquivos.copiarCurriculo(perfil.curriculo)
      : undefined;
    try {
      const { vaga, empresaId } = curriculo
        ? await this.vagas.buscarComEmpresa(vagaId)
        : oportunidade;
      this.verificarVagaAberta(vaga.open);
      const criada = await this.candidaturas.create({
        ...filtro,
        empresaId,
        vaga,
        perfil: resumoProfissional(perfil, perfil.jornada),
        curriculo,
        match: calcularMatch(vaga, perfil),
      });
      return { criada: true, candidatura: apresentar(criada, false) };
    } catch (error) {
      const atual = await this.candidaturas
        .findOne(filtro)
        .lean()
        .exec()
        .catch(() => undefined);
      if (
        curriculo &&
        atual !== undefined &&
        !atual?.curriculo?.id.equals(curriculo.id)
      ) {
        await this.arquivos.remover({ curriculo });
      }
      if (atual)
        return {
          criada: false,
          candidatura: await this.apresentarComConversa(atual),
        };
      throw error;
    }
  }

  async alterarStatus(conta: ContaAtual, id: string, dto: AtualizarStatusDto) {
    const filtro = { _id: idCandidatura(id), empresaId: conta.id };
    if (dto.status !== dto.statusAnterior) {
      const resultado = await this.candidaturas
        .findOneAndUpdate(
          { ...filtro, status: dto.statusAnterior },
          { $set: { status: dto.status } },
          { returnDocument: 'after', runValidators: true },
        )
        .lean()
        .exec();
      if (resultado) return this.apresentarComConversa(resultado);
    }
    const atual = await this.candidaturas.findOne(filtro).lean().exec();
    if (!atual) throw new NotFoundException('Candidatura não encontrada.');
    if (atual.status === dto.status) return this.apresentarComConversa(atual);
    throw new ConflictException(
      'O status foi atualizado em outra sessão. Confira o status atual e tente novamente.',
    );
  }

  async baixarCurriculo(conta: ContaAtual, id: string) {
    const candidatura = await this.candidaturas
      .findOne({
        _id: idCandidatura(id),
        ...filtroTitular(conta),
      })
      .select('curriculo')
      .lean()
      .exec();
    const curriculo: AnexoPerfil | undefined = candidatura?.curriculo;
    if (!curriculo) throw new NotFoundException('Currículo não encontrado.');
    return this.arquivos.servir(
      'curriculo',
      curriculo,
      curriculo.id.toHexString(),
    );
  }

  private async apresentarComConversa(
    candidatura: Candidatura & { _id: Types.ObjectId },
  ) {
    const iniciou = await this.mensagens.exists({
      candidaturaId: candidatura._id,
      party: 'company',
    });
    return apresentar(candidatura, !!iniciou);
  }

  private verificarVagaAberta(aberta: boolean) {
    if (!aberta) {
      throw new ConflictException({
        code: 'VAGA_ENCERRADA',
        message: 'Esta vaga está encerrada.',
      });
    }
  }
}

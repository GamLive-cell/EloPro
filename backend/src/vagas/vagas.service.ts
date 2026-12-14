import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ContaAtual } from '../auth/conta';
import { EmpresasService } from '../empresas/empresas.service';
import { EngenheirosService } from '../engenheiros/engenheiros.service';
import {
  calcularMatch,
  camposVagaMatch,
  perfilComparavel,
} from './elopro-match';
import type { EscreverVagaDto, PublicarVagaDto } from './vaga.dto';
import { Vaga } from './vaga.schema';

function apresentar(
  { _id, contaId: _contaId, publishedAt, ...dados }: Vaga,
  managed = false,
) {
  return {
    ...dados,
    id: _id,
    published: publishedAt.toISOString().slice(0, 10),
    managed,
  };
}

export type VagaPublica = ReturnType<typeof apresentar>;

function areaDaVaga(title: string) {
  return title
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .includes('automacao')
    ? 'Automação industrial'
    : 'Engenharia industrial';
}

function validarFaixa({ salaryMin, salaryMax }: EscreverVagaDto) {
  if (salaryMin != null && salaryMax != null && salaryMin > salaryMax) {
    throw new BadRequestException(
      'O salário máximo deve ser igual ou maior que o mínimo.',
    );
  }
}

@Injectable()
export class VagasService {
  constructor(
    @InjectModel(Vaga.name) private readonly vagas: Model<Vaga>,
    private readonly empresas: EmpresasService,
    private readonly engenheiros: EngenheirosService,
  ) {}

  async abertas() {
    const vagas = await this.vagas
      .find({ open: true })
      .sort({ publishedAt: -1 })
      .lean()
      .exec();
    return vagas.map((vaga) => apresentar(vaga));
  }

  async minhas(contaId: string) {
    const vagas = await this.vagas
      .find({ contaId })
      .sort({ publishedAt: -1 })
      .lean()
      .exec();
    return vagas.map((vaga) => apresentar(vaga, true));
  }

  async buscar(id: string) {
    return (await this.buscarComEmpresa(id)).vaga;
  }

  async buscarComEmpresa(id: string) {
    const vaga = await this.vagas.findById(id).lean().exec();
    if (!vaga) throw new NotFoundException('Vaga não encontrada.');
    return { vaga: apresentar(vaga), empresaId: vaga.contaId };
  }

  async listarMatches(contaId: string) {
    const perfil = await this.engenheiros.findTechnicalProfile(contaId);
    if (!perfilComparavel(perfil))
      return { status: 'perfil-incompleto' as const };

    const vagas = await this.vagas
      .find({ open: true })
      .select(camposVagaMatch)
      .lean()
      .exec();
    return {
      status: 'calculado' as const,
      vagas: vagas.map((vaga) => {
        const { score, pending } = calcularMatch(vaga, perfil);
        return { jobId: vaga._id, score, pendingCount: pending.length };
      }),
    };
  }

  async detalharMatch(contaId: string, id: string) {
    const [perfil, vaga] = await Promise.all([
      this.engenheiros.findTechnicalProfile(contaId),
      this.vagas.findById(id).select(camposVagaMatch).lean().exec(),
    ]);
    if (!vaga) throw new NotFoundException('Vaga não encontrada.');
    if (!perfilComparavel(perfil))
      return { status: 'perfil-incompleto' as const };
    return {
      status: 'calculado' as const,
      resultado: calcularMatch(vaga, perfil),
    };
  }

  async publicar(
    conta: ContaAtual,
    { publicacaoId, salaryMin, salaryMax, ...dados }: PublicarVagaDto,
  ) {
    validarFaixa({ ...dados, salaryMin, salaryMax });
    const filtro = { _id: publicacaoId, contaId: conta.id };
    const empresa = await this.empresas.findProfile(conta.id);
    const context = areaDaVaga(dados.title);
    try {
      const vaga = await this.vagas
        .findOneAndUpdate(
          filtro,
          {
            $setOnInsert: {
              ...dados,
              salaryMin: salaryMin ?? undefined,
              salaryMax: salaryMax ?? undefined,
              context,
              company: empresa?.nomeFantasia || conta.nome,
              companyDescription: empresa?.descricao ?? '',
              open: true,
              publishedAt: new Date(),
            },
          },
          { upsert: true, returnDocument: 'after', runValidators: true },
        )
        .lean()
        .exec();
      return apresentar(vaga, true);
    } catch (erro) {
      if (
        erro &&
        typeof erro === 'object' &&
        'code' in erro &&
        erro.code === 11000
      ) {
        const existente = await this.vagas.findOne(filtro).lean().exec();
        if (existente) return apresentar(existente, true);
        throw new ConflictException(
          'Este identificador de publicação já está em uso.',
        );
      }
      throw erro;
    }
  }

  async editar(contaId: string, id: string, dto: EscreverVagaDto) {
    validarFaixa(dto);
    const { salaryMin, salaryMax, ...dados } = dto;
    const filtro = { _id: id, contaId };
    const vaga = await this.vagas
      .findOneAndUpdate(
        { ...filtro, open: true },
        {
          $set: {
            ...dados,
            context: areaDaVaga(dados.title),
            ...(salaryMin != null ? { salaryMin } : {}),
            ...(salaryMax != null ? { salaryMax } : {}),
          },
          $unset: {
            ...(salaryMin == null ? { salaryMin: 1 } : {}),
            ...(salaryMax == null ? { salaryMax: 1 } : {}),
          },
        },
        { returnDocument: 'after', runValidators: true },
      )
      .lean()
      .exec();
    if (vaga) return apresentar(vaga, true);
    if (await this.vagas.exists(filtro)) {
      throw new ConflictException('Esta vaga já está encerrada.');
    }
    throw new NotFoundException('Vaga não encontrada.');
  }

  async encerrar(contaId: string, id: string) {
    const vaga = await this.vagas
      .findOneAndUpdate(
        { _id: id, contaId },
        { $set: { open: false } },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
    if (!vaga) throw new NotFoundException('Vaga não encontrada.');
    return apresentar(vaga, true);
  }
}

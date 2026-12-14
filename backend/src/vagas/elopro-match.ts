import type { PerfilTecnico } from '../engenheiros/engenheiros.service';
import type { EscreverVagaDto } from './vaga.dto';

export const camposVagaMatch =
  'education level min certifications skills city state mode considerMove salaryMin salaryMax';

type VagaMatch = Pick<
  EscreverVagaDto,
  | 'education'
  | 'level'
  | 'min'
  | 'certifications'
  | 'skills'
  | 'city'
  | 'state'
  | 'mode'
  | 'considerMove'
  | 'salaryMin'
  | 'salaryMax'
>;

const niveis = new Map([
  ['INICIANTE', 'Iniciante'],
  ['JUNIOR', 'Júnior'],
  ['PLENO', 'Pleno'],
  ['SENIOR', 'Sênior'],
]);

function normalizar(valor: string): string {
  return valor
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s\p{Dash_Punctuation}]+/gu, ' ')
    .trim();
}

function chaveCertificacao(valor: string): string {
  return normalizar(valor).replace(/^nr\s*(\d+)$/, 'nr $1');
}

function itensUnicos(itens: string[], chave: (item: string) => string) {
  const unicos = new Map<string, string>();
  for (const item of itens) {
    const id = chave(item);
    if (id && !unicos.has(id)) unicos.set(id, item.trim());
  }
  return unicos;
}

export function perfilComparavel(
  perfil: PerfilTecnico | null,
): perfil is PerfilTecnico {
  return Boolean(
    perfil?.formacao?.trim() &&
    niveis.has(perfil.nivelProfissional) &&
    perfil.habilidades?.some((item) => normalizar(item)),
  );
}

function compararSalario(vaga: VagaMatch, pretensao?: number) {
  if (pretensao == null) return 'Não informada';
  if (vaga.salaryMin == null && vaga.salaryMax == null)
    return 'Faixa não divulgada';
  if (vaga.salaryMin != null && pretensao < vaga.salaryMin)
    return 'Abaixo da faixa';
  if (vaga.salaryMax != null && pretensao > vaga.salaryMax)
    return 'Acima da faixa';
  return 'Dentro da faixa';
}

function compararMobilidade(vaga: VagaMatch, perfil: PerfilTecnico) {
  if (vaga.mode === 'Remoto') return 'A vaga é remota';
  if (!vaga.considerMove) return 'A vaga não considera mudança';
  if (!perfil.cidade || !perfil.estado) return 'Localização não informada';
  if (
    normalizar(perfil.cidade) === normalizar(vaga.city) &&
    normalizar(perfil.estado) === normalizar(vaga.state)
  ) {
    return 'Reside na cidade da vaga';
  }
  return perfil.disponibilidadeMudanca
    ? 'Disponibilidade para mudança informada'
    : 'Sem disponibilidade para mudança';
}

export function calcularMatch(vaga: VagaMatch, perfil: PerfilTecnico) {
  const nivel = niveis.get(perfil.nivelProfissional);
  const meses = perfil.experienciaIndustrialMeses ?? 0;
  const certs = new Set((perfil.certificacoes ?? []).map(chaveCertificacao));
  const skills = new Set((perfil.habilidades ?? []).map(normalizar));
  const required = [
    {
      key: 'education',
      label: 'Formação',
      expected: vaga.education,
      actual: perfil.formacao,
      ok: normalizar(perfil.formacao) === normalizar(vaga.education),
    },
    {
      key: 'level',
      label: 'Nível profissional',
      expected: vaga.level,
      actual: nivel ?? 'Não informado',
      ok: nivel === vaga.level,
    },
  ];
  if (vaga.min > 0) {
    required.push({
      key: 'experience',
      label: 'Experiência industrial',
      expected: vaga.min + (vaga.min === 1 ? ' mês ou mais' : ' meses ou mais'),
      actual: meses + (meses === 1 ? ' mês' : ' meses'),
      ok: meses >= vaga.min,
    });
  }
  for (const [key, label] of itensUnicos(
    vaga.certifications ?? [],
    chaveCertificacao,
  )) {
    const ok = certs.has(key);
    required.push({
      key: 'certification:' + key,
      label,
      expected: 'Certificação obrigatória',
      actual: ok ? 'Informada no perfil' : 'Não informada no perfil',
      ok,
    });
  }
  const desirable = [...itensUnicos(vaga.skills ?? [], normalizar)].map(
    ([key, label]) => ({ key: 'skill:' + key, label, ok: skills.has(key) }),
  );
  const pending = required.filter((item) => !item.ok);
  const total = required.length + desirable.length;
  const attended =
    required.length -
    pending.length +
    desirable.filter((item) => item.ok).length;
  return {
    score: Math.floor((attended * 100) / total),
    attended,
    total,
    required,
    desirable,
    pending,
    salary: compararSalario(vaga, perfil.pretensaoSalarial),
    mobility: compararMobilidade(vaga, perfil),
  };
}

import { ehStatusEmValidacao } from './metricas/regras'
import type { ChangelogEntry } from './jira'
import type { DashboardData, EpicDetail, Iniciativa } from './types'
import type { EpicConsiderado, WeeklyData } from './weekly'
import { limparDescricao } from './report-utils'
import { contarHipoteses } from './hipoteses'
import { montarOnde, type SemanalOnde } from './semanal-onde'
import { entradaDeEpic, entradaDeIniciativa, montarGovernanca, type EntradaGov, type SemanalGovernanca } from './semanal-governanca'

/**
 * Aba "Semanal" — reproduz o deck do Comitê beOn Labs (V7) com dados do Jira.
 *
 * Reaproveita a classificação já usada na Weekly (buildWeeklyData) para que
 * os números das duas abas batam: as fases vêm de WeeklyData.stages e aqui
 * só buscamos de volta a Iniciativa/Epic de cada linha para montar os campos
 * ricos que o deck mostra (benefício numérico, diretor, ponto focal etc.).
 *
 * Mapeamento das 5 fatias do total de experimentos (slide "beOn Labs"):
 * - Em Exploração: Epics no Backlog do board de Experimentação.
 * - Em andamento: Epics em refinamento + em andamento + em validação (regra única em lib/metricas/regras.ts).
 * - Hipóteses validadas: Epics concluídos com o campo Hipótese = Validada no Jira (lib/hipoteses.ts).
 * - Hipóteses refutadas: Epics concluídos com o campo Hipótese = Refutada.
 * - Cancelados: Epics cancelados.
 * - Em Exploração: o restante (backlog, pronto) — as 5 fatias somam o total.
 */

export type SemanalSecaoId = 'escala' | 'aguardando' | 'piloto' | 'andamento' | 'backlog'

export interface SemanalRow {
  key: string
  nome: string
  descricao: string
  situacao: string | null      // Sit. Atual / Observação
  pendencia: string | null     // Pendência
  lab: string | null           // Laboratório responsável
  diretor: string | null       // Sponsor
  pontoFocal: string | null    // Business Owner
  area: string | null          // Domínio
  beneficio: number | null     // R$
  estrategico: boolean
  previsao: string | null      // Data limite (duedate)
  fase: string                 // nome do status no Jira
  /** Outras linhas da mesma lista vinculadas a esta no Jira ("Iniciativas conectadas"). */
  conectadas?: string[]
  /** Quanto do prazo já passou (só nos experimentos em andamento com início conhecido). */
  progresso?: ProgressoPrazo | null
  /** Ativo hoje no board, mas criado antes do período: entra no cartão sem o valor (ver AtivosDeAntes). */
  antesDoPeriodo?: boolean
}

/**
 * Exceção dos cartões Exploração, Experimentação e Piloto: o que está ativo HOJE nessas colunas do board e foi criado
 * antes do período escolhido (que inclui hoje) também entra no cartão, para o número bater com o board. Entra na
 * quantidade e na lista, sem o valor: o benefício dele fica no período em que contou (não soma em dois anos). As
 * fatias do topo e o resto do painel seguem a regra do período. Em escala não tem exceção.
 */
export interface AtivosDeAntes {
  rows: Partial<Record<'backlog' | 'andamento' | 'aguardando' | 'piloto', SemanalRow[]>>
  /** Os itens das listas (para o DETALHES). */
  itens: Record<string, EpicDetail>
}

export type SituacaoPrazo = 'no-prazo' | 'atencao' | 'atrasado' | 'sem-previsao'

export interface ProgressoPrazo {
  inicio: string               // AAAA-MM-DD — entrada em "Em andamento"
  pct: number | null           // % do prazo decorrido (passa de 100 quando atrasa); null sem previsão
  diasRestantes: number | null // negativo quando atrasado
  situacao: SituacaoPrazo
}

/** A partir de quantos % do prazo decorrido o experimento entra em atenção. */
export const PRAZO_ATENCAO_PCT = 80

const diaDe = (aaaammdd: string) => Math.round(Date.parse(`${aaaammdd.slice(0, 10)}T12:00:00Z`) / 86_400_000)

/** "Hoje" no fuso de Brasília, como AAAA-MM-DD. */
export function hojeEmBrasilia(iso: string): string {
  return new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
}

/** Data (AAAA-MM-DD) da primeira entrada do Epic em "Em andamento", pelo histórico de status. */
export function inicioDaExecucao(changelog: ChangelogEntry[] | undefined): string | null {
  const entradas = (changelog ?? [])
    .filter(c => c.items.some(it => it.field === 'status' && ((it as { to?: string }).to === '3' || /em andamento|in progress/i.test(it.toString ?? ''))))
    .map(c => c.created)
    .sort()
  return entradas[0]?.slice(0, 10) ?? null
}

/** Prazo decorrido entre o início da execução e a previsão de conclusão, no dia `hoje` (AAAA-MM-DD). */
export function progressoDoPrazo(inicio: string, previsao: string | null, hoje: string): ProgressoPrazo {
  if (!previsao) return { inicio, pct: null, diasRestantes: null, situacao: 'sem-previsao' }
  const total = Math.max(1, diaDe(previsao) - diaDe(inicio))
  const pct = Math.max(0, Math.round(((diaDe(hoje) - diaDe(inicio)) / total) * 100))
  const diasRestantes = diaDe(previsao) - diaDe(hoje)
  const situacao: SituacaoPrazo = diasRestantes < 0 ? 'atrasado' : pct >= PRAZO_ATENCAO_PCT ? 'atencao' : 'no-prazo'
  return { inicio, pct, diasRestantes, situacao }
}

export interface SemanalSecao {
  id: SemanalSecaoId
  titulo: string
  subtitulo?: string
  divisor: string[]            // texto do slide divisor (linhas)
  rows: SemanalRow[]
}

export interface SemanalFatia {
  id: 'exploracao' | 'andamento' | 'validadas' | 'refutadas' | 'cancelados'
  label: string
  quantidade: number
  pct: number
  /** Percentual com uma casa decimal (painel). */
  pctDecimal: number
}

export interface SemanalMetrica {
  titulo: string
  descricao: string
  pct: number
}

/** O que compõe o benefício potencial total (botão DETALHES do slide de resumo). */
export interface SemanalBeneficioDetalhe {
  itens: EpicConsiderado[]
  fora: { cancelados: number; refutados: number }
  /** Benefícios validados pelo Financeiro no período (contam no Validado, não no potencial). */
  validados?: import('./estrategia/validados').BeneficioValidado[]
}

export interface SemanalResumo {
  totalExperimentos: number
  fatias: SemanalFatia[]
  /** Benefício potencial: o que ainda não foi validado (sem cancelados, refutados e o já validado). */
  beneficioTotal: number
  /** Benefício validado pelo Financeiro até o fim do período (lib/estrategia/validados.ts), o mesmo da Estratégia. */
  beneficioValidado: number
  beneficioDetalhe: SemanalBeneficioDetalhe
  exploracao: { oportunidades: number; ideiasNaoAvaliadas: number; beneficio: number }
  experimentacao: { experimentos: number; beneficio: number }
  piloto: {
    total: number
    aguardando: { quantidade: number; beneficio: number }
    execucao: {
      quantidade: number
      beneficio: number
      // Quando um único piloto concentra a maior parte do benefício, o deck o
      // destaca à parte para não distorcer a leitura dos demais.
      destaque: { key?: string; nome: string; beneficio: number } | null
      demais: { quantidade: number; beneficio: number } | null
    }
  }
  escala: { experimentos: number; beneficio: number }
  metricas: SemanalMetrica[]
}

export interface SemanalMotivoCancelamento {
  motivo: string
  descricao: string | null
  quantidade: number
  pct: number                  // % do total de cancelados, com uma casa decimal
}

export interface SemanalCancelamento {
  total: number
  /** Total de experimentos (para o peso dos cancelados). */
  totalExperimentos?: number
  /** De onde vem o motivo: o campo "Saída" do épico ou, sem Saída preenchida, o Motivo de Bloqueio. */
  fonte?: 'saida' | 'bloqueio'
  motivos: SemanalMotivoCancelamento[]   // até 5 linhas; o excedente vira "Outros motivos"
  /** Quanto os dois principais motivos concentram (slide: "87,4% dos cancelamentos…"). */
  destaque: { pct: number; motivos: string[] } | null
}

/** Os números clicáveis do Painel de experimentos: cada um abre a lista do que ele conta. */
export type ListaDoPainel =
  | 'total' | 'exploracao' | 'andamento' | 'validadas' | 'refutadas' | 'cancelados' | 'potencial' | 'validado'
  | 'meio-exploracao' | 'meio-experimentacao' | 'meio-piloto' | 'meio-aguardando' | 'meio-execucao' | 'meio-outlier' | 'meio-escala'

/** Título e regra de cada lista (aparecem no topo da lista, para conferir com o Jira). */
export const LISTAS_DO_PAINEL: Record<ListaDoPainel, { titulo: string; regra: string; iniciativas?: boolean }> = {
  total: { titulo: 'Experimentos', regra: 'Todos os experimentos (épicos) do board de Experimentação, com os filtros do painel.' },
  exploracao: { titulo: 'Em exploração', regra: 'Experimentos que não estão em andamento, concluídos nem cancelados: a coluna Backlog e as outras fases em aberto, como Pronto para execução.' },
  andamento: { titulo: 'Em andamento', regra: 'Experimentos nas colunas Em refinamento, Em andamento e Em validação do board de Experimentação.' },
  validadas: { titulo: 'Hipóteses validadas', regra: 'Experimentos concluídos com o campo Hipótese = Validada no Jira. Com o campo vazio, vale a etapa da iniciativa (Aguardando piloto, Em piloto ou Em escala). Conta experimentos, não iniciativas: uma iniciativa em piloto com o experimento ainda em aberto não entra aqui.' },
  refutadas: { titulo: 'Hipóteses refutadas', regra: 'Experimentos concluídos com o campo Hipótese = Refutada no Jira. Com o campo vazio, a iniciativa que não seguiu para Aguardando piloto, Em piloto ou Em escala.' },
  cancelados: { titulo: 'Cancelados', regra: 'Experimentos cancelados no board de Experimentação.' },
  potencial: { titulo: 'Benefício potencial', regra: 'O que ainda não foi validado: experimentos em aberto, hipóteses validadas e os que continuam em outro ciclo, sem cancelados, refutados e o já validado. O mesmo experimento repetido em ciclos conta uma vez só.' },
  validado: { titulo: 'Benefício validado', regra: 'Validado pelo Financeiro (a mesma lista da Estratégia), a partir do ano da validação. Sponsor = diretor; BO = ponto focal.', iniciativas: true },
  'meio-exploracao': { titulo: 'Exploração: oportunidades', regra: 'Os mesmos de Em exploração: Backlog e as outras fases em aberto, como Pronto para execução.' },
  'meio-experimentacao': { titulo: 'Experimentação', regra: 'Os mesmos de Em andamento: colunas Em refinamento, Em andamento e Em validação.' },
  'meio-piloto': { titulo: 'Piloto', regra: 'Iniciativas nas colunas Aguardando piloto e Em piloto (Em execução) do board de Ideação.', iniciativas: true },
  'meio-aguardando': { titulo: 'Piloto: aguardando', regra: 'Iniciativas na coluna Aguardando piloto do board de Ideação.', iniciativas: true },
  'meio-execucao': { titulo: 'Piloto: em execução', regra: 'Iniciativas na coluna Em piloto (Em execução) do board de Ideação, sem o outlier, que aparece à parte.', iniciativas: true },
  'meio-outlier': { titulo: 'Piloto: outlier', regra: 'O piloto em execução que concentra mais da metade do benefício dos pilotos: faz parte do Em execução e aparece à parte para não distorcer a leitura.', iniciativas: true },
  'meio-escala': { titulo: 'Em escala', regra: 'Iniciativas nas colunas Em escala e Finalizado do board de Ideação.', iniciativas: true },
}

/** O que cada número clicável do painel conta: os itens (épicos e iniciativas, já com os campos da tela) e as listas. */
export interface DetalhesDoPainel {
  itens: Record<string, EpicDetail>
  listas: Record<ListaDoPainel, string[]>
}

export interface SemanalData {
  geradoEm: string
  resumo: SemanalResumo
  /** Slide "Governança beOn Labs": áreas × fases, com cada experimento ou iniciativa como bolinha. */
  governanca: SemanalGovernanca
  cancelamento: SemanalCancelamento
  secoes: SemanalSecao[]
  isSample: boolean
  /** Quem compõe cada número do Painel de experimentos (para a lista que abre ao clicar). */
  detalhes?: DetalhesDoPainel
  /** Slide "Onde o beOn Labs está presente na Claro" (lib/semanal-onde.ts). */
  onde?: SemanalOnde
  /** Filtros de período e laboratório aplicados (lib/semanal-filtros.ts); sem o campo, sem filtro. */
  filtros?: import('./semanal-filtros').FiltrosSemanal
}

function pct(count: number, total: number): number {
  return total > 0 ? Math.round((count / total) * 100) : 0
}

/** Percentuais inteiros que somam exatamente 100 (maior resto). */
export function percentuaisInteiros(valores: number[]): number[] {
  const total = valores.reduce((a, b) => a + b, 0)
  if (total <= 0) return valores.map(() => 0)
  const brutos = valores.map(v => (v / total) * 100)
  const base = brutos.map(Math.floor)
  let falta = 100 - base.reduce((a, b) => a + b, 0)
  const ordem = brutos.map((b, i) => [b - Math.floor(b), i] as const).sort((a, b) => b[0] - a[0])
  for (const [, i] of ordem) {
    if (falta <= 0) break
    base[i]++
    falta--
  }
  return base
}

// Descrições do deck para as categorias de "Motivo de Bloqueio" do Jira.
const DESCRICAO_MOTIVO: Record<string, string> = {
  'inatividade do ponto focal': 'O experimento foi encerrado devido à ausência de acompanhamento ou retorno do responsável.',
  'direcionado para outra area': 'O experimento foi transferido para outra área mais aderente ao tema ou escopo.',
  'dados insuficientes para execucao': 'Não havia informações/dados suficientes para validar ou conduzir o experimento.',
  'despriorizado pelo solicitante': 'O solicitante optou por não dar continuidade à iniciativa naquele momento.',
  'ferramentas/solucoes existentes': 'Foi identificada uma solução já disponível que atendia à necessidade levantada.',
  'motivo nao registrado': 'Cancelado sem motivo preenchido no Jira.',
  'saida nao preenchida': 'Cancelado sem o campo Saída preenchido no Jira.',
  'outros motivos': 'Demais motivos registrados no Jira.',
}
const chaveMotivo = (m: string) => m.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const pct1 = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0)

/**
 * Slide "Principais motivos de cancelamento": até 5 motivos, do maior para o menor. Cancelados sem motivo
 * no Jira ficam numa linha a mais, a última, e fora do destaque (que soma os dois principais motivos registrados).
 */
export function montarCancelamento(
  motivos: { motivo: string; count: number }[],
  extra: { fonte?: 'saida' | 'bloqueio'; totalExperimentos?: number } = {},
): SemanalCancelamento {
  const validos = motivos.filter(m => m.count > 0)
  const semMotivo = validos.filter(m => ['motivo nao registrado', 'saida nao preenchida'].includes(chaveMotivo(m.motivo)))
  const registrados = validos.filter(m => !semMotivo.includes(m)).sort((a, b) => b.count - a.count)
  const total = validos.reduce((s, m) => s + m.count, 0)
  const vagas = 5
  const linhas = [
    ...(registrados.length > vagas
      ? [...registrados.slice(0, vagas - 1), { motivo: 'Outros motivos', count: registrados.slice(vagas - 1).reduce((s, m) => s + m.count, 0) }]
      : registrados),
    ...semMotivo,
  ]
  const principais = registrados.slice(0, 2)
  return {
    total,
    ...(extra.fonte ? { fonte: extra.fonte } : {}),
    ...(extra.totalExperimentos ? { totalExperimentos: extra.totalExperimentos } : {}),
    motivos: linhas.map(m => ({
      motivo: m.motivo, descricao: DESCRICAO_MOTIVO[chaveMotivo(m.motivo)] ?? null, quantidade: m.count, pct: pct1(m.count, total),
    })),
    destaque: principais.length
      ? { pct: pct1(principais.reduce((s, m) => s + m.count, 0), total), motivos: principais.map(m => m.motivo) }
      : null,
  }
}

const soma = (rows: SemanalRow[]) => rows.reduce((acc, r) => acc + (r.beneficio ?? 0), 0)

/** Estratégicos primeiro, depois maior benefício potencial, depois nome. */
export function ordenarRows(rows: SemanalRow[]): SemanalRow[] {
  return [...rows].sort((a, b) =>
    Number(b.estrategico) - Number(a.estrategico) ||
    (b.beneficio ?? -1) - (a.beneficio ?? -1) ||
    a.nome.localeCompare(b.nome, 'pt-BR'))
}

function texto(v: string | null | undefined): string | null {
  const t = (v ?? '').trim()
  return t ? t : null
}

const ROTULO_SITUACAO = /(sit(?:\.|ua[cç][aã]o)?\s*atual|pend[eê]ncias?)\s*:/gi
const limpar = (t: string) => t.replace(/\s+/g, ' ').replace(/^[\s\-–—|;,.]+|[\s\-–—|;,]+$/g, '').trim()

/**
 * Separa o comentário do Jira em situação atual e pendência, como o deck mostra ("Sit Atual: … / Pendência: …").
 * Sem esses rótulos, o comentário inteiro é a situação atual.
 */
export function separarSituacao(comentario: string | null | undefined): { situacao: string | null; pendencia: string | null } {
  const t = (comentario ?? '').trim()
  if (!t) return { situacao: null, pendencia: null }
  const marcas = [...t.matchAll(ROTULO_SITUACAO)]
  if (!marcas.length) return { situacao: limpar(t) || null, pendencia: null }
  const partes: { situacao: string[]; pendencia: string[] } = { situacao: [], pendencia: [] }
  const antes = limpar(t.slice(0, marcas[0].index))
  if (antes) partes.situacao.push(antes)
  marcas.forEach((m, i) => {
    const fim = i + 1 < marcas.length ? marcas[i + 1].index : t.length
    const conteudo = limpar(t.slice((m.index ?? 0) + m[0].length, fim))
    if (conteudo) partes[/^pend/i.test(m[1]) ? 'pendencia' : 'situacao'].push(conteudo)
  })
  return { situacao: partes.situacao.join(' ') || null, pendencia: partes.pendencia.join(' ') || null }
}

/** Mantém juntas, em sequência, as linhas vinculadas entre si (só os vínculos dentro da mesma lista contam). */
export function juntarConectadas(rows: (SemanalRow & { vinculos?: string[] })[]): SemanalRow[] {
  const naLista = new Set(rows.map(r => r.key))
  const viz = new Map<string, Set<string>>(rows.map(r => [r.key, new Set<string>()]))
  for (const r of rows) for (const k of r.vinculos ?? []) {
    if (!naLista.has(k) || k === r.key) continue
    viz.get(r.key)!.add(k)
    viz.get(k)!.add(r.key)
  }
  const porChave = new Map(rows.map(r => [r.key, r]))
  const saida: SemanalRow[] = []
  const usado = new Set<string>()
  for (const r of rows) {
    if (usado.has(r.key)) continue
    // O grupo inteiro entra na posição do primeiro (o mais importante pela ordenação), na ordem original.
    const grupo = new Set([r.key]), fila = [r.key]
    while (fila.length) for (const k of viz.get(fila.shift()!)!) if (!grupo.has(k)) { grupo.add(k); fila.push(k) }
    for (const g of rows.filter(x => grupo.has(x.key))) {
      usado.add(g.key)
      const { vinculos: _v, ...linha } = porChave.get(g.key)!
      const conectadas = [...viz.get(g.key)!]
      saida.push(conectadas.length ? { ...linha, conectadas } : linha)
    }
  }
  return saida
}

// Prioridade "Highest" no Jira = iniciativa estratégica (estrela no deck).
const ehEstrategico = (e: EpicDetail) => e.prioridade === 'Highest'

type RowComVinculos = SemanalRow & { vinculos?: string[] }

function rowFromEpic(e: EpicDetail, labDaIniciativa: Map<string, string | null>): RowComVinculos {
  const sit = separarSituacao(e.statusDetalhado)
  return {
    key: e.key,
    nome: e.nome,
    descricao: limparDescricao(e.descricao),
    situacao: sit.situacao,
    pendencia: sit.pendencia ?? texto(e.motivoBloqueio),
    vinculos: e.conectadas ?? [],
    lab: texto(labDaIniciativa.get(e.parentKey ?? '') ?? e.timeResponsavel),
    diretor: texto(e.sponsor),
    pontoFocal: texto(e.bo),
    area: texto(e.dominio),
    beneficio: e.beneficioQuantitativo && e.beneficioQuantitativo > 0 ? e.beneficioQuantitativo : null,
    estrategico: ehEstrategico(e),
    previsao: e.duedate ?? null,
    fase: e.status.name,
  }
}

/**
 * Benefício de uma iniciativa nos cartões e listas (Aguardando piloto, Piloto, Em escala): o dos ÉPICOS dela (soma dos
 * experimentos do período, sem cancelados e sem o benefício repetido) e, só quando nenhum épico tem benefício, o campo
 * da própria iniciativa. Um ou outro, nunca os dois somados. É a mesma base do benefício potencial, que soma os épicos.
 */
export function beneficioDaIniciativa(i: Pick<Iniciativa, 'beneficioQuantitativo' | 'beneficioQuantitativoTotal'>): number | null {
  if (i.beneficioQuantitativoTotal > 0) return i.beneficioQuantitativoTotal
  return i.beneficioQuantitativo && i.beneficioQuantitativo > 0 ? i.beneficioQuantitativo : null
}

function rowFromIniciativa(i: Iniciativa): RowComVinculos {
  // Situação/pendência (e a Observação de Em escala): o último comentário da própria Iniciativa; sem ele, o do Epic
  // filho mais recente que tiver, com o Motivo de Bloqueio como pendência.
  const epicsRecentes = [...i.epics].sort((a, b) => (b.criadoEm ?? '').localeCompare(a.criadoEm ?? ''))
  const daIniciativa = separarSituacao(i.statusDetalhado)
  const doEpic = separarSituacao(epicsRecentes.find(e => texto(e.statusDetalhado))?.statusDetalhado)
  const beneficio = beneficioDaIniciativa(i)
  return {
    key: i.key,
    nome: i.nome,
    descricao: limparDescricao(i.descricao ?? epicsRecentes[0]?.descricao ?? null),
    situacao: daIniciativa.situacao ?? (daIniciativa.pendencia ? null : doEpic.situacao),
    pendencia: daIniciativa.pendencia ?? (daIniciativa.situacao ? null : doEpic.pendencia ?? texto(epicsRecentes.find(e => texto(e.motivoBloqueio))?.motivoBloqueio)),
    vinculos: i.conectadas ?? [],
    lab: texto(i.timeResponsavel),
    diretor: texto(i.sponsor ?? i.sponsors[0]),
    pontoFocal: texto(i.bo ?? epicsRecentes.find(e => texto(e.bo))?.bo),
    area: texto(i.dominio ?? i.dominios[0]),
    beneficio,
    estrategico: i.epics.some(ehEstrategico),
    previsao: null,
    fase: i.status.name,
  }
}

export function buildSemanalData(data: DashboardData, weekly: WeeklyData, epicChangelogs: Record<string, ChangelogEntry[]> = {}, ativosDeAntes?: AtivosDeAntes): SemanalData {
  const iniByKey = new Map(data.iniciativas.map(i => [i.key, i]))
  const epicByKey = new Map(data.allEpics.map(e => [e.key, e]))
  const labDaIniciativa = new Map(data.iniciativas.map(i => [i.key, i.timeResponsavel ?? null]))
  const stage = (id: string) => weekly.stages.find(s => s.id === id)

  const epicRows = (id: string) => (stage(id)?.experimentos ?? [])
    .map(r => epicByKey.get(r.key)).filter((e): e is EpicDetail => !!e)
    .map(e => rowFromEpic(e, labDaIniciativa))
  const iniRows = (id: string) => (stage(id)?.experimentos ?? [])
    .map(r => iniByKey.get(r.key)).filter((i): i is Iniciativa => !!i)
    .map(rowFromIniciativa)

  // Em exploração: o que não está em andamento, concluído nem cancelado (Backlog e as outras fases em aberto, como
  // Pronto para execução). A mesma lista no topo, no meio do painel e na que abre ao clicar.
  const statusDaIniciativa = new Map(data.iniciativas.map(i => [i.key, i.status]))
  const hipoteses = contarHipoteses(data.allEpics, e => (e.parentKey ? statusDaIniciativa.get(e.parentKey) : null))
  const naoExploracao = new Set([
    ...(stage('andamento')?.experimentos ?? []), ...(stage('cancelados')?.experimentos ?? []),
  ].map(r => r.key).concat(hipoteses.validadas.map(e => e.key), hipoteses.refutadas.map(e => e.key)))
  const exploracaoEpics = data.allEpics.filter(e => !naoExploracao.has(e.key))
  const backlog = juntarConectadas(ordenarRows(exploracaoEpics.map(e => rowFromEpic(e, labDaIniciativa))))
  // Barra de progresso dos experimentos em andamento: prazo decorrido desde a entrada em "Em andamento".
  const hoje = hojeEmBrasilia(weekly.geradoEm)
  const andamento = juntarConectadas(ordenarRows(epicRows('andamento').map(r => {
    const e = epicByKey.get(r.key)
    const inicio = inicioDaExecucao(epicChangelogs[r.key]) ?? e?.criadoEm?.slice(0, 10) ?? null
    return { ...r, progresso: inicio ? progressoDoPrazo(inicio, r.previsao, hoje) : null }
  })))
  const aguardando = juntarConectadas(ordenarRows(iniRows('aguardando')))
  const piloto = juntarConectadas(ordenarRows(iniRows('piloto')))
  const escala = juntarConectadas(ordenarRows(iniRows('escala')))
  const cancelados = stage('cancelados')?.quantidade ?? 0
  // Exceção dos cartões (AtivosDeAntes): os ativos de hoje criados antes do período, sem o valor.
  const deAntes = (id: keyof AtivosDeAntes['rows'], rows: SemanalRow[]): SemanalRow[] => {
    const ja = new Set(rows.map(r => r.key))
    return (ativosDeAntes?.rows[id] ?? []).filter(r => !ja.has(r.key)).map(r => ({ ...r, beneficio: null, antesDoPeriodo: true }))
  }
  const antes = { backlog: deAntes('backlog', backlog), andamento: deAntes('andamento', andamento), aguardando: deAntes('aguardando', aguardando), piloto: deAntes('piloto', piloto) }

  // Hipóteses sempre em épicos (lib/hipoteses.ts): concluídos com a iniciativa em aguardando piloto, piloto ou escala
  // são validadas; os demais concluídos, refutadas.
  const total = weekly.experimentosAprovados
  const validadas = hipoteses.validadas.length
  const refutadas = hipoteses.refutadas.length
  const exploracao = exploracaoEpics.length

  // Quadro de Governança: as mesmas fases da Weekly, com Em andamento separado de Em validação.
  const epicsDe = (id: string) => (stage(id)?.experimentos ?? []).map(r => epicByKey.get(r.key)).filter((e): e is EpicDetail => !!e)
  const inisDe = (id: string) => (stage(id)?.experimentos ?? []).map(r => iniByKey.get(r.key)).filter((i): i is Iniciativa => !!i)
  const emValidacao = (e: EpicDetail) => ehStatusEmValidacao(e.status)
  const andamentoEpics = epicsDe('andamento')

  const resumo = montarResumo({
    total, backlog, andamento, aguardando, piloto, escala, cancelados, validadas, refutadas, exploracao,
    antes: { backlog: antes.backlog.length, andamento: antes.andamento.length, aguardando: antes.aguardando.length, piloto: antes.piloto.length },
    ideiasNaoAvaliadas: weekly.pendenteAnalise.quantidade,
    beneficioTotal: weekly.beneficioConsiderado,
    beneficioValidado: weekly.beneficioValidado ?? 0,
    beneficioDetalhe: { itens: weekly.epicsConsiderados, fora: weekly.foraDaConta, validados: weekly.validados },
    semBeneficio: weekly.semBeneficio.count,
    semSponsor: weekly.semSponsor.count,
    epicsAtivos: weekly.semBeneficio.base,
  })

  // Quem compõe cada número do painel (a lista que abre ao clicar)
  const itens: Record<string, EpicDetail> = {}
  const chavesDeEpics = (es: EpicDetail[]) => es.map(e => { itens[e.key] = itemDoPainel(e); return e.key })
  const chavesDeInis = (is: Iniciativa[]) => is.map(i => { itens[i.key] = itemDeIniciativa(i); return i.key })
  const keysDe = (rows: SemanalRow[]) => rows.map(r => r.key)
  const chavesDeAntes = (rows: SemanalRow[]) => rows.map(r => { const it = ativosDeAntes?.itens[r.key]; if (it) itens[r.key] = it; return r.key })
  const chavesAndamento = chavesDeEpics(andamentoEpics)
  const chavesCancelados = chavesDeEpics(epicsDe('cancelados'))
  const chavesValidadas = chavesDeEpics(hipoteses.validadas)
  const chavesRefutadas = chavesDeEpics(hipoteses.refutadas)
  const potencialEpics = weekly.epicsConsiderados.filter(c => !c.validado).map(c => epicByKey.get(c.key)).filter((e): e is EpicDetail => !!e)
  const destaqueKey = resumo.piloto.execucao.destaque?.key
  const validadosItens = (weekly.validados ?? []).map(itemDeValidado)
  for (const v of validadosItens) itens[`validado:${v.key}`] = v
  const detalhes: DetalhesDoPainel = {
    itens,
    listas: {
      total: chavesDeEpics(data.allEpics),
      exploracao: exploracaoEpics.map(e => e.key),
      andamento: chavesAndamento,
      validadas: chavesValidadas,
      refutadas: chavesRefutadas,
      cancelados: chavesCancelados,
      potencial: chavesDeEpics(potencialEpics),
      validado: validadosItens.map(v => `validado:${v.key}`),
      'meio-exploracao': [...chavesDeEpics(exploracaoEpics), ...chavesDeAntes(antes.backlog)],
      'meio-experimentacao': [...chavesAndamento, ...chavesDeAntes(antes.andamento)],
      'meio-piloto': [...chavesDeInis([...inisDe('aguardando'), ...inisDe('piloto')]), ...chavesDeAntes([...antes.aguardando, ...antes.piloto])],
      'meio-aguardando': [...keysDe(aguardando), ...chavesDeAntes(antes.aguardando)],
      'meio-execucao': [...keysDe(piloto).filter(k => k !== destaqueKey), ...chavesDeAntes(antes.piloto)],
      'meio-outlier': destaqueKey ? [destaqueKey] : [],
      'meio-escala': chavesDeInis(inisDe('escala')),
    },
  }

  return {
    geradoEm: weekly.geradoEm,
    isSample: weekly.isSample,
    detalhes,
    // Os ativos do slide "Onde" são os itens destes cartões (a soma bate com o painel).
    onde: montarOnde(data, [
      { estagio: 'exploração', rows: [...backlog, ...antes.backlog] }, { estagio: 'experimentação', rows: [...andamento, ...antes.andamento] },
      { estagio: 'aguardando piloto', rows: [...aguardando, ...antes.aguardando] }, { estagio: 'piloto', rows: [...piloto, ...antes.piloto] }, { estagio: 'em escala', rows: escala },
    ], weekly.validados ?? []),
    resumo,
    governanca: montarGovernanca(resumo.totalExperimentos, {
      exploracao: exploracaoEpics.map(e => entradaDeEpic(e, false)),
      desenvolvimento: andamentoEpics.filter(e => !emValidacao(e)).map(e => entradaDeEpic(e, true)),
      validacao: andamentoEpics.filter(emValidacao).map(e => entradaDeEpic(e, true)),
      concluidos: epicsDe('concluidos').map(e => entradaDeEpic(e, false)),
      aguardando: inisDe('aguardando').map(entradaDeIniciativa),
      execucao: inisDe('piloto').map(entradaDeIniciativa),
      escala: inisDe('escala').map(entradaDeIniciativa),
    }),
    secoes: montarSecoes({ escala, aguardando: [...aguardando, ...antes.aguardando], piloto: [...piloto, ...antes.piloto], andamento: [...andamento, ...antes.andamento], backlog: [...backlog, ...antes.backlog] }),
    cancelamento: montarCancelamento(weekly.motivosCancelamento ?? [], { fonte: weekly.motivosCancelamentoFonte, totalExperimentos: resumo.totalExperimentos }),
  }
}

interface ResumoInput {
  total: number
  backlog: SemanalRow[]
  andamento: SemanalRow[]
  aguardando: SemanalRow[]
  piloto: SemanalRow[]
  escala: SemanalRow[]
  /** Quantos ativos de antes do período entram em cada cartão (AtivosDeAntes), sem valor. */
  antes?: { backlog: number; andamento: number; aguardando: number; piloto: number }
  cancelados: number
  /** Épicos concluídos com hipótese validada e refutada (lib/hipoteses.ts). */
  validadas: number
  refutadas: number
  /** Épicos em exploração na fatia: o que não está em andamento, concluído nem cancelado (as 5 fatias somam o total). */
  exploracao: number
  ideiasNaoAvaliadas: number
  beneficioTotal: number
  beneficioValidado: number
  beneficioDetalhe: SemanalBeneficioDetalhe
  semBeneficio: number
  semSponsor: number
  /** Base dos indicadores de cadastro: Epics considerados (exploração, andamento e hipóteses validadas). */
  epicsAtivos: number
}

function montarResumo(i: ResumoInput): SemanalResumo {
  const qtds = [i.exploracao, i.andamento.length, i.validadas, i.refutadas, i.cancelados]
  const pcts = percentuaisInteiros(qtds)
  const labels: [SemanalFatia['id'], string][] = [
    ['exploracao', 'Em exploração'], ['andamento', 'Em andamento'], ['validadas', 'Hipóteses validadas'],
    ['refutadas', 'Hipóteses refutadas'], ['cancelados', 'Cancelados'],
  ]
  const totalFatias = qtds.reduce((a, b) => a + b, 0)

  const execBeneficio = soma(i.piloto)
  const topo = [...i.piloto].sort((a, b) => (b.beneficio ?? 0) - (a.beneficio ?? 0))[0]
  const temDestaque = i.piloto.length > 1 && !!topo?.beneficio && topo.beneficio > execBeneficio / 2
  const ex = i.antes ?? { backlog: 0, andamento: 0, aguardando: 0, piloto: 0 }
  const pilotoTotal = i.aguardando.length + i.piloto.length + ex.aguardando + ex.piloto

  return {
    totalExperimentos: totalFatias,
    fatias: labels.map(([id, label], k) => ({ id, label, quantidade: qtds[k], pct: pcts[k], pctDecimal: pct1(qtds[k], totalFatias) })),
    beneficioTotal: i.beneficioTotal,
    beneficioValidado: i.beneficioValidado,
    beneficioDetalhe: i.beneficioDetalhe,
    exploracao: { oportunidades: i.backlog.length + ex.backlog, ideiasNaoAvaliadas: i.ideiasNaoAvaliadas, beneficio: soma(i.backlog) },
    experimentacao: { experimentos: i.andamento.length + ex.andamento, beneficio: soma(i.andamento) },
    piloto: {
      total: pilotoTotal,
      aguardando: { quantidade: i.aguardando.length + ex.aguardando, beneficio: soma(i.aguardando) },
      execucao: {
        quantidade: i.piloto.length + ex.piloto,
        beneficio: execBeneficio,
        destaque: temDestaque ? { key: topo.key, nome: topo.nome, beneficio: topo.beneficio ?? 0 } : null,
        demais: temDestaque ? { quantidade: i.piloto.length - 1 + ex.piloto, beneficio: execBeneficio - (topo.beneficio ?? 0) } : null,
      },
    },
    escala: { experimentos: i.escala.length, beneficio: soma(i.escala) },
    metricas: [
      { titulo: 'Conversão para piloto', pct: pct1(i.piloto.length + i.escala.length, totalFatias),
        descricao: `${i.piloto.length + i.escala.length} de ${totalFatias} experimentos aprovados já realizaram piloto` },
      { titulo: 'Conversão para escala', pct: pct1(i.escala.length, totalFatias),
        descricao: `${i.escala.length} de ${totalFatias} experimentos aprovados já em escala` },
    ],
  }
}

function montarSecoes(s: Record<SemanalSecaoId, SemanalRow[]>): SemanalSecao[] {
  return [
    { id: 'escala', titulo: 'Em escala', divisor: ['Experimentos', 'Em Escala'], rows: s.escala },
    { id: 'aguardando', titulo: 'Aguardando Piloto', divisor: ['Experimentos', 'Aguardando', 'Piloto'], rows: s.aguardando },
    { id: 'piloto', titulo: 'Em Piloto', divisor: ['Experimentos', 'Em Piloto'], rows: s.piloto },
    { id: 'andamento', titulo: 'Em andamento', subtitulo: 'Experimentos com Execução do beOn Labs e Áreas de Negócio', divisor: ['Experimentos', 'Em Andamento'], rows: s.andamento },
    { id: 'backlog', titulo: 'Exploração – Ideias já Avaliadas como Experimento', divisor: ['Experimentos', 'Em Exploração'], rows: s.backlog },
  ]
}

// ── Dados de exemplo (Jira inacessível) — espelham o Comitê V7 ──────────
type SampleTuple = [nome: string, key: string, descricao: string, situacao: string | null, lab: string, diretor: string, area: string, mm: number | null, estrategico?: boolean]

// "Pendência: X" vira pendência; em andamento, o texto do chip (≠ "Em andamento") também é pendência.
function sampleRows(tuples: SampleTuple[], fase: string, previsoes: (string | null)[] = []): SemanalRow[] {
  return tuples.map(([nome, key, descricao, sit, lab, diretor, area, mm, estrategico], k) => {
    const [d, p] = diretor.split(' / ')
    const ehPendencia = !!sit && (sit.startsWith('Pendência: ') || (fase === 'Em andamento' && sit !== 'Em andamento'))
    const situacao = ehPendencia || fase === 'Em andamento' ? null : sit
    const pendencia = ehPendencia ? sit!.replace(/^Pendência: /, '') : null
    return {
      key, nome, descricao, situacao, pendencia, lab, diretor: d ?? null, pontoFocal: p ?? null, area,
      beneficio: mm === null ? null : mm * 1_000_000, estrategico: !!estrategico, previsao: previsoes[k] ?? null, fase,
    }
  })
}

const SAMPLE_ESCALA = sampleRows([
  ['Copilot Atendimento', 'GL-420', 'Experimento que utiliza IA para auxiliar os atendentes a localizar informações e gerar respostas adequadas para os clientes.', 'Sem acompanhamento Pós-Produção', 'Beon Labs', 'Fernanda Delsoto', 'Atendimento', 26],
  ['URA e Call Center Cognitivo', 'GL-475', 'Entendimento de intenção e direcionamento mais rápido na URA para oferta de Auto Serviço ou atendimento especializado.', 'Sem acompanhamento Pós-Produção', 'Beon Labs', 'Fernanda Delsoto', 'Atendimento', 12],
  ['Agente Filtro de VT', 'GL-805', 'Experimento que utiliza IA para realizar o primeiro atendimento técnico ao cliente, com orientações rápidas e assertivas.', 'Sem acompanhamento Pós-Produção', 'Área de Negócio', 'Rogério Estrela / Daiane Soares', 'Digital', 12],
  ['Coach Televendas Ativo Movel', 'GL-626', 'Identificar quais argumentos impactam a conversão de vendas, distinguindo os argumentos utilizados pelos vendedores.', 'Sem acompanhamento Pós-Produção', 'Beon Labs', 'Cristiano José / Simone Lacerda', 'Comercial', 5],
  ['ISA - Analista de Rede B2B', 'GL-830', 'Apoiar equipes N1 e N2 com um assistente de IA para acelerar diagnósticos e recomendar ações corretivas.', 'Aprovado para escalar sem time de delivery', 'Área de Negócio', 'Carlos Souza / Victor Falcão', 'Operações Técnicas', 3.6],
  ['Livia BCC', 'GL-366', 'Avaliar um assistente virtual capaz de consolidar indicadores de produtividade e apoiar gestores na geração de insights.', 'Sem visibilidade', 'Área de Negócio', 'Alexandre Rampinelli', 'Atendimento', 0.6],
  ['Alarme situacional - Speech analitycs (Televendas)', 'GL-640', 'Experimento que usa IA para analisar as interações de televendas, identificando oportunidades de melhoria.', 'Sem visibilidade', 'Beon Labs', 'Simone Lacerda / Daniel Pacchini', 'Televendas', null],
  ['Gen Ia Formulários (Onboarding / Offboarding)', 'GL-474', 'Avaliar o uso de IA na análise de dados de desligamento e desenvolvimento de colaboradores.', 'Em produção', 'Beon Labs', 'Vainer Picollo / Carlos Mendes', 'RH', null],
  ['Evolução Whisper - Benchmark Características dos Áudios', 'GL-378', 'Avaliar se diferentes perfis de áudio impactam a eficiência e a qualidade das transcrições realizadas pelo Whisper.', 'Sem acompanhamento Pós-Produção', 'Beon Labs', 'Luciano Diettrich / Sérgio Gaiotto', 'Dados & IA', null],
  ['STT – Whisper', 'GL-478', 'Avaliar se a ferramenta de Speech-To-Text OpenAI Whisper tem um nível de maturidade que permita ser alternativa a outras ferramentas.', 'Sem acompanhamento Pós-Produção', 'Beon Labs', 'Luciano Diettrich / Sérgio Gaiotto', 'Dados & IA', null],
  ['IA Insight', 'GL-616', 'Assistente virtual baseado em IA, integrado à base de conhecimento do cliente, para respostas rápidas e confiáveis.', 'Sem visibilidade', 'beOn Labs / Hitss', 'Andreia Mannarino', 'Global Hitss', null],
  ['IA ClientFlow', 'GL-617', 'Análise de Contatos Call Center - Speech Analytics.', 'Sem visibilidade', 'beOn Labs / Hitss', 'Andreia Mannarino', 'Global Hitss', null],
  ['Análise de comentários das lojas de apps (IA Otimiza App)', 'GL-532', 'Utilização de IA para avaliar e ranquear aplicativos disponíveis na Play Store e Apple Store.', 'Sem visibilidade', 'beOn Labs / Hitss', 'Andreia Mannarino / Felipe Moraes', 'Global Hitss', null],
  ['Copilot de Desenvolvimento', 'GL-405', 'Uso de uma ferramenta de geração de código Copilot para aumentar a produtividade do desenvolvedor.', 'Sem visibilidade', 'Dados IA', 'Cesar Santos / Sérgio Gaiotto', 'TI', null],
  ['Busca Avançada Site', 'GL-845', 'Utilizar IA para melhorar a busca atual do site claro.com.br.', 'Sem visibilidade', 'beOn Labs / Digital', 'Rodrigo Duclos', 'Digital', null],
  ['Otimização de Baterias', 'GL-477', 'Modelo de análise para identificar oportunidades de redistribuição de recursos de infraestrutura entre unidades operacionais.', 'Em desenvolvimento, sem acompanhamento', 'Beon Labs', 'Carlos Souza / Jonas Resende', 'Operações Técnicas', null],
], 'Em escala')

const SAMPLE_AGUARDANDO = sampleRows([
  ['Logoff Whatsapp', 'GL-900', 'Desenvolver solução que permita realizar o logoff de contas do WhatsApp após cancelamento do número pré-pago na Claro.', 'Pendência: Planejamento de alocação de recursos', 'Beon Labs', 'Julio Cezar Moreira', 'Segurança', null, true],
  ['Identificação de Chamadas de Spam', 'GL-901', 'Analisar os dados das chamadas dos clientes para identificar possíveis regras que permitam classificar uma ligação como spam.', 'Pendência: Aguardando Alocação de Delivery', 'Beon Labs', 'Carlos Araujo / Gabriel Portugal', 'SVA', null, true],
  ['Validação Inteligente de Endereços (Match HP)', 'GL-902', 'Utilizar IA para identificar e padronizar dados do endereço do cliente.', 'Pendência: Atualização Pendente', 'CoE Digital', 'Rodrigo Duclos / Salvo Alves', 'Digital', 7.5],
  ['Autoinspeção', 'GL-903', 'Solução de reconhecimento de imagem IA que analisa as imagens de serviços de instalação técnica.', 'Encaminhado a Hitss para Orçamento', 'Beon Labs', 'Carlos Souza / Pietro Mordegane', 'Operações Técnicas', 3.6],
  ['Smart Sales - Buscador de produtos', 'GL-904', 'Sugerir o melhor produto para o cliente com base no CEP, CPF ou fatura do concorrente no site Claro.com.br através de IA.', 'Pendência: Atualização Pendente', 'CoE Digital', 'Rodrigo Duclos', 'Digital', 2.4],
  ['Reajuste Telmex', 'GL-905', 'Dashboard para consolidar e monitorar os contratos da Telmex, sinalizando vencimentos e informações críticas.', 'Pendência: Aguardando Alocação de Time de Delivery', 'Beon Labs', 'Gustavo Silbert / Carla Tiemi', 'GE', 2],
  ['Chatbot App Conectado', 'GL-906', 'Chatbot com IA integrado ao App Conectado, para apoiar o técnico de campo no momento da execução do atendimento.', 'Em avaliação Esteira Dados & IA', 'Área de Negócio', 'Carlos Souza / Paulo Damasceno', 'Operações Técnicas', 1.7],
  ['Smart Capex - Análise de Imagem de Satelite', 'GL-907', 'Apoiar a priorização de investimentos em áreas brownfield por meio da análise de imagens de satélite com visão computacional.', 'Pendência: Aguardando Alocação de Delivery', 'Beon Labs', 'André Guerreiro / Heloisa Ubng', 'Estratégia', 1.6],
  ['Assistente de Inteligência Técnica (Claro Ajuda)', 'GL-908', 'Assistente de IA Generativa para apoiar técnicos em atendimento, fornecendo resumos técnicos e acesso rápido a informações.', 'Será desenvolvido pelo App Meu Técnico Nota 10', 'Área de Negócio', 'Carlos Souza / Jana Del Prado', 'Operações Técnicas', 1.3],
  ['CORI - Centro de Operações de Rede Inteligente', 'GL-909', 'Agente inteligente para avaliar tentativas de fechamento de ordens de serviço relacionadas ao tratamento de rede externa.', 'Será desenvolvido pelo App Meu Técnico Nota 10', 'Beon Labs', 'Carlos Souza / Wilson Luiz Vieira', 'Operações Técnicas', 1.1],
  ['Processamento de Manifestos', 'GL-910', 'Avaliar se um modelo LLM é capaz de classificar causas de reclamações de maneira mais assertiva que um Analista/Ouvidor.', 'Apresentação da Ficha Financeira para Dados & IA', 'Beon Labs', 'Vera Marelim / Fabio Arioza', 'Ouvidoria', 0.9],
  ['Gestão de Incidentes', 'GL-911', 'IA para automatizar a gestão de incidentes no Data Center, priorizando alertas e apoiando a análise de causa raiz.', 'Fazendo ajustes sugeridos por arquitetura corporativa', 'Área de Negócio', 'Operações Técnicas', 'Operações Técnicas', 0.5],
  ['OCR do Solar', 'GL-912', 'Substituir OCR atual pela IA para aumentar a precisão na leitura e captura de dados de produtos e número de série no NETSMS.', 'Apresentação da Ficha Financeira Dados & IA', 'Beon Labs', 'Almir de Jesus / Marlon Colombo', 'TI', 0.2],
  ['EditAI - Automação de Editais', 'GL-913', 'Automatizar a resposta a editais com IA Generativa, utilizando documentos técnicos como base.', 'Pendência: Aguardando Alocação de Delivery', 'Beon Labs', 'Marcio Nunes / Heloisa Carneiro', 'Engenharia', null],
  ['Check AI', 'GL-914', 'Automatizar e ampliar a capacidade de health-check e monitoramento preditivo dos produtos e serviços da mesa QOD.', 'beOn Labs apoiando no benefício potencial', 'Área de Negócio', 'Cesar Santos / Felipe da Silva', 'TI', null],
  ['ARI Jurídico', 'GL-915', 'Análise de base processual pública para identificar oportunidades jurídicas e melhorar estratégias processuais.', 'Dados & IA apoiando no benefício potencial', 'beOn Labs / Hitss', 'Maria Isabela de Melo / Wilson Bolcchi', 'Jurídico', null],
  ['Qualificações de Segurança', 'GL-916', 'Automatizar a qualificação de APIs de Segurança, extraindo informações dos documentos para preenchimento automático.', 'Aguardando apoio Dados & IA', 'Beon Labs', 'Julio Cezar Moreira / Michel Soller', 'Segurança', null],
  ['Tabulação Automática em Leitura de Contexto', 'GL-917', 'Serviço capaz de analisar interações entre clientes e vendedores dos canais Televendas, por recursos de IA.', 'Em desenvolvimento na Esteira de Dados & IA', 'Beon Labs', 'Leandro Bueno / Sidney Neves', 'Comercial', null],
], 'Aguardando Piloto')

const SAMPLE_PILOTO = sampleRows([
  ['Integridade do Produto', 'GL-920', 'Identificar e explicar divergências nas faturas para prevenir erros de faturamento e reduzir o risco de multas.', 'Pendência: Planejamento de alocação de recursos', 'Beon Labs', 'Patricia Mofato / Kamila Tairine', 'Financeiro', 254, true],
  ['Explicação de fatura', 'GL-921', 'Digitalizar e simplificar a explicação de faturas ao cliente final, reduzindo o volume de chamadas à central.', 'Pendência: Sem visibilidade', 'CoE Digital', 'Rogério Estrela / Amirah Abdallah', 'Digital', 12],
  ['Busca Avançada TV', 'GL-922', 'Mecanismo de busca de conteúdo otimizado, capaz de identificar conteúdos mesmo com ortografia incorreta.', 'Pendência: Sem visibilidade', 'CoE Digital', 'André Nava / Felipe Torres', 'TV', 0.6],
  ['Analise de chamadas call center - Speech do futuro', 'GL-923', 'Radar inteligente que identifique e classifique automaticamente motivos de contato e cancelamento.', 'Pendência: Sem visibilidade', 'Beon Labs', 'Luiz Medici / Rosana Evaristo', 'Atendimento', null],
  ['Cientista beOn Labs', 'GL-924', 'Assistente para apoiar as áreas na construção de experimentos, validação de hipóteses e métricas.', 'Pendência: Direcionado Go Wide Dados & IA', 'Beon Labs', 'Gustavo Leite / Daniel Frauches', 'beOn Labs', null],
], 'Em Piloto')

const SAMPLE_ANDAMENTO = sampleRows([
  ['Claro Box x OTTs', 'GL-930', 'Identificar padrões de consumo e mitigar desvios/mau uso no serviço Claro Box em correlação com aplicativos OTT.', 'Pendente Data de Conclusão', 'beOn Labs', 'Alessandro Solon / Edson Ferreira', 'Marketing', null, true],
  ['NovoBot Claro', 'GL-931', 'Evoluir a inteligência do NovoBot de regras/NLP para LLM, preparando a plataforma para alta volumetria no WhatsApp.', 'Pendente Status', 'beOn Labs / CoE Digital', 'Rogério Estrela / Amira Abdallah Araujo', 'Digital', 16],
  ['Alarmes Garantia da Receita', 'GL-932', 'Automatizar a detecção de inconsistências de faturamento e eventos com risco de evasão de receita.', 'Em andamento', 'beOn Labs', 'Patricia Mofato / Bianca Valtkunas', 'Financeiro', 6],
  ['Aceitação Remota de Elementos de Rede com Visão Computacional', 'GL-933', 'Automatizar a homologação e aceite de instalações de elementos de rede através de imagens por visão computacional.', 'Em andamento', 'beOn Labs', 'Carlos Souza / Marcos Turri', 'Operações Técnicas', 3],
  ['BKO Multi', 'GL-934', 'Aplicação de solução de IA para reduzir/eliminar atividade do BKO do cadastro multi.', 'Em andamento', 'beOn Labs', 'Leandro Bueno / Maria Clara Montenegro', 'Comercial', 2],
  ['Clio IA', 'GL-935', 'Assistente inteligente focado na otimização da gestão de conhecimento e suporte operacional das equipes.', 'Em andamento', 'Área de Negócio', 'Caissar Santos / Aldenir Almeida', 'TI', 0.2],
  ['DEVEX: Agente de Discovery de Requisitos', 'GL-936', 'Acelerar o ciclo de refinamento técnico de demandas por meio de um Agente de IA.', 'Em andamento', 'Área de Negócio', 'Cesar Santos / Alexandre Teles', 'TI', 0.1],
  ['IA para Entrantes RRE', 'GL-937', 'Automatizar a pré-classificação e resposta inicial de contratos entrantes no fluxo de Recusa de Restabelecimento Especial.', 'Falta Engajamento da Área Solicitante', 'beOn Labs', 'Paulo Viveiros / Marina Cortez', 'Jurídico', null],
  ['Personas Sintéticas', 'GL-938', 'Construir personas sintéticas baseadas em dados reais para antecipar pontos de atrito em jornadas digitais.', 'Pendente testes com áreas interessadas', 'beOn Labs', 'Rodrigo Duclos / Rafael Brandão', 'Digital', null],
  ['Reputação Orgânica', 'GL-939', 'Utilizar IA para gerar indicadores de reputação de sites a partir de métricas do mercado e de plataformas públicas.', 'Em andamento', 'beOn Labs', 'Rodrigo Duclos / Rafael Brandão', 'Digital', null],
  ['VOC - Correlação de Alarmes', 'GL-940', 'Reduzir o ruído operacional na infraestrutura de vídeo através da correlação inteligente de alarmes.', 'Em andamento', 'beOn Labs', 'Marcelo Pucci Bessa / Luiz Saturnino', 'Rede', null],
  ['Agente Criador de SD', 'GL-941', 'Reduzir em 50% o tempo necessário entre a ideação e o cadastro formal de uma Solicitação de Demanda (SD).', 'Suspenso Temporariamente', 'beOn Labs', 'Gustavo Leite', 'beOn Labs', null],
  ['Validação de SD', 'GL-942', 'Elevar a qualidade técnica dos documentos de Solicitação de Demanda para reduzir idas e vindas entre TI e Negócio.', 'Suspenso Temporariamente', 'beOn Labs', 'Gustavo Leite', 'beOn Labs', null],
  ['Métricas da Rede com Crowdsourcing', 'GL-943', 'Comprovar a viabilidade de construir um componente para coletar e transmitir métricas sobre qualidade da rede móvel.', 'Em andamento', 'beOn Labs / Engenharia', 'Luiz Bourdot / Karen Bourdot', 'Engenharia', null],
  ['Voice AI', 'GL-944', 'Implantar motor conversacional de voz com baixa latência para atendimento e automação de interações por áudio.', 'Pendente Status', 'CoE Digital', 'Julie Schaffer / Adriana Neves', 'Digital', null],
  ['IA para BD', 'GL-945', 'Ingestão de relatórios AWR em LLM para geração de insights e recomendações automatizadas.', 'Em andamento', 'Área de Negócio', 'Fernando Navarro / Fernando Cavalcanti', 'Infraestrutura', null],
  ['IA para Troubleshooting - Arquitetura', 'GL-946', 'Diminuir tempo de resolução de um incidente em um sistema com o auxílio de uma IA.', 'Em andamento', 'beOn Labs', 'Almir / Daniela Sacramento', 'Infraestrutura', null],
  ['Meta Experimento', 'GL-947', 'Estruturar um framework quantitativo para avaliação contínua do retorno e taxa de sucesso dos experimentos.', 'Em andamento', 'beOn Labs', 'Gustavo Leite', 'beOn Labs', null],
  ['Controle do Voluntariado', 'GL-948', 'Automatizar e auditar a gestão de horas dedicadas e doações em ações de voluntariado corporativo.', 'Em andamento', 'beOn Labs', 'Daniely Gomiero / Flavio Januário', 'Sustentabilidade', null],
], 'Em andamento', [null, null, '2026-10-09', '2026-10-23', null, '2026-10-30', '2026-10-30', '2026-10-02', null, '2026-10-09', '2026-09-15'])

const SAMPLE_BACKLOG = sampleRows([
  ['Explica+', 'GL-950', 'Implementação do Explica+, uma plataforma de simulação consultiva com IA multimodal para capacitação de técnicos.', 'Pendência: Pendente Ficha', 'beOn Labs', 'Carlos Souza', 'Operações Técnicas', 3.6],
  ['Coach de Televendas – Dicas', 'GL-951', 'Pendente planejamento e definição de hipótese.', 'Pendência: Pendente Priorização Área de Negócio', 'beOn Labs', 'Leandro Bueno / Simone Lacerda', 'Canais Remotos', null],
  ['IA Revisão Proativa', 'GL-952', 'Monitorar continuamente mudanças organizacionais para identificar documentos desatualizados e reduzir riscos operacionais.', 'Pendência: Pendente Amostra', 'beOn Labs', 'Alexandre Gomes / Gisele Marques', 'GE', null],
  ['Leads AI Hunter', 'GL-953', 'Automatizar a identificação, qualificação e priorização de oportunidades comerciais por meio de IA.', 'Pendência: Pendente Amostra', 'beOn Labs', 'Alexandre Gomes / André Haical', 'GE', null],
], 'Backlog')

export const SAMPLE_SEMANAL_DATA: SemanalData = (() => {
  const secoes = montarSecoes({
    // No exemplo, os dois experimentos do Whisper são iniciativas conectadas, como no deck do Comitê.
    escala: SAMPLE_ESCALA.map(r => (r.key === 'GL-378' ? { ...r, conectadas: ['GL-478'] } : r.key === 'GL-478' ? { ...r, conectadas: ['GL-378'] } : r)), aguardando: ordenarRows(SAMPLE_AGUARDANDO), piloto: ordenarRows(SAMPLE_PILOTO),
    andamento: ordenarRows(SAMPLE_ANDAMENTO), backlog: SAMPLE_BACKLOG,
  })
  const sec = (id: SemanalSecaoId) => secoes.find(s => s.id === id)!.rows
  const ativos = [...sec('backlog'), ...sec('andamento')]
  const resumo = montarResumo({
    total: 210, backlog: sec('backlog'), andamento: sec('andamento'), aguardando: sec('aguardando'),
    piloto: sec('piloto'), escala: sec('escala'), cancelados: 88, refutadas: 60, ideiasNaoAvaliadas: 45,
    validadas: sec('aguardando').length + sec('piloto').length + sec('escala').length, exploracao: sec('backlog').length,
    beneficioTotal: 153_000_000, beneficioValidado: 263_000_000, beneficioDetalhe: { itens: [], fora: { cancelados: 88, refutados: 60 } },
    semBeneficio: ativos.filter(r => !r.beneficio).length, semSponsor: ativos.filter(r => !r.diretor).length, epicsAtivos: ativos.length,
  })
  // Sem Jira não há tecnologia, prioridade nem bloqueio: o exemplo mostra só a distribuição por área.
  const entrada = (r: SemanalRow): EntradaGov => ({ area: r.area, item: { key: r.key, nome: r.nome, tecnologia: 'ia', prioridade: false, bloqueio: false } })
  const validando = (r: SemanalRow) => /valida/i.test(r.fase)
  return {
    geradoEm: new Date().toISOString(),
    isSample: true,
    secoes,
    governanca: montarGovernanca(resumo.totalExperimentos, {
      exploracao: sec('backlog').map(entrada),
      desenvolvimento: sec('andamento').filter(r => !validando(r)).map(entrada),
      validacao: sec('andamento').filter(validando).map(entrada),
      concluidos: [],
      aguardando: sec('aguardando').map(entrada),
      execucao: sec('piloto').map(entrada),
      escala: sec('escala').map(entrada),
    }),
    // Mesma distribuição do deck do Comitê (V6), com um cancelado sem motivo para fechar os 88 da visão geral.
    cancelamento: montarCancelamento([
      { motivo: 'Inatividade do Ponto Focal', count: 68 }, { motivo: 'Direcionado para Outra Área', count: 8 },
      { motivo: 'Dados Insuficientes para Execução', count: 6 }, { motivo: 'Despriorizado pelo Solicitante', count: 4 },
      { motivo: 'Ferramentas/Soluções Existentes', count: 1 }, { motivo: 'Motivo não registrado', count: 1 },
    ], { totalExperimentos: resumo.totalExperimentos }),
    resumo,
  }
})()

/** O épico com os campos que a lista do painel mostra (descrição limpa e curta). */
function itemDoPainel(e: EpicDetail): EpicDetail {
  return { ...e, descricao: limparDescricao(e.descricao).slice(0, 700) || null }
}

/** A iniciativa no formato da lista do painel (benefício somado dos experimentos dela). */
function itemDeIniciativa(i: Iniciativa): EpicDetail {
  return {
    key: i.key, nome: i.nome, status: i.status, parentKey: null, tecnologia: null, sponsor: i.sponsor, bo: i.bo,
    complexidade: null, timeResponsavel: i.timeResponsavel, beneficioQuantitativo: i.beneficioQuantitativoTotal || i.beneficioQuantitativo || null,
    beneficioQualitativo: null, dominio: i.dominio ?? i.dominios[0] ?? null, custoEstimado: null, custoRealizado: null, segmento: i.segmentos[0] ?? null,
    portfolio: null, diretoria: null, metaCategoria: i.metaCategoria, tipo: 'Iniciativa', mercado: null, descricao: limparDescricao(i.descricao).slice(0, 700) || null,
    motivoBloqueio: null, criadoEm: i.criadoEm,
  } as unknown as EpicDetail
}

/** O benefício validado no formato da lista do painel: sponsor = diretor, BO = ponto focal. */
function itemDeValidado(v: import('./estrategia/validados').BeneficioValidado): EpicDetail {
  return {
    key: v.chave ?? v.nome, nome: v.nome, status: { id: '', name: `Validado (${v.anoDaValidacao})` }, parentKey: null, sponsor: v.diretor, bo: v.pontoFocal,
    dominio: v.area, timeResponsavel: null, beneficioQuantitativo: v.valor, descricao: v.periodo ? `${v.descricao} Valor ${v.periodo}.` : v.descricao,
    diretoria: null, metaCategoria: null, tipo: 'Validado',
  } as unknown as EpicDetail
}
